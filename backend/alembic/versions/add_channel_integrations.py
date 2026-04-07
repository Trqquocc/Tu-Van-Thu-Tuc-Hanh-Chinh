"""add channel_integrations + source/platform columns

Revision ID: e5f6g7h8i9j0
Revises: d4e5f6g7h8i9
Create Date: 2026-04-07
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

revision = "e5f6g7h8i9j0"
down_revision = "d4e5f6g7h8i9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 1. channel_integrations table
    op.create_table(
        "channel_integrations",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("channel_id", UUID(as_uuid=True), sa.ForeignKey("widget_configs.id", ondelete="CASCADE"), nullable=False),
        sa.Column("platform", sa.String(20), nullable=False),
        sa.Column("external_id", sa.String(100), nullable=False),
        sa.Column("display_name", sa.String(200), nullable=True),
        sa.Column("app_id_enc", sa.Text, nullable=True),
        sa.Column("app_secret_enc", sa.Text, nullable=True),
        sa.Column("access_token_enc", sa.Text, nullable=True),
        sa.Column("refresh_token_enc", sa.Text, nullable=True),
        sa.Column("webhook_secret_enc", sa.Text, nullable=True),
        sa.Column("token_expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_refreshed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="active"),
        sa.Column("verify_token", sa.String(100), nullable=True),
        sa.Column("meta", JSONB, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.UniqueConstraint("channel_id", "platform", name="uq_channel_platform"),
    )
    op.create_index("ix_channel_integrations_status", "channel_integrations", ["status"])
    op.create_index("ix_channel_integrations_expires", "channel_integrations", ["token_expires_at"])

    # 2. conversations: source + external_thread_id
    op.add_column("conversations", sa.Column("source", sa.String(20), nullable=False, server_default="web"))
    op.add_column("conversations", sa.Column("external_thread_id", sa.String(255), nullable=True))
    op.create_index("ix_conversations_source", "conversations", ["source"])

    # 3. visitors: platform + external_user_id + last_profile_sync_at + address
    op.add_column("visitors", sa.Column("platform", sa.String(20), nullable=False, server_default="web"))
    op.add_column("visitors", sa.Column("external_user_id", sa.String(255), nullable=True))
    op.add_column("visitors", sa.Column("last_profile_sync_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("visitors", sa.Column("address", sa.String(500), nullable=True))
    op.create_index("ix_visitors_platform", "visitors", ["platform"])
    op.create_index("ix_visitors_external_user_id", "visitors", ["external_user_id"])
    # Partial unique index — only enforce for platform-bound visitors
    op.execute(
        "CREATE UNIQUE INDEX uq_visitors_platform_external "
        "ON visitors (platform, external_user_id) "
        "WHERE external_user_id IS NOT NULL"
    )

    # 4. widget_configs: platforms_enabled
    op.add_column(
        "widget_configs",
        sa.Column(
            "platforms_enabled",
            JSONB,
            server_default='{"web": true, "facebook": false, "zalo": false}',
        ),
    )


def downgrade() -> None:
    op.drop_column("widget_configs", "platforms_enabled")

    op.execute("DROP INDEX IF EXISTS uq_visitors_platform_external")
    op.drop_index("ix_visitors_external_user_id", table_name="visitors")
    op.drop_index("ix_visitors_platform", table_name="visitors")
    op.drop_column("visitors", "address")
    op.drop_column("visitors", "last_profile_sync_at")
    op.drop_column("visitors", "external_user_id")
    op.drop_column("visitors", "platform")

    op.drop_index("ix_conversations_source", table_name="conversations")
    op.drop_column("conversations", "external_thread_id")
    op.drop_column("conversations", "source")

    op.drop_index("ix_channel_integrations_expires", table_name="channel_integrations")
    op.drop_index("ix_channel_integrations_status", table_name="channel_integrations")
    op.drop_table("channel_integrations")
