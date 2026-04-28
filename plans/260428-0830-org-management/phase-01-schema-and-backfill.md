# Phase 01 — Schema & Backfill TTHC default org

## Context
- Plan: [`plan.md`](plan.md)
- Existing `connection.tenant_id` (UUID, nullable, no FK) — **không dùng**, để legacy. Ta thêm `organization_id` mới uniform mọi bảng.
- Migration tool: Alembic, asyncpg.

## Mục tiêu
1. Tạo bảng `organizations`.
2. Thêm `organization_id` (FK, NOT NULL sau backfill) vào: `agents`, `widget_configs`, `connections`, `coze_bots`, `knowledge_base_*`, `agent_teams`, `audit_logs`, `permission_overrides`, `user_reports`.
3. Backfill: tạo org "TTHC Đà Nẵng" → gán mọi row hiện có vào org đó.
4. Promote 1 admin (theo env `SUPER_ADMIN_EMAIL`) → role `super_admin`.

## Schema mới

### Bảng `organizations`
| Cột | Kiểu | Note |
|---|---|---|
| `id` | UUID PK | default uuid4 |
| `name` | varchar(200) | unique=False, NOT NULL |
| `slug` | varchar(80) | unique=True, NOT NULL, lowercase, kebab |
| `logo_url` | varchar(500) | nullable |
| `notes` | text | nullable |
| `status` | varchar(20) | default 'active' — values: `active` \| `locked` |
| `deleted_at` | timestamp | nullable — soft-delete |
| `created_at`, `updated_at` | TimestampMixin | |

### Cột mới `organization_id` (UUID, FK organizations.id, NOT NULL)
- `agents.organization_id` — NOT NULL trừ super_admin (super_admin = NULL = global).
- `widget_configs.organization_id`
- `connections.organization_id` (giữ luôn `tenant_id` cũ nullable, không touch)
- `coze_bots.organization_id`
- `knowledge_bases.organization_id`
- `agent_teams.organization_id`
- `audit_logs.organization_id` (nullable cho hành động super_admin global)
- `permission_overrides.organization_id` (nullable nếu là default; ưu tiên row có org_id khi resolve)
- `user_reports.organization_id`

### Index
- `organizations(slug)` unique
- `agents(organization_id)`, `widget_configs(organization_id)`, `connections(organization_id)`, `coze_bots(organization_id)`, `agent_teams(organization_id)`

## Files

### Tạo mới
- `backend/app/models/organization.py` — model Organization
- `backend/alembic/versions/add_organizations_and_org_scoping.py` — migration (DDL + backfill)

### Sửa
- `backend/app/models/__init__.py` — export Organization
- `backend/app/models/agent.py` — thêm `organization_id` (nullable=True trong DB; service layer enforce)
- `backend/app/models/widget_config.py` — thêm `organization_id` NOT NULL
- `backend/app/models/connection.py` — thêm `organization_id` NOT NULL (giữ `tenant_id` legacy)
- `backend/app/models/coze_bot.py` — thêm `organization_id` NOT NULL
- `backend/app/models/knowledge_base.py` — thêm `organization_id` NOT NULL
- `backend/app/models/agent_team.py` — thêm `organization_id` NOT NULL
- `backend/app/models/audit_log.py` — thêm `organization_id` nullable
- `backend/app/models/permission_override.py` — thêm `organization_id` nullable
- `backend/app/models/user_report.py` — thêm `organization_id` NOT NULL

## Migration steps
1. `op.create_table('organizations', ...)` + unique index `slug`.
2. `INSERT INTO organizations (id, name, slug, status) VALUES (gen_random_uuid(), 'TTHC Đà Nẵng', 'tthc-danang', 'active')` — capture id ở Python upgrade().
3. Cho mỗi bảng cần scope:
   - `add_column('organization_id', UUID, nullable=True)`
   - `UPDATE <table> SET organization_id = :tthc_id`
   - `alter_column('organization_id', nullable=False)` (trừ agents, audit_logs, permission_overrides giữ nullable cho super_admin / global rows)
   - `add_foreign_key(...)`
4. Promote super_admin: `UPDATE agents SET role='super_admin' WHERE email = :super_admin_email`. Email lấy từ env var `SUPER_ADMIN_EMAIL`; nếu không set → log warning, skip.
5. Index trên `organization_id` cho mỗi bảng.

Downgrade = drop FKs → drop columns → drop table.

## Implementation steps
1. Viết model `Organization` (kebab file: `organization.py`).
2. Sửa các model thêm column + relationship.
3. Viết migration (downgrade phải reverse được sạch).
4. Test migration trên DB local: `alembic upgrade head` → check `SELECT count(*) FROM organizations` = 1, `SELECT count(*) FROM agents WHERE organization_id IS NULL` = 0 hoặc chỉ super_admin.
5. Test downgrade: `alembic downgrade -1` → schema cũ về nguyên.

## Todo
- [ ] Tạo `organization.py` model
- [ ] Sửa `agent.py` thêm org_id (nullable)
- [ ] Sửa `widget_config.py`, `connection.py`, `coze_bot.py`, `knowledge_base.py`, `agent_team.py`, `audit_log.py`, `permission_override.py`, `user_report.py`
- [ ] Update `models/__init__.py`
- [ ] Viết migration `add_organizations_and_org_scoping.py`
- [ ] Set env `SUPER_ADMIN_EMAIL` (xác nhận với user email cụ thể)
- [ ] Run upgrade + spot check counts
- [ ] Run downgrade — verify reversible

## Success criteria
- `SELECT count(*) FROM organizations WHERE slug='tthc-danang'` = 1.
- Mọi row hiện có của `widget_configs`, `connections`, `coze_bots`, `knowledge_bases`, `agent_teams`, `user_reports` đều có `organization_id` trỏ về TTHC org.
- 1 (hoặc nhiều) admin được promote → `role='super_admin'`.
- App khởi động không lỗi import / FK violation.

## Risks
- Bảng `knowledge_base_*` có nhiều bảng con (chunks, embeddings…) — chỉ thêm org_id ở bảng cha, child query qua join.
- Down chưa rev test thật → backup DB trước khi prod.

## Security
- Soft-delete: row vẫn ở DB → service layer phải filter `deleted_at IS NULL` ngoài super-admin.

## Câu hỏi mở
- Email super_admin cụ thể là gì? (cần biết để set `SUPER_ADMIN_EMAIL`)
- `permission_overrides` v1 có scope theo org không hay vẫn global? Đề xuất: nullable org_id, NULL = default cho mọi org; row có org_id = override riêng đơn vị đó.
