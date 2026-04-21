# Phase 3: Testing & Verification

## Context

- Phase 1: backend endpoints in `agents_admin.py`
- Phase 2: frontend components updated
- Existing test patterns in repo (if any)

## Overview

- **Priority:** P2
- **Status:** Pending
- **Depends on:** Phase 1, Phase 2
- **Description:** Verify all endpoints and UI interactions work end-to-end.

## Test Matrix

### Backend Unit/Integration Tests

| Endpoint | Happy Path | Edge Cases |
|----------|-----------|------------|
| POST /api/agents | Create agent, verify in DB | Duplicate email (409), short password (422), invalid role (422), non-admin (403) |
| PATCH /{id}/role | Change agent->admin | Last admin demote (400), non-admin caller (403), agent not found (404) |
| PATCH /{id}/toggle-active | Deactivate agent | Self-deactivate (403), not found (404) |
| DELETE /{id} | Delete agent, verify gone | Self-delete (403), not found (404) |
| PATCH /{id}/reset-password | Reset, verify new hash | Short password (422), not found (404) |

### Frontend Manual Verification

| Action | Verify |
|--------|--------|
| Invite modal | Creates agent, appears in table after close |
| Role dropdown | Changes role, badge updates |
| Active toggle | Flips status, badge updates |
| Delete button | Confirm dialog, row removed |
| Reset password | New password works for login |
| Non-admin view | No action column visible |

## Todo List

- [ ] 3.1 Manual test: create agent via invite modal, verify in DB
- [ ] 3.2 Manual test: role change, toggle active, delete, reset password
- [ ] 3.3 Manual test: non-admin user sees no admin controls
- [ ] 3.4 Manual test: edge cases (self-delete, last admin demote)
- [ ] 3.5 Verify compile: backend + frontend build clean

## Success Criteria

- All endpoints return expected status codes for both happy path and edge cases
- Frontend reflects changes immediately after each action
- No regressions in existing agent list/detail/stats endpoints
