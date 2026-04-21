# Agent Groups / Teams Feature — Current State Analysis

## 1. Agent Model & Permissions
**File:** `/home/dmin/Tu-van-TTHC/backend/app/models/agent.py` (lines 10–28)

**Current fields:**
```python
id (UUID, PK)
email (unique)
password_hash
full_name
role (String, default="agent")  # 'agent' | 'admin' only
is_active (Boolean)
avatar_url (nullable)
totp_secret, totp_enabled, recovery_codes  # 2FA
```

**Grouping fields:** NONE. No team_id, department_id, or group_id.

**Permission model:** Simple role-based (agent vs admin). No granular team scoping.

---

## 2. Conversation Model & Assignment
**File:** `/home/dmin/Tu-van-TTHC/backend/app/models/conversation.py` (lines 10–29)

**Key fields:**
```python
id (UUID, PK)
visitor_id (FK → Visitor)
assigned_agent_id (FK → Agent, nullable)  # Single agent only
channel_id (FK → WidgetConfig, nullable)
status ('bot' | 'agent' | 'closed' | 'spam')
source ('web' | 'facebook' | 'zalo')
topic (String, nullable)
```

**Grouping fields:** NONE. No team_id, group_id, or department_id.

**Current scoping:** By single agent only (`assigned_agent_id`). No team visibility.

---

## 3. Conversation List API (Visibility Rules)
**File:** `/home/dmin/Tu-van-TTHC/backend/app/api/conversations.py` (lines 25–32)

**Current filter logic:**
```python
@router.get("", response_model=list[ConversationResponse])
async def get_conversations(
    status_filter: str | None = Query(None, alias="status"),
    agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    items = await list_conversations(db, status_filter=status_filter)
    return items
```

**Problem:** NO agent filtering in GET /conversations. Returns ALL conversations to ANY agent (admin or regular).

**Service layer** (`/home/dmin/Tu-van-TTHC/backend/app/services/conversation.py`, lines 74–128):
```python
async def list_conversations(db, status_filter=None, agent_id=None):
    # Only filters by status, ignores agent_id param
    if status_filter:
        query = query.where(Conversation.status == status_filter)
    if agent_id:
        query = query.where(Conversation.assigned_agent_id == agent_id)
```

**Visibility rule:** Broadcast to all. Agent filtering supported in service but NOT called from API.

---

## 4. WebSocket Routing (Broadcast)
**File:** `/home/dmin/Tu-van-TTHC/backend/app/ws/manager.py` (lines 75–83)

**Broadcast method:**
```python
async def broadcast_to_agents(self, data: dict):
    disconnected = []
    for agent_id, ws in self.agent_connections.items():
        try:
            await ws.send_text(json.dumps(data, ensure_ascii=False, default=str))
        except Exception:
            disconnected.append(agent_id)
```

**Current behavior:** Broadcasts all updates (conversation_updated, conversation_deleted, visitor_connected) to ALL connected agents. No filtering.

**File:** `/home/dmin/Tu-van-TTHC/backend/app/ws/agent.py` (lines 75–80)
```python
await manager.broadcast_to_agents({
    "type": "conversation_updated",
    "conversation_id": str(conv_id),
    "status": "agent",
    "assigned_agent_id": agent_id_str,
    "assigned_agent_name": target_agent.full_name,
})
```

---

## 5. Inbox Filter Sidebar (UI)
**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-filter-sidebar.tsx` (lines 10–17, 42–49)

**Current filter types:**
```typescript
interface InboxFilters {
  statusTab: StatusTab;      // 'open' | 'closed' | 'spam'
  assignee: AssigneeFilter;  // 'all' | 'unassigned' | 'me'
  label: string | null;
  topic: string | null;
  channel: string | null;
  source: SourceFilter;      // 'all' | 'web' | 'facebook' | 'zalo'
}
```

**Grouping filters:** NONE. Can filter by individual assignee or "me", but no team filter.

**Room to add:** Yes. Components are structured for extensibility (CollapsibleSection pattern).

---

## 6. Agent Management UI
**File:** `/home/dmin/Tu-van-TTHC/frontend/src/pages/agents-page.tsx` (lines 1–100)

**Current fields shown:**
- Full name, role (admin/agent), is_active status, avatar, created_at
- No grouping UI for teams/departments

**Admin capability:**
- Invite new agent (UserPlus button, line 52–58)
- Select individual agent from list
- Shows activity log + performance card

**Grouping UI:** NONE. No create/edit team UI.

---

## 7. Agent List Serialization
**File:** `/home/dmin/Tu-van-TTHC/backend/app/api/agents.py` (lines 27–36)

```python
def _serialize_agent(a: Agent) -> dict:
    return {
        "id": a.id,
        "email": a.email,
        "full_name": a.full_name,
        "role": a.role,
        "is_active": a.is_active,
        "avatar_url": a.avatar_url,
        "created_at": a.created_at,
    }
```

**Grouping data:** NOT exposed. Would need to add team_id (or team object) here if we add the FK.

---

## 8. Channel Routing (WidgetConfig)
**File:** `/home/dmin/Tu-van-TTHC/backend/app/models/widget_config.py` (lines 9–52)

**Current fields:**
```python
id (UUID, PK)
channel_name, welcome_message, suggested_questions
header_title, theme_color, widget_position
is_active, lead_form_mode, gdpr_enabled
platforms_enabled (JSON: web, facebook, zalo)
```

**Grouping field:** NONE. No team_id or department_id.

**Current routing:** By channel to any agent. No team scoping.

---

## 9. Existing "Team" Mentions
**Backend models:** Zero results for team/group/department.

**Frontend:** 14 files mention "team" (mostly UI strings like "Báo cáo hiệu suất nhóm"):
- `/frontend/src/components/reports/reports-team-performance.tsx` — aggregates stats for ALL agents, not scoped by team.

**Conclusion:** No half-built infrastructure. "Team" is only a reporting label, not a permission boundary.

---

## 10. Auth/Permission Model
**File:** `/home/dmin/Tu-van-TTHC/backend/app/services/auth.py` (lines 43–58)

```python
async def get_current_agent(...) -> Agent:
    # Validates token, fetches agent by ID, checks is_active
    return agent

async def require_admin(agent: Agent = Depends(get_current_agent)) -> Agent:
    if agent.role != "admin":
        raise HTTPException(status_code=403, ...)
    return agent
```

**Permission model:** Token → Agent → Role (admin|agent). No team context in JWT or dependency chain.

---

## Suggested Integration Points

### Backend
1. **New Model: `AgentTeam`**
   - `id (UUID, PK)`
   - `name (String, unique=True)`
   - `created_at, updated_at`

2. **New Model: `AgentTeamMember` (association)**
   - `id (UUID, PK)`
   - `team_id (FK → AgentTeam)`
   - `agent_id (FK → Agent)`
   - `role ('member' | 'lead')` — optional hierarchy
   - `joined_at`

3. **Add to Agent model:**
   - Remove direct team FK; use AgentTeamMember for flexibility (agent can be in multiple teams later if needed)

4. **Add to Conversation model:**
   - `assigned_team_id (FK → AgentTeam, nullable)` — optional, for team-level assignment
   - OR keep `assigned_agent_id` only and infer team from agent's membership

5. **Add to WidgetConfig model:**
   - `assigned_team_id (FK → AgentTeam, nullable)` — route incoming chats to team

6. **Update API layer:**
   - `GET /conversations` — filter by `current_agent.team_ids` (or infer from team membership)
   - `GET /agents` — optionally filter/group by team
   - New `POST /teams`, `PATCH /teams/{id}`, `DELETE /teams/{id}`
   - New `POST /teams/{id}/members`, `DELETE /teams/{id}/members/{agent_id}`

7. **Update WebSocket manager:**
   - New method: `broadcast_to_team(team_id, data)`
   - Filter: only send conversation updates to agents in that team

8. **Migration:**
   - Create AgentTeam + AgentTeamMember tables
   - Add assigned_team_id FK to Conversation, WidgetConfig

### Frontend
1. **New page: Teams Management**
   - CRUD teams (admin only)
   - Add/remove team members
   - Set team lead

2. **Update Agents page:**
   - Show team membership
   - UI to assign agent to team(s)

3. **Update Inbox Filter:**
   - New filter: `team: string | null` in `InboxFilters`
   - Show team selector in sidebar (if agent is member of multiple teams)

4. **Update Conversation Assignment:**
   - Option to assign to team (all members see it) vs individual agent
   - Show team name in conversation header

---

## Summary: Zero Conflicts, Clear Path

- **No existing team infrastructure** to rework.
- **All visibility broadcast, no scoping** — clean slate to add filtering.
- **Single agent assignment is flexible** — can extend with team assignment without breaking existing logic.
- **Migration smooth:** Add tables + FKs, backfill (all conversations stay unassigned to team), update API layer to filter by team membership.

**Estimated new lines of code:** ~800–1200 (models, migrations, APIs, UI).
