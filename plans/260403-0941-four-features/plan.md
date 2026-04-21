---
title: "Four Features: Sidebar Nav, Test Bot Fix, Multi-Bot, Read-Only Profile"
description: "Channels sidebar, test session bot fix, multi-bot CRUD, read-only customer info"
status: pending
priority: P1
effort: 8h
branch: master
tags: [channels, websocket, coze, inbox, multi-feature]
created: 2026-04-03
---

# Four Features Plan

## Dependency Graph
```
Phase 1 (F4: Read-Only Profile) ─── no deps, standalone
Phase 2 (F1: Sidebar Nav)       ─── no deps, standalone
Phase 3 (F3: Multi-Bot DB+API)  ─── no deps, backend only
Phase 4 (F2+F3: WS + Test Fix)  ─── blocked by Phase 3
Phase 5 (F3: Multi-Bot UI)      ─── blocked by Phase 3
```
Phases 1, 2, 3 are parallelizable. Phase 4 & 5 depend on Phase 3.

---

## Phase 1 — Read-Only Customer Info (F4) | ~30min
**Files:** `inbox-profile-info-row.tsx`, `inbox-customer-profile.tsx`

| # | Step | Status |
|---|------|--------|
| 1 | Add `readOnly?: boolean` prop to `EditableInfoRow`. When true: render plain text (no click-to-edit), keep show/hide toggle | Pending |
| 2 | In `inbox-customer-profile.tsx`, pass `readOnly` to all 8 personal info `EditableInfoRow`s, remove `onSave` from them | Pending |

**Rollback:** Revert prop addition; `onSave` callbacks still exist in component.
**Risk:** Low. Pure UI change, no data flow impact.

---

## Phase 2 — Channels Sidebar Navigation (F1) | ~1h
**Files:** `channels-page.tsx`

| # | Step | Status |
|---|------|--------|
| 1 | Define `SECTIONS` array: `{id, label}` matching each `ChannelsCollapsibleSection` | Pending |
| 2 | Create `useRef` map for each section. Attach refs to wrapper divs around each section | Pending |
| 3 | Add sticky sidebar (`w-48 shrink-0`) left of scrollable area with section links. `onClick` calls `ref.scrollIntoView({behavior:'smooth'})` | Pending |
| 4 | Optional: highlight active section via `IntersectionObserver` on scroll | Pending |

**Layout:** `flex h-full` -> `[sidebar 192px] [sections flex-1 scroll] [preview 384px]`
**Rollback:** Remove sidebar div + refs. Sections unchanged.
**Risk:** Low. No data changes.

---

## Phase 3 — Multi-Bot DB + API (F3 backend) | ~2h
**Files to create:** `backend/app/models/coze_bot.py`, `backend/app/api/coze_bots.py`
**Files to modify:** `backend/app/models/__init__.py`, `backend/app/main.py`, `backend/app/services/coze.py`

| # | Step | Status |
|---|------|--------|
| 1 | Create `CozeBot` model: `id(UUID PK)`, `name`, `avatar_url`, `coze_bot_id`, `personal_token`, `is_active(bool, default False)`, `created_at` | Pending |
| 2 | Create CRUD router `/api/coze-bots`: `GET /` list, `POST /` create, `PUT /{id}` update, `DELETE /{id}` delete, `POST /{id}/activate` set active | Pending |
| 3 | Add `activate` logic: deactivate all others, activate selected (single active bot) | Pending |
| 4 | Register model in `__init__.py`, router in `main.py` | Pending |
| 5 | Add `CozeService.from_credentials(bot_id, pat)` classmethod that returns a temp instance with custom creds | Pending |
| 6 | Add helper `get_active_coze_service(db)` that loads active bot from DB, falls back to env singleton | Pending |
| 7 | Alembic migration for `coze_bots` table | Pending |

**Data flow:** `POST /api/coze-bots` -> validate -> insert row. `activate` -> set `is_active=True` on target, `False` on rest (single transaction).
**Rollback:** Drop `coze_bots` table, remove router. Env singleton still works as fallback.
**Risk:** Medium. Migration required. Mitigated by fallback to env vars when no active bot in DB.

---

## Phase 4 — Fix Test Session + Dynamic WS Bot (F2+F3) | ~1.5h
**Files:** `backend/app/ws/chat.py`, `frontend/src/pages/test-session-page.tsx`

| # | Step | Status |
|---|------|--------|
| 1 | In `chat.py`: accept optional query params `bot_id` and `pat` on WS connect. Also accept `{"type":"init","bot_id":"...","pat":"..."}` as first message | Pending |
| 2 | If custom creds provided: create temp `CozeService.from_credentials(bot_id, pat)`. Else: call `get_active_coze_service(db)` from Phase 3. Else: fall back to `coze_service` singleton | Pending |
| 3 | In `test-session-page.tsx`: on connect, send `{"type":"init","bot_id":botId,"pat":pat}` as first WS message when bot_id/pat fields are filled | Pending |
| 4 | Handle `init` message type in `chat.py` before the message loop | Pending |

**Data flow:** `FE test page` -> WS connect -> send `init` msg with creds -> backend stores per-connection `CozeService` instance -> uses it for all chat in that session.
**Failure mode:** Invalid creds -> Coze API returns 401 -> existing error handler yields Vietnamese error message to user. No crash.
**Security:** Test page is admin-only (behind auth). Creds are per-connection, not persisted. Token sent over WSS.
**Rollback:** Remove init handler; WS falls back to singleton.

---

## Phase 5 — Multi-Bot Management UI (F3 frontend) | ~2h
**Files:** `frontend/src/components/channels/channels-bot-integration.tsx`

| # | Step | Status |
|---|------|--------|
| 1 | Replace single-bot status with bot list fetched from `GET /api/coze-bots` | Pending |
| 2 | Each bot card: avatar, name, masked token (`****xxxx`), Coze Bot ID, active badge, edit/delete actions | Pending |
| 3 | Add bot modal: name, avatar_url, coze_bot_id, personal_token fields. Used for both create and edit | Pending |
| 4 | Activate button calls `POST /api/coze-bots/{id}/activate` | Pending |
| 5 | Delete with confirmation dialog | Pending |
| 6 | Keep existing test connection button per bot (calls `/api/bot-config/test` with that bot's creds) | Pending |

**Rollback:** Revert to single-bot UI. API still works with env fallback.
**Risk:** Medium. Full rewrite of component. Mitigated by keeping same file, no other files depend on its internals.

---

## Test Matrix

| Scope | What to test |
|-------|-------------|
| Unit | `CozeService.from_credentials` returns valid instance; `EditableInfoRow` readOnly blocks editing |
| Integration | CRUD `/api/coze-bots` endpoints; activate/deactivate logic; WS init with custom creds |
| E2E | Test session page connects with custom bot creds and receives bot response; channels sidebar scrolls to section; profile fields not editable |

## Success Criteria
- [ ] Channels page has sticky sidebar; clicking section name scrolls to it
- [ ] Test session page sends bot_id/pat via WS and receives bot responses
- [ ] CRUD for coze_bots works; active bot used by default WS chat
- [ ] Customer profile personal fields are view-only; notes/labels still editable
