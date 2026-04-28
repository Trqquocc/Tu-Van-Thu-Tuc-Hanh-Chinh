"""Connection model — unified platform app entity (Facebook + Zalo).

Replaces the platform-specific `facebook_apps` table. Each row represents
one registered platform app (FB App or Zalo OA app) that can own many
ChannelIntegration rows via the `connection_id` FK.

`facebook_apps` is kept alive for backward compat until Phase 05 cleanup.
"""
import uuid

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, String, Text, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB, UUID

from app.models.base import Base, TimestampMixin


class Connection(Base, TimestampMixin):
    """Unified platform-app record.

    Columns
    -------
    platform       : 'facebook' | 'zalo'
    name           : human label for the app/OA
    app_id         : FB App ID or Zalo OA ID (plaintext)
    app_secret_enc : Fernet-encrypted app secret
    verify_token   : FB webhook GET verify token; NULL for Zalo (unused)
    status         : 'active' | 'disabled'
    webhook_subscribed : whether the platform webhook subscription is active
    meta           : arbitrary platform-specific JSON payload
    tenant_id      : reserved for future multi-tenancy; NULL today
    """

    __tablename__ = "connections"
    __table_args__ = (
        # Enforce one app_id per platform (per future tenant)
        UniqueConstraint("platform", "app_id", name="uq_connections_platform_app_id"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    platform = Column(String(20), nullable=False)  # 'facebook' | 'zalo'
    name = Column(String(200), nullable=False)
    app_id = Column(String(100), nullable=False)
    app_secret_enc = Column(Text, nullable=False)
    verify_token = Column(String(100), nullable=True)  # Nullable — Zalo doesn't use it
    status = Column(String(20), nullable=False, default="active")  # active | disabled
    webhook_subscribed = Column(Boolean, nullable=False, default=False)
    meta = Column(JSONB, nullable=False, default=dict)

    # Legacy column from earlier multi-tenancy attempt; kept nullable for backward compat.
    tenant_id = Column(UUID(as_uuid=True), nullable=True, index=True)
    # Owning organization (tenant). Required after backfill migration.
    organization_id = Column(
        UUID(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # updated_at with onupdate trigger (created_at comes from TimestampMixin)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
