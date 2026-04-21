---
title: "Admin User/Permission Management"
description: "Real CRUD for agents: create, role change, toggle active, delete, reset password"
status: pending
priority: P1
effort: 3h
branch: master
tags: [admin, agents, permissions, crud]
created: 2026-04-10
---

# Admin User/Permission Management

## Summary

Replace fake invite modal with real agent CRUD. Add admin-only endpoints for role change, activate/deactivate, delete, password reset. Update frontend members tab with action controls.

## Data Flow

```
Admin UI (members tab)
  -> apiClient.post/patch/delete(/api/agents/...)
    -> FastAPI router (agents.py) with require_admin dependency
      -> SQLAlchemy Agent model CRUD
        -> PostgreSQL agents table
  <- JSON response
    <- UI refresh (re-fetch agent list)
```

## Phases

| # | Phase | Status | Files | Effort |
|---|-------|--------|-------|--------|
| 1 | [Backend API endpoints](./phase-01-backend-api.md) | Pending | `backend/app/api/agents.py`, `backend/app/schemas/agent.py` | 1h |
| 2 | [Frontend invite modal fix + admin actions](./phase-02-frontend-admin-ui.md) | Pending | `agents-invite-modal.tsx`, `settings-members-tab.tsx` | 1.5h |
| 3 | [Integration test + verify](./phase-03-testing.md) | Pending | test files | 0.5h |

## Dependencies

- Phase 2 depends on Phase 1 (needs real endpoints)
- Phase 3 depends on Phase 1+2

## Risks

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Admin deletes self | Medium | High | Backend rejects self-delete |
| Last admin demoted | Medium | High | Backend rejects if only admin |
| Password in response | Low | High | Never return password_hash in serializer |

## Rollback

Each phase is additive. Backend endpoints are new routes (no existing behavior changed). Frontend changes are isolated to 2 components. Revert = git revert.
