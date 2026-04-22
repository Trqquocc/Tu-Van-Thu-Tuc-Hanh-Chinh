# Phase 01 — Domain Model

## Overview

Priority: BLOCKER — mọi phase sau đều phụ thuộc.
Status: pending.

Thêm 2 entity mới (`Organization`, `Department`) và gắn foreign key
`organization_id` vào toàn bộ resource hiện có để data tenant-isolated.

## Entity mới

### organizations

| Column | Type | Note |
|---|---|---|
| id | UUID PK | |
| slug | str unique | e.g. `hasontech-tthc`, dùng trong URL / logs |
| name | str | "Hasontech TTHC", hiển thị trên UI |
| status | enum `active \| suspended` | super_admin toggle |
| plan | enum `trial \| pro \| enterprise` | billing placeholder |
| seats_limit | int | cap agent count |
| meta | jsonb | branding: logo_url, primary_color, welcome_text |
| created_at, updated_at | timestamptz | |

### departments

| Column | Type | Note |
|---|---|---|
| id | UUID PK | |
| organization_id | UUID FK organizations | CASCADE delete |
| name | str | |
| description | str nullable | |
| created_at, updated_at | timestamptz | unique (org_id, name) |

## Entity sửa — thêm `organization_id`

| Bảng | FK | Notes |
|---|---|---|
| agents | organization_id NOT NULL | mỗi agent thuộc 1 org |
| agent_departments (mới) | (agent_id, dept_id) PK | M-N agent ↔ department |
| widget_configs (rename `channels`) | organization_id NOT NULL | |
| channel_teams | — | cascade via channels |
| connections | organization_id NOT NULL | |
| coze_bots | organization_id NOT NULL | |
| conversations | organization_id NOT NULL, assigned_department_id nullable | dept scope |
| visitors | organization_id NOT NULL | visitor thuộc org (qua session/channel) |
| knowledge_base_articles | organization_id NOT NULL | |
| widget_config (channel) | assigned_bot_id FK coze_bots | 1 channel → 1 bot |

## Entity bỏ / đổi vai trò

- `AgentTeam` / `AgentTeamMember` → GIỮ NGUYÊN nhưng nay gắn `organization_id`. Team là đơn vị mềm (nhóm xử lý tin) trong dept, không thay thế Department.
- `ChannelTeam` giữ.

## Implementation steps

1. Tạo model `Organization` + `Department` ở `backend/app/models/organization.py` và `department.py`.
2. Tạo `AgentDepartment` association ở `agent_department.py`.
3. Sửa `agent.py`, `widget_config.py`, `connection.py`, `coze_bot.py`, `conversation.py`, `visitor.py`, `knowledge_base.py` — thêm `organization_id`.
4. Viết migration `add_organizations_and_departments.py` — idempotent:
   - Tạo bảng mới.
   - `ALTER TABLE ... ADD COLUMN organization_id UUID NULL` (nullable tạm).
   - Seed org mặc định `hasontech-tthc`, dept `Mặc định`.
   - `UPDATE ... SET organization_id = <default_org>` cho mọi row.
   - `ALTER TABLE ... ALTER COLUMN organization_id SET NOT NULL`.
   - Thêm FK + index.
5. Đăng ký model trong `app/models/__init__.py`.
6. Smoke test: `docker compose exec backend python -c "from app.models import Organization, Department; print('OK')"`.

## Files to create

- `backend/app/models/organization.py`
- `backend/app/models/department.py`
- `backend/app/models/agent_department.py`
- `backend/alembic/versions/add_organizations_and_departments.py`

## Files to modify

- `backend/app/models/__init__.py`
- `backend/app/models/agent.py`
- `backend/app/models/widget_config.py`
- `backend/app/models/connection.py`
- `backend/app/models/coze_bot.py`
- `backend/app/models/conversation.py`
- `backend/app/models/visitor.py`
- `backend/app/models/knowledge_base.py`
- `backend/app/models/agent_team.py`

## Success criteria

- Migration chạy được trên DB cũ có data, không mất row nào.
- Tất cả record cũ gắn về org `hasontech-tthc`.
- SQLAlchemy `Base.metadata.create_all` không conflict với migration (idempotent inspector check).
- Model import OK, `FastAPI` start lên không lỗi.

## Risk

- Backfill NULL → NOT NULL fail nếu có row không match. Mitigation: kiểm tra COUNT(*) trước/sau UPDATE.
- FK thêm sau NOT NULL → phải chạy theo thứ tự đúng, không thì PG raise.
- `visitors` cross-org: 1 visitor có thể chat ở 2 org qua 2 channel khác nhau. Giải quyết: `visitor` gắn với org theo `session_id` + `channel_id` đầu tiên; nếu visitor cũ cross-platform → copy thành 2 row.

## Next

→ Phase 02 (RBAC) sau khi migration chạy sạch trên staging.
