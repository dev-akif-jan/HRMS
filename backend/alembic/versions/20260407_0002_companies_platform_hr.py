"""Companies, platform_admin + hr roles, company-scoped data.

Revision ID: 20260407_0002
Revises: 20260406_0001
Create Date: 2026-04-07

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "20260407_0002"
down_revision: Union[str, Sequence[str], None] = "20260406_0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

DEFAULT_CO = "a0000000-0000-0000-0000-000000000001"


def upgrade() -> None:
    op.create_table(
        "companies",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("slug", sa.String(length=64), nullable=False),
        sa.Column("require_team_lead_approval", sa.Boolean(), nullable=False),
        sa.Column("require_admin_approval", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_companies_slug"), "companies", ["slug"], unique=True)

    op.execute(
        sa.text(
            f"""
            INSERT INTO companies (id, name, slug, require_team_lead_approval, require_admin_approval)
            SELECT '{DEFAULT_CO}'::uuid, name,
                   lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g')),
                   require_team_lead_approval, require_admin_approval
            FROM organization_settings
            LIMIT 1
            """
        )
    )

    # PostgreSQL: new enum labels are not usable until committed; Alembic runs in a
    # transaction, so ADD VALUE must run in an autocommit block (see PG error
    # UnsafeNewEnumValueUsageError).
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'platform_admin'")
        op.execute("ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'hr'")

    op.add_column("users", sa.Column("company_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_foreign_key("fk_users_company_id", "users", "companies", ["company_id"], ["id"], ondelete="CASCADE")
    op.create_index(op.f("ix_users_company_id"), "users", ["company_id"], unique=False)

    op.execute(
        sa.text(
            f"""
            UPDATE users SET company_id = '{DEFAULT_CO}'::uuid
            WHERE company_id IS NULL
            """
        )
    )
    op.execute("UPDATE users SET role = 'hr'::user_role WHERE role::text = 'admin'")
    op.execute("UPDATE users SET role = 'platform_admin'::user_role WHERE role::text = 'owner'")
    op.execute("UPDATE users SET company_id = NULL WHERE role::text = 'platform_admin'")

    op.add_column("teams", sa.Column("company_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.execute(sa.text(f"UPDATE teams SET company_id = '{DEFAULT_CO}'::uuid"))
    op.alter_column("teams", "company_id", existing_type=postgresql.UUID(as_uuid=True), nullable=False)
    op.create_foreign_key("fk_teams_company_id", "teams", "companies", ["company_id"], ["id"], ondelete="CASCADE")
    op.create_index(op.f("ix_teams_company_id"), "teams", ["company_id"], unique=False)

    op.drop_constraint("uq_leave_types_code", "leave_types", type_="unique")
    op.add_column("leave_types", sa.Column("company_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.execute(sa.text(f"UPDATE leave_types SET company_id = '{DEFAULT_CO}'::uuid"))
    op.alter_column("leave_types", "company_id", existing_type=postgresql.UUID(as_uuid=True), nullable=False)
    op.create_foreign_key("fk_leave_types_company_id", "leave_types", "companies", ["company_id"], ["id"], ondelete="CASCADE")
    op.create_index(op.f("ix_leave_types_company_id"), "leave_types", ["company_id"], unique=False)
    op.create_unique_constraint("uq_leave_types_company_code", "leave_types", ["company_id", "code"])

    op.add_column("leave_requests", sa.Column("company_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.execute(
        sa.text(
            f"""
            UPDATE leave_requests lr
            SET company_id = u.company_id
            FROM users u
            WHERE lr.employee_id = u.id AND u.company_id IS NOT NULL
            """
        )
    )
    op.execute(sa.text(f"UPDATE leave_requests SET company_id = '{DEFAULT_CO}'::uuid WHERE company_id IS NULL"))
    op.alter_column("leave_requests", "company_id", existing_type=postgresql.UUID(as_uuid=True), nullable=False)
    op.create_foreign_key(
        "fk_leave_requests_company_id", "leave_requests", "companies", ["company_id"], ["id"], ondelete="CASCADE"
    )
    op.create_index(op.f("ix_leave_requests_company_id"), "leave_requests", ["company_id"], unique=False)

    op.add_column("public_holidays", sa.Column("company_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.execute(sa.text(f"UPDATE public_holidays SET company_id = '{DEFAULT_CO}'::uuid"))
    op.alter_column("public_holidays", "company_id", existing_type=postgresql.UUID(as_uuid=True), nullable=False)
    op.create_foreign_key(
        "fk_public_holidays_company_id", "public_holidays", "companies", ["company_id"], ["id"], ondelete="CASCADE"
    )
    op.create_index(op.f("ix_public_holidays_company_id"), "public_holidays", ["company_id"], unique=False)

    op.add_column("inventory_items", sa.Column("company_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.execute(sa.text(f"UPDATE inventory_items SET company_id = '{DEFAULT_CO}'::uuid"))
    op.alter_column("inventory_items", "company_id", existing_type=postgresql.UUID(as_uuid=True), nullable=False)
    op.create_foreign_key(
        "fk_inventory_items_company_id", "inventory_items", "companies", ["company_id"], ["id"], ondelete="CASCADE"
    )
    op.create_index(op.f("ix_inventory_items_company_id"), "inventory_items", ["company_id"], unique=False)

    op.add_column("invitations", sa.Column("company_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.execute(sa.text(f"UPDATE invitations SET company_id = '{DEFAULT_CO}'::uuid WHERE company_id IS NULL"))
    op.alter_column("invitations", "company_id", existing_type=postgresql.UUID(as_uuid=True), nullable=False)
    op.create_foreign_key(
        "fk_invitations_company_id", "invitations", "companies", ["company_id"], ["id"], ondelete="CASCADE"
    )
    op.create_index(op.f("ix_invitations_company_id"), "invitations", ["company_id"], unique=False)

    op.drop_table("organization_settings")


def downgrade() -> None:
    raise NotImplementedError("Downgrade not supported for this migration; restore from backup.")
