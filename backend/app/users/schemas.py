import uuid

from pydantic import BaseModel

from app.models.enums import UserRole, UserStatus


class TeamOut(BaseModel):
    id: uuid.UUID
    name: str
    description: str | None
    team_lead_id: uuid.UUID | None

    model_config = {"from_attributes": True}


class UserListItem(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    role: UserRole
    status: UserStatus
    team_id: uuid.UUID | None
    leave_balance: float

    model_config = {"from_attributes": True}
