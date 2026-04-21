# Live Chat Feature Exploration Report

**Date:** 2026-04-16  
**Scope:** "Live chat" / "chat trực tiếp" feature in channel edit UI  
**Status:** Feature not yet implemented in channel settings

## Summary

The codebase **does not currently have a dedicated "live chat" toggle or configuration field** in the channel edit UI. The term "chat trực tiếp" appears only once as a link label in the Bot Integration section, referring to a Test Session feature—not a configurable channel property.

## Key Files

### Frontend
- **`/frontend/src/pages/channels-page.tsx`** - Main channel editor (lines 1-563)
  - Lists 9 settings sections; none for "live chat" config
- **`/frontend/src/components/channels/channels-bot-integration.tsx`** (line 127)
  - Contains: `"Mở Test Session (chat trực tiếp)"` button → navigates to `/test-session`
- **`/frontend/src/types/index.ts`** (lines 70-86)
  - WidgetConfig interface has NO `enable_live_chat`, `live_chat_enabled`, or similar field

### Backend
- **`/backend/app/models/widget_config.py`** - ORM model (lines 1-52)
  - Columns: `channel_name`, `welcome_message`, `lead_form_*`, `gdpr_*`, `platforms_enabled`
  - NO live chat field
- **`/backend/app/schemas/widget_config.py`** - API schemas (lines 1-83)
  - WidgetConfigResponse, WidgetConfigCreate, WidgetConfigUpdate
  - NO live chat property
- **`/backend/app/api/widget_config.py`** - REST endpoints (lines 1-178)
  - CRUD operations handle existing fields only

## Current Channel Settings Sections

1. **Giao diện** (Appearance)
2. **Hành vi** (Behavior)
3. **Thu thập khách hàng** (Lead Form)
4. **Tin nhắn ngoài giờ** (Offline Message)
5. **Ngôn ngữ** (Language)
6. **Thông báo** (Notification)
7. **Cài đặt mã** (Installation)
8. **Tích hợp Bot** (Bot Integration) — *contains the "chat trực tiếp" reference*
9. **Nền tảng nhúng** (Platform Integrations)

## What "chat trực tiếp" Currently Refers To

Line 127 in `channels-bot-integration.tsx`:
```tsx
<button onClick={() => navigate('/test-session')}>
  <ExternalLink size={13} /> Mở Test Session (chat trực tiếp)
</button>
```

This navigates to a **test/demo page**, not a configurable channel feature. It's a testing tool for live chat simulation, not a setting you can enable/disable per channel.

## Unresolved Questions

1. **Intended behavior:** Should "live chat" be a channel-level boolean toggle, or platform-specific?
2. **Required fields:** What data must be stored when live chat is enabled? (e.g., routing rules, queue depth, availability)
3. **Impact on widget:** Should the widget UI change when live chat is enabled?
4. **Backend logic:** Where should live chat routing/queue management logic live?

