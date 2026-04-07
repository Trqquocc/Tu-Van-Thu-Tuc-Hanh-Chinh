"""Facebook Messenger adapter — Graph API v19.0.

Docs:
- Send API: https://developers.facebook.com/docs/messenger-platform/send-messages
- Webhook: https://developers.facebook.com/docs/messenger-platform/webhooks
"""
import hashlib
import hmac
import logging
from datetime import datetime, timedelta, timezone

import httpx

from app.services.channels.base import ChannelAdapter, InboundMessage, ProfileDTO, TokenRefreshResult
from app.services.channels.crypto import decrypt

logger = logging.getLogger(__name__)

GRAPH = "https://graph.facebook.com/v19.0"


class FacebookAdapter(ChannelAdapter):
    platform = "facebook"

    async def verify_webhook(self, headers: dict, body: bytes, app_secret: str | None = None) -> bool:
        sig = headers.get("x-hub-signature-256") or headers.get("X-Hub-Signature-256")
        if not sig or not app_secret:
            return False
        expected = "sha256=" + hmac.new(app_secret.encode(), body, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, sig)

    async def parse_event(self, payload: dict) -> list[InboundMessage]:
        out: list[InboundMessage] = []
        for entry in payload.get("entry", []):
            for event in entry.get("messaging", []):
                msg = event.get("message") or {}
                text = msg.get("text", "")
                if not text:
                    continue
                sender = (event.get("sender") or {}).get("id")
                if not sender:
                    continue
                ts_ms = event.get("timestamp", 0)
                out.append(
                    InboundMessage(
                        external_user_id=sender,
                        text=text,
                        timestamp=datetime.fromtimestamp(ts_ms / 1000, tz=timezone.utc),
                        raw=event,
                    )
                )
        return out

    async def send_message(self, integration, recipient_id: str, text: str) -> None:
        token = decrypt(integration.access_token_enc)
        async with httpx.AsyncClient(timeout=10) as cli:
            r = await cli.post(
                f"{GRAPH}/me/messages",
                params={"access_token": token},
                json={"recipient": {"id": recipient_id}, "message": {"text": text}},
            )
            if r.status_code >= 400:
                logger.error("FB send failed %s: %s", r.status_code, r.text)
                r.raise_for_status()

    async def fetch_profile(self, integration, user_id: str) -> ProfileDTO:
        token = decrypt(integration.access_token_enc)
        async with httpx.AsyncClient(timeout=10) as cli:
            r = await cli.get(
                f"{GRAPH}/{user_id}",
                params={"fields": "name,first_name,last_name,profile_pic", "access_token": token},
            )
            r.raise_for_status()
            data = r.json()
        return ProfileDTO(name=data.get("name"), avatar_url=data.get("profile_pic"), extra=data)

    async def refresh_token(self, integration) -> TokenRefreshResult:
        """FB Page token doesn't auto-refresh. We probe debug_token to verify validity.

        If still valid → return same token with new expires_at.
        If expired → raise (caller marks needs_reauth).
        """
        token = decrypt(integration.access_token_enc)
        app_id = decrypt(integration.app_id_enc)
        app_secret = decrypt(integration.app_secret_enc)
        async with httpx.AsyncClient(timeout=10) as cli:
            r = await cli.get(
                f"{GRAPH}/debug_token",
                params={"input_token": token, "access_token": f"{app_id}|{app_secret}"},
            )
            r.raise_for_status()
            data = (r.json() or {}).get("data") or {}
        if not data.get("is_valid"):
            raise RuntimeError(f"FB token invalid: {data.get('error')}")
        exp_ts = data.get("expires_at") or 0
        # 0 = never expires (long-lived page token)
        expires_at = datetime.fromtimestamp(exp_ts, tz=timezone.utc) if exp_ts else datetime.now(timezone.utc) + timedelta(days=60)
        return TokenRefreshResult(access_token=token, expires_at=expires_at)


facebook_adapter = FacebookAdapter()
