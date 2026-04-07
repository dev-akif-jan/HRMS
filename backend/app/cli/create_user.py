"""Create a user for login (active status, bcrypt password).

Usage (from `backend/` with venv activated):

  python -m app.cli.create_user \\
    --email you@company.com \\
    --password 'YourSecurePassword' \\
    --full-name "Your Name" \\
    --role employee \\
    --company codeexpedition

  # Platform admin (no company; manages tenants via /api/v1/platform)
  python -m app.cli.create_user --email admin@platform.local --password x --full-name "Admin" \\
    --role platform_admin

  # Optional: assign to team by name within that company
  python -m app.cli.create_user ... --company codeexpedition --team "General"
"""

from __future__ import annotations

import argparse
import asyncio
import logging
import sys
import uuid

from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.core.security import hash_password
from app.models.company import Company
from app.models.enums import UserRole, UserStatus
from app.models.team import Team
from app.models.user import User

logger = logging.getLogger(__name__)


def _parse_role(s: str) -> UserRole:
    try:
        return UserRole(s)
    except ValueError:
        choices = ", ".join(r.value for r in UserRole)
        print(f"Invalid role {s!r}. Use one of: {choices}", file=sys.stderr)
        sys.exit(1)


async def _run(args: argparse.Namespace) -> int:
    email = args.email.lower().strip()
    role = _parse_role(args.role)

    async with AsyncSessionLocal() as session:
        existing = await session.scalar(select(User).where(User.email == email))
        if existing is not None:
            print(f"User already exists: {email}", file=sys.stderr)
            return 1

        company_id: uuid.UUID | None = None
        if role == UserRole.platform_admin:
            if args.company:
                print("--company is not used for platform_admin", file=sys.stderr)
        else:
            if not args.company:
                print(
                    "Non-platform roles require --company SLUG (e.g. codeexpedition).",
                    file=sys.stderr,
                )
                return 1
            co = await session.scalar(select(Company).where(Company.slug == args.company.strip().lower()))
            if co is None:
                print(f"Company not found for slug: {args.company!r}", file=sys.stderr)
                return 1
            company_id = co.id

        team_id = None
        if company_id is not None:
            if args.team:
                team = await session.scalar(
                    select(Team).where(Team.company_id == company_id, Team.name == args.team)
                )
                if team is None:
                    print(
                        f'Team not found: {args.team!r} in this company. Create it first or omit --team.',
                        file=sys.stderr,
                    )
                    return 1
                team_id = team.id
            else:
                team = await session.scalar(
                    select(Team).where(Team.company_id == company_id, Team.name == "General")
                )
                if team is None:
                    team = await session.scalar(
                        select(Team).where(Team.company_id == company_id).order_by(Team.name).limit(1)
                    )
                if team is not None:
                    team_id = team.id

        user = User(
            company_id=company_id,
            email=email,
            password_hash=hash_password(args.password),
            full_name=args.full_name.strip(),
            role=role,
            status=UserStatus.active,
            team_id=team_id,
            leave_balance=args.leave_balance,
        )
        session.add(user)
        await session.commit()

    print(f"Created user {email!r} ({role.value}, active). You can sign in at the app login.")
    return 0


def main() -> None:
    logging.basicConfig(level=logging.INFO)
    p = argparse.ArgumentParser(description="Create a login user")
    p.add_argument("--email", required=True, help="Unique email (login)")
    p.add_argument("--password", required=True, help="Password")
    p.add_argument("--full-name", required=True, dest="full_name", help='Display name, e.g. "Jane Doe"')
    p.add_argument(
        "--role",
        default="employee",
        choices=[r.value for r in UserRole],
        help="platform_admin | super_admin | hr | hr_lead | inventory_admin | team_lead | employee (default: employee)",
    )
    p.add_argument(
        "--company",
        default=None,
        help="Company slug (required for hr, team_lead, employee).",
    )
    p.add_argument(
        "--team",
        default=None,
        help='Team name to assign within the company (optional). Defaults to "General" if it exists.',
    )
    p.add_argument(
        "--leave-balance",
        type=float,
        default=25.0,
        dest="leave_balance",
        help="Starting leave balance in days (default: 25)",
    )
    ns = p.parse_args()
    code = asyncio.run(_run(ns))
    sys.exit(code)


if __name__ == "__main__":
    main()
