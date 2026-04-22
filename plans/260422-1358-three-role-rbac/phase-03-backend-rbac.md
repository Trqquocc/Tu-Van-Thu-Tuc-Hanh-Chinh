# Phase 03 — Backend RBAC Enforcement

**Priority:** P0
**Status:** pending
**Depends on:** phase-01, phase-02

## Overview
Add FastAPI dependency that resolves current agent's role + toggle overrides, then gates endpoints by feature key. Replace all scattered `if current_agent.is_admin` checks.

## Files to Modify
- `backend/app/core/auth.py` (or `backend/app/api/deps.py`) — add `require_capability(key)` dependency
- `backend/app/services/permission_service.py` — NEW: cache + lookup overrides
- `backend/app/api/me.py` — NEW endpoint `GET /api/me/capabilities` returning dict
- All existing routers (`conversations.py`, `visitors.py`, `reports_queries.py`, `agents.py`, `channels/*`, `connections.py`) — swap ad-hoc checks for dependency

## Dependency Pattern
```python
# backend/app/api/deps.py
def require_capability(key: str):
    async def _dep(
        agent: Agent = Depends(get_current_agent),
        db: AsyncSession = Depends(get_db),
    ):
        overrides = await permission_service.load_overrides(db, agent.role)
        if not has_capability(agent.role, key, overrides):
            raise HTTPException(403, "Không có quyền truy cập")
        return agent
    return _dep

# usage
@router.post("/{conv_id}/close", dependencies=[Depends(require_capability("conversation.close"))])
async def close_conv(...): ...
```

## Mapping — endpoint → capability key
| Endpoint | Key |
|---|---|
| `POST /conversations/{id}/close` | `conversation.close` |
| `POST /conversations/{id}/spam` | `conversation.mark_spam` |
| `POST /conversations/{id}/reopen` | `conversation.reopen` |
| `DELETE /conversations/{id}` | `conversation.hard_delete` (admin only) |
| `GET /conversations?scope=all` | `conversation.view_all` |
| `GET /visitors?type=guest` | `visitor.view_guest` |
| `POST /visitors/{id}/labels` | `visitor.add_label` |
| `POST /visitors/{id}/notes` | `visitor.add_note` |
| `GET /kb` | `kb.view` |
| `POST /reports` | `report.submit` |
| `GET /reports/team-performance` | `report.view_team_performance` |
| `POST /agents` | `agent.create` |
| `PATCH /agents/{id}/enabled` | `agent.enable_disable.role3` (role-gate internally) |
| `PATCH /permissions/overrides` | `permission.manage_role3` |
| `GET /channels`, `POST /channels` | `channel.manage` |
| `GET /connections/bot-credentials` | `bot.view_credentials` |

## Conversation list scoping
- If `conversation.view_all` = true → return all
- If false → filter by `assigned_agent_id = current_user.id OR last_message_from_visitor AND unclaimed`

## Performance
- Cache overrides per-request in `request.state.permission_overrides`
- Invalidate cache in-memory when Role 2 PATCHes an override (publish via internal signal or refetch on each request — acceptable for small team)

## Todo
- [ ] Write `permission_service.load_overrides()`
- [ ] Write `require_capability()` dependency
- [ ] Write `GET /api/me/capabilities` returning `{role, capabilities: {...}}`
- [ ] Refactor 15+ endpoints per mapping above
- [ ] Remove `is_admin` checks
- [ ] Add integration test: agent with `conversation.close=false` gets 403

## Success Criteria
- `pytest backend/tests/test_rbac.py` green (new file)
- Manual: disable `conversation.close` → Role 3 agent hits 403 on close endpoint
- `/api/me/capabilities` reflects toggles immediately after Role 2 change

## Risk
- Missing some endpoint during refactor → silent privilege escalation. **Mitigate:** grep `is_admin` + `current_agent.role ==` and cover them all. Test each role in CI.

## Next
→ phase-04 member management UI
