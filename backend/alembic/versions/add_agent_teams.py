"""add agent teams + membership + conversation.assigned_team_id

Revision ID: team_001
Revises: zalo_pkce_001
Create Date: 2026-04-17
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "team_001"
down_revision = "zalo_pkce_001"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "agent_teams",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(100), unique=True, nullable=False),
        sa.Column("description", sa.String(500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            onupdate=sa.func.now(),
            nullable=False,
        ),
    )

    op.create_table(
        "agent_team_members",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "team_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("agent_teams.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "agent_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("agents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("joined_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("team_id", "agent_id", name="uq_team_agent"),
    )
    op.create_index("ix_agent_team_members_team_id", "agent_team_members", ["team_id"])
    op.create_index("ix_agent_team_members_agent_id", "agent_team_members", ["agent_id"])

    op.add_column(
        "conversations",
        sa.Column(
            "assigned_team_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("agent_teams.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.create_index("ix_conversations_assigned_team_id", "conversations", ["assigned_team_id"])


def downgrade():
    op.drop_index("ix_conversations_assigned_team_id", table_name="conversations")
    op.drop_column("conversations", "assigned_team_id")
    op.drop_index("ix_agent_team_members_agent_id", table_name="agent_team_members")
    op.drop_index("ix_agent_team_members_team_id", table_name="agent_team_members")
    op.drop_table("agent_team_members")
    op.drop_table("agent_teams")
