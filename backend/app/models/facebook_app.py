"""FacebookApp model — first-class Facebook App entity.

DEPRECATED: Superseded by the unified `Connection` model (platform='facebook').
Table `facebook_apps` and column `channel_integrations.facebook_app_id` will be
dropped in Phase 05. Do not add new columns or references here.

Stores FB App credentials (app_id + Fernet-encrypted app_secret) and webhook
config. One FacebookApp can own many ChannelIntegration rows (via the
facebook_app_id FK on channel_integrations).
"""
import uuid

from sqlalchemy import Boolean, Column, DateTime, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID

from app.models.base import Base, TimestampMixin


class FacebookApp(Base, TimestampMixin):
    __tablename__ = "facebook_apps"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(200), nullable=False)
    app_id = Column(String(50), nullable=False, unique=True)
    app_secret_enc = Column(Text, nullable=False)
    verify_token = Column(String(100), nullable=False)
    status = Column(String(20), nullable=False, default="active")  # active | disabled
    webhook_subscribed = Column(Boolean, nullable=False, default=False)
    meta = Column(JSONB, nullable=False, default=dict)

    # TimestampMixin provides created_at; updated_at below for onupdate trigger
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
