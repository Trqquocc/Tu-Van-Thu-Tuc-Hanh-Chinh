# Phase 04 — Super-admin API

## Context
- Plan: [`plan.md`](plan.md)
- Phụ thuộc: [Phase 02](phase-02-rbac-super-admin.md), [Phase 03](phase-03-org-scoped-queries.md).

## Mục tiêu
1. CRUD đơn vị + lock/unlock + soft-delete.
2. Tạo/đổi mật khẩu cho org_admin của 1 đơn vị.
3. Impersonate (switch context) — re-issue JWT với `acting_org_id`.
4. System dashboard (tổng số đơn vị, agents, conversations, trend tháng).

## Files

### Tạo
- `backend/app/api/super_admin/__init__.py`
- `backend/app/api/super_admin/organizations.py` — CRUD org
- `backend/app/api/super_admin/org_admins.py` — manage org_admin accounts
- `backend/app/api/super_admin/impersonate.py` — switch context
- `backend/app/api/super_admin/dashboard.py` — stats
- `backend/app/services/organization_service.py` — business logic
- `backend/app/schemas/organization.py` — Pydantic schemas

### Sửa
- `backend/app/main.py` — include super_admin router với prefix `/api/super-admin`
- `backend/app/services/auth.py` — helper `issue_token_with_acting_org(agent, org_id)`

## Endpoints

### Organizations
| Method | Path | Body | Note |
|---|---|---|---|
| GET | `/api/super-admin/organizations` | — | list (active + locked, exclude deleted) |
| POST | `/api/super-admin/organizations` | `{name, slug, logo_url?, notes?, admin_email, admin_full_name}` | tạo org + initial org_admin (gen temp password, return 1 lần) |
| GET | `/api/super-admin/organizations/{id}` | — | detail + counts (agents, channels, conversations) |
| PATCH | `/api/super-admin/organizations/{id}` | `{name?, logo_url?, notes?}` | edit |
| POST | `/api/super-admin/organizations/{id}/lock` | — | status='locked' |
| POST | `/api/super-admin/organizations/{id}/unlock` | — | status='active' |
| DELETE | `/api/super-admin/organizations/{id}` | — | soft-delete (set deleted_at) |
| POST | `/api/super-admin/organizations/{id}/restore` | — | undo soft-delete |

### Org admins
| Method | Path | Body | Note |
|---|---|---|---|
| GET | `/api/super-admin/organizations/{id}/admins` | — | list role='admin' agents trong org |
| POST | `/api/super-admin/organizations/{id}/admins` | `{email, full_name}` | tạo thêm org_admin, return temp password |
| POST | `/api/super-admin/organizations/{id}/admins/{aid}/reset-password` | — | gen pw mới, return 1 lần |

### Impersonate
| Method | Path | Body | Note |
|---|---|---|---|
| POST | `/api/super-admin/impersonate/{org_id}` | — | re-issue JWT với `acting_org_id={org_id}`, return new token |
| POST | `/api/super-admin/impersonate/exit` | — | re-issue JWT bỏ `acting_org_id` |

### Dashboard
| Method | Path | Note |
|---|---|---|
| GET | `/api/super-admin/dashboard` | `{orgs_count, active_orgs, agents_total, conversations_total, conversations_30d, top_orgs_by_volume}` |

## Authorization
- Tất cả endpoints trên: `Depends(require_role(SUPER_ADMIN))`.
- Lock org: tất cả user của org đó login → reject với message "Đơn vị đã bị tạm khóa". Check ở `/api/auth/login`.

## Implementation steps
1. Pydantic schemas (`OrganizationCreate`, `OrganizationOut`, `OrgAdminCreate`, `ImpersonateOut`).
2. `organization_service.py`:
   - `create_organization(db, payload, actor)` — atomic: insert org → insert org_admin → audit
   - `lock`, `unlock`, `soft_delete`, `restore`
   - `create_org_admin(db, org_id, payload, actor)` — gen secure random pw 12-char
   - `reset_password(db, agent_id, actor)`
3. Router file mỗi nhóm endpoint.
4. `auth.py` helper re-issue token với optional `acting_org_id`.
5. Audit log cho mỗi action: `org.create`, `org.lock`, `org.delete`, `org.impersonate.start`, `org.impersonate.exit`, `org.admin.create`, `org.admin.reset_password`.
6. Login endpoint: reject nếu `org.status == 'locked'` hoặc `org.deleted_at IS NOT NULL` (trừ super_admin).

## Todo
- [ ] Schemas
- [ ] organization_service.py
- [ ] Router: organizations CRUD
- [ ] Router: org_admins
- [ ] Router: impersonate (issue + exit)
- [ ] Router: dashboard
- [ ] Login guard cho org locked/deleted
- [ ] Audit log mỗi action
- [ ] Manual curl test full flow

## Success criteria
- Curl tạo org → org tồn tại + org_admin tồn tại + temp password trả 1 lần.
- Login org_admin → vào được, scope chỉ org mình.
- super_admin impersonate org A → token mới, GET /api/me trả `acting_org_id=A`.
- Lock org → user của org đó login fail.
- Soft-delete → org không còn trong list, restore lấy lại được.

## Risks
- Generated password kém entropy → dùng `secrets.token_urlsafe(9)` (12 chars).
- Atomic create org+admin: nếu admin insert fail → rollback org. Dùng transaction.
- Impersonate exit không invalidate token cũ → super_admin có thể giữ song song. Mitigation: token lifecycle ngắn + audit log.

## Security
- Temp password chỉ trả 1 lần qua response, không log, không lưu plaintext.
- Reset password: yêu cầu user đổi pw lần login đầu (cờ `must_change_password` trên agent — phase này chưa làm, ghi nhận TODO).

## Câu hỏi mở
- "must_change_password" có cần làm v1 hay để v2? (đề xuất v1: ghi nhận, v2 enforce.)
