"""Add organizations table + organization_id scoping on tenant-owned tables.

Revision ID: org_001
Revises: rbac_001
Create Date: 2026-04-28

What this migration does
------------------------
1. Creates `organizations` table.
2. Inserts default org "TTHC Đà Nẵng" (slug=tthc-danang) and captures its id.
3. Adds `organization_id` column to: widget_configs, connections, coze_bots,
   knowledge_base_articles, agent_teams, audit_logs, permission_overrides,
   user_reports, agents.
4. Backfills existing rows to point at the default org.
5. Tightens NOT NULL on tables where every row must be org-scoped.
6. Adds `is_default` flag to agent_teams + creates a "Mặc định" team for the
   default org.
7. Drops the legacy global UNIQUE on agent_teams.name (kept org-scoped one
   is created via UniqueConstraint in the model + this migration).
8. Promotes agents whose email is in env `SUPER_ADMIN_EMAILS` (comma-separated)
   to role='super_admin'. Skipped silently if env not set.

Idempotent — every step uses inspect()+conditionals so re-running is safe.
"""
from __future__ import annotations

import os

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect
from sqlalchemy.dialects import postgresql


revision = "org_001"
down_revision = "rbac_001"
branch_labels = None
depends_on = None


DEFAULT_ORG_NAME = "TTHC Đà Nẵng"
DEFAULT_ORG_SLUG = "tthc-danang"
DEFAULT_TEAM_NAME = "Mặc định"

# Tables that MUST have organization_id (NOT NULL after backfill).
# Each entry: (table, fk_ondelete, add_index, set_not_null_after_backfill)
SCOPED_TABLES_REQUIRED = [
    ("widget_configs", "CASCADE", True, True),
    ("connections", "CASCADE", True, True),
    ("coze_bots", "CASCADE", True, True),
    ("knowledge_base_articles", "CASCADE", True, True),
    ("agent_teams", "CASCADE", True, True),
    ("user_reports", "CASCADE", True, True),
]

# Tables where organization_id stays nullable (NULL = global / super_admin).
SCOPED_TABLES_NULLABLE = [
    ("audit_logs", "SET NULL", True),
    ("permission_overrides", "CASCADE", True),
    ("agents", "CASCADE", True),
]


def _inspector():
    return inspect(op.get_bind())


def _has_table(name: str) -> bool:
    return _inspector().has_table(name)


def _has_column(table: str, col: str) -> bool:
    if not _has_table(table):
        return False
    return any(c["name"] == col for c in _inspector().get_columns(table))


def _has_index(table: str, name: str) -> bool:
    if not _has_table(table):
        return False
    return any(i["name"] == name for i in _inspector().get_indexes(table))


def _has_unique(table: str, name: str) -> bool:
    if not _has_table(table):
        return False
    uniques = _inspector().get_unique_constraints(table)
    return any(u["name"] == name for u in uniques)


def _has_fk(table: str, name: str) -> bool:
    if not _has_table(table):
        return False
    return any(fk["name"] == name for fk in _inspector().get_foreign_keys(table))


def upgrade():
    bind = op.get_bind()

    # ---- 1. organizations table -------------------------------------
    if not _has_table("organizations"):
        op.create_table(
            "organizations",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("name", sa.String(200), nullable=False),
            sa.Column("slug", sa.String(80), nullable=False),
            sa.Column("logo_url", sa.String(500), nullable=True),
            sa.Column("notes", sa.Text(), nullable=True),
            sa.Column("status", sa.String(20), nullable=False, server_default="active"),
            sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.func.now(),
                nullable=False,
            ),
            sa.Column(
                "updated_at",
                sa.DateTime(timezone=True),
                server_default=sa.func.now(),
                nullable=False,
            ),
            sa.UniqueConstraint("slug", name="uq_organizations_slug"),
        )
    if not _has_index("organizations", "ix_organizations_slug"):
        op.create_index("ix_organizations_slug", "organizations", ["slug"])

    # ---- 2. seed default TTHC org -----------------------------------
    bind.execute(
        sa.text(
            """
            INSERT INTO organizations (id, name, slug, status)
            VALUES (gen_random_uuid(), :name, :slug, 'active')
            ON CONFLICT (slug) DO NOTHING
            """
        ),
        {"name": DEFAULT_ORG_NAME, "slug": DEFAULT_ORG_SLUG},
    )
    default_org_id = bind.execute(
        sa.text("SELECT id FROM organizations WHERE slug = :slug"),
        {"slug": DEFAULT_ORG_SLUG},
    ).scalar()
    if default_org_id is None:
        raise RuntimeError("Failed to insert/find default organization row")

    # ---- 3. add organization_id columns (nullable first) ------------
    # Normalise nullable tables to 4-tuples (set_not_null=False) for unified iteration.
    nullable_as_4 = [(t, od, ai, False) for (t, od, ai) in SCOPED_TABLES_NULLABLE]
    for table, ondelete, _add_idx, _to_nn in SCOPED_TABLES_REQUIRED + nullable_as_4:
        if _has_table(table) and not _has_column(table, "organization_id"):
            op.add_column(
                table,
                sa.Column("organization_id", postgresql.UUID(as_uuid=True), nullable=True),
            )
            fk_name = f"fk_{table}_organization_id"
            if not _has_fk(table, fk_name):
                op.create_foreign_key(
                    fk_name,
                    table,
                    "organizations",
                    ["organization_id"],
                    ["id"],
                    ondelete=ondelete,
                )
            idx_name = f"ix_{table}_organization_id"
            if not _has_index(table, idx_name):
                op.create_index(idx_name, table, ["organization_id"])

    # ---- 4. backfill: every existing row belongs to default org -----
    for table, _od, _ai, _to_nn in SCOPED_TABLES_REQUIRED:
        if _has_column(table, "organization_id"):
            bind.execute(
                sa.text(
                    f"UPDATE {table} SET organization_id = :org_id "
                    f"WHERE organization_id IS NULL"
                ),
                {"org_id": default_org_id},
            )

    # Agents: backfill non-super_admin agents to default org.
    # super_admin (after promotion) keeps NULL = global.
    bind.execute(
        sa.text(
            "UPDATE agents SET organization_id = :org_id "
            "WHERE organization_id IS NULL AND role <> 'super_admin'"
        ),
        {"org_id": default_org_id},
    )

    # audit_logs / permission_overrides stay nullable; we leave existing rows
    # NULL (treated as default/global) — service layer treats NULL correctly.

    # ---- 5. tighten NOT NULL where required -------------------------
    for table, _od, _ai, to_nn in SCOPED_TABLES_REQUIRED:
        if to_nn and _has_column(table, "organization_id"):
            op.alter_column(table, "organization_id", nullable=False)

    # ---- 6. agent_teams: add is_default + drop legacy global unique --
    if _has_table("agent_teams"):
        if not _has_column("agent_teams", "is_default"):
            op.add_column(
                "agent_teams",
                sa.Column("is_default", sa.Boolean(), nullable=False, server_default=sa.false()),
            )
        # Drop legacy global unique on name (was `unique=True` in old model).
        # PG may have stored it as a UNIQUE constraint or just a UNIQUE INDEX —
        # handle both forms defensively.
        for u in _inspector().get_unique_constraints("agent_teams"):
            if u.get("column_names") == ["name"]:
                op.drop_constraint(u["name"], "agent_teams", type_="unique")
        for ix in _inspector().get_indexes("agent_teams"):
            if ix.get("unique") and ix.get("column_names") == ["name"]:
                op.drop_index(ix["name"], table_name="agent_teams")
        # Add org-scoped unique
        if not _has_unique("agent_teams", "uq_agent_teams_org_name"):
            op.create_unique_constraint(
                "uq_agent_teams_org_name",
                "agent_teams",
                ["organization_id", "name"],
            )

        # Seed default department for the TTHC org.
        bind.execute(
            sa.text(
                """
                INSERT INTO agent_teams (id, organization_id, name, description, is_default, created_at, updated_at)
                SELECT gen_random_uuid(), :org_id, :name, 'Phòng ban mặc định', TRUE, now(), now()
                WHERE NOT EXISTS (
                    SELECT 1 FROM agent_teams
                    WHERE organization_id = :org_id AND is_default = TRUE
                )
                """
            ),
            {"org_id": default_org_id, "name": DEFAULT_TEAM_NAME},
        )

    # ---- 7. permission_overrides: replace old unique with org-scoped --
    if _has_table("permission_overrides"):
        if _has_unique("permission_overrides", "uq_permission_overrides_role_key"):
            op.drop_constraint(
                "uq_permission_overrides_role_key",
                "permission_overrides",
                type_="unique",
            )
        if not _has_unique("permission_overrides", "uq_permission_overrides_org_role_key"):
            op.create_unique_constraint(
                "uq_permission_overrides_org_role_key",
                "permission_overrides",
                ["organization_id", "role", "feature_key"],
            )

    # ---- 8. promote super_admin emails ------------------------------
    raw = os.environ.get("SUPER_ADMIN_EMAILS", "").strip()
    if raw:
        emails = [e.strip().lower() for e in raw.split(",") if e.strip()]
        if emails:
            bind.execute(
                sa.text(
                    "UPDATE agents SET role='super_admin', organization_id=NULL "
                    "WHERE lower(email) = ANY(:emails)"
                ),
                {"emails": emails},
            )


def downgrade():
    bind = op.get_bind()

    # Demote super_admin back to admin (best-effort).
    bind.execute(sa.text("UPDATE agents SET role='admin' WHERE role='super_admin'"))

    # Restore old permission_overrides unique
    if _has_table("permission_overrides"):
        if _has_unique("permission_overrides", "uq_permission_overrides_org_role_key"):
            op.drop_constraint(
                "uq_permission_overrides_org_role_key",
                "permission_overrides",
                type_="unique",
            )
        if not _has_unique("permission_overrides", "uq_permission_overrides_role_key"):
            op.create_unique_constraint(
                "uq_permission_overrides_role_key",
                "permission_overrides",
                ["role", "feature_key"],
            )

    # Restore agent_teams global unique + drop is_default
    if _has_table("agent_teams"):
        # Remove default rows we may have inserted
        bind.execute(sa.text("DELETE FROM agent_teams WHERE is_default = TRUE"))
        if _has_unique("agent_teams", "uq_agent_teams_org_name"):
            op.drop_constraint("uq_agent_teams_org_name", "agent_teams", type_="unique")
        if _has_column("agent_teams", "is_default"):
            op.drop_column("agent_teams", "is_default")
        # Recreate global unique on name
        if not _has_unique("agent_teams", "agent_teams_name_key"):
            op.create_unique_constraint("agent_teams_name_key", "agent_teams", ["name"])

    # Drop organization_id columns from all scoped tables
    all_scoped = [t for t, *_ in SCOPED_TABLES_REQUIRED] + [t for t, *_ in SCOPED_TABLES_NULLABLE]
    for table in all_scoped:
        if not _has_table(table):
            continue
        idx_name = f"ix_{table}_organization_id"
        if _has_index(table, idx_name):
            op.drop_index(idx_name, table_name=table)
        fk_name = f"fk_{table}_organization_id"
        if _has_fk(table, fk_name):
            op.drop_constraint(fk_name, table, type_="foreignkey")
        if _has_column(table, "organization_id"):
            op.drop_column(table, "organization_id")

    # Drop organizations table
    if _has_index("organizations", "ix_organizations_slug"):
        op.drop_index("ix_organizations_slug", table_name="organizations")
    if _has_table("organizations"):
        op.drop_table("organizations")
