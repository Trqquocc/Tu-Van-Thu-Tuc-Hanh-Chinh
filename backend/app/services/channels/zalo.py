"""Zalo OA adapter — OpenAPI v3.0.

Docs:
- OAuth: https://developers.zalo.me/docs/api/official-account-api/tham-khao/access-token
- Send: https://developers.zalo.me/docs/api/official-account-api/tin-nhan-cs/api-gui-tin-nhan
- Profile: https://developers.zalo.me/docs/api/official-account-api/quan-ly-nguoi-quan-tam/api-thong-tin-nguoi-quan-tam
"""
import hashlib
import hmac
import json
import logging
from datetime import datetime, timedelta, timezone

import httpx

from app.services.channels.base import ChannelAdapter, InboundMessage, ProfileDTO, TokenRefreshResult
from app.services.channels.crypto import decrypt

logger = logging.getLogger(__name__)

OAUTH = "https://oauth.zaloapp.com/v4/oa/access_token"
OPENAPI = "https://openapi.zalo.me/v3.0/oa"


class ZaloAdapter(ChannelAdapter):
    platform = "zalo"

    async def verify_webhook(self, headers: dict, body: bytes, app_secret: str | None = None, app_id: str = "") -> bool:
        sig = headers.get("x-zevent-signature") or headers.get("X-ZEvent-Signature")
        timestamp = headers.get("x-zevent-timestamp") or headers.get("X-ZEvent-Timestamp") or ""
        if not sig or not app_secret:
            return False
        raw_body = body.decode("utf-8", "ignore")
        sig_val = sig.replace("mac=", "") if sig.startswith("mac=") else sig
        # Try all possible formulas with SHA256 and HMAC-SHA256
        attempts = {}
        for name, data in [
            ("appId+body+ts+secret", app_id + raw_body + timestamp + app_secret),
            ("secret+body+ts", app_secret + raw_body + timestamp),
            ("appId+body+secret", app_id + raw_body + app_secret),
            ("secret+body", app_secret + raw_body),
            ("body+secret", raw_body + app_secret),
        ]:
            attempts[f"sha256({name})"] = hashlib.sha256(data.encode()).hexdigest()
        # HMAC variants
        for name, key, msg in [
            ("hmac(secret,body)", app_secret.encode(), body),
            ("hmac(secret,bodyStr)", app_secret.encode(), raw_body.encode()),
            ("hmac(appId,body)", app_id.encode(), body),
        ]:
            attempts[name] = hmac.new(key, msg, hashlib.sha256).hexdigest()
        for name, mac in attempts.items():
            if hmac.compare_digest(mac, sig_val):
                print(f"[ZALO SIG] MATCH: {name}", flush=True)
                return True
        print(f"[ZALO SIG] NO MATCH. expected={sig_val[:16]}..., secret_pre={app_secret[:6]}, body_first100={raw_body[:100]}", flush=True)
        for name, mac in attempts.items():
            print(f"  {name} = {mac[:16]}...", flush=True)
        return False

    async def parse_event(self, payload: dict) -> list[InboundMessage]:
        evt = payload.get("event_name", "")
        if evt not in ("user_send_text", "user_send_image", "user_send_link"):
            return []
        sender = (payload.get("sender") or {}).get("id")
        msg = payload.get("message") or {}
        text = msg.get("text", "")
        ts_ms = int(payload.get("timestamp", 0))
        if not sender:
            return []
        return [
            InboundMessage(
                external_user_id=sender,
                text=text,
                timestamp=datetime.fromtimestamp(ts_ms / 1000, tz=timezone.utc) if ts_ms else datetime.now(timezone.utc),
                raw=payload,
            )
        ]

    async def send_message(self, integration, recipient_id: str, text: str) -> None:
        token = decrypt(integration.access_token_enc)
        async with httpx.AsyncClient(timeout=10) as cli:
            r = await cli.post(
                f"{OPENAPI}/message/cs",
                headers={"access_token": token, "Content-Type": "application/json"},
                json={"recipient": {"user_id": recipient_id}, "message": {"text": text}},
            )
            data = r.json()
            if data.get("error", 0) != 0:
                logger.error("Zalo send error: %s", data)
                raise RuntimeError(f"Zalo send error: {data}")

    async def fetch_profile(self, integration, user_id: str) -> ProfileDTO:
        token = decrypt(integration.access_token_enc)
        async with httpx.AsyncClient(timeout=10) as cli:
            r = await cli.get(
                f"{OPENAPI}/user/detail",
                headers={"access_token": token},
                params={"data": json.dumps({"user_id": user_id})},
            )
            r.raise_for_status()
            data = (r.json() or {}).get("data") or {}
        shared = data.get("shared_info") or {}
        return ProfileDTO(
            name=data.get("display_name"),
            avatar_url=data.get("avatar"),
            phone=shared.get("phone"),
            address=shared.get("address"),
            city=shared.get("city"),
            extra=data,
        )

    async def refresh_token(self, integration) -> TokenRefreshResult:
        refresh = decrypt(integration.refresh_token_enc)
        app_id = decrypt(integration.app_id_enc)
        app_secret = decrypt(integration.app_secret_enc)
        if not refresh:
            raise RuntimeError("Missing refresh_token for Zalo OA")
        async with httpx.AsyncClient(timeout=10) as cli:
            r = await cli.post(
                OAUTH,
                headers={"secret_key": app_secret},
                data={"refresh_token": refresh, "app_id": app_id, "grant_type": "refresh_token"},
            )
            r.raise_for_status()
            data = r.json()
        if "access_token" not in data:
            raise RuntimeError(f"Zalo refresh failed: {data}")
        ttl = int(data.get("expires_in", 90000))  # ~25h
        return TokenRefreshResult(
            access_token=data["access_token"],
            refresh_token=data.get("refresh_token", refresh),
            expires_at=datetime.now(timezone.utc) + timedelta(seconds=ttl),
        )


zalo_adapter = ZaloAdapter()
