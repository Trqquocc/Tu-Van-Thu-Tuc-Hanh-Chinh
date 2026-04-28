# Phase 03 — Org-scoped queries (service layer + WS)

## Context
- Plan: [`plan.md`](plan.md)
- Phụ thuộc: [Phase 01](phase-01-schema-and-backfill.md), [Phase 02](phase-02-rbac-super-admin.md).
- Mọi query list/detail hiện đang KHÔNG filter theo org. Phase này filter ở service layer + WS broadcast.

## Mục tiêu
1. Mọi `select(...)` trên model có `organization_id` đều filter theo org của caller (trừ super_admin global view).
2. Resolve `current_org_id` từ request:
   - super_admin có `acting_org_id` (impersonate) → dùng `acting_org_id`
   - super_admin không có acting → `None` (global)
   - non-super → `agent.organization_id`
3. WebSocket: room key prefix bằng `org:{id}:...`; broadcast scope theo org.
4. Service layer functions nhận `organization_id` param (Optional[UUID] — None = global, chỉ super_admin).
5. Endpoint mới `POST /api/me/switch-org` cho super_admin (impersonate flow chính ở Phase 04).

## Files

### Tạo
- `backend/app/core/org_context.py`
  - `def get_current_org_id(agent, jwt_claims) -> UUID | None`
  - FastAPI dependency `current_org_id = Depends(...)`

### Sửa (service layer)
- `backend/app/services/conversation.py` — `list_conversations(..., organization_id=)`
- `backend/app/services/coze.py` — bot resolution scope theo org
- `backend/app/services/channels/ingest.py` — channel lookup scope theo org (channel có org_id)
- `backend/app/services/channels/base.py`, `facebook.py`, `zalo.py` — webhook ingest map về đúng org qua channel/connection
- `backend/app/services/team_scope.py` — scope theo org

### Sửa (API endpoints — thêm filter)
- `backend/app/api/conversations.py`
- `backend/app/api/agents.py` + `agents_admin.py`
- `backend/app/api/channels` (widget configs)
- `backend/app/api/connections.py`
- `backend/app/api/coze_bots.py`
- `backend/app/api/knowledge_base.py`
- `backend/app/api/reports.py` + `reports_queries.py`
- `backend/app/api/visitors.py`
- `backend/app/api/teams.py`
- `backend/app/api/permissions.py`

### Sửa (WS)
- `backend/app/ws/manager.py` — room key có prefix org
- `backend/app/ws/chat.py` — broadcast theo org
- `backend/app/ws/agent.py` — agent connect → join org room

## Pattern áp dụng

```python
# Service layer
async def list_conversations(
    db: AsyncSession,
    *,
    organization_id: UUID | None,  # None = super_admin global
    ...
) -> list[Conversation]:
    stmt = select(Conversation).join(Channel)
    if organization_id is not None:
        stmt = stmt.where(Channel.organization_id == organization_id)
    return (await db.execute(stmt)).scalars().all()
```

```python
# API layer
@router.get("/conversations")
async def list_conversations_endpoint(
    org_id: UUID | None = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    return await conversation_service.list_conversations(db, organization_id=org_id)
```

## Implementation steps
1. Viết `org_context.py` + dependency.
2. Rà từng file `app/api/*.py` — list scopable endpoints.
3. Cho mỗi endpoint: inject `org_id`, pass xuống service, service filter.
4. WS manager: key `f"org:{org_id}:conv:{conv_id}"`.
5. Webhook ingest: từ `channel_id` lookup → `channel.organization_id` → broadcast room.
6. Test: tạo data ở 2 org, login org A → list không thấy org B.

## Todo
- [ ] `org_context.py` dependency
- [ ] Service layer: thêm param `organization_id`
- [ ] API layer: inject + pass
- [ ] WS manager: room key có org
- [ ] Webhook ingest: derive org từ channel
- [ ] Smoke test cross-tenant với 2 org

## Success criteria
- super_admin global view: thấy hết conversations.
- super_admin impersonate org A: chỉ thấy org A.
- org_admin org A: chỉ thấy org A.
- WS broadcast tới org A không leak sang org B (test bằng 2 socket cùng login khác org).

## Risks
- **Cao:** quên 1 endpoint → leak. Mitigation: list endpoints trong checklist Phase 03 + grep `select(Conversation` / `select(Agent` / etc., đối chiếu mỗi cái có filter.
- WS: legacy code có thể broadcast tới `all_clients` — phải tìm và sửa.

## Security
- Endpoint `/api/me/switch-org` chỉ super_admin gọi được (decorator `require_role(SUPER_ADMIN)`).
- Audit log mọi switch (write entry với `acting_org_id`).

## Câu hỏi mở
- Có cần "view org as super_admin without impersonate" (chỉ đọc, không action)? Đề xuất: bỏ — impersonate là đủ; nếu chỉ muốn xem dashboard tổng thì dùng /super-admin/dashboard.
