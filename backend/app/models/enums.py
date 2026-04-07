import enum


class UserRole(str, enum.Enum):
    """platform_admin: manage companies (no company_id). Others: company-scoped."""

    platform_admin = "platform_admin"
    super_admin = "super_admin"  # company: full HR + inventory admin
    hr = "hr"
    hr_lead = "hr_lead"
    inventory_admin = "inventory_admin"
    team_lead = "team_lead"
    employee = "employee"


class UserStatus(str, enum.Enum):
    invited = "invited"
    active = "active"
    suspended = "suspended"


class InvitationStatus(str, enum.Enum):
    pending = "pending"
    accepted = "accepted"
    expired = "expired"
    revoked = "revoked"


class LeaveRequestStatus(str, enum.Enum):
    pending_hr_lead = "pending_hr_lead"  # HR staff leave: approved by hr_lead first
    pending_team_lead = "pending_team_lead"
    pending_admin = "pending_admin"  # final approval queue (HR / policy)
    approved = "approved"
    rejected = "rejected"
    cancelled = "cancelled"


class HolidayType(str, enum.Enum):
    national = "national"
    regional = "regional"
    company = "company"


class InventoryAssignmentStatus(str, enum.Enum):
    pending = "pending"
    accepted = "accepted"
    rejected = "rejected"


class InventoryTicketStatus(str, enum.Enum):
    pending = "pending"
    fulfilled = "fulfilled"
    rejected = "rejected"
