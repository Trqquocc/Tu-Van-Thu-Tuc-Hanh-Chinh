"""Connections API — platform-agnostic CRUD for FB + Zalo app credentials.

Endpoints:
  GET    /api/connections                     — list (filter: ?platform=facebook|zalo)
  POST   /api/connections                     — create
  GET    /api/connections/{id}                — detail + channel_count
  PUT    /api/connections/{id}                — update name / app_secret / status
  DELETE /api/connections/{id}                — 409 if linked integrations
  GET    /api/connections/{id}/stats          — aggregate message/conversation stats
  GET    /api/connections/{id}/integrations   — linked ChannelIntegration rows
  POST   /api/connections/{id}/regenerate-verify-token  — FB only; rotate token
"""
import logging
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel
from sqlalchemy import func, select

from app.config import settings
from app.database import get_db
from app.models.channel_integration import ChannelIntegration
from app.models.connection import Connection
from app.models.conversation import Conversation
from app.models.message import Message
from app.models.widget_config import WidgetConfig
from app.services.audit import audit
from app.services.auth import get_current_agent, require_admin
from app.services.channels.crypto import encrypt
from app.services.org_context import get_current_org_id

logger = logging.getLogger(__name__)
router = APIRouter()

VALID_PLATFORMS = {"facebook", "zalo"}

# ---------------------------------------------------------------------------
# Pydantic schemas
# ---------------------------------------------------------------------------


class ConnectionCreate(BaseModel):
    platform: str
    name: str
    app_id: str
    app_secret: str


class ConnectionUpdate(BaseModel):
    name: str | None = None
    app_secret: str | None = None
    status: str | None = None
    oa_secret_key: str | None = None


# ---------------------------------------------------------------------------
# Serializer
# ---------------------------------------------------------------------------


def _serialize(conn: Connection, channel_count: int = 0) -> dict:
    """Serialize a Connection row to API response dict."""
    # Per-app webhook URL uses the FB/Zalo App ID string (not the UUID).
    if conn.platform == "facebook":
        webhook_url = f"{settings.public_base_url}/webhooks/facebook/{conn.app_id}"
    elif conn.platform == "zalo":
        webhook_url = f"{settings.public_base_url}/webhooks/zalo/{conn.app_id}"
    else:
        webhook_url = None

    return {
        "id": str(conn.id),
        "platform": conn.platform,
        "name": conn.name,
        "app_id": conn.app_id,
        "app_secret_set": bool(conn.app_secret_enc),
        "oa_secret_set": bool((conn.meta or {}).get("oa_secret_enc")),
        "verify_token": conn.verify_token,
        "webhook_url": webhook_url,
        "status": conn.status,
        "webhook_subscribed": conn.webhook_subscribed,
        "meta": conn.meta,
        "channel_count": channel_count,
        "created_at": conn.created_at.isoformat() if conn.created_at else None,
        "updated_at": conn.updated_at.isoformat() if conn.updated_at else None,
    }


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


async def _channel_count_map(db) -> dict[str, int]:
    """Return {connection_id_str: channel_count} for all connections with integrations."""
    rows = (
        await db.execute(
            select(
                ChannelIntegration.connection_id,
                func.count(ChannelIntegration.id).label("cnt"),
            )
            .where(ChannelIntegration.connection_id.is_not(None))
            .group_by(ChannelIntegration.connection_id)
        )
    ).all()
    return {str(r.connection_id): r.cnt for r in rows}


async def _get_or_404(db, conn_id: UUID) -> Connection:
    conn = await db.get(Connection, conn_id)
    if not conn:
        raise HTTPException(404, "Connection not found")
    return conn


# ---------------------------------------------------------------------------
# Endpoints — CRUD
# ---------------------------------------------------------------------------


@router.get("/api/connections")
async def list_connections(
    platform: str | None = Query(default=None, description="Filter by platform: facebook|zalo"),
    db=Depends(get_db),
    _=Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
):
    """List all connections. Optionally filter by platform."""
    q = select(Connection).order_by(Connection.created_at.desc())
    if platform:
        if platform not in VALID_PLATFORMS:
            raise HTTPException(400, f"platform must be one of: {', '.join(sorted(VALID_PLATFORMS))}")
        q = q.where(Connection.platform == platform)
    if org_id is not None:
        q = q.where(Connection.organization_id == org_id)

    connections = (await db.execute(q)).scalars().all()
    counts = await _channel_count_map(db)
    return [_serialize(c, counts.get(str(c.id), 0)) for c in connections]


@router.post("/api/connections", status_code=201)
async def create_connection(
    body: ConnectionCreate,
    request: Request,
    db=Depends(get_db),
    agent=Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
):
    """Create a new platform Connection (Facebook or Zalo)."""
    if body.platform not in VALID_PLATFORMS:
        raise HTTPException(400, f"platform must be one of: {', '.join(sorted(VALID_PLATFORMS))}")
    if not body.name.strip():
        raise HTTPException(400, "name is required")
    if not body.app_id.strip():
        raise HTTPException(400, "app_id is required")
    if not body.app_secret.strip():
        raise HTTPException(400, "app_secret is required")

    # Uniqueness check: (platform, app_id)
    existing = (
        await db.execute(
            select(Connection).where(
                Connection.platform == body.platform,
                Connection.app_id == body.app_id.strip(),
            )
        )
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(409, f"A {body.platform} connection with this app_id already exists")

    # Facebook gets a random verify_token for webhook ownership verification.
    # Zalo does not use GET-style webhook verification — token left NULL.
    verify_token = secrets.token_urlsafe(24) if body.platform == "facebook" else None

    conn = Connection(
        platform=body.platform,
        name=body.name.strip(),
        app_id=body.app_id.strip(),
        app_secret_enc=encrypt(body.app_secret),
        verify_token=verify_token,
    )
    if org_id is not None:
        conn.organization_id = org_id
    db.add(conn)
    await db.flush()  # populate id + created_at before audit

    await audit(
        db, agent, "connection.create",
        target_type="connection", target_id=str(conn.id),
        meta={"platform": conn.platform, "app_id": conn.app_id, "name": conn.name},
        request=request,
    )
    await db.commit()
    await db.refresh(conn)
    return _serialize(conn)


@router.get("/api/connections/{conn_id}")
async def get_connection(
    conn_id: UUID,
    db=Depends(get_db),
    _=Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
):
    """Get a single connection by UUID, including its channel count."""
    conn = await _get_or_404(db, conn_id)
    if org_id is not None and conn.organization_id != org_id:
        raise HTTPException(404, "Connection not found")
    counts = await _channel_count_map(db)
    return _serialize(conn, counts.get(str(conn.id), 0))


@router.put("/api/connections/{conn_id}")
async def update_connection(
    conn_id: UUID,
    body: ConnectionUpdate,
    request: Request,
    db=Depends(get_db),
    agent=Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
):
    """Update name, app_secret, or status of a connection."""
    conn = await _get_or_404(db, conn_id)
    if org_id is not None and conn.organization_id != org_id:
        raise HTTPException(404, "Connection not found")
    changes: dict = {}

    if body.name is not None:
        conn.name = body.name.strip()
        changes["name"] = conn.name
    if body.app_secret is not None and body.app_secret != "":
        conn.app_secret_enc = encrypt(body.app_secret)
        changes["app_secret_updated"] = True
    if body.status is not None:
        if body.status not in ("active", "disabled"):
            raise HTTPException(400, "status must be 'active' or 'disabled'")
        conn.status = body.status
        changes["status"] = conn.status
    if body.oa_secret_key is not None and body.oa_secret_key != "":
        meta = dict(conn.meta or {})
        meta["oa_secret_enc"] = encrypt(body.oa_secret_key)
        conn.meta = meta
        changes["oa_secret_updated"] = True

    await audit(
        db, agent, "connection.update",
        target_type="connection", target_id=str(conn.id),
        meta=changes, request=request,
    )
    await db.commit()
    await db.refresh(conn)
    counts = await _channel_count_map(db)
    return _serialize(conn, counts.get(str(conn.id), 0))


@router.delete("/api/connections/{conn_id}")
async def delete_connection(
    conn_id: UUID,
    request: Request,
    db=Depends(get_db),
    agent=Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
):
    """Delete a connection. Returns 409 if any channel integrations are still linked."""
    conn = await _get_or_404(db, conn_id)
    if org_id is not None and conn.organization_id != org_id:
        raise HTTPException(404, "Connection not found")

    linked = (
        await db.execute(
            select(func.count(ChannelIntegration.id)).where(
                ChannelIntegration.connection_id == conn_id
            )
        )
    ).scalar_one()
    if linked > 0:
        raise HTTPException(
            409,
            f"Cannot delete: {linked} channel integration(s) still reference this connection. "
            "Disconnect all channels first.",
        )

    await audit(
        db, agent, "connection.delete",
        target_type="connection", target_id=str(conn.id),
        meta={"platform": conn.platform, "app_id": conn.app_id, "name": conn.name},
        request=request,
    )
    await db.delete(conn)
    await db.commit()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Regenerate verify_token (Facebook only)
# ---------------------------------------------------------------------------


@router.post("/api/connections/{conn_id}/regenerate-verify-token")
async def regenerate_verify_token(
    conn_id: UUID,
    request: Request,
    db=Depends(get_db),
    agent=Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
):
    """Rotate the FB webhook verify_token and reset webhook_subscribed flag.

    Only valid for Facebook connections — raises 400 for Zalo.
    After rotation the new token must be re-entered in the FB App Dashboard.
    """
    conn = await _get_or_404(db, conn_id)
    if org_id is not None and conn.organization_id != org_id:
        raise HTTPException(404, "Connection not found")
    if conn.platform != "facebook":
        raise HTTPException(400, "verify_token rotation is only available for Facebook connections")

    old_token = conn.verify_token
    conn.verify_token = secrets.token_urlsafe(24)
    conn.webhook_subscribed = False

    await audit(
        db, agent, "connection.regenerate_verify_token",
        target_type="connection", target_id=str(conn.id),
        meta={"app_id": conn.app_id, "old_token_prefix": (old_token or "")[:6]},
        request=request,
    )
    await db.commit()
    await db.refresh(conn)
    return _serialize(conn)


# ---------------------------------------------------------------------------
# Stats endpoint
# ---------------------------------------------------------------------------


@router.get("/api/connections/{conn_id}/stats")
async def get_connection_stats(
    conn_id: UUID,
    db=Depends(get_db),
    _=Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
):
    """Aggregate stats for a connection: channel count, conversations, messages, recency."""
    conn = await _get_or_404(db, conn_id)
    if org_id is not None and conn.organization_id != org_id:
        raise HTTPException(404, "Connection not found")

    integration_rows = (
        await db.execute(
            select(ChannelIntegration.id, ChannelIntegration.external_id).where(
                ChannelIntegration.connection_id == conn_id,
            )
        )
    ).all()
    channels_count = len(integration_rows)
    channel_ids = [r.id for r in integration_rows]

    if not channel_ids:
        return {
            "connection_id": str(conn.id),
            "platform": conn.platform,
            "channels_count": 0,
            "conversations_total": 0,
            "messages_total": 0,
            "messages_24h": 0,
            "messages_7d": 0,
            "last_event_at": None,
        }

    conv_count = (
        await db.execute(
            select(func.count(Conversation.id)).where(
                Conversation.channel_id.in_(channel_ids),
                Conversation.source == conn.platform,
            )
        )
    ).scalar_one()

    conv_ids = (
        await db.execute(
            select(Conversation.id).where(
                Conversation.channel_id.in_(channel_ids),
                Conversation.source == conn.platform,
            )
        )
    ).scalars().all()
    conv_ids = list(conv_ids)

    if not conv_ids:
        return {
            "connection_id": str(conn.id),
            "platform": conn.platform,
            "channels_count": channels_count,
            "conversations_total": conv_count,
            "messages_total": 0,
            "messages_24h": 0,
            "messages_7d": 0,
            "last_event_at": None,
        }

    now = datetime.now(timezone.utc)
    msg_total = (
        await db.execute(
            select(func.count(Message.id)).where(Message.conversation_id.in_(conv_ids))
        )
    ).scalar_one()

    msg_24h = (
        await db.execute(
            select(func.count(Message.id)).where(
                Message.conversation_id.in_(conv_ids),
                Message.created_at >= now - timedelta(hours=24),
            )
        )
    ).scalar_one()

    msg_7d = (
        await db.execute(
            select(func.count(Message.id)).where(
                Message.conversation_id.in_(conv_ids),
                Message.created_at >= now - timedelta(days=7),
            )
        )
    ).scalar_one()

    last_event = (
        await db.execute(
            select(func.max(Message.created_at)).where(
                Message.conversation_id.in_(conv_ids)
            )
        )
    ).scalar_one()

    return {
        "connection_id": str(conn.id),
        "platform": conn.platform,
        "channels_count": channels_count,
        "conversations_total": conv_count,
        "messages_total": msg_total,
        "messages_24h": msg_24h,
        "messages_7d": msg_7d,
        "last_event_at": last_event.isoformat() if last_event else None,
    }


# ---------------------------------------------------------------------------
# Integrations (channels linked to this connection)
# ---------------------------------------------------------------------------


@router.get("/api/connections/{conn_id}/integrations")
async def get_connection_integrations(
    conn_id: UUID,
    db=Depends(get_db),
    _=Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
):
    """List ChannelIntegration rows linked to this connection with per-channel stats."""
    conn = await _get_or_404(db, conn_id)
    if org_id is not None and conn.organization_id != org_id:
        raise HTTPException(404, "Connection not found")

    integrations = (
        await db.execute(
            select(ChannelIntegration).where(ChannelIntegration.connection_id == conn_id)
        )
    ).scalars().all()

    result = []
    for intg in integrations:
        # Fetch channel name for display
        widget = await db.get(WidgetConfig, intg.channel_id)
        channel_name = widget.channel_name if widget else None

        conv_ids = (
            await db.execute(
                select(Conversation.id).where(
                    Conversation.channel_id == intg.channel_id,
                )
            )
        ).scalars().all()
        conv_ids = list(conv_ids)
        conv_count = len(conv_ids)

        msg_count = 0
        last_msg_at = None
        if conv_ids:
            msg_count = (
                await db.execute(
                    select(func.count(Message.id)).where(Message.conversation_id.in_(conv_ids))
                )
            ).scalar_one()
            last_msg_at = (
                await db.execute(
                    select(func.max(Message.created_at)).where(Message.conversation_id.in_(conv_ids))
                )
            ).scalar_one()

        result.append({
            "integration_id": str(intg.id),
            "channel_id": str(intg.channel_id),
            "channel_name": channel_name,
            "external_id": intg.external_id,
            "display_name": intg.display_name or intg.external_id,
            "platform": intg.platform,
            "status": intg.status,
            "conversations_count": conv_count,
            "messages_count": msg_count,
            "last_message_at": last_msg_at.isoformat() if last_msg_at else None,
            "token_expires_at": intg.token_expires_at.isoformat() if intg.token_expires_at else None,
        })

    return result


# ---------------------------------------------------------------------------
# Reassign integration's channel — PATCH endpoint
# ---------------------------------------------------------------------------


class IntegrationChannelPatch(BaseModel):
    channel_id: UUID


@router.patch("/api/connections/{conn_id}/integrations/{integration_id}")
async def update_integration_channel(
    conn_id: UUID,
    integration_id: UUID,
    body: IntegrationChannelPatch,
    request: Request,
    db=Depends(get_db),
    agent=Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
):
    """Move an existing ChannelIntegration to a different channel.

    Enforces the ``(channel_id, platform)`` uniqueness: if the target channel
    already has a row for this platform, respond with 409.
    """
    conn = await _get_or_404(db, conn_id)
    if org_id is not None and conn.organization_id != org_id:
        raise HTTPException(404, "Connection not found")

    intg = (
        await db.execute(
            select(ChannelIntegration).where(
                ChannelIntegration.id == integration_id,
                ChannelIntegration.connection_id == conn_id,
            )
        )
    ).scalar_one_or_none()
    if not intg:
        raise HTTPException(status_code=404, detail="Không tìm thấy tích hợp")

    if intg.channel_id == body.channel_id:
        return {"message": "Kênh không đổi", "channel_id": str(intg.channel_id)}

    # Target channel must exist
    target = await db.get(WidgetConfig, body.channel_id)
    if target is None:
        raise HTTPException(status_code=404, detail="Kênh đích không tồn tại")

    # Enforce uq_channel_platform: reject if target channel already has this platform
    conflict = (
        await db.execute(
            select(ChannelIntegration.id).where(
                ChannelIntegration.channel_id == body.channel_id,
                ChannelIntegration.platform == intg.platform,
                ChannelIntegration.id != intg.id,
            )
        )
    ).scalar_one_or_none()
    if conflict:
        raise HTTPException(
            status_code=409,
            detail=f"Kênh đích đã có tích hợp {intg.platform}",
        )

    prev_channel_id = str(intg.channel_id)
    intg.channel_id = body.channel_id
    await db.commit()

    await audit(
        db,
        agent,
        "integration_rebind",
        target_type="channel_integration",
        target_id=str(integration_id),
        meta={
            "platform": intg.platform,
            "from_channel_id": prev_channel_id,
            "to_channel_id": str(body.channel_id),
        },
        request=request,
    )

    return {
        "message": "Đã chuyển kênh",
        "integration_id": str(integration_id),
        "channel_id": str(intg.channel_id),
    }
