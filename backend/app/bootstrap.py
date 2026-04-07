"""Seed default company, team, super_admin user, and leave types when the database is empty."""

import asyncio
import logging

from sqlalchemy import func, select

from app.core.config import settings
from app.core.constants import DEFAULT_COMPANY_ID
from app.core.database import AsyncSessionLocal
from app.core.security import hash_password
from app.hr.service import seed_leave_types_if_empty
from app.models.company import Company
from app.models.enums import UserRole, UserStatus
from app.models.team import Team
from app.models.user import User

logger = logging.getLogger(__name__)


async def run_bootstrap() -> None:
    async with AsyncSessionLocal() as session:
        n = await session.scalar(select(func.count()).select_from(User))
        if n and n > 0:
            logger.info("Bootstrap skipped: users already exist")
            return

        co = Company(
            id=DEFAULT_COMPANY_ID,
            name="Codeexpedition",
            slug="codeexpedition",
            require_team_lead_approval=True,
            require_admin_approval=True,
        )
        session.add(co)
        await session.flush()

        team = Team(
            company_id=co.id,
            name="General",
            description="Default team",
        )
        session.add(team)
        await session.flush()

        email = settings.bootstrap_admin_email.lower().strip()
        user = User(
            company_id=co.id,
            email=email,
            password_hash=hash_password(settings.bootstrap_admin_password),
            full_name=settings.bootstrap_admin_name,
            role=UserRole.super_admin,
            status=UserStatus.active,
            team_id=team.id,
            leave_balance=25,
        )
        session.add(user)
        await session.flush()

        team.team_lead_id = user.id

        await session.commit()
        await seed_leave_types_if_empty(session, co.id)
        logger.info(
            "Bootstrap complete: super_admin %s in company %s / team General",
            email,
            co.slug,
        )


def main() -> None:
    logging.basicConfig(level=logging.INFO)
    asyncio.run(run_bootstrap())


if __name__ == "__main__":
    main()
