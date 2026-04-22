"""add permission_overrides + user_reports + seed default toggles.

Revision ID: rbac_001
Revises: channel_team_001
Create Date: 2026-04-22

Idempotent — agent.role column already exists; we only extend with new tables
and seed overrides. Safe to re-run.
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect
from sqlalchemy.dialects import postgresql

revision = "rbac_001"
down_revision = "channel_team_001"
branch_labels = None
depends_on = None


DEFAULT_AGENT_FEATURE_KEYS = [
    "conversation.view_all",
    "conversation.close",
    "conversation.mark_spam",
    "conversation.reopen",
    "visitor.view_guest",
    "visitor.view_lead",
    "visitor.view_customer",
    "visitor.add_label",
    "visitor.add_note",
    "visitor.view_history",
    "kb.view",
    "report.submit",
    "report.view_team_performance",
]

MANAGER_CONFIG_KEYS = [
    "report.team_performance_show_names",
]


def _inspector():
    return inspect(op.get_bind())


def _has_table(name: str) -> bool:
    return _inspector().has_table(name)


def _has_index(table: str, index_name: str) -> bool:
    if not _has_table(table):
        return False
    return any(i["name"] == index_name for i in _inspector().get_indexes(table))


def upgrade():
    # ---- permission_overrides ---------------------------------------
    if not _has_table("permission_overrides"):
        op.create_table(
            "permission_overrides",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("role", sa.String(24), nullable=False),
            sa.Column("feature_key", sa.String(64), nullable=False),
            sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column(
                "updated_by",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("agents.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column(
                "updated_at",
                sa.DateTime(timezone=True),
                server_default=sa.func.now(),
                nullable=False,
            ),
            sa.UniqueConstraint("role", "feature_key", name="uq_permission_overrides_role_key"),
        )
    if not _has_index("permission_overrides", "ix_permission_overrides_role"):
        op.create_index("ix_permission_overrides_role", "permission_overrides", ["role"])

    # ---- user_reports -----------------------------------------------
    if not _has_table("user_reports"):
        op.create_table(
            "user_reports",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column(
                "author_id",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("agents.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("type", sa.String(32), nullable=False),
            sa.Column("subject", sa.String(200), nullable=False),
            sa.Column("body", sa.Text(), nullable=False),
            sa.Column("context", postgresql.JSONB(), nullable=True),
            sa.Column("status", sa.String(16), nullable=False, server_default="open"),
            sa.Column(
                "assignee_id",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("agents.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column("resolution", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        )
    if not _has_index("user_reports", "ix_user_reports_author_id"):
        op.create_index("ix_user_reports_author_id", "user_reports", ["author_id"])
    if not _has_index("user_reports", "ix_user_reports_status"):
        op.create_index("ix_user_reports_status", "user_reports", ["status"])
    if not _has_index("user_reports", "ix_user_reports_assignee_id"):
        op.create_index("ix_user_reports_assignee_id", "user_reports", ["assignee_id"])

    # ---- seed defaults ----------------------------------------------
    bind = op.get_bind()
    for key in DEFAULT_AGENT_FEATURE_KEYS:
        bind.execute(
            sa.text(
                """
                INSERT INTO permission_overrides (id, role, feature_key, enabled)
                VALUES (gen_random_uuid(), 'agent', :k, TRUE)
                ON CONFLICT (role, feature_key) DO NOTHING
                """
            ),
            {"k": key},
        )
    for key in MANAGER_CONFIG_KEYS:
        bind.execute(
            sa.text(
                """
                INSERT INTO permission_overrides (id, role, feature_key, enabled)
                VALUES (gen_random_uuid(), 'manager_config', :k, TRUE)
                ON CONFLICT (role, feature_key) DO NOTHING
                """
            ),
            {"k": key},
        )


def downgrade():
    if _has_index("user_reports", "ix_user_reports_assignee_id"):
        op.drop_index("ix_user_reports_assignee_id", table_name="user_reports")
    if _has_index("user_reports", "ix_user_reports_status"):
        op.drop_index("ix_user_reports_status", table_name="user_reports")
    if _has_index("user_reports", "ix_user_reports_author_id"):
        op.drop_index("ix_user_reports_author_id", table_name="user_reports")
    if _has_table("user_reports"):
        op.drop_table("user_reports")
    if _has_index("permission_overrides", "ix_permission_overrides_role"):
        op.drop_index("ix_permission_overrides_role", table_name="permission_overrides")
    if _has_table("permission_overrides"):
        op.drop_table("permission_overrides")
