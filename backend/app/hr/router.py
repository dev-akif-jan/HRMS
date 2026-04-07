import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.deps import require_hr
from app.auth.schemas import UserPublic
from app.core.database import get_db
from app.hr.schemas import (
    AssignTeamBody,
    CompanyWorkflowOut,
    CreateEmployeeBody,
    CreateTeamBody,
    SetTeamLeadBody,
    UpdateLeaveBalanceBody,
    UpdateTeamBody,
)
from app.hr import service as hr_svc
from app.models.user import User
from app.users.schemas import TeamOut

router = APIRouter()


@router.get("/company-workflow", response_model=CompanyWorkflowOut)
async def hr_company_workflow(
    session: Annotated[AsyncSession, Depends(get_db)],
    hr: Annotated[User, Depends(require_hr)],
) -> CompanyWorkflowOut:
    co = await hr_svc.get_company_workflow(session, hr)
    return CompanyWorkflowOut(
        require_team_lead_approval=co.require_team_lead_approval,
        require_admin_approval=co.require_admin_approval,
    )


@router.get("/employees", response_model=list[UserPublic])
async def hr_list_employees(
    session: Annotated[AsyncSession, Depends(get_db)],
    hr: Annotated[User, Depends(require_hr)],
) -> list[UserPublic]:
    rows = await hr_svc.list_employees(session, hr)
    return [UserPublic.model_validate(u) for u in rows]


@router.post("/employees", response_model=UserPublic)
async def hr_create_employee(
    body: CreateEmployeeBody,
    session: Annotated[AsyncSession, Depends(get_db)],
    hr: Annotated[User, Depends(require_hr)],
) -> UserPublic:
    u = await hr_svc.create_employee(session, hr, body)
    return UserPublic.model_validate(u)


@router.patch("/employees/{user_id}/leave-balance", response_model=UserPublic)
async def hr_set_leave_balance(
    user_id: uuid.UUID,
    body: UpdateLeaveBalanceBody,
    session: Annotated[AsyncSession, Depends(get_db)],
    hr: Annotated[User, Depends(require_hr)],
) -> UserPublic:
    u = await hr_svc.update_leave_balance(session, hr, user_id, body)
    return UserPublic.model_validate(u)


@router.patch("/employees/{user_id}/team", response_model=UserPublic)
async def hr_assign_team(
    user_id: uuid.UUID,
    body: AssignTeamBody,
    session: Annotated[AsyncSession, Depends(get_db)],
    hr: Annotated[User, Depends(require_hr)],
) -> UserPublic:
    u = await hr_svc.assign_team(session, hr, user_id, body)
    return UserPublic.model_validate(u)


@router.post("/teams", response_model=TeamOut)
async def hr_create_team(
    body: CreateTeamBody,
    session: Annotated[AsyncSession, Depends(get_db)],
    hr: Annotated[User, Depends(require_hr)],
) -> TeamOut:
    t = await hr_svc.create_team(session, hr, body)
    return TeamOut.model_validate(t)


@router.patch("/teams/{team_id}/lead", response_model=TeamOut)
async def hr_set_team_lead(
    team_id: uuid.UUID,
    body: SetTeamLeadBody,
    session: Annotated[AsyncSession, Depends(get_db)],
    hr: Annotated[User, Depends(require_hr)],
) -> TeamOut:
    t = await hr_svc.set_team_lead(session, hr, team_id, body)
    return TeamOut.model_validate(t)


@router.patch("/teams/{team_id}", response_model=TeamOut)
async def hr_update_team(
    team_id: uuid.UUID,
    body: UpdateTeamBody,
    session: Annotated[AsyncSession, Depends(get_db)],
    hr: Annotated[User, Depends(require_hr)],
) -> TeamOut:
    t = await hr_svc.update_team(session, hr, team_id, body)
    return TeamOut.model_validate(t)
