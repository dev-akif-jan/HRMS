from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.holiday import PublicHoliday
    from app.models.inventory import InventoryItem, InventoryTicket
    from app.models.leave import LeaveType
    from app.models.team import Team
    from app.models.user import User


class Company(Base):
    """Tenant: workflow flags + branding. Platform admins create companies; HR operates inside one."""

    __tablename__ = "companies"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)

    require_team_lead_approval: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    require_admin_approval: Mapped[bool] = mapped_column(
        Boolean, default=True, nullable=False
    )  # "final" approval (HR when enabled)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    users: Mapped[list[User]] = relationship(
        "User",
        back_populates="company",
        foreign_keys="User.company_id",
    )
    teams: Mapped[list[Team]] = relationship(back_populates="company", cascade="all, delete-orphan")
    leave_types: Mapped[list[LeaveType]] = relationship(
        back_populates="company", cascade="all, delete-orphan"
    )
    holidays: Mapped[list[PublicHoliday]] = relationship(
        back_populates="company", cascade="all, delete-orphan"
    )
    inventory_items: Mapped[list[InventoryItem]] = relationship(
        back_populates="company", cascade="all, delete-orphan"
    )
    inventory_tickets: Mapped[list["InventoryTicket"]] = relationship(
        back_populates="company", cascade="all, delete-orphan"
    )
