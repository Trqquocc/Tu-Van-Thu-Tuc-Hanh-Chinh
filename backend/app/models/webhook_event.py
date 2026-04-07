"""WebhookEvent — lightweight dedupe ledger for inbound platform events.

Primary key is f"{platform}:{sha256(raw_body)}", so a duplicate payload simply
raises an IntegrityError the caller treats as 'already processed'. Rows older
than the retention window can be pruned by a periodic job.
"""
from sqlalchemy import Column, DateTime, String, func

from app.models.base import Base


class WebhookEvent(Base):
    __tablename__ = "webhook_events"

    id = Column(String(128), primary_key=True)  # f"{platform}:{hash}"
    platform = Column(String(20), nullable=False)
    received_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
