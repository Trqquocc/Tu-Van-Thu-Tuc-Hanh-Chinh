# Phase 06 — Scope Queries (Org / Dept Isolation)

## Overview

Priority: CRITICAL — leak cross-tenant là lỗi nặng nhất.
Status: pending.

Mọi list/detail/WS broadcast phải filter đúng `organization_id`, và tuỳ
role thêm filter `department_id` / `agent_id`.

## Nguyên tắc

1. Không endpoint nào được query trực tiếp model — phải đi qua service.
2. Service nhận `AgentScope` (từ Phase 02), build filter.
3. WS broadcast hiện đang broadcast-all → chuyển sang scoped-by-org.
4. Background jobs (token refresh, cleanup) bypass scope vì system-level.

## Resource cần scope

| Resource | Filter logic |
|---|---|
| `conversations` list | `org_id = scope.org_id`; nếu role=agent thêm `assigned_agent_id = scope.agent_id OR assigned_department_id IN scope.dept_ids OR (assigned_agent_id IS NULL AND assigned_department_id IS NULL)` |
| `conversation` detail | `org_id = scope.org_id` check trước khi load |
| `visitors` list | `org_id = scope.org_id` |
| `channels` list | `org_id = scope.org_id` (org_admin/super thấy hết; agent chỉ thấy channel có dept mình quản) |
| `connections` list | `org_id = scope.org_id` (super thấy hết) |
| `coze_bots` list | `org_id = scope.org_id` |
| `agents` list | `org_id = scope.org_id`; dept_admin filter `dept_ids overlap` |
| `knowledge_base` | `org_id = scope.org_id` |
| `reports` | `org_id = scope.org_id` |
| `audit_logs` | `org_id = scope.org_id`; super xem hết |

## WS broadcast

### Trước
```python
await manager.broadcast_to_agents(payload)  # broadcast tất cả agent online
```

### Sau
```python
# app/ws/manager.py — thêm method:
async def broadcast_to_org(self, org_id: UUID, payload: dict): ...
async def broadcast_to_org_dept(self, org_id: UUID, dept_ids: list[UUID], payload: dict): ...
```

Trong `ingest.py`:
```python
target_agent_ids = await agents_listening_to_conversation(db, conv)
# Xác định dựa trên org của conv, dept assigned, agent assigned.
await manager.broadcast_to_agent_ids(target_agent_ids, payload)
```

`agents_listening_to_conversation()`:
- Lấy `org_id` của conversation.
- Lấy tất cả agent role=super_admin (nhận hết, vô scope).
- Lấy agent role=org_admin thuộc org đó.
- Lấy agent role=dept_admin/agent thuộc dept đang xử lý hội thoại (nếu có assigned_dept) hoặc mọi dept nếu unassigned.

## Webhook inbound path

Khi FB/Zalo gửi tin vào:
1. `webhooks_facebook.py` resolve integration → `integration.channel.organization_id`.
2. Pass org_id vào `ingest_inbound()`.
3. `ingest` tạo conversation với `organization_id` đúng, broadcast scoped.

## Testing strategy

Viết integration test `test_cross_tenant_leak.py`:
- Setup 2 org A, B; mỗi org 1 agent + 1 conversation.
- Login agent A → `GET /conversations` chỉ trả conv của A (1 row).
- Login agent A → `GET /conversations/{id-of-B}` trả 404 (không phải 200 rồi leak).
- Broadcast new_message trên B → agent A KHÔNG nhận WS event.

## Files to modify

- `backend/app/services/conversation.py` — thêm `scope` param vào mọi list fn
- `backend/app/services/visitor.py` — tương tự
- `backend/app/api/conversations.py` — truyền scope
- `backend/app/api/visitors.py`
- `backend/app/api/widget_config.py` (channels list)
- `backend/app/api/connections.py`
- `backend/app/api/agents.py` / `agents_admin.py`
- `backend/app/api/reports.py` / `reports_queries.py`
- `backend/app/api/knowledge_base.py`
- `backend/app/ws/manager.py` — thêm broadcast_to_org
- `backend/app/services/channels/ingest.py` — scope broadcast

## Files to create

- `backend/tests/test_cross_tenant_leak.py`

## Success criteria

- 100% endpoint trả đúng scope.
- Cross-tenant test: 0 leak.
- WS: agent A không nhận event org B.
- Audit log có `org_id` của caller cho mọi mutation.

## Risk

- Quên scope ở 1 endpoint → production leak. Mitigation: **linting rule** — mọi `select(Conversation).where(...)` trong router phải có `organization_id` clause, check qua unit test grep.
- Performance: FK index trên `organization_id` phải có, không thì query chậm.

## Next

→ Phase 07 (org_admin UI) để phơi scope này lên dashboard.
