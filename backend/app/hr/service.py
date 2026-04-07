import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_password
from app.hr.schemas import (
    AssignTeamBody,
    CreateEmployeeBody,
    CreateTeamBody,
    SetTeamLeadBody,
    UpdateLeaveBalanceBody,
    UpdateTeamBody,
)
from app.models.company import Company
from app.models.leave import LeaveType
from app.models.enums import UserRole, UserStatus
from app.models.team import Team
from app.models.user import User


def _allowed_roles_for_hr() -> set[UserRole]:
    return {
        UserRole.employee,
        UserRole.team_lead,
        UserRole.hr,
        UserRole.hr_lead,
        UserRole.inventory_admin,
        UserRole.super_admin,
    }


async def list_employees(session: AsyncSession, hr: User) -> list[User]:
    cid = hr.company_id
    if cid is None:
        return []
    r = await session.execute(
        select(User).where(User.company_id == cid).order_by(User.full_name)
    )
    return list(r.scalars().all())


async def create_employee(session: AsyncSession, hr: User, body: CreateEmployeeBody) -> User:
    cid = hr.company_id
    if cid is None:
        raise HTTPException(status_code=400, detail="HR must belong to a company")
    if body.role not in _allowed_roles_for_hr():
        raise HTTPException(status_code=400, detail="Cannot create user with this role")

    email = body.email.lower().strip()
    dup = await session.scalar(select(User).where(User.email == email))
    if dup:
        raise HTTPException(status_code=400, detail="Email already registered")

    team_id = body.team_id
    if team_id is not None:
        t = await session.get(Team, team_id)
        if t is None or t.company_id != cid:
            raise HTTPException(status_code=400, detail="Invalid team")

    u = User(
        company_id=cid,
        email=email,
        password_hash=hash_password(body.password),
        full_name=body.full_name.strip(),
        role=body.role,
        status=UserStatus.active,
        team_id=team_id,
        leave_balance=body.leave_balance,
    )
    session.add(u)
    await session.commit()
    await session.refresh(u)
    return u


async def update_leave_balance(
    session: AsyncSession, hr: User, user_id: uuid.UUID, body: UpdateLeaveBalanceBody
) -> User:
    cid = hr.company_id
    u = await session.get(User, user_id)
    if u is None or u.company_id != cid:
        raise HTTPException(status_code=404, detail="User not found")
    u.leave_balance = body.leave_balance
    await session.commit()
    await session.refresh(u)
    return u


async def assign_team(
    session: AsyncSession, hr: User, user_id: uuid.UUID, body: AssignTeamBody
) -> User:
    cid = hr.company_id
    u = await session.get(User, user_id)
    if u is None or u.company_id != cid:
        raise HTTPException(status_code=404, detail="User not found")
    if body.team_id is not None:
        t = await session.get(Team, body.team_id)
        if t is None or t.company_id != cid:
            raise HTTPException(status_code=400, detail="Invalid team")
    u.team_id = body.team_id
    await session.commit()
    await session.refresh(u)
    return u


async def get_company_workflow(session: AsyncSession, hr: User) -> Company:
    if hr.company_id is None:
        raise HTTPException(status_code=400, detail="HR must belong to a company")
    co = await session.get(Company, hr.company_id)
    if co is None:
        raise HTTPException(status_code=500, detail="Company not found")
    return co


async def set_team_lead(
    session: AsyncSession, hr: User, team_id: uuid.UUID, body: SetTeamLeadBody
) -> Team:
    cid = hr.company_id
    if cid is None:
        raise HTTPException(status_code=400, detail="HR must belong to a company")
    team = await session.get(Team, team_id)
    if team is None or team.company_id != cid:
        raise HTTPException(status_code=404, detail="Team not found")
    if body.team_lead_id is None:
        team.team_lead_id = None
    else:
        lead = await session.get(User, body.team_lead_id)
        if lead is None or lead.company_id != cid:
            raise HTTPException(status_code=400, detail="Invalid user for team lead")
        team.team_lead_id = body.team_lead_id
        lead.team_id = team.id
    await session.commit()
    await session.refresh(team)
    return team


async def create_team(session: AsyncSession, hr: User, body: CreateTeamBody) -> Team:
    cid = hr.company_id
    if cid is None:
        raise HTTPException(status_code=400, detail="HR must belong to a company")
    t = Team(
        company_id=cid,
        name=body.name.strip(),
        description=body.description,
    )
    session.add(t)
    await session.commit()
    await session.refresh(t)
    return t


async def update_team(
    session: AsyncSession, hr: User, team_id: uuid.UUID, body: UpdateTeamBody
) -> Team:
    cid = hr.company_id
    if cid is None:
        raise HTTPException(status_code=400, detail="HR must belong to a company")
    team = await session.get(Team, team_id)
    if team is None or team.company_id != cid:
        raise HTTPException(status_code=404, detail="Team not found")
    if body.name is not None:
        team.name = body.name.strip()
    if body.description is not None:
        team.description = body.description
    await session.commit()
    await session.refresh(team)
    return team


async def seed_leave_types_if_empty(session: AsyncSession, company_id: uuid.UUID) -> None:
    from sqlalchemy import func

    c = await session.scalar(
        select(func.count()).select_from(LeaveType).where(LeaveType.company_id == company_id)
    )
    if c and c > 0:
        return
    for name, code, color, is_paid, deducts in (
        ("Annual leave", "annual", "#3b82f6", True, True),
        ("Sick leave", "sick", "#ef4444", True, True),
        ("Unpaid", "unpaid", "#64748b", False, False),
    ):
        session.add(
            LeaveType(
                company_id=company_id,
                name=name,
                code=code,
                color=color,
                is_paid=is_paid,
                deducts_balance=deducts,
            )
        )
    await session.commit()
