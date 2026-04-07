import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.team import Team
from app.models.user import User


async def list_teams(session: AsyncSession, company_id: uuid.UUID) -> list[Team]:
    result = await session.execute(
        select(Team).where(Team.company_id == company_id).order_by(Team.name)
    )
    return list(result.scalars().all())


async def list_users(session: AsyncSession, company_id: uuid.UUID) -> list[User]:
    result = await session.execute(
        select(User).where(User.company_id == company_id).order_by(User.full_name)
    )
    return list(result.scalars().all())
