from typing import Annotated

from fastapi import APIRouter, Body, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.deps import get_current_user
from app.auth.schemas import LoginRequest, LogoutRequest, MessageResponse, RefreshRequest, TokenResponse, UserPublic
from app.auth.service import login, logout, refresh_tokens
from app.core.database import get_db
from app.models.user import User

router = APIRouter()


@router.post("/login", response_model=TokenResponse)
async def auth_login(
    body: LoginRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
) -> TokenResponse:
    return await login(session, body.email, body.password)


@router.post("/refresh", response_model=TokenResponse)
async def auth_refresh(
    body: RefreshRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
) -> TokenResponse:
    return await refresh_tokens(session, body.refresh_token)


@router.post("/logout", response_model=MessageResponse)
async def auth_logout(
    session: Annotated[AsyncSession, Depends(get_db)],
    body: LogoutRequest | None = Body(default=None),
) -> MessageResponse:
    token = body.refresh_token if body is not None else None
    await logout(session, token)
    return MessageResponse(message="ok")


@router.get("/me", response_model=UserPublic)
async def auth_me(user: Annotated[User, Depends(get_current_user)]) -> UserPublic:
    return UserPublic.model_validate(user)
