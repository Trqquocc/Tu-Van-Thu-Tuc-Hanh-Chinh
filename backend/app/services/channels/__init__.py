"""Channel integration package — Facebook Messenger & Zalo OA adapters."""
from app.services.channels.base import ChannelAdapter, InboundMessage, ProfileDTO, TokenRefreshResult
from app.services.channels.dispatcher import dispatcher

__all__ = ["ChannelAdapter", "InboundMessage", "ProfileDTO", "TokenRefreshResult", "dispatcher"]
