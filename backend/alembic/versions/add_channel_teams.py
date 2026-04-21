"""add channel_teams M-N between widget_configs and agent_teams

Revision ID: channel_team_001
Revises: team_001
Create Date: 2026-04-21

Idempotent — the deployment bootstrap runs ``create_tables.py`` which may
pre-create the table via ``Base.metadata.create_all``. Skip if present.
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect
from sqlalchemy.dialects import postgresql

revision = "channel_team_001"
down_revision = "team_001"
branch_labels = None
depends_on = None


def _inspector():
    return inspect(op.get_bind())


def _has_table(name: str) -> bool:
    return _inspector().has_table(name)


def _has_index(table: str, index_name: str) -> bool:
    if not _has_table(table):
        return False
    return any(i["name"] == index_name for i in _inspector().get_indexes(table))


def upgrade():
    if not _has_table("channel_teams"):
        op.create_table(
            "channel_teams",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column(
                "channel_id",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("widget_configs.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column(
                "team_id",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("agent_teams.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.func.now(),
                nullable=False,
            ),
            sa.UniqueConstraint("channel_id", "team_id", name="uq_channel_team"),
        )

    if not _has_index("channel_teams", "ix_channel_teams_channel_id"):
        op.create_index("ix_channel_teams_channel_id", "channel_teams", ["channel_id"])
    if not _has_index("channel_teams", "ix_channel_teams_team_id"):
        op.create_index("ix_channel_teams_team_id", "channel_teams", ["team_id"])


def downgrade():
    if _has_index("channel_teams", "ix_channel_teams_team_id"):
        op.drop_index("ix_channel_teams_team_id", table_name="channel_teams")
    if _has_index("channel_teams", "ix_channel_teams_channel_id"):
        op.drop_index("ix_channel_teams_channel_id", table_name="channel_teams")
    if _has_table("channel_teams"):
        op.drop_table("channel_teams")
