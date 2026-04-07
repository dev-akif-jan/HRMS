import uuid
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.deps import require_company_member, require_hr
from app.core.database import get_db
from app.leave_management.schemas import (
    CalendarResponse,
    LeaveDecision,
    LeaveRequestCreate,
    LeaveRequestOut,
    LeaveTypeOut,
    PublicHolidayCreate,
    PublicHolidayOut,
)
from app.leave_management import service as leave_svc
from app.models.user import User

router = APIRouter()


@router.get("/types", response_model=list[LeaveTypeOut])
async def get_leave_types(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_company_member)],
) -> list[LeaveTypeOut]:
    types = await leave_svc.list_leave_types(session, user)
    return [LeaveTypeOut.model_validate(x) for x in types]


@router.get("/requests/mine", response_model=list[LeaveRequestOut])
async def my_leave_requests(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_company_member)],
) -> list[LeaveRequestOut]:
    return await leave_svc.list_my_requests(session, user)


@router.post("/requests", response_model=LeaveRequestOut)
async def create_leave_request(
    body: LeaveRequestCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_company_member)],
) -> LeaveRequestOut:
    return await leave_svc.create_leave_request(session, user, body)


@router.get("/pending", response_model=list[LeaveRequestOut])
async def pending_approvals(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_company_member)],
) -> list[LeaveRequestOut]:
    return await leave_svc.list_pending_for_manager(session, user)


@router.get("/approvals/history", response_model=list[LeaveRequestOut])
async def my_approval_history(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_company_member)],
) -> list[LeaveRequestOut]:
    return await leave_svc.list_my_approval_history(session, user)


@router.post("/requests/{request_id}/decision", response_model=LeaveRequestOut)
async def decide_request(
    request_id: str,
    body: LeaveDecision,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_company_member)],
) -> LeaveRequestOut:
    return await leave_svc.decide_leave_request(
        session,
        user,
        uuid.UUID(request_id),
        body.approve,
        body.comment,
    )


@router.get("/calendar", response_model=CalendarResponse)
async def get_calendar(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_company_member)],
    start: Annotated[date, Query(description="Range start (inclusive)")],
    end: Annotated[date, Query(description="Range end (inclusive)")],
    scope: Annotated[str, Query(description="mine | team | company")] = "company",
) -> CalendarResponse:
    return await leave_svc.calendar_view(session, user, start, end, scope)


@router.get("/holidays", response_model=list[PublicHolidayOut])
async def get_holidays(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_company_member)],
) -> list[PublicHolidayOut]:
    rows = await leave_svc.list_holidays(session, user)
    return [PublicHolidayOut.model_validate(h) for h in rows]


@router.post("/holidays", response_model=PublicHolidayOut)
async def post_holiday(
    body: PublicHolidayCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_hr)],
) -> PublicHolidayOut:
    return await leave_svc.create_holiday(session, user, body)


@router.delete("/holidays/{holiday_id}")
async def remove_holiday(
    holiday_id: str,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_hr)],
) -> dict[str, str]:
    await leave_svc.delete_holiday(session, user, uuid.UUID(holiday_id))
    return {"status": "deleted"}
