"""Alert helper for channel integration issues (token expiry, refresh failures)."""
import logging

from app.database import async_session
from app.models.system_alert import SystemAlert
from app.services.email import send_admin_email

logger = logging.getLogger(__name__)


async def emit_token_alert(integration, error: str) -> None:
    """Persist in-app alert + best-effort admin email. Never raises."""
    title = f"Token {integration.platform.upper()} cần xử lý"
    body = (
        f"Channel: {integration.display_name or integration.external_id}\n"
        f"Platform: {integration.platform}\n"
        f"Status: {integration.status}\n"
        f"Error: {error}"
    )
    try:
        async with async_session() as db:
            db.add(
                SystemAlert(
                    level="error",
                    title=title,
                    body=body,
                    channel_integration_id=integration.id,
                )
            )
            await db.commit()
    except Exception as e:
        logger.error("Failed to persist alert: %s", e)
    # Best-effort email
    sent = await send_admin_email(title, body)
    if not sent:
        logger.warning("Admin email not delivered for alert: %s", title)
