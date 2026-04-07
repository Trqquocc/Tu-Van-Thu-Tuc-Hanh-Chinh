import json
import logging
from collections.abc import AsyncGenerator

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings

logger = logging.getLogger(__name__)


class CozeService:
    """Client for Coze API with SSE streaming support.

    When constructed without arguments it uses the env-based singleton config.
    Pass bot_id + personal_token to use per-bot DB credentials (multi-bot mode).
    """

    def __init__(self, bot_id: str | None = None, personal_token: str | None = None):
        self.base_url = settings.coze_api_base_url
        self.bot_id = bot_id or settings.coze_bot_id
        self.headers = {
            "Authorization": f"Bearer {personal_token or settings.coze_pat}",
            "Content-Type": "application/json",
        }

    async def create_conversation(self) -> str | None:
        """Create a new Coze conversation for context continuity."""
        try:
            async with httpx.AsyncClient() as client:
                resp = await client.post(
                    f"{self.base_url}/v1/conversation/create",
                    headers=self.headers,
                    json={},
                    timeout=10,
                )
                resp.raise_for_status()
                data = resp.json()
                return data.get("data", {}).get("id")
        except Exception:
            logger.exception("Lỗi tạo conversation trên Coze")
            return None

    async def chat_stream(
        self, message: str, user_id: str, conversation_id: str | None = None
    ) -> AsyncGenerator[str, None]:
        """Send message to Coze bot and yield streamed text chunks.

        Coze v3 SSE events can use either:
        - Legacy: {"type": "answer", "content": "..."}
        - v3 delta: {"event": "conversation.message.delta", "data": {"content": "..."}}
        Both formats are handled here.
        """
        body = {
            "bot_id": self.bot_id,
            "user_id": user_id,
            "stream": True,
            "auto_save_history": True,
            "additional_messages": [
                {"role": "user", "content": message, "content_type": "text"}
            ],
        }
        if conversation_id:
            body["conversation_id"] = conversation_id

        try:
            async with httpx.AsyncClient() as client:
                async with client.stream(
                    "POST",
                    f"{self.base_url}/v3/chat",
                    headers=self.headers,
                    json=body,
                    timeout=60,
                ) as resp:
                    resp.raise_for_status()
                    event_count = 0
                    yielded_count = 0
                    async for line in resp.aiter_lines():
                        if not line.startswith("data:"):
                            continue
                        raw = line[len("data:"):].strip()
                        if raw == "[DONE]":
                            break
                        try:
                            event = json.loads(raw)
                        except json.JSONDecodeError:
                            logger.debug("Coze SSE: không parse được JSON: %s", raw[:200])
                            continue

                        event_count += 1
                        # Check for Coze API errors (e.g. insufficient balance)
                        if event.get("status") == "failed":
                            err = event.get("last_error", {})
                            err_msg = err.get("msg", "Lỗi không xác định từ Coze")
                            logger.error(
                                "Coze chat failed: code=%s msg=%s bot_id=%s",
                                err.get("code"), err_msg, self.bot_id,
                            )
                            yield f"⚠️ Lỗi từ Coze: {err_msg}"
                            return

                        content = _extract_content(event)
                        if content:
                            yielded_count += 1
                            yield content

                    if event_count == 0:
                        logger.warning("Coze trả về 0 SSE events cho bot_id=%s", self.bot_id)
                    elif yielded_count == 0:
                        logger.warning(
                            "Coze trả về %d events nhưng không có content nào. "
                            "Kiểm tra event types nhận được.",
                            event_count,
                        )
        except Exception:
            logger.exception("Lỗi gọi Coze chat stream")
            yield "Xin lỗi, đã xảy ra lỗi khi xử lý yêu cầu của bạn. Vui lòng thử lại sau."

    async def chat_sync(
        self, message: str, user_id: str, conversation_id: str | None = None
    ) -> str:
        """Non-streaming fallback: collect full response."""
        chunks = []
        async for chunk in self.chat_stream(message, user_id, conversation_id):
            chunks.append(chunk)
        return "".join(chunks)


def _extract_content(event: dict) -> str:
    """Extract text content from a Coze SSE event dict.

    Handles both legacy v1 format and v3 delta format.
    """
    # Legacy format: {"type": "answer", "content": "..."}
    if event.get("type") == "answer":
        return event.get("content", "")

    # v3 delta format: {"event": "conversation.message.delta", "data": {"content": "..."}}
    if event.get("event") == "conversation.message.delta":
        data = event.get("data", {})
        # data may be a dict or a JSON string
        if isinstance(data, str):
            try:
                data = json.loads(data)
            except json.JSONDecodeError:
                return ""
        return data.get("content", "")

    # v3 message completed event — skip, content already streamed via delta
    if event.get("event") in (
        "conversation.message.completed",
        "conversation.chat.completed",
        "conversation.chat.created",
        "conversation.chat.in_progress",
        "done",
    ):
        return ""

    # Unknown event — log at debug level for diagnosis
    logger.debug("Coze event không xử lý: event=%s type=%s", event.get("event"), event.get("type"))
    return ""


coze_service = CozeService()


async def get_active_coze_service(db: AsyncSession) -> CozeService:
    """Return a CozeService for the currently active DB bot, or the env-based singleton.

    Allows gradual migration from env-var config to DB-managed multi-bot config:
    - If an active CozeBot row exists in DB, use its credentials.
    - Otherwise fall back to the module-level singleton (env vars).
    """
    # Import here to avoid circular imports (models → services chain)
    from app.models.coze_bot import CozeBot  # noqa: PLC0415

    result = await db.execute(select(CozeBot).where(CozeBot.is_active.is_(True)).limit(1))
    active_bot = result.scalar_one_or_none()

    if active_bot:
        return CozeService(
            bot_id=active_bot.coze_bot_id,
            personal_token=active_bot.personal_token,
        )

    return coze_service
