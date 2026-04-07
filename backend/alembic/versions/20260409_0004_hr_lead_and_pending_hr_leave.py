"""hr_lead role + pending_hr_leave status for HR staff leave workflow.

Revision ID: 20260409_0004
Revises: 20260408_0003
Create Date: 2026-04-09

"""

from typing import Sequence, Union

from alembic import op

revision: str = "20260409_0004"
down_revision: Union[str, Sequence[str], None] = "20260408_0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'hr_lead'")
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE leave_request_status ADD VALUE IF NOT EXISTS 'pending_hr_lead'")


def downgrade() -> None:
    raise NotImplementedError("PostgreSQL cannot safely remove enum values; restore from backup.")
