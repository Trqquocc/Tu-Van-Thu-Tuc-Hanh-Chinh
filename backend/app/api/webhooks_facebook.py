"""Facebook Messenger webhook — global + per-app endpoints.

Per-app routing (/webhooks/facebook/{fb_app_id}):
- fb_app_id is the Facebook App ID string (e.g. "917011804299928"), NOT a UUID.
- GET verifies hub.verify_token against Connection.verify_token where
  platform='facebook' AND app_id=fb_app_id; on success marks webhook_subscribed=True.
- POST verifies X-Hub-Signature-256 using the Connection's decrypted app_secret,
  then resolves integrations by page_id within that connection's context.

Legacy global endpoint (/webhooks/facebook) kept for backward compatibility:
- Uses settings.fb_webhook_verify_token for GET verification.
- POST resolves any integration by page_id regardless of app context.
"""
import logging

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import PlainTextResponse
from sqlalchemy import select

from app.config import settings
from app.database import async_session
from app.models.channel_integration import ChannelIntegration
from app.models.connection import Connection
from app.services.channels.crypto import decrypt
from app.services.channels.dedupe import is_duplicate
from app.services.channels.facebook import facebook_adapter
from app.services.channels.ingest import ingest_inbound
from app.services.rate_limiter import webhook_limiter

logger = logging.getLogger(__name__)
router = APIRouter()


# ---------------------------------------------------------------------------
# Shared helpers
# ---------------------------------------------------------------------------


async def _find_integration_by_page(db, page_id: str) -> ChannelIntegration | None:
    r = await db.execute(
        select(ChannelIntegration).where(
            ChannelIntegration.platform == "facebook",
            ChannelIntegration.external_id == page_id,
        )
    )
    return r.scalar_one_or_none()


async def _find_integration_by_page_and_connection(
    db, page_id: str, connection_id
) -> ChannelIntegration | None:
    """Prefer integration that matches the receiving Connection; fall back to any page match."""
    r = await db.execute(
        select(ChannelIntegration).where(
            ChannelIntegration.platform == "facebook",
            ChannelIntegration.external_id == page_id,
            ChannelIntegration.connection_id == connection_id,
        )
    )
    integration = r.scalar_one_or_none()
    if integration:
        return integration

    # Fallback: check via legacy facebook_app_id column for rows not yet backfilled
    r2 = await db.execute(
        select(ChannelIntegration).where(
            ChannelIntegration.platform == "facebook",
            ChannelIntegration.external_id == page_id,
            ChannelIntegration.facebook_app_id == connection_id,
        )
    )
    integration = r2.scalar_one_or_none()
    if integration:
        return integration

    # Last resort: find by page_id without app constraint (legacy or misconfigured)
    integration = await _find_integration_by_page(db, page_id)
    if integration:
        logger.warning(
            "FB webhook connection_id=%s page=%s: integration belongs to different connection (%s)",
            connection_id,
            page_id,
            integration.connection_id,
        )
    return integration


async def _process_entries(entries: list, integrations: dict, body: bytes, org_id=None) -> dict:
    """Dedupe + ingest entries using resolved integrations map. Returns response dict."""
    if await is_duplicate("facebook", body):
        logger.info("FB webhook dedupe: skipping duplicate payload")
        return {"ok": True, "dedup": True}
    for entry in entries:
        pid = str(entry.get("id") or "")
        integration = integrations.get(pid)
        if not integration:
            continue
        messages = await facebook_adapter.parse_event({"entry": [entry]})
        for msg in messages:
            await ingest_inbound(integration, msg, org_id=org_id)
    return {"ok": True}


# ---------------------------------------------------------------------------
# Per-app endpoints: GET/POST /webhooks/facebook/{fb_app_id}
# (fb_app_id is the FacebookApp.app_id string, e.g. "123456789")
# ---------------------------------------------------------------------------


@router.get("/webhooks/facebook/{fb_app_id}")
async def fb_verify_per_app(
    fb_app_id: str,
    hub_mode: str = Query(alias="hub.mode", default=""),
    hub_verify_token: str = Query(alias="hub.verify_token", default=""),
    hub_challenge: str = Query(alias="hub.challenge", default=""),
):
    """Verify webhook ownership for a specific Connection (platform='facebook').

    fb_app_id is the Facebook App ID string (e.g. "917011804299928"), NOT a UUID.
    Looks up Connection where platform='facebook' AND app_id=fb_app_id.
    On success marks Connection.webhook_subscribed = True.
    """
    async with async_session() as db:
        r = await db.execute(
            select(Connection).where(
                Connection.platform == "facebook",
                Connection.app_id == fb_app_id,
            )
        )
        conn = r.scalar_one_or_none()
    if not conn:
        raise HTTPException(404, "Facebook Connection not found")
    if hub_mode != "subscribe" or hub_verify_token != conn.verify_token:
        raise HTTPException(403, "Invalid verify token")

    # Mark webhook as subscribed on first successful verification
    if not conn.webhook_subscribed:
        async with async_session() as db:
            refreshed = await db.get(Connection, conn.id)
            if refreshed:
                refreshed.webhook_subscribed = True
                await db.commit()
        logger.info("FB Connection %s (%s) webhook verified and marked subscribed", conn.name, fb_app_id)

    return PlainTextResponse(hub_challenge)


@router.post("/webhooks/facebook/{fb_app_id}")
async def fb_event_per_app(fb_app_id: str, request: Request):
    """Receive webhook events for a specific Connection (platform='facebook').

    fb_app_id is the Facebook App ID string (e.g. "917011804299928"), NOT a UUID.
    Looks up Connection where platform='facebook' AND app_id=fb_app_id.
    """
    rate_key = f"fb:{fb_app_id}"
    if not webhook_limiter.allow(rate_key):
        raise HTTPException(429, "Too many requests")

    body = await request.body()
    payload = await request.json()
    entries = payload.get("entry", []) or []
    if not entries:
        return {"ok": True, "empty": True}

    async with async_session() as db:
        r = await db.execute(
            select(Connection).where(
                Connection.platform == "facebook",
                Connection.app_id == fb_app_id,
            )
        )
        conn = r.scalar_one_or_none()
        if not conn:
            logger.warning("FB webhook: unknown app_id=%s (no matching Connection)", fb_app_id)
            return {"ok": True, "unknown_app": True}

        app_secret = decrypt(conn.app_secret_enc)
        valid = await facebook_adapter.verify_webhook(dict(request.headers), body, app_secret=app_secret)
        if not valid:
            raise HTTPException(403, "Invalid signature")

        # Resolve integrations per page within this connection's context
        page_ids = {str(e.get("id")) for e in entries if e.get("id")}
        integrations: dict[str, ChannelIntegration] = {}
        for pid in page_ids:
            i = await _find_integration_by_page_and_connection(db, pid, conn.id)
            if i:
                integrations[pid] = i

    if not integrations:
        logger.warning("FB webhook connection=%s: no integration for pages %s", fb_app_id, page_ids)
        return {"ok": True, "unknown_page": True}

    return await _process_entries(entries, integrations, body, org_id=conn.organization_id)


# ---------------------------------------------------------------------------
# Legacy global endpoint — backward compat (uses settings.fb_webhook_verify_token)
# ---------------------------------------------------------------------------


@router.get("/webhooks/facebook")
async def fb_verify(
    hub_mode: str = Query(alias="hub.mode", default=""),
    hub_verify_token: str = Query(alias="hub.verify_token", default=""),
    hub_challenge: str = Query(alias="hub.challenge", default=""),
):
    expected = settings.fb_webhook_verify_token
    if not expected or hub_mode != "subscribe" or hub_verify_token != expected:
        raise HTTPException(403, "Invalid verify token")
    return PlainTextResponse(hub_challenge)


@router.post("/webhooks/facebook")
async def fb_event(request: Request):
    if not webhook_limiter.allow("fb:global"):
        raise HTTPException(429, "Too many requests")
    body = await request.body()
    payload = await request.json()
    entries = payload.get("entry", []) or []
    if not entries:
        return {"ok": True, "empty": True}

    # Resolve integrations for every page id present in the payload.
    page_ids = {str(e.get("id")) for e in entries if e.get("id")}
    async with async_session() as db:
        integrations: dict[str, ChannelIntegration] = {}
        for pid in page_ids:
            i = await _find_integration_by_page(db, pid)
            if i:
                integrations[pid] = i

    if not integrations:
        logger.warning("FB webhook: no integration for pages %s", page_ids)
        return {"ok": True, "unknown_page": True}

    # Signature verify against any one integration's app_secret.
    sample = next(iter(integrations.values()))
    app_secret = decrypt(sample.app_secret_enc)
    valid = await facebook_adapter.verify_webhook(dict(request.headers), body, app_secret=app_secret)
    if not valid:
        raise HTTPException(403, "Invalid signature")

    return await _process_entries(entries, integrations, body)
