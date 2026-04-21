# Phase 1 — Models + Migration

**Status:** pending
**Depends on:** —

## Files to create

- `backend/app/models/agent_team.py` — `AgentTeam`, `AgentTeamMember`
- `backend/alembic/versions/add_agent_teams.py` — migration

## Files to modify

- `backend/app/models/__init__.py` — register new models
- `backend/app/models/agent.py` — add `teams` relationship (via `AgentTeamMember`)
- `backend/app/models/conversation.py` — add `assigned_team_id` FK + relationship

## Schema

```
agent_teams
  id UUID PK
  name VARCHAR(100) UNIQUE NOT NULL
  description VARCHAR(500) NULL
  created_at, updated_at

agent_team_members
  id UUID PK
  team_id UUID FK agent_teams.id ON DELETE CASCADE
  agent_id UUID FK agents.id ON DELETE CASCADE
  joined_at TIMESTAMP DEFAULT now()
  UNIQUE (team_id, agent_id)

conversations
  + assigned_team_id UUID FK agent_teams.id ON DELETE SET NULL  (nullable, indexed)
```

## Migration

- `revision = "team_001"`, `down_revision = "zalo_pkce_001"` (current head)
- `upgrade()`: create 2 tables + add column + index on `conversations.assigned_team_id`
- `downgrade()`: drop column, drop 2 tables

## Todo

- [ ] Create `agent_team.py` model file
- [ ] Update `Agent.teams` relationship
- [ ] Update `Conversation.assigned_team_id` + relationship
- [ ] Register models in `__init__.py`
- [ ] Write migration
- [ ] Run `alembic upgrade head` locally if possible, else syntax-check

## Success criteria

- `python -c "from app.models import *"` no errors
- Migration file syntactically valid
