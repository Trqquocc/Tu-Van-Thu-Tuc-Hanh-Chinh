"""Bot configuration API endpoints."""
import time

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.config import settings
from app.services.auth import get_current_agent, require_admin

router = APIRouter(prefix="/api/bot-config", tags=["bot-config"])


class BotConfigResponse(BaseModel):
    coze_bot_id: str
    coze_pat_masked: str  # show only last 4 chars
    connected: bool


class BotTestRequest(BaseModel):
    message: str
    bot_id: str = ""
    pat: str = ""


class BotTestResponse(BaseModel):
    success: bool
    response: str
    latency_ms: int


@router.get("", response_model=BotConfigResponse)
async def get_bot_config(agent=Depends(require_admin)):
    """Get current bot configuration (masked PAT)."""
    pat = settings.coze_pat
    return BotConfigResponse(
        coze_bot_id=settings.coze_bot_id,
        coze_pat_masked=f"***{pat[-4:]}" if len(pat) > 4 else "***",
        connected=bool(settings.coze_bot_id and settings.coze_pat),
    )


@router.post("/test", response_model=BotTestResponse)
async def test_bot(req: BotTestRequest, agent=Depends(require_admin)):
    """Test bot with a message. Uses provided credentials or falls back to env config."""
    from app.services.coze import CozeService

    # Use provided or default credentials
    bot_id = req.bot_id or settings.coze_bot_id
    pat = req.pat or settings.coze_pat

    if not bot_id or not pat:
        return BotTestResponse(
            success=False,
            response="Chưa cấu hình Bot ID hoặc Personal Token",
            latency_ms=0,
        )

    # Create a temporary CozeService with custom credentials
    service = CozeService()
    service.bot_id = bot_id
    service.headers["Authorization"] = f"Bearer {pat}"

    start = time.monotonic()
    try:
        result = await service.chat_sync(req.message, f"test-{agent.id}")
        elapsed = int((time.monotonic() - start) * 1000)
        return BotTestResponse(success=True, response=result, latency_ms=elapsed)
    except Exception as e:
        elapsed = int((time.monotonic() - start) * 1000)
        return BotTestResponse(success=False, response=str(e), latency_ms=elapsed)
