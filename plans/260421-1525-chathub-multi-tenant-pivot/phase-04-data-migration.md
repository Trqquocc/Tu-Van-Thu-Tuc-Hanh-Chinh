# Phase 04 — Data Migration Strategy

## Overview

Priority: HIGH. Block mọi rollout prod.
Status: pending.

Migrate toàn bộ data hiện có (single-tenant TTHC) sang org mặc định
`hasontech-tthc` mà không mất hội thoại, visitor, message, integration nào.

## Trạng thái trước/sau

**Trước:**
- 1 tập agents, 1 tập channels, 1 tập connections, 1 tập conversations.
- Không có concept org.

**Sau:**
- Org `hasontech-tthc` (slug=`hasontech-tthc`, name="Hasontech - Tư vấn TTHC Đà Nẵng").
- Dept `Mặc định` trong org.
- Mọi resource gắn `organization_id = <hasontech-tthc>`.
- Mọi agent (trừ `super_admin` mới tạo) gắn org này + dept Mặc định.

## Migration script (idempotent)

Chạy trong migration `add_organizations_and_departments.py` (Phase 01):

```python
def upgrade():
    # 1. Create tables (organizations, departments, agent_departments, ...)
    ...

    # 2. Seed default org + dept — SKIP if already exists
    conn = op.get_bind()
    org_id = conn.execute(text("""
        INSERT INTO organizations (id, slug, name, status, plan, seats_limit)
        VALUES (gen_random_uuid(), 'hasontech-tthc',
                'Hasontech - Tư vấn TTHC Đà Nẵng', 'active', 'enterprise', 100)
        ON CONFLICT (slug) DO UPDATE SET slug = EXCLUDED.slug
        RETURNING id
    """)).scalar()

    dept_id = conn.execute(text("""
        INSERT INTO departments (id, organization_id, name)
        VALUES (gen_random_uuid(), :org, 'Mặc định')
        ON CONFLICT (organization_id, name) DO UPDATE SET name = EXCLUDED.name
        RETURNING id
    """), {"org": org_id}).scalar()

    # 3. Add nullable organization_id columns
    for table in ["agents", "widget_configs", "connections", "coze_bots",
                  "conversations", "visitors", "knowledge_base_articles",
                  "agent_teams"]:
        op.add_column(table, sa.Column("organization_id",
            postgresql.UUID(as_uuid=True), nullable=True))

    # 4. Backfill
    for table in [...]:
        conn.execute(text(f"UPDATE {table} SET organization_id = :org WHERE organization_id IS NULL"),
                     {"org": org_id})

    # 5. Assign all existing agents to default dept
    conn.execute(text("""
        INSERT INTO agent_departments (agent_id, department_id)
        SELECT id, :dept FROM agents WHERE role != 'super_admin'
        ON CONFLICT DO NOTHING
    """), {"dept": dept_id})

    # 6. Alter NOT NULL + add FK
    for table in [...]:
        op.alter_column(table, "organization_id", nullable=False)
        op.create_foreign_key(None, table, "organizations",
            ["organization_id"], ["id"], ondelete="RESTRICT")
        op.create_index(f"ix_{table}_organization_id", table, ["organization_id"])
```

## Pre-migration checklist

Chạy trước khi apply migration:
- [ ] `pg_dump` backup DB prod vào file `.sql.gz`
- [ ] Staging DB restore từ backup → chạy migration thử
- [ ] Check row count không đổi
- [ ] Test 1 flow login agent + send message OK
- [ ] Monitor error log 15 phút

## Post-migration validation

```sql
-- Kỳ vọng: 0 row
SELECT COUNT(*) FROM agents WHERE organization_id IS NULL AND role != 'super_admin';
SELECT COUNT(*) FROM conversations WHERE organization_id IS NULL;
SELECT COUNT(*) FROM widget_configs WHERE organization_id IS NULL;
-- Mọi agent (non-super) phải có ≥ 1 dept
SELECT a.id, a.email FROM agents a
LEFT JOIN agent_departments ad ON ad.agent_id = a.id
WHERE ad.agent_id IS NULL AND a.role != 'super_admin';
```

## Rollback plan

Migration `downgrade()`:
- Drop FK, drop `organization_id` columns.
- Drop tables `departments`, `organizations`, `agent_departments`.
- Data không mất (bảng cũ giữ nguyên), chỉ mất org/dept structure.

Nếu pickup backup: restore từ `.sql.gz` bằng `psql < backup.sql`.

## Edge cases

| Case | Xử lý |
|---|---|
| Agent không thuộc org nào (legacy role=admin) | Gán org default, role giữ (admin → map sang org_admin ở Phase 02) |
| Visitor đã chat nhiều org (tương lai) | KHÔNG xảy ra ở giai đoạn migrate — chỉ 1 org |
| Channel chưa có ChannelIntegration | Vẫn gán org default, OK |
| Conversation.channel_id NULL (legacy web chat) | Gán org default (vì chỉ có 1 org) |

## Files to create / modify

Toàn bộ migration logic nằm trong:
- `backend/alembic/versions/add_organizations_and_departments.py` (đã liệt kê ở Phase 01)

Kèm script kiểm tra hậu migration:
- `backend/app/scripts/validate_tenant_migration.py` — chạy các SQL validation ở trên, exit code 1 nếu fail.

## Success criteria

- Migration chạy trên DB prod (sau backup) không error.
- Validation script pass 100%.
- Hội thoại cũ mở được trong dashboard, không có message lost.
- Widget demo hoạt động bình thường (cùng bot, cùng channel).

## Risk

- Backfill chạy trên bảng lớn (triệu row) có thể khoá bảng lâu. Mitigation: chạy trong maintenance window, hoặc batch UPDATE theo chunk 1000 row.
- Idempotency: migration có thể chạy lại lần 2 nếu deploy retry — dùng `ON CONFLICT DO UPDATE` và check NULL trước update.

## Next

→ Phase 05 (rebrand) — sau khi data đã organize, bắt đầu thay UI copy.
