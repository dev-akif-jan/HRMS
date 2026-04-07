import re
import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.hr.service import seed_leave_types_if_empty
from app.models.company import Company
from app.platform.schemas import CompanyCreate, CompanyUpdate


def _slugify(name: str) -> str:
    s = name.lower().strip()
    s = re.sub(r"[^a-z0-9]+", "-", s)
    return s.strip("-") or "company"


async def list_companies(session: AsyncSession) -> list[Company]:
    r = await session.execute(select(Company).order_by(Company.name))
    return list(r.scalars().all())


async def create_company(session: AsyncSession, body: CompanyCreate) -> Company:
    existing = await session.scalar(select(Company).where(Company.slug == body.slug))
    if existing:
        raise HTTPException(status_code=400, detail="Slug already in use")
    co = Company(
        name=body.name.strip(),
        slug=body.slug.strip().lower(),
        require_team_lead_approval=body.require_team_lead_approval,
        require_admin_approval=body.require_admin_approval,
    )
    session.add(co)
    await session.commit()
    await session.refresh(co)
    await seed_leave_types_if_empty(session, co.id)
    return co


async def get_company(session: AsyncSession, company_id: uuid.UUID) -> Company | None:
    return await session.get(Company, company_id)


async def update_company(
    session: AsyncSession, company_id: uuid.UUID, body: CompanyUpdate
) -> Company:
    co = await session.get(Company, company_id)
    if co is None:
        raise HTTPException(status_code=404, detail="Company not found")
    if body.name is not None:
        co.name = body.name.strip()
    if body.require_team_lead_approval is not None:
        co.require_team_lead_approval = body.require_team_lead_approval
    if body.require_admin_approval is not None:
        co.require_admin_approval = body.require_admin_approval
    await session.commit()
    await session.refresh(co)
    return co
