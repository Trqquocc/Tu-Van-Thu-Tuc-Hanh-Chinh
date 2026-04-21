# Agent Teams (Nhóm nhân viên) — Level 2

**Created:** 2026-04-17
**Scope:** Nhóm nhân viên + scope visibility backend + UI quản lý/lọc
**Status:** in-progress

## Mục tiêu

- Admin tạo/sửa/xóa nhóm, thêm/xóa nhân viên
- Conversation có thể gán cho 1 nhóm (`assigned_team_id`)
- Nhân viên thường chỉ thấy conversation thuộc nhóm mình + unassigned
- Admin thấy hết; WS notify scoped theo team
- Backward compatible: conversation chưa gán team = mọi agent thấy

## Phases

| # | File | Status |
|---|------|--------|
| 1 | [phase-01-models-migration.md](./phase-01-models-migration.md) | pending |
| 2 | [phase-02-api-visibility.md](./phase-02-api-visibility.md) | pending |
| 3 | [phase-03-frontend-teams-page.md](./phase-03-frontend-teams-page.md) | pending |
| 4 | [phase-04-inbox-filter-assign.md](./phase-04-inbox-filter-assign.md) | pending |
| 5 | [phase-05-deploy.md](./phase-05-deploy.md) | pending |

## Key decisions

- **Membership model**: association table `agent_team_members` (many-to-many ready, nhưng MVP 1 agent → 1 team vẫn ổn)
- **Visibility rule** (service layer): `agent thấy conv ⇔ conv.assigned_team_id IS NULL OR conv.assigned_team_id IN agent.team_ids OR agent.role='admin'`
- **WS scope**: khi conv có team → broadcast chỉ cho members của team + admin; khi team NULL → broadcast tất cả (như hiện tại)
- **Migration**: tạo 2 bảng mới + thêm cột `conversations.assigned_team_id` (nullable, FK SET NULL). Không backfill
- **Auth**: không thêm claim vào JWT — fetch team_ids từ DB mỗi request (caching sau)

## Dependencies

Phase 1 → 2 → (3 || 4) → 5

## Non-goals (Mức 3 — để sau)

- Route channel → team mặc định
- Team lead role
- Nested teams
