"""Add super_admin company role (HR + inventory admin capabilities).

Revision ID: 20260410_0005
Revises: 20260409_0004
Create Date: 2026-04-10

"""

from typing import Sequence, Union

from alembic import op

revision: str = "20260410_0005"
down_revision: Union[str, Sequence[str], None] = "20260409_0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'super_admin'")


def downgrade() -> None:
    raise NotImplementedError("PostgreSQL cannot safely remove enum values; restore from backup.")
