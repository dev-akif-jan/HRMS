import uuid
from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.inventory.schemas import (
    ActiveAssignmentBrief,
    AssignmentDecisionBody,
    CreateAssignmentBody,
    InventoryAssignmentOut,
    InventoryItemCreate,
    InventoryItemOut,
    InventoryItemUpdate,
    InventoryTicketCreate,
    InventoryTicketOut,
    InventoryTicketUpdate,
)
from app.models.enums import InventoryAssignmentStatus, InventoryTicketStatus
from app.models.inventory import InventoryAssignment, InventoryItem, InventoryTicket
from app.models.user import User


def _cid(user: User) -> uuid.UUID:
    if user.company_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Company account required",
        )
    return user.company_id


async def _item_in_company(session: AsyncSession, company_id: uuid.UUID, item_id: uuid.UUID) -> InventoryItem:
    item = await session.get(InventoryItem, item_id)
    if item is None or item.company_id != company_id:
        raise HTTPException(status_code=404, detail="Item not found")
    return item


async def _user_in_company(session: AsyncSession, company_id: uuid.UUID, user_id: uuid.UUID) -> User:
    u = await session.get(User, user_id)
    if u is None or u.company_id != company_id:
        raise HTTPException(status_code=400, detail="User is not in your company")
    return u


async def _allocate_barcode(session: AsyncSession, company_id: uuid.UUID) -> str:
    for _ in range(32):
        candidate = f"INV-{uuid.uuid4().hex[:10].upper()}"
        n = await session.scalar(
            select(func.count())
            .select_from(InventoryItem)
            .where(InventoryItem.company_id == company_id, InventoryItem.barcode == candidate)
        )
        if not n:
            return candidate
    raise HTTPException(status_code=500, detail="Could not allocate a unique barcode")


async def _active_assignment_for_item(
    session: AsyncSession, item_id: uuid.UUID
) -> InventoryAssignment | None:
    r = await session.execute(
        select(InventoryAssignment)
        .where(
            InventoryAssignment.item_id == item_id,
            InventoryAssignment.status.in_(
                (InventoryAssignmentStatus.pending, InventoryAssignmentStatus.accepted)
            ),
        )
        .limit(1)
    )
    return r.scalar_one_or_none()


def _brief_from_row(
    a: InventoryAssignment, assignee: User | None
) -> ActiveAssignmentBrief:
    return ActiveAssignmentBrief(
        id=a.id,
        status=a.status,
        assigned_to_id=a.assigned_to_id,
        assignee_name=assignee.full_name if assignee else None,
    )


async def list_items(session: AsyncSession, user: User) -> list[InventoryItemOut]:
    cid = _cid(user)
    r = await session.execute(
        select(InventoryItem).where(InventoryItem.company_id == cid).order_by(InventoryItem.name)
    )
    items = list(r.scalars().all())
    if not items:
        return []

    item_ids = [i.id for i in items]
    ar = await session.execute(
        select(InventoryAssignment)
        .where(
            InventoryAssignment.item_id.in_(item_ids),
            InventoryAssignment.status.in_(
                (InventoryAssignmentStatus.pending, InventoryAssignmentStatus.accepted)
            ),
        )
        .options(selectinload(InventoryAssignment.assigned_to))
    )
    by_item: dict[uuid.UUID, InventoryAssignment] = {}
    for a in ar.scalars().all():
        by_item[a.item_id] = a

    out: list[InventoryItemOut] = []
    for it in items:
        a = by_item.get(it.id)
        brief = None
        if a is not None:
            assignee = a.assigned_to
            if assignee is None and a.assigned_to_id:
                assignee = await session.get(User, a.assigned_to_id)
            brief = _brief_from_row(a, assignee)
        out.append(
            InventoryItemOut(
                id=it.id,
                sku=it.sku,
                barcode=it.barcode,
                name=it.name,
                item_type=it.item_type,
                description=it.description,
                created_at=it.created_at,
                active_assignment=brief,
            )
        )
    return out


async def create_item(session: AsyncSession, user: User, body: InventoryItemCreate) -> InventoryItemOut:
    cid = _cid(user)
    barcode_val = body.barcode.strip() if body.barcode else None
    if not barcode_val:
        barcode_val = await _allocate_barcode(session, cid)
    it = InventoryItem(
        company_id=cid,
        name=body.name.strip(),
        sku=body.sku.strip() if body.sku else None,
        barcode=barcode_val,
        item_type=body.item_type.strip() if body.item_type else None,
        description=body.description,
    )
    session.add(it)
    await session.commit()
    await session.refresh(it)
    return InventoryItemOut(
        id=it.id,
        sku=it.sku,
        barcode=it.barcode,
        name=it.name,
        item_type=it.item_type,
        description=it.description,
        created_at=it.created_at,
        active_assignment=None,
    )


async def update_item(
    session: AsyncSession, user: User, item_id: uuid.UUID, body: InventoryItemUpdate
) -> InventoryItemOut:
    cid = _cid(user)
    it = await _item_in_company(session, cid, item_id)
    if body.name is not None:
        it.name = body.name.strip()
    if body.sku is not None:
        it.sku = body.sku.strip() if body.sku else None
    if body.barcode is not None:
        it.barcode = body.barcode.strip() if body.barcode else None
    if body.item_type is not None:
        it.item_type = body.item_type.strip() if body.item_type else None
    if body.description is not None:
        it.description = body.description
    await session.commit()
    await session.refresh(it)
    a = await _active_assignment_for_item(session, it.id)
    brief = None
    if a:
        assignee = a.assigned_to or (
            await session.get(User, a.assigned_to_id) if a.assigned_to_id else None
        )
        brief = _brief_from_row(a, assignee)
    return InventoryItemOut(
        id=it.id,
        sku=it.sku,
        barcode=it.barcode,
        name=it.name,
        item_type=it.item_type,
        description=it.description,
        created_at=it.created_at,
        active_assignment=brief,
    )


async def delete_item(session: AsyncSession, user: User, item_id: uuid.UUID) -> None:
    cid = _cid(user)
    it = await _item_in_company(session, cid, item_id)
    await session.delete(it)
    await session.commit()


async def regenerate_item_barcode(session: AsyncSession, user: User, item_id: uuid.UUID) -> InventoryItemOut:
    cid = _cid(user)
    it = await _item_in_company(session, cid, item_id)
    it.barcode = await _allocate_barcode(session, cid)
    await session.commit()
    await session.refresh(it)
    a = await _active_assignment_for_item(session, it.id)
    brief = None
    if a:
        assignee = a.assigned_to or (
            await session.get(User, a.assigned_to_id) if a.assigned_to_id else None
        )
        brief = _brief_from_row(a, assignee)
    return InventoryItemOut(
        id=it.id,
        sku=it.sku,
        barcode=it.barcode,
        name=it.name,
        item_type=it.item_type,
        description=it.description,
        created_at=it.created_at,
        active_assignment=brief,
    )


async def get_item_barcode_svg(session: AsyncSession, user: User, item_id: uuid.UUID) -> bytes:
    cid = _cid(user)
    it = await _item_in_company(session, cid, item_id)
    if not it.barcode:
        raise HTTPException(status_code=404, detail="Item has no barcode")
    from app.inventory.barcode_gen import render_code128_svg

    return render_code128_svg(it.barcode)


async def create_assignment(
    session: AsyncSession, actor: User, item_id: uuid.UUID, body: CreateAssignmentBody
) -> InventoryAssignmentOut:
    cid = _cid(actor)
    item = await _item_in_company(session, cid, item_id)
    assignee = await _user_in_company(session, cid, body.assigned_to_id)

    existing = await _active_assignment_for_item(session, item.id)
    if existing is not None:
        raise HTTPException(
            status_code=400,
            detail="Item already has an active assignment (pending or accepted). Remove it first.",
        )

    a = InventoryAssignment(
        item_id=item.id,
        assigned_by_id=actor.id,
        assigned_to_id=assignee.id,
        status=InventoryAssignmentStatus.pending,
    )
    session.add(a)
    await session.commit()
    await session.refresh(a)
    return await _to_assignment_out(session, a)


async def delete_assignment(session: AsyncSession, actor: User, assignment_id: uuid.UUID) -> None:
    cid = _cid(actor)
    a = await session.get(
        InventoryAssignment,
        assignment_id,
        options=[selectinload(InventoryAssignment.item)],
    )
    if a is None or a.item is None or a.item.company_id != cid:
        raise HTTPException(status_code=404, detail="Assignment not found")
    await session.delete(a)
    await session.commit()


async def list_assignments_hr(session: AsyncSession, user: User) -> list[InventoryAssignmentOut]:
    cid = _cid(user)
    r = await session.execute(
        select(InventoryAssignment)
        .join(InventoryItem, InventoryAssignment.item_id == InventoryItem.id)
        .where(InventoryItem.company_id == cid)
        .options(
            selectinload(InventoryAssignment.item),
            selectinload(InventoryAssignment.assigned_to),
            selectinload(InventoryAssignment.assigned_by),
        )
        .order_by(InventoryAssignment.created_at.desc())
    )
    rows = list(r.scalars().all())
    out_list: list[InventoryAssignmentOut] = []
    for a in rows:
        out_list.append(await _to_assignment_out(session, a))
    return out_list


async def list_assignments_mine(session: AsyncSession, user: User) -> list[InventoryAssignmentOut]:
    cid = _cid(user)
    r = await session.execute(
        select(InventoryAssignment)
        .join(InventoryItem, InventoryAssignment.item_id == InventoryItem.id)
        .where(
            InventoryItem.company_id == cid,
            InventoryAssignment.assigned_to_id == user.id,
        )
        .options(
            selectinload(InventoryAssignment.item),
            selectinload(InventoryAssignment.assigned_to),
            selectinload(InventoryAssignment.assigned_by),
        )
        .order_by(InventoryAssignment.created_at.desc())
    )
    rows = list(r.scalars().all())
    return [await _to_assignment_out(session, a) for a in rows]


async def respond_assignment(
    session: AsyncSession, user: User, assignment_id: uuid.UUID, body: AssignmentDecisionBody
) -> InventoryAssignmentOut:
    cid = _cid(user)
    a = await session.get(
        InventoryAssignment,
        assignment_id,
        options=[selectinload(InventoryAssignment.item)],
    )
    if a is None or a.item is None or a.item.company_id != cid:
        raise HTTPException(status_code=404, detail="Assignment not found")
    if a.assigned_to_id != user.id:
        raise HTTPException(status_code=403, detail="Not your assignment")
    if a.status != InventoryAssignmentStatus.pending:
        raise HTTPException(status_code=400, detail="Assignment is no longer pending")

    a.status = InventoryAssignmentStatus.accepted if body.accept else InventoryAssignmentStatus.rejected
    await session.commit()
    await session.refresh(a)
    return await _to_assignment_out(session, a)


async def _to_assignment_out(session: AsyncSession, a: InventoryAssignment) -> InventoryAssignmentOut:
    if a.item is None:
        await session.refresh(a, attribute_names=["item"])
    item = a.item
    to_u = a.assigned_to
    if to_u is None and a.assigned_to_id:
        to_u = await session.get(User, a.assigned_to_id)
    by_u = a.assigned_by
    if by_u is None and a.assigned_by_id:
        by_u = await session.get(User, a.assigned_by_id)
    return InventoryAssignmentOut(
        id=a.id,
        item_id=a.item_id,
        item_name=item.name if item else "?",
        assigned_by_id=a.assigned_by_id,
        assigned_to_id=a.assigned_to_id,
        assignee_name=to_u.full_name if to_u else None,
        assigner_name=by_u.full_name if by_u else None,
        status=a.status,
        created_at=a.created_at,
    )


async def create_ticket(
    session: AsyncSession, user: User, body: InventoryTicketCreate
) -> InventoryTicketOut:
    cid = _cid(user)
    t = InventoryTicket(
        company_id=cid,
        requester_id=user.id,
        title=body.title.strip(),
        description=body.description.strip() if body.description else None,
        status=InventoryTicketStatus.pending,
    )
    session.add(t)
    await session.commit()
    await session.refresh(t)
    return await _to_ticket_out(session, t)


async def list_tickets_mine(session: AsyncSession, user: User) -> list[InventoryTicketOut]:
    cid = _cid(user)
    r = await session.execute(
        select(InventoryTicket)
        .where(InventoryTicket.company_id == cid, InventoryTicket.requester_id == user.id)
        .options(
            selectinload(InventoryTicket.requester),
            selectinload(InventoryTicket.fulfilled_item),
            selectinload(InventoryTicket.resolved_by),
        )
        .order_by(InventoryTicket.created_at.desc())
    )
    rows = list(r.scalars().all())
    return [await _to_ticket_out(session, t) for t in rows]


async def list_tickets_manager(session: AsyncSession, user: User) -> list[InventoryTicketOut]:
    cid = _cid(user)
    r = await session.execute(
        select(InventoryTicket)
        .where(InventoryTicket.company_id == cid)
        .options(
            selectinload(InventoryTicket.requester),
            selectinload(InventoryTicket.fulfilled_item),
            selectinload(InventoryTicket.resolved_by),
        )
        .order_by(InventoryTicket.created_at.desc())
    )
    rows = list(r.scalars().all())
    return [await _to_ticket_out(session, t) for t in rows]


async def update_ticket(
    session: AsyncSession, actor: User, ticket_id: uuid.UUID, body: InventoryTicketUpdate
) -> InventoryTicketOut:
    cid = _cid(actor)
    t = await session.get(
        InventoryTicket,
        ticket_id,
        options=[
            selectinload(InventoryTicket.requester),
            selectinload(InventoryTicket.fulfilled_item),
            selectinload(InventoryTicket.resolved_by),
        ],
    )
    if t is None or t.company_id != cid:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if t.status != InventoryTicketStatus.pending:
        raise HTTPException(status_code=400, detail="Ticket is already closed")
    if body.status == InventoryTicketStatus.pending:
        raise HTTPException(status_code=400, detail="Use fulfilled or rejected to close a ticket")

    now = datetime.now(UTC)
    if body.status == InventoryTicketStatus.rejected:
        t.status = InventoryTicketStatus.rejected
        t.fulfilled_item_id = None
        t.resolved_by_id = actor.id
        t.resolved_at = now
    elif body.status == InventoryTicketStatus.fulfilled:
        if body.fulfilled_item_id is None:
            raise HTTPException(status_code=400, detail="fulfilled_item_id is required")
        item = await _item_in_company(session, cid, body.fulfilled_item_id)
        t.status = InventoryTicketStatus.fulfilled
        t.fulfilled_item_id = item.id
        t.resolved_by_id = actor.id
        t.resolved_at = now

    await session.commit()
    await session.refresh(t)
    return await _to_ticket_out(session, t)


async def _to_ticket_out(session: AsyncSession, t: InventoryTicket) -> InventoryTicketOut:
    req = t.requester
    if req is None:
        req = await session.get(User, t.requester_id)
    fi = t.fulfilled_item
    if fi is None and t.fulfilled_item_id:
        fi = await session.get(InventoryItem, t.fulfilled_item_id)
    res = t.resolved_by
    if res is None and t.resolved_by_id:
        res = await session.get(User, t.resolved_by_id)
    return InventoryTicketOut(
        id=t.id,
        title=t.title,
        description=t.description,
        status=t.status,
        requester_id=t.requester_id,
        requester_name=req.full_name if req else None,
        fulfilled_item_id=t.fulfilled_item_id,
        fulfilled_item_name=fi.name if fi else None,
        resolved_by_id=t.resolved_by_id,
        resolver_name=res.full_name if res else None,
        created_at=t.created_at,
        resolved_at=t.resolved_at,
    )
