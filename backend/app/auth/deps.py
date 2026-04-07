import uuid
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import decode_token
from app.models.enums import UserRole, UserStatus
from app.models.user import User

_bearer = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> User:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        payload = decode_token(credentials.credentials)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        ) from None
    if payload.get("typ") != "access":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")
    try:
        uid = uuid.UUID(str(payload.get("sub")))
    except (TypeError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid subject")
    user = await session.get(User, uid)
    if user is None or user.status != UserStatus.active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive")
    return user


async def require_platform_admin(user: Annotated[User, Depends(get_current_user)]) -> User:
    if user.role != UserRole.platform_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Platform admin access required")
    return user


async def require_hr(user: Annotated[User, Depends(get_current_user)]) -> User:
    """HR, HR Lead, or super admin: people, teams, holidays, company workflow settings."""
    if user.role not in (UserRole.hr, UserRole.hr_lead, UserRole.super_admin) or user.company_id is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="HR access required")
    return user


async def require_inventory_manager(user: Annotated[User, Depends(get_current_user)]) -> User:
    """Inventory admin only (catalog, assignments, fulfill tickets, barcodes)."""
    if user.company_id is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Company account required")
    if user.role not in (UserRole.inventory_admin, UserRole.super_admin):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inventory admin access required",
        )
    return user


async def require_hr_or_team_lead(user: Annotated[User, Depends(get_current_user)]) -> User:
    if user.role not in (UserRole.hr, UserRole.hr_lead, UserRole.super_admin, UserRole.team_lead) or user.company_id is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Manager access required")
    return user


async def require_company_member(user: Annotated[User, Depends(get_current_user)]) -> User:
    """Blocks platform admins from company-scoped app routes."""
    if user.role == UserRole.platform_admin:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Use the platform console for company management",
        )
    if user.company_id is None:
        raise HTTPException(status_code=400, detail="User is not assigned to a company")
    return user
