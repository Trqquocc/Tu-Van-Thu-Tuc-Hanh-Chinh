"""OAuthState — short-lived records for OAuth state handoff across requests.

Replaces the in-memory dict so the callback works in a multi-worker deployment.
"""
from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, String, Text, func
from sqlalchemy.dialects.postgresql import UUID

from app.models.base import Base


class OAuthState(Base):
    __tablename__ = "oauth_states"

    state = Column(String(64), primary_key=True)
    channel_id = Column(String(36), nullable=False)
    platform = Column(String(20), nullable=False)
    # Credentials encrypted with Fernet before being stored
    app_id_enc = Column(Text, nullable=False)
    app_secret_enc = Column(Text, nullable=False)
    # FK to facebook_apps.id — DEPRECATED; kept for backward compat until Phase 05
    facebook_app_id = Column(UUID(as_uuid=True), nullable=True)
    # FK to connections.id — preferred replacement for facebook_app_id
    connection_id = Column(UUID(as_uuid=True), nullable=True)
    # PKCE code_verifier for Zalo OA v4 OAuth (NULL for Facebook)
    code_verifier = Column(String(128), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)

    def is_expired(self) -> bool:
        return self.expires_at <= datetime.now(timezone.utc)
