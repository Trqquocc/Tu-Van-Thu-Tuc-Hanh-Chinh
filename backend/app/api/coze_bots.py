"""CRUD API for Coze bot management (multi-bot support)."""

import logging
import time
import uuid
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.models.coze_bot import CozeBot
from app.services.auth import get_current_agent, require_admin
from app.services.coze import CozeService
from app.services.org_context import get_current_org_id

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/coze-bots", tags=["Coze Bots"])


# ---------------------------------------------------------------------------
# Request / response schemas
# ---------------------------------------------------------------------------


class CozeBotCreateRequest(BaseModel):
    name: str
    avatar_url: str | None = None
    coze_bot_id: str
    personal_token: str
    is_active: bool = False


class CozeBotUpdateRequest(BaseModel):
    name: str | None = None
    avatar_url: str | None = None
    coze_bot_id: str | None = None
    personal_token: str | None = None
    is_active: bool | None = None


class BotTestRequest(BaseModel):
    message: str


# ---------------------------------------------------------------------------
# Serialisation helpers
# ---------------------------------------------------------------------------


def _mask_token(token: str) -> str:
    """Return last 4 chars of token, prefixed with asterisks."""
    if len(token) <= 4:
        return "****"
    return f"****{token[-4:]}"


def _serialize(bot: CozeBot) -> dict:
    return {
        "id": bot.id,
        "name": bot.name,
        "avatar_url": bot.avatar_url,
        "coze_bot_id": bot.coze_bot_id,
        "pat_masked": _mask_token(bot.personal_token),
        "is_active": bot.is_active,
        "created_at": bot.created_at,
    }


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@router.get("")
async def list_bots(
    _agent: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Return all Coze bots; personal_token is masked in the response."""
    stmt = select(CozeBot).order_by(CozeBot.created_at.desc())
    if org_id is not None:
        stmt = stmt.where(CozeBot.organization_id == org_id)
    result = await db.execute(stmt)
    bots = result.scalars().all()
    return [_serialize(b) for b in bots]


@router.post("")
async def create_bot(
    body: CozeBotCreateRequest,
    _agent: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Create a new Coze bot record."""
    if not body.coze_bot_id.strip():
        raise HTTPException(status_code=400, detail="coze_bot_id không được để trống")
    if not body.personal_token.strip():
        raise HTTPException(status_code=400, detail="personal_token không được để trống")

    bot = CozeBot(
        id=uuid.uuid4(),
        name=body.name.strip(),
        avatar_url=body.avatar_url,
        coze_bot_id=body.coze_bot_id.strip(),
        personal_token=body.personal_token.strip(),
        is_active=body.is_active,
    )
    if org_id is not None:
        bot.organization_id = org_id
    db.add(bot)
    await db.commit()
    await db.refresh(bot)
    return _serialize(bot)


@router.patch("/{bot_id}")
async def update_bot(
    bot_id: UUID,
    body: CozeBotUpdateRequest,
    _agent: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Partially update a bot's fields."""
    stmt = select(CozeBot).where(CozeBot.id == bot_id)
    if org_id is not None:
        stmt = stmt.where(CozeBot.organization_id == org_id)
    result = await db.execute(stmt)
    bot = result.scalar_one_or_none()
    if not bot:
        raise HTTPException(status_code=404, detail="Không tìm thấy bot")

    update_data = body.model_dump(exclude_none=True)

    # Validate non-empty strings when provided
    if "coze_bot_id" in update_data and not update_data["coze_bot_id"].strip():
        raise HTTPException(status_code=400, detail="coze_bot_id không được để trống")
    if "personal_token" in update_data and not update_data["personal_token"].strip():
        raise HTTPException(status_code=400, detail="personal_token không được để trống")

    for field, value in update_data.items():
        setattr(bot, field, value)

    await db.commit()
    await db.refresh(bot)
    return _serialize(bot)


@router.delete("/{bot_id}")
async def delete_bot(
    bot_id: UUID,
    _agent: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Delete a bot by ID."""
    stmt = select(CozeBot).where(CozeBot.id == bot_id)
    if org_id is not None:
        stmt = stmt.where(CozeBot.organization_id == org_id)
    result = await db.execute(stmt)
    bot = result.scalar_one_or_none()
    if not bot:
        raise HTTPException(status_code=404, detail="Không tìm thấy bot")

    await db.delete(bot)
    await db.commit()
    return {"message": "Đã xóa bot"}


@router.post("/{bot_id}/test")
async def test_bot(
    bot_id: UUID,
    body: BotTestRequest,
    _agent: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Send a test message via the specified bot and return the response."""
    stmt = select(CozeBot).where(CozeBot.id == bot_id)
    if org_id is not None:
        stmt = stmt.where(CozeBot.organization_id == org_id)
    result = await db.execute(stmt)
    bot = result.scalar_one_or_none()
    if not bot:
        raise HTTPException(status_code=404, detail="Không tìm thấy bot")

    if not body.message.strip():
        raise HTTPException(status_code=400, detail="message không được để trống")

    # Build a temporary service using this bot's credentials
    svc = CozeService(bot_id=bot.coze_bot_id, personal_token=bot.personal_token)
    start = time.monotonic()
    try:
        response = await svc.chat_sync(
            message=body.message.strip(),
            user_id="test-agent",
        )
    except Exception as exc:
        logger.exception("Lỗi test bot %s", bot_id)
        latency = int((time.monotonic() - start) * 1000)
        return {"success": False, "response": f"Lỗi kết nối Coze: {exc}", "latency_ms": latency}

    latency = int((time.monotonic() - start) * 1000)
    # Detect Coze error messages forwarded through streaming
    is_error = response.startswith("⚠️") or response.startswith("Xin lỗi, đã xảy ra lỗi")
    return {"success": not is_error, "response": response, "latency_ms": latency}


@router.post("/{bot_id}/activate")
async def activate_bot(
    bot_id: UUID,
    _agent: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Set this bot as the single active bot (deactivates all others in same org)."""
    stmt = select(CozeBot).where(CozeBot.id == bot_id)
    if org_id is not None:
        stmt = stmt.where(CozeBot.organization_id == org_id)
    result = await db.execute(stmt)
    bot = result.scalar_one_or_none()
    if not bot:
        raise HTTPException(status_code=404, detail="Không tìm thấy bot")

    # Deactivate all bots in the same org, then activate the target
    deactivate_stmt = update(CozeBot).values(is_active=False)
    if org_id is not None:
        deactivate_stmt = deactivate_stmt.where(CozeBot.organization_id == org_id)
    await db.execute(deactivate_stmt)
    bot.is_active = True
    await db.commit()
    await db.refresh(bot)
    return _serialize(bot)
