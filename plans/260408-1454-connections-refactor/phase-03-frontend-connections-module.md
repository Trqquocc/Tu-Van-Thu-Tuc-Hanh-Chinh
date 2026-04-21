# Phase 03 — Frontend Connections module

**Priority:** P1 · **Status:** pending · **Est:** 4h · **Depends:** Phase 02

## Goal
Build a unified Connections UI that lists/creates/edits both Facebook and Zalo "apps", and owns all OAuth + manual-connect flows previously on the Channels page.

## Files to create
- `frontend/src/api/connections-api.ts` — typed client for `/api/connections/*`
- `frontend/src/pages/connections-page.tsx` — list page (replaces `facebook-apps-page.tsx`)
- `frontend/src/pages/connection-detail-page.tsx` — detail (replaces `facebook-app-detail-page.tsx`)
- `frontend/src/components/connections/connection-form-modal.tsx` — create/edit with platform selector
- `frontend/src/components/connections/connection-webhook-section.tsx` — callback URL + verify token + signature guide
- `frontend/src/components/connections/connection-oauth-section.tsx` — client id/secret status + "Connect Page/OA" button, starts OAuth
- `frontend/src/components/connections/connection-linked-integrations-table.tsx` — linked pages/OAs
- `frontend/src/components/connections/connection-fb-page-picker-modal.tsx` — moved from channels/
- `frontend/src/components/connections/platform-badge.tsx`

## Files to modify
- `frontend/src/App.tsx` — routes: `/connections`, `/connections/:id`; redirect old `/settings/facebook-apps*`
- `frontend/src/components/sidebar-navigation.tsx` — "Facebook Apps" → "Connections", icon change, path update
- `frontend/src/api/api-client.ts` — no change expected

## Detail page layout

```
[← Back]  {Platform badge}  {Name}   [Edit] [Delete]

┌─ Overview ─────────────────────────┐
│ app_id, status, created            │
└────────────────────────────────────┘

┌─ Webhook config ───────────────────┐
│ Callback URL (copy)                │
│ Verify token (copy / regenerate)   │  ← FB only; hidden or "unused" for Zalo
│ Signature guide / notes            │
└────────────────────────────────────┘

┌─ OAuth config ─────────────────────┐
│ Client ID: {app_id}                │
│ Client Secret: ●●●● [Update]       │
│ [ Connect Page / OA ] → opens      │
│   channel picker modal             │
└────────────────────────────────────┘

┌─ Linked integrations ──────────────┐
│ channel | external_id | stats | [Disconnect]
└────────────────────────────────────┘
```

## Connect flow (new)
1. User clicks "Connect Page/OA" on a Connection.
2. Modal opens: pick a **Channel** (WidgetConfig) to bind to.
3. For FB: choose OAuth or manual tab → POST to `/api/channels/{channel_id}/integrations/facebook/oauth-start` with `{connection_id}` → redirect → callback → page-picker modal → select-page POST.
4. For Zalo: POST oauth-start with `{connection_id}` → redirect → callback → auto-return to detail page.

## UI rules
- Platform selector ONLY shown on create; disabled on edit.
- Zalo form: name, app_id, app_secret (same fields as FB — verify_token auto-generated or omitted).
- "Linked integrations" count = total pages/OAs across channels. Click → jump to Channels page filtered by channel.

## Risks
- Users confused by "pick a channel" step. Mitigation: pre-select if only one channel exists; show channel dropdown with live search.
- Two simultaneous OAuth flows (different connections) collide on oauth_state table — existing TTL + unique state handles it.

## Success
- Zero network calls to `/api/facebook/apps/*` from the new pages (DevTools audit)
- Create FB + Zalo apps in same list
- Full OAuth flow FB + Zalo works from Connection detail
- Old `/settings/facebook-apps` redirects to `/connections`

## Test (manual + e2e)
- Create FB connection → connect a page → verify integration appears
- Create Zalo connection → connect an OA → verify integration appears
- Delete connection with linked integrations → 409 toast
- Regenerate verify token (FB) → webhook still verifies
