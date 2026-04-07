"""Import all models for Alembic `target_metadata`."""

from app.models.company import Company
from app.models.holiday import PublicHoliday
from app.models.inventory import InventoryAssignment, InventoryItem, InventoryTicket
from app.models.invitation import Invitation
from app.models.leave import LeaveRequest, LeaveType
from app.models.refresh_token import RefreshToken
from app.models.team import Team
from app.models.user import User

__all__ = [
    "Company",
    "Team",
    "User",
    "Invitation",
    "RefreshToken",
    "LeaveType",
    "LeaveRequest",
    "PublicHoliday",
    "InventoryItem",
    "InventoryAssignment",
    "InventoryTicket",
]
