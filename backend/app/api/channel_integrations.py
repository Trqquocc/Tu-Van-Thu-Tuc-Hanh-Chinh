"""REST API + OAuth for channel integrations (Facebook & Zalo).

Endpoints:
- GET    /api/channels/{channel_id}/integrations                    — list
- DELETE /api/channels/{channel_id}/integrations/{platform}         — disconnect
- POST   /api/channels/{channel_id}/integrations/{platform}/refresh — manual refresh
- POST   /api/channels/{channel_id}/integrations/{platform}/oauth-start — returns redirect URL
- GET    /api/channels/oauth/{platform}/callback                    — OAuth callback

Credentials are passed via POST body (never URL query) and persisted Fernet-encrypted
both in the oauth_states table (for callback handoff) and the integrations table.
"""
import base64
import hashlib
import json
import logging
import secrets
import urllib.parse
from datetime import datetime, timedelta, timezone
from typing import Optional
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import RedirectResponse
from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from app.config import settings
from app.database import get_db
from app.models.channel_integration import ChannelIntegration
from app.models.connection import Connection
from app.models.facebook_app import FacebookApp
from app.models.oauth_pending import OAuthPending
from app.models.oauth_state import OAuthState
from app.models.widget_config import WidgetConfig
from app.services.audit import audit
from app.services.auth import get_current_agent, require_admin
from app.services.channels.crypto import decrypt, encrypt
from app.services.org_context import get_current_org_id
from app.services.channels.facebook import (
    fb_debug_token_expiry,
    fb_subscribe_page_webhook,
    fb_validate_page_token,
)
from app.services.channels.token_scheduler import refresh_expiring_tokens

logger = logging.getLogger(__name__)
router = APIRouter()

OAUTH_STATE_TTL = timedelta(minutes=10)
OAUTH_PENDING_TTL = timedelta(minutes=10)


class OAuthStartBody(BaseModel):
    # Legacy: raw credentials (still accepted for Zalo and direct usage)
    app_id: str | None = None
    app_secret: str | None = None
    # Preferred: reference a managed Connection (FB or Zalo) by UUID
    connection_id: str | None = None
    # DEPRECATED alias — kept for 1 release; maps to connection_id internally
    facebook_app_id: str | None = None


def _serialize(i: ChannelIntegration) -> dict:
    # Single global endpoint per platform; routing happens by page/oa id in payload.
    webhook_url = f"{settings.public_base_url}/webhooks/{i.platform}"
    return {
        "id": str(i.id),
        "channel_id": str(i.channel_id),
        "platform": i.platform,
        "external_id": i.external_id,
        "display_name": i.display_name,
        "status": i.status,
        "token_expires_at": i.token_expires_at.isoformat() if i.token_expires_at else None,
        "last_refreshed_at": i.last_refreshed_at.isoformat() if i.last_refreshed_at else None,
        "verify_token": i.verify_token,
        "webhook_url": webhook_url,
        # connection_id is the unified FK; facebook_app_id retained for frontend compat (Phase 03)
        "connection_id": str(i.connection_id) if i.connection_id else None,
        "facebook_app_id": str(i.facebook_app_id) if i.facebook_app_id else None,
    }


async def _upsert_integration_safe(db, **kwargs) -> ChannelIntegration:
    """Wrap _upsert_integration to translate FB unique-page violation into 409."""
    try:
        return await _upsert_integration(db, **kwargs)
    except IntegrityError as e:
        await db.rollback()
        if "uq_channel_integ_fb_external" in str(e.orig):
            raise HTTPException(
                409,
                "Page Facebook này đã được liên kết với một channel khác trong hệ thống.",
            )
        raise


async def _cleanup_expired_states(db) -> None:
    await db.execute(delete(OAuthState).where(OAuthState.expires_at <= datetime.now(timezone.utc)))


async def _pop_state(db, state: str) -> OAuthState | None:
    row = await db.get(OAuthState, state)
    if not row:
        return None
    if row.is_expired():
        await db.delete(row)
        await db.commit()
        return None
    # Single-use: delete after reading
    snapshot = OAuthState(
        state=row.state,
        channel_id=row.channel_id,
        platform=row.platform,
        app_id_enc=row.app_id_enc,
        app_secret_enc=row.app_secret_enc,
        facebook_app_id=row.facebook_app_id,
        connection_id=row.connection_id,
        code_verifier=row.code_verifier,
        created_at=row.created_at,
        expires_at=row.expires_at,
    )
    await db.delete(row)
    await db.commit()
    return snapshot


async def _assert_channel_org(db, channel_id: UUID, org_id: Optional[UUID]) -> None:
    """Raise 404 if the channel does not belong to org_id (when org_id is set)."""
    if org_id is None:
        return
    widget = await db.get(WidgetConfig, channel_id)
    if not widget or widget.organization_id != org_id:
        raise HTTPException(404, "Channel not found")


@router.get("/api/channels/{channel_id}/integrations")
async def list_integrations(
    channel_id: UUID,
    db=Depends(get_db),
    _=Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
):
    await _assert_channel_org(db, channel_id, org_id)
    rows = (
        await db.execute(select(ChannelIntegration).where(ChannelIntegration.channel_id == channel_id))
    ).scalars().all()
    return [_serialize(i) for i in rows]


@router.delete("/api/channels/{channel_id}/integrations/{platform}")
async def delete_integration(
    channel_id: UUID,
    platform: str,
    request: Request,
    db=Depends(get_db),
    agent=Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
):
    await _assert_channel_org(db, channel_id, org_id)
    r = await db.execute(
        select(ChannelIntegration).where(
            ChannelIntegration.channel_id == channel_id, ChannelIntegration.platform == platform
        )
    )
    i = r.scalar_one_or_none()
    if not i:
        raise HTTPException(404)
    await audit(
        db, agent, "channel.integration.disconnect",
        target_type="channel_integration", target_id=str(i.id),
        meta={"platform": platform, "channel_id": str(channel_id)}, request=request,
    )
    await db.delete(i)
    await db.commit()
    return {"ok": True}


@router.post("/api/channels/{channel_id}/integrations/{platform}/refresh")
async def manual_refresh(
    channel_id: UUID,
    platform: str,
    request: Request,
    db=Depends(get_db),
    agent=Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
):
    """Trigger an immediate refresh across all due integrations."""
    await _assert_channel_org(db, channel_id, org_id)
    await audit(
        db, agent, "channel.integration.refresh_manual",
        target_type="channel_integration", target_id=None,
        meta={"platform": platform, "channel_id": str(channel_id)}, request=request,
    )
    await db.commit()
    await refresh_expiring_tokens()
    return {"ok": True}


# ---------- OAuth start (POST so secrets stay in body) ----------


@router.post("/api/channels/{channel_id}/integrations/{platform}/oauth-start")
async def oauth_start(
    channel_id: UUID,
    platform: str,
    body: OAuthStartBody,
    db=Depends(get_db),
    _=Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
):
    await _assert_channel_org(db, channel_id, org_id)
    if platform not in ("facebook", "zalo"):
        raise HTTPException(400, "Unknown platform")

    # --- Resolve app credentials ---
    # Priority: connection_id (new) → facebook_app_id (deprecated alias) → raw app_id/app_secret
    resolved_connection_id = None
    resolved_fb_app_id = None  # kept for backward compat dual-write

    # Normalise: facebook_app_id is a deprecated alias for connection_id
    raw_conn_ref = body.connection_id or body.facebook_app_id
    if raw_conn_ref:
        if body.facebook_app_id and not body.connection_id:
            logger.warning(
                "oauth_start: facebook_app_id is deprecated — use connection_id instead"
            )
        try:
            conn_uuid = UUID(raw_conn_ref)
        except ValueError:
            raise HTTPException(400, "Invalid connection_id format")

        # Try Connection table first (new path)
        conn = await db.get(Connection, conn_uuid)
        if conn:
            if conn.platform != platform:
                raise HTTPException(
                    400,
                    f"Connection platform '{conn.platform}' does not match requested platform '{platform}'",
                )
            app_id = conn.app_id
            app_secret = decrypt(conn.app_secret_enc)
            resolved_connection_id = conn.id
            # Also populate legacy column if a FacebookApp row exists with same id
            fb_app = await db.get(FacebookApp, conn_uuid)
            if fb_app:
                resolved_fb_app_id = fb_app.id
        else:
            # Fallback: check legacy FacebookApp table (supports old UUIDs during transition)
            fb_app = await db.get(FacebookApp, conn_uuid)
            if not fb_app:
                raise HTTPException(404, "Connection not found")
            logger.warning(
                "oauth_start: connection_id %s resolved via legacy FacebookApp table", conn_uuid
            )
            app_id = fb_app.app_id
            app_secret = decrypt(fb_app.app_secret_enc)
            resolved_fb_app_id = fb_app.id
    else:
        if not body.app_id or not body.app_secret:
            raise HTTPException(400, "Provide connection_id or both app_id and app_secret")
        app_id = body.app_id
        app_secret = body.app_secret

    await _cleanup_expired_states(db)
    state = secrets.token_urlsafe(32)
    db.add(
        OAuthState(
            state=state,
            channel_id=str(channel_id),
            platform=platform,
            app_id_enc=encrypt(app_id),
            app_secret_enc=encrypt(app_secret),
            facebook_app_id=resolved_fb_app_id,
            connection_id=resolved_connection_id,
            expires_at=datetime.now(timezone.utc) + OAUTH_STATE_TTL,
        )
    )
    await db.commit()
    if platform == "facebook":
        redirect_uri = f"{settings.public_base_url}/api/channels/oauth/facebook/callback"
        url = (
            "https://www.facebook.com/v19.0/dialog/oauth"
            f"?client_id={app_id}&redirect_uri={redirect_uri}&state={state}"
            "&scope=pages_show_list,pages_messaging,pages_manage_metadata,pages_read_engagement"
        )
    else:  # zalo — PKCE required for v4 OA OAuth
        redirect_uri = f"{settings.public_base_url}/api/channels/oauth/zalo/callback/"
        # Generate PKCE code_verifier and code_challenge
        code_verifier = secrets.token_urlsafe(64)
        code_challenge = base64.urlsafe_b64encode(
            hashlib.sha256(code_verifier.encode()).digest()
        ).rstrip(b"=").decode()
        # Save code_verifier to oauth_state for token exchange
        oauth_state = await db.get(OAuthState, state)
        if oauth_state:
            oauth_state.code_verifier = code_verifier
            await db.commit()
        url = (
            "https://oauth.zaloapp.com/v4/oa/permission"
            f"?app_id={app_id}"
            f"&redirect_uri={urllib.parse.quote(redirect_uri, safe='')}"
            f"&state={state}"
            f"&code_challenge={code_challenge}"
            "&code_challenge_method=S256"
        )
    return {"redirect_url": url}


# ---------- OAuth callback ----------


@router.get("/api/channels/oauth/facebook/callback")
async def fb_callback(
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    error_description: str | None = None,
    db=Depends(get_db),
):
    """OAuth callback — exchange code, fetch pages, stash to oauth_pending.

    The user does NOT get an integration created here; they're redirected to
    the page picker UI which then POSTs the chosen page_id back to us.
    """
    # Handle Facebook error responses (user denied, permissions issue, etc.)
    if error:
        frontend = (settings.frontend_url or settings.public_base_url).rstrip("/")
        err_msg = urllib.parse.quote(error_description or error)
        return RedirectResponse(f"{frontend}/channels?fb_error={err_msg}")
    if not code or not state:
        raise HTTPException(400, "Missing code or state from Facebook OAuth")
    ctx = await _pop_state(db, state)
    if not ctx or ctx.platform != "facebook":
        raise HTTPException(400, "Invalid or expired state")
    app_id = decrypt(ctx.app_id_enc)
    app_secret = decrypt(ctx.app_secret_enc)
    redirect_uri = f"{settings.public_base_url}/api/channels/oauth/facebook/callback"
    async with httpx.AsyncClient(timeout=15) as cli:
        r = await cli.get(
            "https://graph.facebook.com/v19.0/oauth/access_token",
            params={
                "client_id": app_id,
                "client_secret": app_secret,
                "redirect_uri": redirect_uri,
                "code": code,
            },
        )
        r.raise_for_status()
        short_token = r.json()["access_token"]
        r = await cli.get(
            "https://graph.facebook.com/v19.0/oauth/access_token",
            params={
                "grant_type": "fb_exchange_token",
                "client_id": app_id,
                "client_secret": app_secret,
                "fb_exchange_token": short_token,
            },
        )
        r.raise_for_status()
        long_user_token = r.json()["access_token"]
        r = await cli.get(
            "https://graph.facebook.com/v19.0/me/accounts",
            params={"access_token": long_user_token, "fields": "id,name,access_token,picture"},
        )
        r.raise_for_status()
        pages = r.json().get("data", [])
    frontend = (settings.frontend_url or settings.public_base_url).rstrip("/")
    # Prefer redirecting to the connection detail page, where the fb_pick
    # handler lives; fall back to legacy /channels path for older flows.
    base = (
        f"{frontend}/connections/{ctx.connection_id}"
        if ctx.connection_id
        else f"{frontend}/channels?selected_channel={ctx.channel_id}"
    )
    sep = "&" if "?" in base else "?"
    if not pages:
        return RedirectResponse(f"{base}{sep}fb_error=no_pages")

    # Encrypt each page access token separately so the picker endpoint can
    # serve a sanitized list (without tokens) while the chosen one stays usable.
    pages_payload = [
        {
            "id": p["id"],
            "name": p.get("name") or p["id"],
            "picture": (((p.get("picture") or {}).get("data") or {}).get("url")),
            "access_token_enc": encrypt(p["access_token"]),
        }
        for p in pages
    ]
    pending_id = secrets.token_urlsafe(32)
    db.add(
        OAuthPending(
            pending_id=pending_id,
            channel_id=ctx.channel_id,
            platform="facebook",
            app_id_enc=encrypt(app_id),
            app_secret_enc=encrypt(app_secret),
            user_token_enc=encrypt(long_user_token),
            pages_json=json.dumps(pages_payload),
            facebook_app_id=ctx.facebook_app_id,
            connection_id=ctx.connection_id,
            expires_at=datetime.now(timezone.utc) + OAUTH_PENDING_TTL,
        )
    )
    await db.commit()
    return RedirectResponse(f"{base}{sep}fb_pick={pending_id}")


# ---------- FB pending picker ----------


@router.get("/api/channels/oauth/facebook/pending/{pending_id}")
async def fb_pending_get(
    pending_id: str, db=Depends(get_db), _=Depends(require_admin)
):
    row = await db.get(OAuthPending, pending_id)
    if not row or row.is_expired() or row.platform != "facebook":
        raise HTTPException(404, "Pending session not found or expired")
    pages = json.loads(row.pages_json)
    # Strip encrypted tokens before returning
    return {
        "pending_id": pending_id,
        "channel_id": row.channel_id,
        "expires_at": row.expires_at.isoformat(),
        "pages": [{"id": p["id"], "name": p["name"], "picture": p.get("picture")} for p in pages],
    }


class FbSelectPageBody(BaseModel):
    pending_id: str
    page_id: str


@router.post("/api/channels/{channel_id}/integrations/facebook/select-page")
async def fb_select_page(
    channel_id: UUID,
    body: FbSelectPageBody,
    request: Request,
    db=Depends(get_db),
    agent=Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
):
    await _assert_channel_org(db, channel_id, org_id)
    row = await db.get(OAuthPending, body.pending_id)
    if not row or row.is_expired() or row.platform != "facebook":
        raise HTTPException(404, "Pending session not found or expired")
    if row.channel_id != str(channel_id):
        raise HTTPException(403, "Pending session belongs to another channel")
    pages = json.loads(row.pages_json)
    chosen = next((p for p in pages if p["id"] == body.page_id), None)
    if not chosen:
        raise HTTPException(400, "Page not in pending list")

    app_id = decrypt(row.app_id_enc)
    app_secret = decrypt(row.app_secret_enc)
    page_token = decrypt(chosen["access_token_enc"])
    # Long-lived user token (~60d) — kept as refresh_token so the scheduler can
    # extend it via fb_exchange_token and re-mint page tokens every ~27 days.
    user_token = decrypt(row.user_token_enc)

    # Auto subscribe webhook (best-effort: surface error to user if it fails)
    try:
        await fb_subscribe_page_webhook(body.page_id, page_token)
    except Exception as e:
        logger.warning("FB subscribe failed for page %s: %s", body.page_id, e)
        raise HTTPException(502, f"Subscribe webhook failed: {e}")

    # Page tokens obtained via long-lived user token are never-expiring.
    # Set expires_at=None so the scheduler skips refresh for permanent tokens.
    integration = await _upsert_integration_safe(
        db,
        channel_id=channel_id,
        platform="facebook",
        external_id=body.page_id,
        display_name=chosen.get("name"),
        app_id=app_id,
        app_secret=app_secret,
        access_token=page_token,
        refresh_token=user_token,
        expires_at=None,
        verify_token=secrets.token_urlsafe(24),
        facebook_app_id=row.facebook_app_id,
        connection_id=row.connection_id,
    )
    await db.delete(row)
    await audit(
        db, agent, "channel.integration.connect_oauth",
        target_type="channel_integration", target_id=str(integration.id),
        meta={
            "platform": "facebook",
            "page_id": body.page_id,
            "connection_id": str(row.connection_id) if row.connection_id else None,
            "facebook_app_id": str(row.facebook_app_id) if row.facebook_app_id else None,
        },
        request=request,
    )
    await db.commit()
    return _serialize(integration)


# ---------- FB manual connect ----------


class FbManualBody(BaseModel):
    page_id: str
    page_access_token: str
    # Either supply raw credentials or reference a managed Connection by UUID
    app_id: str | None = None
    app_secret: str | None = None
    connection_id: str | None = None
    # DEPRECATED alias — kept for 1 release; maps to connection_id internally
    facebook_app_id: str | None = None


@router.post("/api/channels/{channel_id}/integrations/facebook/manual")
async def fb_manual_connect(
    channel_id: UUID,
    body: FbManualBody,
    request: Request,
    db=Depends(get_db),
    agent=Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
):
    """Manual FB connect — user supplies page_id + page_access_token.

    App credentials come from either a managed FacebookApp (facebook_app_id)
    or raw app_id/app_secret. Backend verifies the token, computes expiry via
    debug_token, auto-subscribes the webhook, generates a verify_token.
    """
    await _assert_channel_org(db, channel_id, org_id)
    # Resolve app credentials — connection_id preferred; facebook_app_id is deprecated alias
    resolved_connection_id = None
    resolved_fb_app_id = None
    raw_conn_ref = body.connection_id or body.facebook_app_id
    if raw_conn_ref:
        if body.facebook_app_id and not body.connection_id:
            logger.warning("fb_manual_connect: facebook_app_id is deprecated — use connection_id")
        try:
            conn_uuid = UUID(raw_conn_ref)
        except ValueError:
            raise HTTPException(400, "Invalid connection_id format")
        conn = await db.get(Connection, conn_uuid)
        if conn:
            if conn.platform != "facebook":
                raise HTTPException(400, "Connection is not a Facebook connection")
            app_id = conn.app_id
            app_secret = decrypt(conn.app_secret_enc)
            resolved_connection_id = conn.id
            fb_app = await db.get(FacebookApp, conn_uuid)
            if fb_app:
                resolved_fb_app_id = fb_app.id
        else:
            fb_app = await db.get(FacebookApp, conn_uuid)
            if not fb_app:
                raise HTTPException(404, "Connection not found")
            logger.warning("fb_manual_connect: connection_id %s resolved via legacy FacebookApp", conn_uuid)
            app_id = fb_app.app_id
            app_secret = decrypt(fb_app.app_secret_enc)
            resolved_fb_app_id = fb_app.id
    else:
        if not body.app_id or not body.app_secret:
            raise HTTPException(400, "Provide connection_id or both app_id and app_secret")
        app_id = body.app_id
        app_secret = body.app_secret

    # 1. Validate token belongs to page
    try:
        await fb_validate_page_token(body.page_id, body.page_access_token)
    except ValueError as e:
        raise HTTPException(400, str(e))

    # 2. Compute expiry (None = never-expiring permanent token)
    try:
        expires_at = await fb_debug_token_expiry(body.page_access_token, app_id, app_secret)
    except Exception as e:
        logger.warning("FB debug_token failed: %s", e)
        expires_at = None  # assume permanent if debug_token fails

    # 3. Auto subscribe webhook
    try:
        await fb_subscribe_page_webhook(body.page_id, body.page_access_token)
    except Exception as e:
        raise HTTPException(
            502,
            f"Subscribe webhook failed — check app permissions: {e}",
        )

    integration = await _upsert_integration_safe(
        db,
        channel_id=channel_id,
        platform="facebook",
        external_id=body.page_id,
        display_name=None,
        app_id=app_id,
        app_secret=app_secret,
        access_token=body.page_access_token,
        refresh_token=None,
        expires_at=expires_at,
        verify_token=secrets.token_urlsafe(24),
        facebook_app_id=resolved_fb_app_id,
        connection_id=resolved_connection_id,
    )
    await audit(
        db, agent, "channel.integration.connect_manual",
        target_type="channel_integration", target_id=str(integration.id),
        meta={
            "platform": "facebook",
            "page_id": body.page_id,
            "connection_id": str(resolved_connection_id) if resolved_connection_id else None,
            "facebook_app_id": str(resolved_fb_app_id) if resolved_fb_app_id else None,
        },
        request=request,
    )
    await db.commit()
    return _serialize(integration)


@router.get("/api/channels/oauth/zalo/callback/")
@router.get("/api/channels/oauth/zalo/callback")
async def zalo_callback(
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    error_description: str | None = None,
    db=Depends(get_db),
):
    # Handle Zalo error responses
    if error:
        frontend = (settings.frontend_url or settings.public_base_url).rstrip("/")
        err_msg = urllib.parse.quote(error_description or error)
        return RedirectResponse(f"{frontend}/channels?zalo_error={err_msg}")
    if not code or not state:
        raise HTTPException(400, "Missing code or state from Zalo OAuth")
    ctx = await _pop_state(db, state)
    if not ctx or ctx.platform != "zalo":
        raise HTTPException(400, "Invalid or expired state")
    app_id = decrypt(ctx.app_id_enc)
    app_secret = decrypt(ctx.app_secret_enc)
    redirect_uri = f"{settings.public_base_url}/api/channels/oauth/zalo/callback/"
    token_data = {
        "code": code,
        "app_id": app_id,
        "redirect_uri": redirect_uri,
        "grant_type": "authorization_code",
    }
    # PKCE: include code_verifier if available (Zalo OA v4)
    if ctx.code_verifier:
        token_data["code_verifier"] = ctx.code_verifier
    async with httpx.AsyncClient(timeout=15) as cli:
        r = await cli.post(
            "https://oauth.zaloapp.com/v4/oa/access_token",
            headers={"secret_key": app_secret},
            data=token_data,
        )
        r.raise_for_status()
        data = r.json()
    if "access_token" not in data:
        raise HTTPException(400, f"Zalo token exchange failed: {data}")
    ttl = int(data.get("expires_in", 90000))
    await _upsert_integration(
        db,
        channel_id=UUID(ctx.channel_id),
        platform="zalo",
        external_id=data.get("oa_id", "unknown"),
        display_name=data.get("oa_name"),
        app_id=app_id,
        app_secret=app_secret,
        access_token=data["access_token"],
        refresh_token=data.get("refresh_token"),
        expires_at=datetime.now(timezone.utc) + timedelta(seconds=ttl),
        verify_token=None,
        connection_id=ctx.connection_id,
    )
    frontend = (settings.frontend_url or settings.public_base_url).rstrip("/")
    target = (
        f"{frontend}/connections/{ctx.connection_id}?connected=zalo"
        if ctx.connection_id
        else f"{frontend}/channels?connected=zalo"
    )
    return RedirectResponse(target)


async def _upsert_integration(
    db,
    *,
    channel_id: UUID,
    platform: str,
    external_id: str,
    display_name: str | None,
    app_id: str,
    app_secret: str,
    access_token: str,
    refresh_token: str | None,
    expires_at: datetime | None,
    verify_token: str | None,
    facebook_app_id=None,   # UUID | None — FK to facebook_apps.id (DEPRECATED)
    connection_id=None,     # UUID | None — FK to connections.id (preferred)
) -> ChannelIntegration:
    r = await db.execute(
        select(ChannelIntegration).where(
            ChannelIntegration.channel_id == channel_id, ChannelIntegration.platform == platform
        )
    )
    i = r.scalar_one_or_none()
    if not i:
        i = ChannelIntegration(channel_id=channel_id, platform=platform, external_id=external_id)
        db.add(i)
    i.external_id = external_id
    i.display_name = display_name
    i.app_id_enc = encrypt(app_id)
    i.app_secret_enc = encrypt(app_secret)
    i.access_token_enc = encrypt(access_token)
    i.refresh_token_enc = encrypt(refresh_token) if refresh_token else None
    i.token_expires_at = expires_at
    i.last_refreshed_at = datetime.now(timezone.utc)
    i.status = "active"
    if verify_token:
        i.verify_token = verify_token
    if facebook_app_id is not None:
        i.facebook_app_id = facebook_app_id
    if connection_id is not None:
        i.connection_id = connection_id
    await db.commit()
    await db.refresh(i)
    return i
