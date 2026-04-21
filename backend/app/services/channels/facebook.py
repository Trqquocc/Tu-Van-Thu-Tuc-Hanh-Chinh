"""Facebook Messenger adapter — Graph API v19.0.

Docs:
- Send API: https://developers.facebook.com/docs/messenger-platform/send-messages
- Webhook: https://developers.facebook.com/docs/messenger-platform/webhooks
"""
import asyncio
import hashlib
import hmac
import logging
from datetime import datetime, timedelta, timezone

import httpx

from app.services.channels.base import ChannelAdapter, InboundMessage, ProfileDTO, TokenRefreshResult
from app.services.channels.crypto import decrypt
from app.services.channels.message_formatter import format_for_facebook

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
        """Send ``text`` to ``recipient_id``, formatted + chunked for Messenger.

        Messenger caps a single send at ~2000 chars; longer replies are
        split on paragraph boundaries by ``format_for_facebook``. Inserting a
        small delay between chunks prevents Messenger from coalescing them
        or delivering them out of order.
        """
        chunks = format_for_facebook(text)
        if not chunks:
            return
        token = decrypt(integration.access_token_enc)
        logger.info(
            "FB send_message: page=%s recipient=%s chunks=%d token_prefix=%s",
            integration.external_id, recipient_id, len(chunks), token[:12] + "...",
        )
        async with httpx.AsyncClient(timeout=10) as cli:
            for i, chunk in enumerate(chunks):
                if i > 0:
                    await asyncio.sleep(0.6)
                r = await cli.post(
                    f"{GRAPH}/me/messages",
                    params={"access_token": token},
                    json={"recipient": {"id": recipient_id}, "message": {"text": chunk}},
                )
                if r.status_code >= 400:
                    logger.error(
                        "FB send chunk %d/%d failed %s: %s",
                        i + 1, len(chunks), r.status_code, r.text,
                    )
                    r.raise_for_status()
                else:
                    logger.info("FB send chunk %d/%d OK: %s", i + 1, len(chunks), r.status_code)

    async def fetch_profile(self, integration, user_id: str) -> ProfileDTO:
        token = decrypt(integration.access_token_enc)
        page_id = integration.external_id
        async with httpx.AsyncClient(timeout=10) as cli:
            # Use Page-scoped User Profile API (works with pages_messaging permission)
            r = await cli.get(
                f"{GRAPH}/{page_id}/conversations",
                params={
                    "fields": "participants",
                    "user_id": user_id,
                    "access_token": token,
                },
            )
            # Fallback: try direct user lookup (works for app testers/admins)
            r2 = await cli.get(
                f"{GRAPH}/{user_id}",
                params={"fields": "name,profile_pic", "access_token": token},
            )
            name = None
            avatar_url = None
            if r2.status_code == 200:
                data = r2.json()
                name = data.get("name")
                avatar_url = data.get("profile_pic")
            elif r.status_code == 200:
                # Extract name from conversations/participants
                convs = (r.json() or {}).get("data", [])
                for conv in convs:
                    for p in (conv.get("participants") or {}).get("data", []):
                        if str(p.get("id")) == str(user_id):
                            name = p.get("name")
                            break
        return ProfileDTO(name=name, avatar_url=avatar_url, extra={})

    async def refresh_token(self, integration) -> TokenRefreshResult:
        """Proactively refresh FB tokens every ~27 days.

        Strategy:
        - If we still have the long-lived user token (refresh_token_enc), extend
          it via fb_exchange_token (rolls 60d window forward) then re-mint a
          fresh page access token from /{page_id}?fields=access_token.
        - Otherwise fall back to debug_token validity probe (legacy rows).
        Result: token_expires_at advances to now+27d so the scheduler refreshes
        again on the next cycle.
        """
        app_id = decrypt(integration.app_id_enc)
        app_secret = decrypt(integration.app_secret_enc)
        next_expiry = datetime.now(timezone.utc) + timedelta(days=27)

        if integration.refresh_token_enc:
            user_token = decrypt(integration.refresh_token_enc)
            async with httpx.AsyncClient(timeout=15) as cli:
                # 1. Extend long-lived user token (resets ~60d window)
                r = await cli.get(
                    f"{GRAPH}/oauth/access_token",
                    params={
                        "grant_type": "fb_exchange_token",
                        "client_id": app_id,
                        "client_secret": app_secret,
                        "fb_exchange_token": user_token,
                    },
                )
                if r.status_code >= 400:
                    raise RuntimeError(f"FB user token extend failed: {r.text}")
                new_user_token = r.json()["access_token"]
                # 2. Mint fresh page access token
                r = await cli.get(
                    f"{GRAPH}/{integration.external_id}",
                    params={"fields": "access_token", "access_token": new_user_token},
                )
                if r.status_code >= 400:
                    raise RuntimeError(f"FB page token mint failed: {r.text}")
                new_page_token = r.json().get("access_token")
                if not new_page_token:
                    raise RuntimeError("FB page token mint returned empty token")
            return TokenRefreshResult(
                access_token=new_page_token,
                refresh_token=new_user_token,
                expires_at=next_expiry,
            )

        # Legacy fallback: no user token stored — just verify page token still valid
        token = decrypt(integration.access_token_enc)
        async with httpx.AsyncClient(timeout=10) as cli:
            r = await cli.get(
                f"{GRAPH}/debug_token",
                params={"input_token": token, "access_token": f"{app_id}|{app_secret}"},
            )
            r.raise_for_status()
            data = (r.json() or {}).get("data") or {}
        if not data.get("is_valid"):
            raise RuntimeError(f"FB token invalid: {data.get('error')}")
        return TokenRefreshResult(access_token=token, expires_at=next_expiry)


facebook_adapter = FacebookAdapter()


# ---------------------------------------------------------------------------
# Helpers used by the connect flow (OAuth + manual). Module-level so they can
# be reused from API endpoints without instantiating the adapter.
# ---------------------------------------------------------------------------


async def fb_validate_page_token(page_id: str, page_access_token: str) -> dict:
    """Confirm `page_access_token` belongs to `page_id`. Returns page info dict.

    Raises ValueError on mismatch / invalid token.
    """
    async with httpx.AsyncClient(timeout=10) as cli:
        r = await cli.get(
            f"{GRAPH}/{page_id}",
            params={"fields": "id,name", "access_token": page_access_token},
        )
        if r.status_code >= 400:
            raise ValueError(f"FB validate failed: {r.status_code} {r.text}")
        data = r.json()
    if str(data.get("id")) != str(page_id):
        raise ValueError("Token does not belong to the supplied page_id")
    return data


async def fb_debug_token_expiry(
    input_token: str, app_id: str, app_secret: str
) -> datetime | None:
    """Return expiry datetime for a token. 0 = never expires → returns None."""
    async with httpx.AsyncClient(timeout=10) as cli:
        r = await cli.get(
            f"{GRAPH}/debug_token",
            params={"input_token": input_token, "access_token": f"{app_id}|{app_secret}"},
        )
        r.raise_for_status()
        data = (r.json() or {}).get("data") or {}
    if not data.get("is_valid"):
        raise ValueError(f"Token invalid: {data.get('error')}")
    exp = data.get("expires_at") or 0
    if exp:
        return datetime.fromtimestamp(exp, tz=timezone.utc)
    # expires_at=0 means never-expiring token — return None to skip auto-refresh
    return None


async def fb_subscribe_page_webhook(page_id: str, page_access_token: str) -> None:
    """Subscribe the app to messaging events on the given page.

    Raises on non-success — caller decides whether to abort or just warn.
    """
    fields = "messages,messaging_postbacks,message_deliveries,message_reads"
    async with httpx.AsyncClient(timeout=10) as cli:
        r = await cli.post(
            f"{GRAPH}/{page_id}/subscribed_apps",
            params={"subscribed_fields": fields, "access_token": page_access_token},
        )
        if r.status_code >= 400:
            logger.error("FB subscribe_apps failed %s: %s", r.status_code, r.text)
            raise RuntimeError(f"subscribe_apps failed: {r.text}")
