"""Abstract ChannelAdapter contract — implemented by Facebook & Zalo modules."""
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any


@dataclass
class InboundMessage:
    """Normalized message parsed from a platform webhook payload."""
    external_user_id: str  # PSID (FB) / user_id (Zalo)
    text: str
    timestamp: datetime
    attachments: list[dict] = field(default_factory=list)
    raw: dict = field(default_factory=dict)
    # The OA / Page that received the message (Zalo oa_id, FB page_id).
    # Used by webhook handlers to route to the correct ChannelIntegration
    # when one Connection (app) owns multiple OAs/Pages.
    external_account_id: str | None = None


@dataclass
class ProfileDTO:
    """Normalized customer profile fetched from a platform."""
    name: str | None = None
    avatar_url: str | None = None
    phone: str | None = None
    address: str | None = None
    city: str | None = None
    extra: dict = field(default_factory=dict)


@dataclass
class TokenRefreshResult:
    access_token: str
    refresh_token: str | None = None
    expires_at: datetime | None = None


class ChannelAdapter(ABC):
    """Per-platform integration contract. See phase-01 plan for spec."""
    platform: str  # 'facebook' | 'zalo'

    @abstractmethod
    async def verify_webhook(self, headers: dict, body: bytes) -> bool:
        """Verify the request signature/HMAC. Return True if valid."""

    @abstractmethod
    async def parse_event(self, payload: dict) -> list[InboundMessage]:
        """Convert raw webhook payload into normalized messages."""

    @abstractmethod
    async def send_message(self, integration: Any, recipient_id: str, text: str) -> None:
        """Send an outbound text reply via the platform's send API."""

    @abstractmethod
    async def fetch_profile(self, integration: Any, user_id: str) -> ProfileDTO:
        """Fetch user profile (name, avatar, optionally phone/address)."""

    @abstractmethod
    async def refresh_token(self, integration: Any) -> TokenRefreshResult:
        """Refresh the access token. Raise on failure (caller marks needs_reauth)."""
