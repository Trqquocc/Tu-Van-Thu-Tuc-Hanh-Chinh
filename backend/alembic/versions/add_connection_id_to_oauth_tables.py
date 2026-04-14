"""add connection_id to oauth_states and oauth_pending

Adds connection_id (UUID, nullable) to both oauth_states and oauth_pending.
This column is the unified replacement for facebook_app_id — tracks which
Connection row was used when an OAuth flow was initiated.

facebook_app_id columns are kept for backward compat until Phase 05 cleanup.

Revision ID: n4o5p6q7r8s9
Revises: m3n4o5p6q7r8
Create Date: 2026-04-08
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = "n4o5p6q7r8s9"
down_revision = "m3n4o5p6q7r8"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # oauth_states: unified connection reference alongside deprecated facebook_app_id
    op.add_column(
        "oauth_states",
        sa.Column("connection_id", UUID(as_uuid=True), nullable=True),
    )

    # oauth_pending: carry the connection reference through to page selection
    op.add_column(
        "oauth_pending",
        sa.Column("connection_id", UUID(as_uuid=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("oauth_pending", "connection_id")
    op.drop_column("oauth_states", "connection_id")
