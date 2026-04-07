import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.deps import require_platform_admin
from app.core.database import get_db
from app.models.user import User
from app.platform.schemas import CompanyCreate, CompanyOut, CompanyUpdate
from app.platform import service as platform_svc

router = APIRouter()


@router.get("/companies", response_model=list[CompanyOut])
async def list_companies(
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_platform_admin)],
) -> list[CompanyOut]:
    rows = await platform_svc.list_companies(session)
    return [CompanyOut.model_validate(x) for x in rows]


@router.post("/companies", response_model=CompanyOut)
async def create_company(
    body: CompanyCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_platform_admin)],
) -> CompanyOut:
    co = await platform_svc.create_company(session, body)
    return CompanyOut.model_validate(co)


@router.patch("/companies/{company_id}", response_model=CompanyOut)
async def patch_company(
    company_id: uuid.UUID,
    body: CompanyUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_platform_admin)],
) -> CompanyOut:
    co = await platform_svc.update_company(session, company_id, body)
    return CompanyOut.model_validate(co)
