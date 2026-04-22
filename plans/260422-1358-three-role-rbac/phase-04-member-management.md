# Phase 04 — Member Management (Cài đặt → Thành viên)

**Priority:** P1
**Status:** pending
**Depends on:** phase-03

## Overview
Build member list page at `Cài đặt → Thành viên` with tabs. Role 1 sees `[Role 2][Role 3]`. Role 2 sees only `[Role 3]`. Enable/disable inline.

## Files to Modify
- `frontend/src/pages/settings/members-page.tsx` — NEW (or replace existing agents page)
- `frontend/src/components/settings/member-list-tabs.tsx` — NEW
- `frontend/src/components/settings/member-row.tsx` — NEW (with inline toggle)
- `frontend/src/hooks/use-members.ts` — NEW (fetch + mutate)
- `backend/app/api/agents.py` — add list with role filter + toggle endpoint
- `backend/app/schemas/agent.py` — add role/enabled fields

## Backend Endpoints
- `GET /api/agents?role=agent|manager` — returns list filtered by role
- `POST /api/agents` (admin only) — create account, accepts `role` field, returns temp password
- `PATCH /api/agents/{id}/enabled` — body `{enabled: bool}`, writes audit log
- `POST /api/agents/{id}/reset-password` (admin only) — returns new temp password

## UI Layout
```
┌─ Cài đặt → Thành viên ──────────────────────────┐
│ [Role 2]  [Role 3]   (tabs, Role 2 only sees R3)│
├─────────────────────────────────────────────────┤
│ + Thêm thành viên   (admin only)               │
│                                                  │
│ ┌─────────────────────────────────────────────┐ │
│ │ ● Nguyễn A    nguyen@abc.com   [•On ] ⋯   │ │ ← click row → drawer
│ │ ○ Trần B      tranb@abc.com    [Off ] ⋯   │ │
│ └─────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────┘
```

Row click → side drawer with:
- Basic info (email, created_at, last_login)
- Recent activity (**fetch on click**, phase-09)
- (admin only) Reset password button
- (admin only) Delete button

## UI Rules
- Toggle disabled during mutation (spinner)
- Hide `+ Thêm` for Role 2
- Hide Reset password / Delete for Role 2
- Tab switch is free for Role 1; no tab UI at all for Role 2 (directly show Role 3 list)
- Show role badge color (admin=red, manager=amber, agent=neutral)

## Todo
- [ ] Backend: list/create/toggle/reset endpoints
- [ ] Frontend: members-page + tabs + row + drawer stub
- [ ] Wire inline toggle to PATCH endpoint with optimistic update
- [ ] Show temp password in modal after create/reset (copy-to-clipboard)
- [ ] Hide admin-only buttons via `useCapability()` hook

## Success Criteria
- Role 1 logs in → sees both tabs, can create Role 2 + Role 3, toggle both
- Role 2 logs in → sees only Role 3 list, can toggle, cannot create/reset/delete
- Role 3 logs in → cannot access `/settings/members` (403 from backend + hidden from sidebar)
- Disabled agent cannot log in (backend auth rejects)

## Next
→ phase-05 Role 2 feature toggle panel
