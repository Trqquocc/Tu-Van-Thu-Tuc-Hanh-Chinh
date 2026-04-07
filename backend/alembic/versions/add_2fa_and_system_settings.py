"""add 2fa fields and system_settings table

Revision ID: d4e5f6g7h8i9
Revises: c3d4e5f6g7h8
Create Date: 2026-04-07
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

revision = "d4e5f6g7h8i9"
down_revision = "c3d4e5f6g7h8"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 2FA columns on agents
    op.add_column("agents", sa.Column("totp_secret", sa.String(64), nullable=True))
    op.add_column("agents", sa.Column("totp_enabled", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("agents", sa.Column("recovery_codes", JSONB(), nullable=True))

    # system_settings: simple key/value store (JSONB value)
    op.create_table(
        "system_settings",
        sa.Column("key", sa.String(64), primary_key=True),
        sa.Column("value", JSONB(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )

    # Seed security setting
    op.execute(
        "INSERT INTO system_settings (key, value) VALUES ('security', '{\"require_2fa_all\": false}'::jsonb)"
    )


def downgrade() -> None:
    op.drop_table("system_settings")
    op.drop_column("agents", "recovery_codes")
    op.drop_column("agents", "totp_enabled")
    op.drop_column("agents", "totp_secret")
