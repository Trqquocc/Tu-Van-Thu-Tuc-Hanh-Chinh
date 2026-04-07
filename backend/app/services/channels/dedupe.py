"""Webhook replay protection — insert-or-skip helper backed by webhook_events."""
import hashlib
import logging

from sqlalchemy.exc import IntegrityError

from app.database import async_session
from app.models.webhook_event import WebhookEvent

logger = logging.getLogger(__name__)


async def is_duplicate(platform: str, raw_body: bytes) -> bool:
    """Return True if we have already seen this exact payload for this platform.

    Uses the unique PK `platform:sha256(body)` — an IntegrityError on insert
    tells us the event is a duplicate.
    """
    digest = hashlib.sha256(raw_body).hexdigest()
    event_id = f"{platform}:{digest}"
    try:
        async with async_session() as db:
            db.add(WebhookEvent(id=event_id, platform=platform))
            await db.commit()
        return False
    except IntegrityError:
        logger.info("Duplicate webhook event skipped: %s", event_id)
        return True
