"""add channel_id to conversations

Revision ID: b2c3d4e5f6g7
Revises: a1b2c3d4e5f6
Create Date: 2026-04-04
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = "b2c3d4e5f6g7"
down_revision = "a1b2c3d4e5f6"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "conversations",
        sa.Column("channel_id", UUID(as_uuid=True), sa.ForeignKey("widget_configs.id"), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("conversations", "channel_id")
