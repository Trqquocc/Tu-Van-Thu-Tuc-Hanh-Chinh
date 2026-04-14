"""OAuthPending — short-lived store for FB OAuth callbacks awaiting page selection.

Created when FB OAuth callback arrives: we exchange code for a long-lived user token,
list the user's pages, and stash everything here under a random pending_id. The user
is redirected to the dashboard page picker which then POSTs the chosen page_id.

Single-use: deleted as soon as the user picks a page, or by cleanup after TTL.
"""
from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, String, Text, func
from sqlalchemy.dialects.postgresql import UUID

from app.models.base import Base


class OAuthPending(Base):
    __tablename__ = "oauth_pending"

    pending_id = Column(String(64), primary_key=True)
    channel_id = Column(String(36), nullable=False)
    platform = Column(String(20), nullable=False)
    # Encrypted with Fernet
    app_id_enc = Column(Text, nullable=False)
    app_secret_enc = Column(Text, nullable=False)
    user_token_enc = Column(Text, nullable=False)
    # JSON list of {id, name, access_token_enc} — Fernet encrypts each token
    pages_json = Column(Text, nullable=False)
    # FK to facebook_apps.id — DEPRECATED; kept for backward compat until Phase 05
    facebook_app_id = Column(UUID(as_uuid=True), nullable=True)
    # FK to connections.id — preferred replacement for facebook_app_id
    connection_id = Column(UUID(as_uuid=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)

    def is_expired(self) -> bool:
        return self.expires_at <= datetime.now(timezone.utc)
