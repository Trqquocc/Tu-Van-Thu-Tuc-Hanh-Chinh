# Phase 02 — Backend API unification

**Priority:** P1 · **Status:** pending · **Est:** 3h · **Depends:** Phase 01

## Goal
Replace `/api/facebook/apps/*` with platform-agnostic `/api/connections/*`. Update OAuth start/callback to resolve credentials via `connection_id`. Keep old routes as deprecated redirects for 1 release.

## Files to create
- `backend/app/api/connections.py` — CRUD + stats + linked-integrations endpoints

## Files to modify
- `backend/app/main.py` — register `connections.router`, keep `facebook_apps.router` mounted with deprecation
- `backend/app/api/facebook_apps.py` — thin shim: each endpoint calls into `connections.py` impl, returns same shape (back-compat)
- `backend/app/api/channel_integrations.py` —
  - `OAuthStartBody`: add `connection_id` field; keep `facebook_app_id` as deprecated alias
  - Resolution logic: look up `Connection` by id, enforce `platform` match
  - Zalo path: if `connection_id` provided, use its credentials instead of raw body
  - `_upsert_integration`: accept + set `connection_id`
  - `OAuthPending.facebook_app_id` → add `connection_id` column (migration in 01 if missed)
  - `_serialize`: return `connection_id`

## Endpoints (new)

```
GET    /api/connections                     ?platform=facebook|zalo
POST   /api/connections                     {platform, name, app_id, app_secret}
GET    /api/connections/{id}
PUT    /api/connections/{id}                {name?, app_secret?, status?}
DELETE /api/connections/{id}                -> 409 if linked integrations
GET    /api/connections/{id}/stats
GET    /api/connections/{id}/integrations   (renamed from .../pages)
```

## Deprecated (kept as 308 or passthrough)
- `GET/POST/PUT/DELETE /api/facebook/apps[...]` → internally route to `/api/connections/...` with platform=facebook filter
- Response shape unchanged for 1 release, add `Deprecation` header

## Validation
- `POST /api/connections`: platform must be in {facebook, zalo}
- Zalo creation: verify_token optional/null; name required
- `DELETE`: count linked `channel_integrations.connection_id = id`, 409 if >0

## Webhook routes — unchanged
- `/webhooks/facebook/{app_id}` and `/webhooks/zalo/{channel_id}` stay as-is. No platform callback reconfig needed.

## Risks
- Existing frontend still hits `/api/facebook/apps` until Phase 03 ships. Shim must stay faithful.
- OAuth callback (`fb_callback`) reads `ctx.facebook_app_id` from `OAuthState`. Add `connection_id` to `OAuthState` and `OAuthPending` models (schema + migration hook into Phase 01) — update snapshot/copy code.

## Files touched
- `backend/app/models/oauth_state.py` — add `connection_id` col
- `backend/app/models/oauth_pending.py` — add `connection_id` col

## Success
- curl `/api/connections?platform=facebook` returns same rows as `/api/facebook/apps`
- OAuth flow completes with `connection_id` in POST body
- Old route still works (integration test)

## Test
- Unit: CRUD happy path for both platforms
- Integration: FB OAuth start → callback → select-page using new `connection_id`
- Integration: Zalo OAuth start → callback using `connection_id`
- Regression: old `/api/facebook/apps` shim returns identical JSON
