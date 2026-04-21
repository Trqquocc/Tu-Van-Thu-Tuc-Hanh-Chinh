# Phase 05 — Testing, cleanup, drop old columns

**Priority:** P2 · **Status:** pending · **Est:** 2h · **Depends:** Phase 04

## Goal
Prove end-to-end parity with the old module, then drop deprecated DB columns, legacy model, and deprecated API shim.

## Test matrix

| Layer | Scope | Tool |
|-------|-------|------|
| Unit | `Connection` model CRUD, serializers | pytest |
| Unit | Alembic upgrade/downgrade | alembic + pytest |
| Integration | FB OAuth start→callback→select-page via `connection_id` | pytest + httpx mock |
| Integration | Zalo OAuth start→callback via `connection_id` | pytest + httpx mock |
| Integration | DELETE Connection blocked by linked integrations (409) | pytest |
| Webhook | `POST /webhooks/facebook/{app_id}` still routes | existing tests |
| Webhook | `POST /webhooks/zalo/{channel_id}` still routes | existing tests |
| E2E | Create FB connection + connect page via UI | manual / playwright |
| E2E | Create Zalo connection + connect OA via UI | manual |
| Regression | Old `/api/facebook/apps` shim returns identical JSON | contract test |

## Cleanup migration (after one release)
- Drop `channel_integrations.facebook_app_id` column
- Drop `oauth_state.facebook_app_id`, `oauth_pending.facebook_app_id`
- Drop `facebook_apps` table
- Delete `backend/app/models/facebook_app.py`
- Delete `backend/app/api/facebook_apps.py`
- Remove 308 redirects from `frontend/src/App.tsx`

## Data migration verification
- Pre-drop: `SELECT count(*) FROM facebook_apps` = `SELECT count(*) FROM connections WHERE platform='facebook'`
- `SELECT count(*) FROM channel_integrations WHERE platform='facebook' AND connection_id IS NULL` = 0
- `SELECT count(*) FROM channel_integrations WHERE platform='zalo' AND connection_id IS NULL` = 0 (or documented acceptable number)

## Rollback
- Keep `facebook_apps` table backup (`pg_dump -t facebook_apps`) before drop.
- If cleanup migration fails, revert to pre-Phase-05 state — code still reads both old + new columns during dual-write window.

## Success criteria
- All tests green
- Zero 404s on old routes OR documented 410 with migration note
- No references to `facebook_app_id` in codebase (grep clean)
- Sidebar, routes, API contracts all say "Connections"

## Docs updates (`docs/`)
- `system-architecture.md` — update integration diagram
- `code-standards.md` — no change
- `project-changelog.md` — "Refactor: unified Connections module (FB + Zalo)"
