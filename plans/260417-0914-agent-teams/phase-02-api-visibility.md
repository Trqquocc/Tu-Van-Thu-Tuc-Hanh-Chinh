# Phase 2 — Teams CRUD + Scoped Visibility + WS

**Status:** pending
**Depends on:** Phase 1

## Files to create

- `backend/app/api/teams.py` — CRUD endpoints

## Files to modify

- `backend/app/main.py` — register `teams.router`
- `backend/app/api/conversations.py` — filter by team membership
- `backend/app/api/conversations.py` — new `PATCH /conversations/{id}/assign-team`
- `backend/app/services/conversation.py` — extend `list_conversations()` signature with `visible_team_ids`
- `backend/app/ws/manager.py` — new `broadcast_to_team(team_id, data)`
- `backend/app/ws/agent.py` — use scoped broadcast when conversation has team

## API endpoints (all admin except GET)

- `GET    /teams` → list all teams + member count (any agent)
- `POST   /teams` → create (admin)
- `GET    /teams/{id}` → detail + members (any agent)
- `PATCH  /teams/{id}` → rename/description (admin)
- `DELETE /teams/{id}` → delete (admin)
- `POST   /teams/{id}/members` body `{agent_ids: [...]}` (admin)
- `DELETE /teams/{id}/members/{agent_id}` (admin)
- `PATCH  /conversations/{id}/assign-team` body `{team_id: UUID | null}` (any agent, assignee, admin)

## Visibility rule

```python
# In list_conversations
if agent.role != "admin":
    team_ids = await _agent_team_ids(db, agent.id)  # list[UUID]
    q = q.where(
        or_(
            Conversation.assigned_team_id.is_(None),
            Conversation.assigned_team_id.in_(team_ids),
        )
    )
```

Plus keep existing `status_filter`. No change to GET by id (agent still can access single conv — or enforce similar scope; keep permissive for now).

## WS scoping

```python
# When broadcasting conversation_updated / new_conversation:
if conv.assigned_team_id:
    await manager.broadcast_to_team(conv.assigned_team_id, payload)
    await manager.broadcast_to_admins(payload)  # admins always see
else:
    await manager.broadcast_to_agents(payload)  # current behavior
```

`manager.broadcast_to_team` needs `team_id → [agent_ids]` map. Option: query DB on each broadcast (simple, OK for small teams) — no in-memory cache for MVP.

## Todo

- [ ] Implement `/teams` CRUD
- [ ] Helper `_agent_team_ids(db, agent_id) -> list[UUID]`
- [ ] Update `list_conversations()` signature
- [ ] Wire in conversations GET endpoint
- [ ] Implement `PATCH /conversations/{id}/assign-team`
- [ ] Add `broadcast_to_team`, `broadcast_to_admins` methods
- [ ] Emit WS events when team assignment changes (both old team & new team members refresh)

## Success criteria

- Admin can CRUD teams via API
- Non-admin agent GET /conversations only returns own-team + unassigned
- Assigning team on a conv triggers WS update to new team members only
