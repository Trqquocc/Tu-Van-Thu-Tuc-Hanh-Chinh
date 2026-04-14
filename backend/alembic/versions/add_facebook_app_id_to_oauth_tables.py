"""add facebook_app_id to oauth_states and oauth_pending

Revision ID: l2m3n4o5p6q7
Revises: k1l2m3n4o5p6
Create Date: 2026-04-08
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = "l2m3n4o5p6q7"
down_revision = "k1l2m3n4o5p6"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # oauth_states: store which FB App was used when OAuth flow was initiated
    op.add_column(
        "oauth_states",
        sa.Column("facebook_app_id", UUID(as_uuid=True), nullable=True),
    )

    # oauth_pending: carry the FB App reference through to page selection
    op.add_column(
        "oauth_pending",
        sa.Column("facebook_app_id", UUID(as_uuid=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("oauth_pending", "facebook_app_id")
    op.drop_column("oauth_states", "facebook_app_id")
