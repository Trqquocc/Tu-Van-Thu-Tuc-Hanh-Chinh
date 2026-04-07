# Phase 01 — Kiến trúc & quyết định kỹ thuật

**Status:** TODO | **Priority:** P0 (foundation)

## Mục tiêu
Chốt kiến trúc kênh đa nền tảng, mô hình dữ liệu, luồng webhook, và contract giữa module để các phase sau triển khai song song.

## Quyết định
- **1 `WidgetConfig` = 1 kênh logic**, có thể bật nhiều platform (web/fb/zalo) qua bảng `channel_integrations` (1-n).
- Conversation thuộc 1 channel + có `source` (web|facebook|zalo) đánh dấu nền tảng tin nhắn đến.
- Visitor là duy nhất theo `(channel_id, platform, external_user_id)` cho FB/Zalo; web giữ `session_id`.
- Token & App Secret mã hoá Fernet, key trong `.env: ENCRYPTION_KEY`.
- Webhook public path: `/webhooks/facebook/{channel_id}`, `/webhooks/zalo/{channel_id}`.

## Luồng tin nhắn vào (FB/Zalo)
1. Platform POST webhook → verify signature → lookup `channel_integration` theo `channel_id`.
2. Resolve/create `Visitor` theo `external_user_id`. Nếu mới → enqueue profile sync.
3. Resolve/create `Conversation` (`source=facebook|zalo`).
4. `save_message(sender_type='visitor', text)` → broadcast tới agents qua manager hiện tại.
5. Nếu `status='bot'` → forward sang Coze, lấy reply, gọi platform Send API.

## Luồng tin nhắn ra (agent gửi)
- Reuse `agent.py` ws hiện tại; service `ChannelDispatcher.send(conversation, text)`:
  - source=web → broadcast như cũ.
  - source=facebook → FB Send API.
  - source=zalo → Zalo OA Message API.

## Module mới
- `app/services/channels/` (package)
  - `base.py` — `ChannelAdapter` ABC: `verify_webhook`, `parse_event`, `send_message`, `fetch_profile`, `refresh_token`.
  - `facebook.py` — `FacebookAdapter`.
  - `zalo.py` — `ZaloAdapter`.
  - `dispatcher.py` — chọn adapter theo `source`.
  - `crypto.py` — Fernet wrapper.
  - `token_scheduler.py` — APScheduler job.
  - `profile_sync.py` — sync logic.
- `app/api/webhooks.py` — endpoints public.
- `app/api/channel_integrations.py` — REST CRUD cho admin.

## Contract `ChannelAdapter`
```python
class ChannelAdapter(ABC):
    platform: str  # 'facebook' | 'zalo'
    async def verify_webhook(self, request) -> bool: ...
    async def parse_event(self, payload: dict) -> list[InboundMessage]: ...
    async def send_message(self, integration, recipient_id: str, text: str) -> None: ...
    async def fetch_profile(self, integration, user_id: str) -> ProfileDTO: ...
    async def refresh_token(self, integration) -> TokenRefreshResult: ...
```

## Success criteria
- Sơ đồ ER & sequence diagram cho FB/Zalo inbound được vẽ trong `phase-01` (ASCII).
- Tất cả phase sau tham chiếu interface ở đây.

## Todo
- [ ] Vẽ ER diagram
- [ ] Vẽ sequence diagram inbound + outbound
- [ ] Review với user trước khi sang phase 02
