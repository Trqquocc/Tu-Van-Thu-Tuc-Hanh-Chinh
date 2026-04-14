"""add facebook_apps table and facebook_app_id FK on channel_integrations

Revision ID: k1l2m3n4o5p6
Revises: j0k1l2m3n4o5
Create Date: 2026-04-08
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

revision = "k1l2m3n4o5p6"
down_revision = "j0k1l2m3n4o5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "facebook_apps",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("app_id", sa.String(50), nullable=False, unique=True),
        sa.Column("app_secret_enc", sa.Text, nullable=False),
        sa.Column("verify_token", sa.String(100), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="active"),
        sa.Column("webhook_subscribed", sa.Boolean, nullable=False, server_default="false"),
        sa.Column("meta", JSONB, nullable=False, server_default="{}"),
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
            onupdate=sa.func.now(),
            nullable=False,
        ),
    )

    # Nullable FK from channel_integrations → facebook_apps
    op.add_column(
        "channel_integrations",
        sa.Column("facebook_app_id", UUID(as_uuid=True), nullable=True),
    )
    op.create_foreign_key(
        "fk_channel_integrations_facebook_app_id",
        "channel_integrations",
        "facebook_apps",
        ["facebook_app_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index(
        "ix_channel_integrations_facebook_app_id",
        "channel_integrations",
        ["facebook_app_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_channel_integrations_facebook_app_id", table_name="channel_integrations")
    op.drop_constraint(
        "fk_channel_integrations_facebook_app_id",
        "channel_integrations",
        type_="foreignkey",
    )
    op.drop_column("channel_integrations", "facebook_app_id")
    op.drop_table("facebook_apps")
