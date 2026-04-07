import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class CompanyOut(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    require_team_lead_approval: bool
    require_admin_approval: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class CompanyCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    slug: str = Field(min_length=1, max_length=64, pattern=r"^[a-z0-9-]+$")
    require_team_lead_approval: bool = True
    require_admin_approval: bool = True


class CompanyUpdate(BaseModel):
    name: str | None = None
    require_team_lead_approval: bool | None = None
    require_admin_approval: bool | None = None
