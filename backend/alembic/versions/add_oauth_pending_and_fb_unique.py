"""add oauth_pending table and unique fb external_id

Revision ID: j0k1l2m3n4o5
Revises: i9j0k1l2m3n4
Create Date: 2026-04-07
"""
from alembic import op
import sqlalchemy as sa

revision = "j0k1l2m3n4o5"
down_revision = "i9j0k1l2m3n4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "oauth_pending",
        sa.Column("pending_id", sa.String(64), primary_key=True),
        sa.Column("channel_id", sa.String(36), nullable=False),
        sa.Column("platform", sa.String(20), nullable=False),
        sa.Column("app_id_enc", sa.Text, nullable=False),
        sa.Column("app_secret_enc", sa.Text, nullable=False),
        sa.Column("user_token_enc", sa.Text, nullable=False),
        sa.Column("pages_json", sa.Text, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_oauth_pending_expires", "oauth_pending", ["expires_at"])

    # 1 Facebook page can only be linked to a single channel system-wide.
    # Partial unique index so Zalo external_ids are unaffected.
    op.execute(
        "CREATE UNIQUE INDEX uq_channel_integ_fb_external "
        "ON channel_integrations (external_id) WHERE platform = 'facebook'"
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS uq_channel_integ_fb_external")
    op.drop_index("ix_oauth_pending_expires", table_name="oauth_pending")
    op.drop_table("oauth_pending")
