from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.deps import require_company_member
from app.core.database import get_db
from app.models.user import User
from app.users.schemas import TeamOut, UserListItem
from app.users.service import list_teams, list_users

router = APIRouter()


@router.get("/teams", response_model=list[TeamOut])
async def get_teams(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_company_member)],
) -> list[TeamOut]:
    assert user.company_id is not None
    teams = await list_teams(session, user.company_id)
    return [TeamOut.model_validate(t) for t in teams]


@router.get("/directory", response_model=list[UserListItem])
async def get_directory(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_company_member)],
) -> list[UserListItem]:
    assert user.company_id is not None
    users = await list_users(session, user.company_id)
    return [UserListItem.model_validate(u) for u in users]
