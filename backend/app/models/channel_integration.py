"""ChannelIntegration model — per-platform credentials/tokens for a WidgetConfig channel.

Each row = 1 platform binding (facebook|zalo) for 1 channel. Tokens & secrets are
stored Fernet-encrypted (see app.services.channels.crypto).
"""
import uuid

from sqlalchemy import Column, DateTime, ForeignKey, String, Text, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB, UUID

from app.models.base import Base, TimestampMixin


class ChannelIntegration(Base, TimestampMixin):
    __tablename__ = "channel_integrations"
    __table_args__ = (UniqueConstraint("channel_id", "platform", name="uq_channel_platform"),)

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    channel_id = Column(UUID(as_uuid=True), ForeignKey("widget_configs.id", ondelete="CASCADE"), nullable=False)
    platform = Column(String(20), nullable=False)  # 'facebook' | 'zalo'
    external_id = Column(String(100), nullable=False)  # FB page_id / Zalo oa_id
    display_name = Column(String(200), nullable=True)

    # Encrypted credentials (Fernet)
    app_id_enc = Column(Text, nullable=True)
    app_secret_enc = Column(Text, nullable=True)
    access_token_enc = Column(Text, nullable=True)
    refresh_token_enc = Column(Text, nullable=True)
    webhook_secret_enc = Column(Text, nullable=True)

    token_expires_at = Column(DateTime(timezone=True), nullable=True)
    last_refreshed_at = Column(DateTime(timezone=True), nullable=True)

    status = Column(String(20), default="active", nullable=False)  # active | needs_reauth | disabled
    verify_token = Column(String(100), nullable=True)  # FB webhook GET verify
    meta = Column(JSONB, default=dict)

    # Optional FK to facebook_apps — NULL for Zalo integrations or legacy FB rows
    # DEPRECATED: use connection_id instead. Kept for Phase 05 cleanup.
    facebook_app_id = Column(
        UUID(as_uuid=True),
        ForeignKey("facebook_apps.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    # Unified FK to connections table — replaces facebook_app_id for all platforms.
    # NULL until backfill migration runs; then set for all FB + Zalo integrations.
    connection_id = Column(
        UUID(as_uuid=True),
        ForeignKey("connections.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
