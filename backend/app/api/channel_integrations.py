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
import logging
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import RedirectResponse
from pydantic import BaseModel
from sqlalchemy import delete, select

from app.config import settings
from app.database import get_db
from app.models.channel_integration import ChannelIntegration
from app.models.oauth_state import OAuthState
from app.services.audit import audit
from app.services.auth import get_current_agent
from app.services.channels.crypto import decrypt, encrypt
from app.services.channels.token_scheduler import refresh_expiring_tokens

logger = logging.getLogger(__name__)
router = APIRouter()

OAUTH_STATE_TTL = timedelta(minutes=10)


class OAuthStartBody(BaseModel):
    app_id: str
    app_secret: str


def _serialize(i: ChannelIntegration) -> dict:
    return {
        "id": str(i.id),
        "channel_id": str(i.channel_id),
        "platform": i.platform,
        "external_id": i.external_id,
        "display_name": i.display_name,
        "status": i.status,
        "token_expires_at": i.token_expires_at.isoformat() if i.token_expires_at else None,
        "last_refreshed_at": i.last_refreshed_at.isoformat() if i.last_refreshed_at else None,
    }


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
        created_at=row.created_at,
        expires_at=row.expires_at,
    )
    await db.delete(row)
    await db.commit()
    return snapshot


@router.get("/api/channels/{channel_id}/integrations")
async def list_integrations(channel_id: UUID, db=Depends(get_db), _=Depends(get_current_agent)):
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
    agent=Depends(get_current_agent),
):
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
    agent=Depends(get_current_agent),
):
    """Trigger an immediate refresh across all due integrations."""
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
    _=Depends(get_current_agent),
):
    if platform not in ("facebook", "zalo"):
        raise HTTPException(400, "Unknown platform")
    await _cleanup_expired_states(db)
    state = secrets.token_urlsafe(32)
    db.add(
        OAuthState(
            state=state,
            channel_id=str(channel_id),
            platform=platform,
            app_id_enc=encrypt(body.app_id),
            app_secret_enc=encrypt(body.app_secret),
            expires_at=datetime.now(timezone.utc) + OAUTH_STATE_TTL,
        )
    )
    await db.commit()
    redirect_uri = f"{settings.public_base_url}/api/channels/oauth/{platform}/callback"
    if platform == "facebook":
        url = (
            "https://www.facebook.com/v19.0/dialog/oauth"
            f"?client_id={body.app_id}&redirect_uri={redirect_uri}&state={state}"
            "&scope=pages_show_list,pages_messaging,pages_manage_metadata,pages_read_engagement"
        )
    else:  # zalo
        url = (
            "https://oauth.zaloapp.com/v4/oa/permission"
            f"?app_id={body.app_id}&redirect_uri={redirect_uri}&state={state}"
        )
    return {"redirect_url": url}


# ---------- OAuth callback ----------


@router.get("/api/channels/oauth/facebook/callback")
async def fb_callback(code: str, state: str, db=Depends(get_db)):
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
            params={"access_token": long_user_token},
        )
        r.raise_for_status()
        pages = r.json().get("data", [])
        if not pages:
            raise HTTPException(400, "No pages found for this user")
        page = pages[0]
    await _upsert_integration(
        db,
        channel_id=UUID(ctx.channel_id),
        platform="facebook",
        external_id=page["id"],
        display_name=page.get("name"),
        app_id=app_id,
        app_secret=app_secret,
        access_token=page["access_token"],
        refresh_token=None,
        expires_at=datetime.now(timezone.utc) + timedelta(days=60),
        verify_token=secrets.token_urlsafe(16),
    )
    return RedirectResponse(f"/channels?connected=facebook")


@router.get("/api/channels/oauth/zalo/callback")
async def zalo_callback(code: str, state: str, db=Depends(get_db)):
    ctx = await _pop_state(db, state)
    if not ctx or ctx.platform != "zalo":
        raise HTTPException(400, "Invalid or expired state")
    app_id = decrypt(ctx.app_id_enc)
    app_secret = decrypt(ctx.app_secret_enc)
    async with httpx.AsyncClient(timeout=15) as cli:
        r = await cli.post(
            "https://oauth.zaloapp.com/v4/oa/access_token",
            headers={"secret_key": app_secret, "Content-Type": "application/x-www-form-urlencoded"},
            data={"code": code, "app_id": app_id, "grant_type": "authorization_code"},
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
    )
    return RedirectResponse(f"/channels?connected=zalo")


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
    expires_at: datetime,
    verify_token: str | None,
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
    await db.commit()
    await db.refresh(i)
    return i
