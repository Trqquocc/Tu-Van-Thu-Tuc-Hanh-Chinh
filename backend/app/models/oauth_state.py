"""OAuthState — short-lived records for OAuth state handoff across requests.

Replaces the in-memory dict so the callback works in a multi-worker deployment.
"""
from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, String, Text, func

from app.models.base import Base


class OAuthState(Base):
    __tablename__ = "oauth_states"

    state = Column(String(64), primary_key=True)
    channel_id = Column(String(36), nullable=False)
    platform = Column(String(20), nullable=False)
    # Credentials encrypted with Fernet before being stored
    app_id_enc = Column(Text, nullable=False)
    app_secret_enc = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)

    def is_expired(self) -> bool:
        return self.expires_at <= datetime.now(timezone.utc)
