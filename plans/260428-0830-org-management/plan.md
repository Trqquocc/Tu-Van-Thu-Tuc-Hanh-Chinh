# Multi-Tenant: Quản lý Đơn vị (Org Management)

## Mục tiêu
Biến hệ thống từ single-tenant (TTHC Đà Nẵng) thành multi-tenant ChatHub Hasontech.
Toàn quyền hệ thống (`super_admin`) tạo/quản các đơn vị; mỗi đơn vị có `org_admin`
+ `manager` + `agent` riêng; data của đơn vị này không thấy của đơn vị kia.

## Quyết định chốt (theo confirm với user)
- **Sidebar item:** "Đơn vị" (chỉ super_admin thấy)
- **Header sidebar rebrand:** "Tư vấn TTHC · TP. Đà Nẵng · v3.0.0" → khi super_admin global view = "ChatHub Hasontech · v3.0.0"; khi đang ở 1 đơn vị = tên + logo đơn vị đó
- **Roles:**
  - `super_admin` (mới) — "Quản trị hệ thống", nhiều người được, bypass mọi org scope
  - `admin` (cũ, đổi label hiển thị) — "Quản trị viên đơn vị" = role giữ nguyên trong DB, cô lập trong 1 org
  - `manager`, `agent` — không đổi, scope theo org
- **Data hiện tại:** gộp vào 1 đơn vị mặc định "TTHC Đà Nẵng" (slug `tthc-danang`); admin email hiện tại nâng lên `super_admin`
- **Cô lập:** channels, connections, coze_bots, knowledge_base, reports, audit_log, agent_teams đều scope theo `organization_id`. super_admin xem được tất cả.
- **Tạo đơn vị:** name + slug + logo + notes + 1 tài khoản `org_admin` đầu tiên (email + temp password). Không giới hạn agent.
- **Department:** dùng lại bảng `agent_teams` đã có, gắn `organization_id`. v1 bật lại UI Teams (đã hidden) trong scope đơn vị.
- **Super-admin console (đầy đủ):** list, create, edit, lock, soft-delete, reset password org_admin, **impersonate** (switch context), system dashboard.

## Phases

| # | File | Nội dung | Phụ thuộc |
|---|---|---|---|
| 01 | [`phase-01-schema-and-backfill.md`](phase-01-schema-and-backfill.md) | Bảng `organizations`, thêm `organization_id` vào các bảng liên quan, migration backfill TTHC + promote super_admin | — |
| 02 | [`phase-02-rbac-super-admin.md`](phase-02-rbac-super-admin.md) | Thêm `Role.SUPER_ADMIN`, capability bypass, decorator update, `/api/me/capabilities` mới | 01 |
| 03 | [`phase-03-org-scoped-queries.md`](phase-03-org-scoped-queries.md) | Service layer scope theo `organization_id`; WS broadcast scope; middleware derive current org | 01, 02 |
| 04 | [`phase-04-super-admin-api.md`](phase-04-super-admin-api.md) | API `/super-admin/organizations` (CRUD, lock, soft-delete, reset pw), `/super-admin/dashboard`, `/super-admin/impersonate` | 02, 03 |
| 05 | [`phase-05-super-admin-console.md`](phase-05-super-admin-console.md) | Sidebar "Đơn vị", trang list/detail/create org, org-switcher dropdown, banner impersonate | 04 |
| 06 | [`phase-06-rebrand-ui.md`](phase-06-rebrand-ui.md) | Replace "Tư vấn TTHC" → dynamic per-org; default branding "ChatHub Hasontech" | 03 (parallel với 05) |
| 07 | [`phase-07-departments.md`](phase-07-departments.md) | Reactivate teams UI, scope theo org, org_admin manage | 03 |
| 08 | [`phase-08-testing-rollout.md`](phase-08-testing-rollout.md) | Integration test cross-tenant isolation, manual QA, rollout checklist | tất cả |

## Nguyên tắc thiết kế
1. **Tenant-by-column** — thêm `organization_id` thay vì schema riêng.
2. **Backwards compatible** — không drop bảng cũ; dữ liệu cũ → org `tthc-danang`.
3. **Scope ở service layer** — list/detail nhận `organization_id`, caller phải pass; quên = test fail.
4. **super_admin = bypass** — `has_capability(SUPER_ADMIN, *) = True` ở mọi trường hợp.
5. **Impersonate = JWT claim phụ** — super_admin gắn `acting_org_id` vào token, hết phiên hoặc bấm "Thoát" thì bỏ; tất cả action trong impersonate đều ghi audit.

## Tiêu chí thành công
- Tạo đơn vị mới + org_admin → login org_admin chỉ thấy data đơn vị mình.
- super_admin thấy tất cả + switch context vào đơn vị bất kỳ.
- Data TTHC cũ hoạt động bình thường, không mất conversation/visitor/agent nào.
- Lock đơn vị → tất cả user của đơn vị không login được.
- Reset password org_admin → email cũ login bằng pw mới.
- Soft-delete đơn vị → biến mất khỏi list, data ẩn nhưng còn DB (rollback được).

## Rủi ro
- **Backfill backfill sai** → mất isolation. Mitigation: dry-run trên dump DB trước, rollback migration.
- **Quên scope ở 1 endpoint** → leak cross-tenant. Mitigation: audit hết các `select(...)` ở `app/api` + `app/services` trong Phase 03.
- **Frontend cache role/org** → super_admin switch context bị lệch. Mitigation: invalidate React Query khi switch.
- **WebSocket broadcast leak** → broadcast cho org A đến socket của org B. Mitigation: room key = `org:{id}:...` trong Phase 03.

## Quyết định bổ sung (đã confirm)
- super_admin: nhiều người, env `SUPER_ADMIN_EMAILS` = comma-separated list.
- Slug org mặc định: `tthc-danang`.
- `permission_overrides`: nullable `organization_id` (NULL = default global, row có org_id = override riêng đơn vị).
- Default department: auto tạo "Mặc định" khi tạo org mới (gắn agent_team có flag `is_default=true`).
- Version bump: v3.0.0 → v3.1.0 khi merge.
- Triển khai: tuần tự 01 → 08.

## Câu hỏi mở
- Email org_admin gửi temp password qua đâu? (v1: hiển thị 1 lần trên UI cho super_admin copy. SMTP để sau.)
- Logo đơn vị upload đi đâu? (v1: URL string thôi, upload chưa cần.)
- Audit log giữa các đơn vị — super_admin xem được hết hay tách view? (v1: super_admin có view chung, org_admin chỉ org mình.)
