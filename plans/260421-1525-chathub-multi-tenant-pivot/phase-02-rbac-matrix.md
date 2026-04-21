# Phase 02 — RBAC Matrix

## Overview

Priority: HIGH. Block Phase 07+.
Status: pending.

Định nghĩa 4 role + ma trận quyền + guard layer để mọi endpoint đều scope
đúng tenant và không leak.

## Role enum

```python
class AgentRole(str, Enum):
    super_admin = "super_admin"    # Hasontech vận hành toàn hệ thống
    org_admin  = "org_admin"       # quản trị 1 org
    dept_admin = "dept_admin"      # quản trị 1 phòng ban trong org
    agent      = "agent"           # nhân viên xử lý tin
```

- `super_admin` KHÔNG thuộc org nào (organization_id NULL).
- `org_admin` / `dept_admin` / `agent` BẮT BUỘC có org.
- `dept_admin` / `agent` có thể thuộc 0..N department.

## Permission matrix

| Resource | Action | super | org_adm | dept_adm | agent |
|---|---|---|---|---|---|
| Organization | list / create / suspend | ✅ | ❌ | ❌ | ❌ |
| Organization | view own, edit branding | ❌ | ✅ | 👁 | 👁 |
| Department | list / create / delete | ❌ | ✅ | ❌ | ❌ |
| Department | view own | ❌ | ✅ | ✅ | 👁 |
| Agent | create / suspend / reset pw | 👁 any | ✅ own-org | ✅ own-dept | ❌ |
| Agent | view self | ✅ | ✅ | ✅ | ✅ |
| Channel | CRUD | 👁 | ✅ | ❌ | ❌ |
| Connection | CRUD + OAuth | 👁 | ✅ | ❌ | ❌ |
| CozeBot | CRUD + assign to channel | 👁 | ✅ | ❌ | ❌ |
| Conversation | list own-scope | ✅ | ✅ org | ✅ dept | ✅ assigned-or-dept |
| Conversation | assign agent | ❌ | ✅ | ✅ | self |
| Conversation | assign team / dept | ❌ | ✅ | ✅ (same dept) | ❌ |
| Message | send | ❌ | ✅ | ✅ | ✅ (assigned) |
| AuditLog | view | ✅ any | ✅ own-org | 👁 own-dept | ❌ |
| Settings global (SMTP, Coze default) | CRUD | ✅ | ❌ | ❌ | ❌ |
| Settings org (branding, plan) | CRUD | 👁 | ✅ | ❌ | ❌ |

Legend: ✅ allowed, 👁 read-only, ❌ denied.

## Implementation

### 1. Service-layer dependencies (FastAPI)

```python
# app/services/auth.py
def require_role(*allowed: AgentRole) -> Callable:
    """Return a FastAPI dependency that 403s unless agent has an allowed role."""

def require_same_org(resource_org_id_factory) -> Callable:
    """403 unless current_agent.org_id == resource.org_id (super_admin bypass)."""

def require_same_department(...) -> Callable:
    ...
```

Usage:
```python
@router.post("/channels")
async def create_channel(
    body: ChannelCreate,
    agent: Agent = Depends(require_role(AgentRole.org_admin, AgentRole.super_admin)),
):
    ...
```

### 2. Scope helper

```python
def get_agent_scope(agent: Agent) -> AgentScope:
    """Returns (org_id, dept_ids, is_super) — used for filtering list queries."""
```

### 3. List query scoping

Mọi `list_*` service nhận `scope: AgentScope` và add WHERE:
- super_admin → no filter
- org_admin → `.where(org_id == scope.org_id)`
- dept_admin / agent → `.where(org_id == scope.org_id).where(assigned_dept_id.in_(scope.dept_ids) | assigned_agent_id == scope.agent_id)`

### 4. Audit all permission denials

Mọi 403 log vào `audit_logs` với action `permission_denied` + target.

## Files to create

- `backend/app/models/role.py` — Enum + helper
- `backend/app/services/rbac.py` — `require_role`, `require_same_org`, `get_agent_scope`
- `backend/tests/test_rbac.py` — matrix test (role × endpoint × expected status)

## Files to modify

- `backend/app/services/auth.py` — thêm helpers, deprecate `require_admin`
- Mọi router trong `backend/app/api/*.py` — replace `Depends(require_admin)` với `Depends(require_role(...))`
- `backend/app/services/conversation.py` — list/detail functions nhận `AgentScope`

## Success criteria

- Test matrix pass: mỗi role × resource trả đúng 200 / 403.
- Org A agent gọi API của Org B → 403.
- super_admin impersonate được (xem sang Phase 08).

## Risk

- Scope miss ở legacy endpoint → leak. Mitigation: integration test catch-all scenarios.
- Frontend cần biết role để hide UI — phải expose qua `/auth/me`.

## Next

→ Phase 03 (provisioning) — cần role enum để phân quyền người tạo account.
