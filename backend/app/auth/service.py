import uuid
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.schemas import TokenResponse, UserPublic
from app.core.config import settings
from app.core.security import (
    create_access_token,
    generate_refresh_token_value,
    hash_refresh_token,
    verify_password,
)
from app.models.enums import UserStatus
from app.models.refresh_token import RefreshToken
from app.models.user import User


def _user_public(u: User) -> UserPublic:
    return UserPublic.model_validate(u)


async def login(session: AsyncSession, email: str, password: str) -> TokenResponse:
    result = await session.execute(select(User).where(User.email == email.lower().strip()))
    user = result.scalar_one_or_none()
    if user is None or not verify_password(password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if user.status != UserStatus.active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is not active")

    access = create_access_token(
        str(user.id),
        extra={
            "role": user.role.value,
            "company_id": str(user.company_id) if user.company_id else None,
        },
    )
    plain_refresh = generate_refresh_token_value()
    expires = datetime.now(UTC) + timedelta(days=settings.refresh_token_expire_days)
    rt = RefreshToken(
        user_id=user.id,
        token_hash=hash_refresh_token(plain_refresh),
        expires_at=expires,
    )
    session.add(rt)
    user.last_login_at = datetime.now(UTC)
    await session.commit()
    await session.refresh(user)

    return TokenResponse(
        access_token=access,
        refresh_token=plain_refresh,
        expires_in=settings.access_token_expire_minutes * 60,
        user=_user_public(user),
    )


async def refresh_tokens(session: AsyncSession, refresh_token: str) -> TokenResponse:
    th = hash_refresh_token(refresh_token)
    result = await session.execute(
        select(RefreshToken).where(
            RefreshToken.token_hash == th,
            RefreshToken.revoked_at.is_(None),
        )
    )
    row = result.scalar_one_or_none()
    if row is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")
    if row.expires_at < datetime.now(UTC):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token expired")

    user = await session.get(User, row.user_id)
    if user is None or user.status != UserStatus.active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User inactive")

    row.revoked_at = datetime.now(UTC)
    plain_refresh = generate_refresh_token_value()
    new_rt = RefreshToken(
        user_id=user.id,
        token_hash=hash_refresh_token(plain_refresh),
        expires_at=datetime.now(UTC) + timedelta(days=settings.refresh_token_expire_days),
    )
    session.add(new_rt)

    access = create_access_token(
        str(user.id),
        extra={
            "role": user.role.value,
            "company_id": str(user.company_id) if user.company_id else None,
        },
    )
    await session.commit()
    await session.refresh(user)

    return TokenResponse(
        access_token=access,
        refresh_token=plain_refresh,
        expires_in=settings.access_token_expire_minutes * 60,
        user=_user_public(user),
    )


async def logout(session: AsyncSession, refresh_token: str | None) -> None:
    if not refresh_token:
        return
    th = hash_refresh_token(refresh_token)
    await session.execute(delete(RefreshToken).where(RefreshToken.token_hash == th))
    await session.commit()
