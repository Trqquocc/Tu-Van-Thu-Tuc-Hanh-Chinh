"""ChannelDispatcher — routes outbound messages to the right adapter."""
from app.services.channels.base import ChannelAdapter
from app.services.channels.facebook import facebook_adapter
from app.services.channels.zalo import zalo_adapter


class ChannelDispatcher:
    def __init__(self) -> None:
        self._adapters: dict[str, ChannelAdapter] = {
            facebook_adapter.platform: facebook_adapter,
            zalo_adapter.platform: zalo_adapter,
        }

    def get(self, platform: str) -> ChannelAdapter | None:
        return self._adapters.get(platform)

    async def send(self, integration, recipient_id: str, text: str) -> None:
        adapter = self.get(integration.platform)
        if not adapter:
            raise ValueError(f"Unknown platform: {integration.platform}")
        await adapter.send_message(integration, recipient_id, text)


dispatcher = ChannelDispatcher()
