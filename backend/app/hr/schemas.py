import uuid

from pydantic import BaseModel, EmailStr, Field

from app.models.enums import UserRole


class CreateEmployeeBody(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    full_name: str = Field(min_length=1, max_length=255)
    role: UserRole = UserRole.employee
    team_id: uuid.UUID | None = None
    leave_balance: float = 25.0


class UpdateLeaveBalanceBody(BaseModel):
    leave_balance: float = Field(ge=0)


class AssignTeamBody(BaseModel):
    team_id: uuid.UUID | None = None


class CreateTeamBody(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    description: str | None = None


class UpdateTeamBody(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=255)
    description: str | None = None


class SetTeamLeadBody(BaseModel):
    """User who approves leave at the team stage for this team (before HR, if enabled)."""

    team_lead_id: uuid.UUID | None = None


class CompanyWorkflowOut(BaseModel):
    require_team_lead_approval: bool
    require_admin_approval: bool
