"""Inventory tickets + inventory_admin role.

Revision ID: 20260408_0003
Revises: 20260407_0002
Create Date: 2026-04-08

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "20260408_0003"
down_revision: Union[str, Sequence[str], None] = "20260407_0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'inventory_admin'")

    tstatus = postgresql.ENUM(
        "pending", "fulfilled", "rejected", name="inventory_ticket_status", create_type=True
    )
    tstatus.create(op.get_bind(), checkfirst=True)

    tstatus_col = postgresql.ENUM(
        "pending", "fulfilled", "rejected", name="inventory_ticket_status", create_type=False
    )

    op.create_table(
        "inventory_tickets",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("company_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("requester_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("status", tstatus_col, nullable=False),
        sa.Column("fulfilled_item_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("resolved_by_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
        ),
        sa.ForeignKeyConstraint(["company_id"], ["companies.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["requester_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["fulfilled_item_id"], ["inventory_items.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["resolved_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_inventory_tickets_company_id"), "inventory_tickets", ["company_id"])
    op.create_index(op.f("ix_inventory_tickets_requester_id"), "inventory_tickets", ["requester_id"])
    op.create_index(
        op.f("ix_inventory_tickets_fulfilled_item_id"), "inventory_tickets", ["fulfilled_item_id"]
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_inventory_tickets_fulfilled_item_id"), table_name="inventory_tickets")
    op.drop_index(op.f("ix_inventory_tickets_requester_id"), table_name="inventory_tickets")
    op.drop_index(op.f("ix_inventory_tickets_company_id"), table_name="inventory_tickets")
    op.drop_table("inventory_tickets")
    sa.Enum(name="inventory_ticket_status").drop(op.get_bind(), checkfirst=True)
    # user_role value removal not supported safely; leave inventory_admin on enum
