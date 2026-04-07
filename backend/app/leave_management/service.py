import uuid
from datetime import UTC, date, datetime

from fastapi import HTTPException, status
from sqlalchemy import String, and_, cast, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased, selectinload

from app.leave_management.schemas import (
    CalendarLeaveBlock,
    CalendarResponse,
    LeaveRequestCreate,
    LeaveRequestOut,
    PublicHolidayCreate,
    PublicHolidayOut,
)
from app.models.company import Company
from app.models.enums import LeaveRequestStatus, UserRole
from app.models.holiday import PublicHoliday
from app.models.leave import LeaveRequest, LeaveType
from app.models.team import Team
from app.models.user import User


def _compute_leave_days(start: date, end: date, is_half_day: bool) -> float:
    """Full days count as 1 per calendar day in the range; a single day can be 0.5 (half day)."""
    if end < start:
        raise HTTPException(status_code=400, detail="end_date must be on or after start_date")
    if start == end:
        return 0.5 if is_half_day else 1.0
    if is_half_day:
        raise HTTPException(
            status_code=400,
            detail="Half day applies only when start_date and end_date are the same day",
        )
    return float((end - start).days + 1)


def _require_company_id(user: User) -> uuid.UUID:
    if user.company_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This action requires a company account (not platform admin)",
        )
    return user.company_id


async def _get_company(session: AsyncSession, company_id: uuid.UUID) -> Company:
    co = await session.get(Company, company_id)
    if co is None:
        raise HTTPException(status_code=500, detail="Company not found")
    return co


def _initial_leave_status(co: Company, employee_role: UserRole) -> LeaveRequestStatus:
    """HR-role employees always start with HR Lead approval."""
    if employee_role == UserRole.hr:
        return LeaveRequestStatus.pending_hr_lead
    tl = co.require_team_lead_approval
    ad = co.require_admin_approval
    if tl:
        return LeaveRequestStatus.pending_team_lead
    if ad:
        return LeaveRequestStatus.pending_admin
    return LeaveRequestStatus.approved


async def list_leave_types(session: AsyncSession, user: User) -> list[LeaveType]:
    cid = _require_company_id(user)
    r = await session.execute(
        select(LeaveType).where(LeaveType.company_id == cid).order_by(LeaveType.name)
    )
    return list(r.scalars().all())


async def create_leave_request(session: AsyncSession, user: User, body: LeaveRequestCreate) -> LeaveRequestOut:
    cid = _require_company_id(user)
    co = await _get_company(session, cid)
    lt = await session.get(LeaveType, body.leave_type_id)
    if lt is None or lt.company_id != cid:
        raise HTTPException(status_code=404, detail="Leave type not found")

    days = _compute_leave_days(body.start_date, body.end_date, body.is_half_day)
    if lt.deducts_balance and float(user.leave_balance) < days:
        raise HTTPException(status_code=400, detail="Insufficient leave balance")

    st = _initial_leave_status(co, user.role)
    req = LeaveRequest(
        company_id=cid,
        employee_id=user.id,
        leave_type_id=lt.id,
        start_date=body.start_date,
        end_date=body.end_date,
        total_days=days,
        reason=body.reason,
        status=st,
    )
    session.add(req)
    if st == LeaveRequestStatus.approved and lt.deducts_balance:
        user.leave_balance = float(user.leave_balance) - days
    await session.commit()
    await session.refresh(req)
    await session.refresh(user)
    return await _to_leave_out(session, req)


async def _to_leave_out(session: AsyncSession, req: LeaveRequest) -> LeaveRequestOut:
    if req.leave_type is None:
        await session.refresh(req, attribute_names=["leave_type"])
    if req.employee is None:
        await session.refresh(req, attribute_names=["employee"])
    lt = req.leave_type
    emp = req.employee
    return LeaveRequestOut(
        id=req.id,
        employee_id=req.employee_id,
        leave_type_id=req.leave_type_id,
        leave_type_name=lt.name,
        start_date=req.start_date,
        end_date=req.end_date,
        total_days=float(req.total_days),
        reason=req.reason,
        status=req.status,
        team_lead_id=req.team_lead_id,
        team_lead_action_at=req.team_lead_action_at,
        team_lead_comment=req.team_lead_comment,
        admin_id=req.admin_id,
        admin_action_at=req.admin_action_at,
        admin_comment=req.admin_comment,
        created_at=req.created_at,
        employee_name=emp.full_name if emp else None,
    )


async def list_my_requests(session: AsyncSession, user: User) -> list[LeaveRequestOut]:
    r = await session.execute(
        select(LeaveRequest)
        .where(LeaveRequest.employee_id == user.id)
        .options(selectinload(LeaveRequest.leave_type), selectinload(LeaveRequest.employee))
        .order_by(LeaveRequest.created_at.desc())
    )
    return [await _to_leave_out(session, req) for req in r.scalars().all()]


async def list_pending_for_manager(session: AsyncSession, actor: User) -> list[LeaveRequestOut]:
    cid = actor.company_id
    if cid is None:
        return []
    co = await _get_company(session, cid)
    base = (
        select(LeaveRequest)
        .where(LeaveRequest.company_id == cid)
        .options(selectinload(LeaveRequest.leave_type), selectinload(LeaveRequest.employee))
        .order_by(LeaveRequest.created_at.asc())
    )
    Emp = aliased(User)

    if actor.role in (UserRole.hr_lead, UserRole.super_admin):
        conds = [
            and_(
                LeaveRequest.status == LeaveRequestStatus.pending_hr_lead,
                Emp.role == UserRole.hr,
                LeaveRequest.employee_id != actor.id,
            ),
        ]
        if co.require_team_lead_approval:
            conds.append(
                and_(
                    LeaveRequest.status == LeaveRequestStatus.pending_team_lead,
                    Emp.role != UserRole.hr,
                )
            )
        if co.require_admin_approval:
            conds.append(
                and_(
                    LeaveRequest.status == LeaveRequestStatus.pending_admin,
                    LeaveRequest.employee_id != actor.id,
                )
            )
        r = await session.execute(base.join(Emp, LeaveRequest.employee_id == Emp.id).where(or_(*conds)))
        return [await _to_leave_out(session, req) for req in r.scalars().all()]

    if actor.role == UserRole.hr:
        conds = []
        if co.require_team_lead_approval:
            conds.append(
                and_(
                    LeaveRequest.status == LeaveRequestStatus.pending_team_lead,
                    Emp.role != UserRole.hr,
                )
            )
        if co.require_admin_approval:
            conds.append(
                and_(
                    LeaveRequest.status == LeaveRequestStatus.pending_admin,
                    LeaveRequest.employee_id != actor.id,
                )
            )
        if not conds:
            return []
        r = await session.execute(base.join(Emp, LeaveRequest.employee_id == Emp.id).where(or_(*conds)))
        return [await _to_leave_out(session, req) for req in r.scalars().all()]

    lead_team_ids = select(Team.id).where(
        Team.company_id == cid,
        Team.team_lead_id == actor.id,
    )
    tl_stage = or_(
        Emp.team_id.in_(lead_team_ids),
        and_(
            actor.role == UserRole.team_lead,
            actor.team_id.isnot(None),
            Emp.team_id == actor.team_id,
        ),
    )
    r = await session.execute(
        base.join(Emp, LeaveRequest.employee_id == Emp.id).where(
            LeaveRequest.status == LeaveRequestStatus.pending_team_lead,
            Emp.role != UserRole.hr,
            tl_stage,
        )
    )
    return [await _to_leave_out(session, req) for req in r.scalars().all()]


async def list_my_approval_history(session: AsyncSession, user: User) -> list[LeaveRequestOut]:
    """Leave requests where the current user recorded a team-stage or final HR decision."""
    cid = _require_company_id(user)
    uid = user.id
    r = await session.execute(
        select(LeaveRequest)
        .where(
            LeaveRequest.company_id == cid,
            or_(
                and_(LeaveRequest.team_lead_id == uid, LeaveRequest.team_lead_action_at.isnot(None)),
                and_(LeaveRequest.admin_id == uid, LeaveRequest.admin_action_at.isnot(None)),
            ),
        )
        .options(selectinload(LeaveRequest.leave_type), selectinload(LeaveRequest.employee))
        .order_by(LeaveRequest.updated_at.desc())
    )
    return [await _to_leave_out(session, req) for req in r.scalars().unique().all()]


async def _can_act_team_lead_stage(
    session: AsyncSession, actor: User, employee: User
) -> bool:
    if employee.role == UserRole.hr:
        return False
    if actor.role in (UserRole.hr, UserRole.hr_lead, UserRole.super_admin):
        return True
    if employee.team_id is None:
        return False
    team = await session.get(Team, employee.team_id)
    if team is not None and team.team_lead_id == actor.id:
        return True
    if actor.role == UserRole.team_lead and actor.team_id == employee.team_id:
        return True
    return False


def _can_act_hr_stage(actor: User) -> bool:
    return actor.role in (UserRole.hr, UserRole.hr_lead, UserRole.super_admin)


async def decide_leave_request(
    session: AsyncSession,
    actor: User,
    request_id: uuid.UUID,
    approve: bool,
    comment: str | None,
) -> LeaveRequestOut:
    if actor.company_id is None:
        raise HTTPException(status_code=403, detail="Platform admin cannot approve leave here")
    co = await _get_company(session, actor.company_id)
    req = await session.get(
        LeaveRequest,
        request_id,
        options=[selectinload(LeaveRequest.leave_type), selectinload(LeaveRequest.employee)],
    )
    if req is None or req.company_id != actor.company_id:
        raise HTTPException(status_code=404, detail="Leave request not found")
    employee = req.employee
    lt = req.leave_type
    if employee is None or lt is None:
        raise HTTPException(status_code=500, detail="Broken leave request reference")

    if req.status in (LeaveRequestStatus.approved, LeaveRequestStatus.rejected, LeaveRequestStatus.cancelled):
        raise HTTPException(status_code=400, detail="Request is already finalized")

    now = datetime.now(UTC)
    days = float(req.total_days)

    if req.status == LeaveRequestStatus.pending_hr_lead:
        if actor.role not in (UserRole.hr_lead, UserRole.super_admin):
            raise HTTPException(status_code=403, detail="HR Lead approval is required for HR staff leave")
        if employee.id == actor.id:
            raise HTTPException(status_code=403, detail="Another HR Lead must approve your leave request")
        if employee.role != UserRole.hr:
            raise HTTPException(status_code=400, detail="Invalid workflow state")
        if not approve:
            req.status = LeaveRequestStatus.rejected
            req.team_lead_id = actor.id
            req.team_lead_action_at = now
            req.team_lead_comment = comment
        else:
            req.team_lead_id = actor.id
            req.team_lead_action_at = now
            req.team_lead_comment = comment
            if co.require_admin_approval:
                req.status = LeaveRequestStatus.pending_admin
            else:
                req.status = LeaveRequestStatus.approved
                if lt.deducts_balance:
                    employee.leave_balance = float(employee.leave_balance) - days

    elif req.status == LeaveRequestStatus.pending_team_lead:
        if not co.require_team_lead_approval:
            raise HTTPException(status_code=400, detail="Invalid workflow state")
        if not await _can_act_team_lead_stage(session, actor, employee):
            raise HTTPException(status_code=403, detail="Cannot act on this request at this stage")
        if not approve:
            req.status = LeaveRequestStatus.rejected
            req.team_lead_id = actor.id
            req.team_lead_action_at = now
            req.team_lead_comment = comment
        else:
            req.team_lead_id = actor.id
            req.team_lead_action_at = now
            req.team_lead_comment = comment
            if co.require_admin_approval:
                req.status = LeaveRequestStatus.pending_admin
            else:
                req.status = LeaveRequestStatus.approved
                if lt.deducts_balance:
                    employee.leave_balance = float(employee.leave_balance) - days

    elif req.status == LeaveRequestStatus.pending_admin:
        if not co.require_admin_approval:
            raise HTTPException(status_code=400, detail="Invalid workflow state")
        if employee.id == actor.id:
            raise HTTPException(status_code=403, detail="You cannot approve your own leave request")
        if not _can_act_hr_stage(actor):
            raise HTTPException(status_code=403, detail="HR approval required")
        if not approve:
            req.status = LeaveRequestStatus.rejected
            req.admin_id = actor.id
            req.admin_action_at = now
            req.admin_comment = comment
        else:
            req.status = LeaveRequestStatus.approved
            req.admin_id = actor.id
            req.admin_action_at = now
            req.admin_comment = comment
            if lt.deducts_balance:
                employee.leave_balance = float(employee.leave_balance) - days
    else:
        raise HTTPException(status_code=400, detail="Invalid workflow state")

    await session.commit()
    await session.refresh(req)
    return await _to_leave_out(session, req)


async def list_holidays(session: AsyncSession, user: User) -> list[PublicHoliday]:
    cid = _require_company_id(user)
    r = await session.execute(
        select(PublicHoliday)
        .where(PublicHoliday.company_id == cid)
        .order_by(PublicHoliday.holiday_date)
    )
    return list(r.scalars().all())


async def create_holiday(session: AsyncSession, user: User, body: PublicHolidayCreate) -> PublicHolidayOut:
    cid = _require_company_id(user)
    h = PublicHoliday(
        company_id=cid,
        name=body.name,
        holiday_date=body.holiday_date,
        holiday_type=body.holiday_type,
    )
    session.add(h)
    await session.commit()
    await session.refresh(h)
    return PublicHolidayOut.model_validate(h)


async def delete_holiday(session: AsyncSession, user: User, holiday_id: uuid.UUID) -> None:
    cid = _require_company_id(user)
    h = await session.get(PublicHoliday, holiday_id)
    if h is None or h.company_id != cid:
        raise HTTPException(status_code=404, detail="Holiday not found")
    await session.delete(h)
    await session.commit()


async def calendar_view(
    session: AsyncSession,
    user: User,
    start: date,
    end: date,
    scope: str,
) -> CalendarResponse:
    cid = _require_company_id(user)
    if end < start:
        raise HTTPException(status_code=400, detail="Invalid range")

    hol_rows = await session.execute(
        select(PublicHoliday).where(
            and_(
                PublicHoliday.company_id == cid,
                PublicHoliday.holiday_date >= start,
                PublicHoliday.holiday_date <= end,
            )
        )
    )
    holidays = [PublicHolidayOut.model_validate(x) for x in hol_rows.scalars().all()]

    Emp = aliased(User)
    # Compare status as text so the query works even if the DB enum is behind migrations
    # (e.g. missing `pending_hr_lead`): native enum IN (...) would error at bind/parse time.
    _calendar_status_values = [
        LeaveRequestStatus.approved.value,
        LeaveRequestStatus.pending_hr_lead.value,
        LeaveRequestStatus.pending_team_lead.value,
        LeaveRequestStatus.pending_admin.value,
    ]
    overlap = and_(
        LeaveRequest.company_id == cid,
        LeaveRequest.start_date <= end,
        LeaveRequest.end_date >= start,
        cast(LeaveRequest.status, String).in_(_calendar_status_values),
    )

    q = (
        select(LeaveRequest)
        .where(overlap)
        .options(selectinload(LeaveRequest.leave_type), selectinload(LeaveRequest.employee))
    )

    if scope == "mine":
        q = q.where(LeaveRequest.employee_id == user.id)
    elif scope == "team":
        if user.team_id is None:
            return CalendarResponse(holidays=holidays, leaves=[])
        q = q.join(Emp, LeaveRequest.employee_id == Emp.id).where(Emp.team_id == user.team_id)
    elif scope == "company":
        pass
    else:
        raise HTTPException(status_code=400, detail="scope must be mine, team, or company")

    r = await session.execute(q)
    leaves: list[CalendarLeaveBlock] = []
    for req in r.scalars().unique().all():
        emp = req.employee
        lt = req.leave_type
        if scope == "company" and user.role == UserRole.employee:
            if req.status != LeaveRequestStatus.approved:
                continue
        leaves.append(
            CalendarLeaveBlock(
                id=req.id,
                employee_id=req.employee_id,
                employee_name=emp.full_name if emp else "",
                leave_type_name=lt.name,
                start_date=req.start_date,
                end_date=req.end_date,
                status=req.status,
                color=lt.color,
            )
        )

    return CalendarResponse(holidays=holidays, leaves=leaves)
