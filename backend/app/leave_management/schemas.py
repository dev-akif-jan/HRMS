import uuid
from datetime import date, datetime

from pydantic import BaseModel, Field

from app.models.enums import HolidayType, LeaveRequestStatus


class LeaveTypeOut(BaseModel):
    id: uuid.UUID
    name: str
    code: str
    color: str | None
    is_paid: bool
    deducts_balance: bool

    model_config = {"from_attributes": True}


class LeaveRequestCreate(BaseModel):
    leave_type_id: uuid.UUID
    start_date: date
    end_date: date
    reason: str | None = None
    is_half_day: bool = Field(
        default=False,
        description="Same-day only: false = 1 day, true = 0.5 day. Ignored when the range spans multiple days.",
    )


class LeaveRequestOut(BaseModel):
    id: uuid.UUID
    employee_id: uuid.UUID
    leave_type_id: uuid.UUID
    leave_type_name: str
    start_date: date
    end_date: date
    total_days: float
    reason: str | None
    status: LeaveRequestStatus
    team_lead_id: uuid.UUID | None = None
    team_lead_action_at: datetime | None
    team_lead_comment: str | None
    admin_id: uuid.UUID | None = None
    admin_action_at: datetime | None
    admin_comment: str | None
    created_at: datetime
    employee_name: str | None = None

    model_config = {"from_attributes": True}


class LeaveDecision(BaseModel):
    approve: bool
    comment: str | None = None


class PublicHolidayOut(BaseModel):
    id: uuid.UUID
    name: str
    holiday_date: date
    holiday_type: HolidayType

    model_config = {"from_attributes": True}


class PublicHolidayCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    holiday_date: date
    holiday_type: HolidayType = HolidayType.national


class CalendarLeaveBlock(BaseModel):
    id: uuid.UUID
    employee_id: uuid.UUID
    employee_name: str
    leave_type_name: str
    start_date: date
    end_date: date
    status: LeaveRequestStatus
    color: str | None


class CalendarResponse(BaseModel):
    holidays: list[PublicHolidayOut]
    leaves: list[CalendarLeaveBlock]
