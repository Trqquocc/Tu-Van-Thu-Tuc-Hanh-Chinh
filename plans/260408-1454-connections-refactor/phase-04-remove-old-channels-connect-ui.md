# Phase 04 — Remove old Channels connect UI

**Priority:** P1 · **Status:** pending · **Est:** 2h · **Depends:** Phase 03

## Goal
Strip OAuth/connect controls from the Channels page. Leave a read-only status card with a "Manage in Connections" deep link.

## Files to delete
- `frontend/src/components/channels/channels-fb-connect-modal.tsx`
- `frontend/src/components/channels/channels-fb-page-picker-modal.tsx`  *(moved into connections/ in Phase 03)*

## Files to modify
- `frontend/src/components/channels/channels-platform-integrations.tsx`
  - Remove Connect / Disconnect / Refresh buttons
  - Remove modal state + handlers
  - Render: platform label, status, display_name, token expiry badge, webhook URL copy, "Manage in Connections →" link to `/connections/{connection_id}` (new field from backend serializer)
- `frontend/src/pages/channels-page.tsx`
  - Remove `fb_pick` / `connected=zalo` / `selected_channel` query param handlers if they were owned here
  - Keep `ChannelsPlatformIntegrations` render but pass read-only flag
- `backend/app/api/channel_integrations.py` — `_serialize` adds `connection_id` so frontend can deep link

## Things that MOVE (not delete)
- FB manual connect form → Connection detail OAuth section (Phase 03)
- Page picker modal → Connection detail flow (Phase 03)

## Risks
- Users mid-reconnect on old URL hash (`fb_pick=xxx`). Mitigation: redirect `/channels?fb_pick=...` → `/connections?fb_pick=...` preserved by a top-level route guard in `App.tsx`.
- Breaking any in-use refresh button. Mitigation: move manual refresh to Connection detail linked-integrations row action.

## Success
- Grep `/channels/**` produces zero matches for `oauth-start`, `fb_manual`, `select-page`
- Channels page still shows integration status correctly
- Clicking "Manage in Connections" lands on right connection detail

## Test
- Channels page renders with existing FB + Zalo integrations
- Status badge + expiry still accurate
- Deep link navigates to correct Connection
