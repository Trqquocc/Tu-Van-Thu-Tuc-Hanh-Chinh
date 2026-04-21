# Phase 1: Backend API Endpoints

## Context

- [Agent model](../../backend/app/models/agent.py) — has role, is_active, password_hash, email, full_name
- [Auth service](../../backend/app/services/auth.py) — has `require_admin`, `hash_password`, `get_current_agent`
- [Agents API](../../backend/app/api/agents.py) — existing GET list/detail/stats, PATCH profile

## Overview

- **Priority:** P1
- **Status:** Pending
- **Description:** Add 5 admin-only endpoints to existing `agents.py`. Create `schemas/agent.py` for request models.

## Key Insights

- `require_admin` dependency already exists in auth.py — reuse directly
- `hash_password` already exists — reuse for create + reset password
- `_serialize_agent()` already excludes password_hash — safe
- `agents.py` is 209 lines, adding ~80 lines will push to ~290. Must extract admin endpoints to separate file.

## Architecture

```
agents.py (existing, untouched except importing admin router)
agents-admin.py (new, admin-only endpoints)
schemas/agent.py (new, request/response models)
```

Router mount: include `agents_admin.router` in agents router or mount in main.py under same `/api/agents` prefix.

## Files

### Create
- `backend/app/api/agents_admin.py` — admin-only agent management endpoints
- `backend/app/schemas/agent.py` — Pydantic request models

### Modify
- `backend/app/main.py` — mount agents_admin router

## Implementation Steps

### Step 1: Create `backend/app/schemas/agent.py`

```python
from pydantic import BaseModel, EmailStr

class AgentCreateRequest(BaseModel):
    email: EmailStr
    password: str  # min 8 chars validated in endpoint
    full_name: str
    role: str = "agent"  # "admin" | "agent"

class AgentRoleUpdateRequest(BaseModel):
    role: str  # "admin" | "agent"

class AgentResetPasswordRequest(BaseModel):
    new_password: str  # min 8 chars
```

### Step 2: Create `backend/app/api/agents_admin.py`

5 endpoints, all using `Depends(require_admin)`:

**POST `/`** — Create agent
- Validate email uniqueness (409 if exists)
- Validate password >= 8 chars
- Validate role in ("admin", "agent")
- Hash password, create Agent row, return serialized (no password_hash)

**PATCH `/{agent_id}/role`** — Change role
- Fetch agent or 404
- Cannot demote self if last admin (count admins, reject if count=1 and changing self)
- Update role, commit, return serialized

**PATCH `/{agent_id}/toggle-active`** — Toggle active status
- Fetch agent or 404
- Cannot deactivate self
- Flip `is_active`, commit, return serialized

**DELETE `/{agent_id}`** — Delete agent
- Fetch agent or 404
- Cannot delete self (403)
- Delete row, commit, return `{"ok": true}`

**PATCH `/{agent_id}/reset-password`** — Reset password
- Fetch agent or 404
- Validate new_password >= 8 chars
- Hash + update password_hash, commit, return `{"ok": true}`

### Step 3: Mount in `main.py`

```python
from app.api.agents_admin import router as agents_admin_router
app.include_router(agents_admin_router, prefix="/api/agents", tags=["agents-admin"])
```

## Guard Rails (Edge Cases)

| Edge Case | Handler |
|-----------|---------|
| Duplicate email on create | SELECT by email first, 409 Conflict |
| Delete self | Check `agent_id == current_agent.id`, 403 |
| Demote last admin | Count admins, reject if <=1 and target is admin->agent |
| Deactivate self | Check `agent_id == current_agent.id`, 403 |
| Password too short | Validate len >= 8, 422 |
| Invalid role value | Validate role in {"admin","agent"}, 422 |

## Todo List

- [ ] 1.1 Create `backend/app/schemas/agent.py` with request models
- [ ] 1.2 Create `backend/app/api/agents_admin.py` with 5 endpoints
- [ ] 1.3 Mount admin router in `main.py`
- [ ] 1.4 Verify compile — `python -c "from app.main import app"`

## Success Criteria

- All 5 endpoints return correct responses
- Guard rails prevent self-delete, last-admin-demote, self-deactivate
- No password_hash in any response
- Existing endpoints unaffected (no file changes to agents.py)

## Security

- All endpoints require admin via `require_admin` dependency
- Password hashed with bcrypt before storage
- Never return password_hash in responses (existing `_serialize_agent` already safe)
