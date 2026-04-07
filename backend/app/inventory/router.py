import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.deps import require_company_member, require_inventory_manager
from app.core.database import get_db
from app.inventory.schemas import (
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
from app.inventory import service as inv_svc
from app.models.user import User

router = APIRouter()


@router.get("/items", response_model=list[InventoryItemOut])
async def get_items(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_company_member)],
) -> list[InventoryItemOut]:
    return await inv_svc.list_items(session, user)


@router.post("/items", response_model=InventoryItemOut)
async def post_item(
    body: InventoryItemCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_inventory_manager)],
) -> InventoryItemOut:
    return await inv_svc.create_item(session, user, body)


@router.patch("/items/{item_id}", response_model=InventoryItemOut)
async def patch_item(
    item_id: uuid.UUID,
    body: InventoryItemUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_inventory_manager)],
) -> InventoryItemOut:
    return await inv_svc.update_item(session, user, item_id, body)


@router.delete("/items/{item_id}")
async def remove_item(
    item_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_inventory_manager)],
) -> dict[str, str]:
    await inv_svc.delete_item(session, user, item_id)
    return {"status": "deleted"}


@router.get("/items/{item_id}/barcode.svg")
async def get_item_barcode_svg(
    item_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_company_member)],
) -> Response:
    svg = await inv_svc.get_item_barcode_svg(session, user, item_id)
    return Response(content=svg, media_type="image/svg+xml")


@router.post("/items/{item_id}/barcode/regenerate", response_model=InventoryItemOut)
async def post_regenerate_barcode(
    item_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_inventory_manager)],
) -> InventoryItemOut:
    return await inv_svc.regenerate_item_barcode(session, user, item_id)


@router.post("/items/{item_id}/assignments", response_model=InventoryAssignmentOut)
async def post_assignment(
    item_id: uuid.UUID,
    body: CreateAssignmentBody,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_inventory_manager)],
) -> InventoryAssignmentOut:
    return await inv_svc.create_assignment(session, user, item_id, body)


@router.delete("/assignments/{assignment_id}")
async def remove_assignment(
    assignment_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_inventory_manager)],
) -> dict[str, str]:
    await inv_svc.delete_assignment(session, user, assignment_id)
    return {"status": "deleted"}


@router.get("/assignments/mine", response_model=list[InventoryAssignmentOut])
async def get_my_assignments(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_company_member)],
) -> list[InventoryAssignmentOut]:
    return await inv_svc.list_assignments_mine(session, user)


@router.get("/assignments", response_model=list[InventoryAssignmentOut])
async def get_all_assignments(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_inventory_manager)],
) -> list[InventoryAssignmentOut]:
    return await inv_svc.list_assignments_hr(session, user)


@router.post("/assignments/{assignment_id}/decision", response_model=InventoryAssignmentOut)
async def post_assignment_decision(
    assignment_id: uuid.UUID,
    body: AssignmentDecisionBody,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_company_member)],
) -> InventoryAssignmentOut:
    return await inv_svc.respond_assignment(session, user, assignment_id, body)


@router.post("/tickets", response_model=InventoryTicketOut)
async def post_ticket(
    body: InventoryTicketCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_company_member)],
) -> InventoryTicketOut:
    return await inv_svc.create_ticket(session, user, body)


@router.get("/tickets/mine", response_model=list[InventoryTicketOut])
async def get_my_tickets(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_company_member)],
) -> list[InventoryTicketOut]:
    return await inv_svc.list_tickets_mine(session, user)


@router.get("/tickets", response_model=list[InventoryTicketOut])
async def get_all_tickets(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_inventory_manager)],
) -> list[InventoryTicketOut]:
    return await inv_svc.list_tickets_manager(session, user)


@router.patch("/tickets/{ticket_id}", response_model=InventoryTicketOut)
async def patch_ticket(
    ticket_id: uuid.UUID,
    body: InventoryTicketUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_inventory_manager)],
) -> InventoryTicketOut:
    return await inv_svc.update_ticket(session, user, ticket_id, body)
