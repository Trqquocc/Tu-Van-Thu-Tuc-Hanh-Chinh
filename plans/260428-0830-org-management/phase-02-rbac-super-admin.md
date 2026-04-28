# Phase 02 — RBAC: Thêm role `super_admin`

## Context
- Plan: [`plan.md`](plan.md)
- Phụ thuộc: [Phase 01](phase-01-schema-and-backfill.md) đã thêm cột `agents.role` value `super_admin`.
- File hiện tại:
  - `backend/app/services/permissions.py` (Role enum + capability map)
  - `backend/app/services/permission_service.py` (decorator + dependencies)
  - `frontend/src/config/permissions.ts` (mirror)

## Mục tiêu
1. Thêm `Role.SUPER_ADMIN = "super_admin"` vào Role enum.
2. `has_capability(SUPER_ADMIN, *) = True` — bypass mọi check, không phụ thuộc overrides.
3. Decorator `require_capability` tự động pass cho super_admin.
4. `/api/me/capabilities` trả role + organization_id + (nếu impersonate) acting_org_id.
5. Frontend mirror: thêm `super_admin` vào `permissions.ts`.

## Files

### Sửa
- `backend/app/services/permissions.py`
  - Thêm `SUPER_ADMIN = "super_admin"` vào enum
  - `ROLE_CAPABILITIES[Role.SUPER_ADMIN] = {"*"}`
  - `has_capability` đầu hàm: `if role == Role.SUPER_ADMIN: return True`
- `backend/app/services/permission_service.py`
  - `build_capability_response` thêm `organization_id`, `acting_org_id` từ JWT
  - Decorator: super_admin always-pass (đã được cover qua has_capability)
- `backend/app/services/auth.py`
  - JWT payload: thêm `org_id` (org_id của agent hoặc NULL nếu super_admin global)
  - JWT decode: thêm `acting_org_id` claim (impersonate context)
  - `get_current_agent` trả thêm `request.state.org_id` cho middleware
- `backend/app/api/me.py` (hoặc tương đương)
  - GET /api/me trả role + organization_id + acting_org_id
- `frontend/src/config/permissions.ts`
  - Thêm `super_admin` vào type Role
  - Mọi check `role === 'admin'` rà lại: nếu là check toàn quyền → đổi `role === 'admin' || role === 'super_admin'`; nếu là check org-admin-only → giữ `role === 'admin'`
- `frontend/src/lib/auth-store.ts` (hoặc store tương đương)
  - Thêm `organizationId`, `actingOrgId`

## Implementation steps
1. Update Role enum + capability bypass (5 dòng code).
2. JWT helpers — thêm `org_id` lúc encode + decode.
3. Update `/api/me` schema + response.
4. Frontend permissions.ts — thêm role mới.
5. Frontend auth store — lưu org info.
6. Test: tạo super_admin manual qua DB, login, GET /api/me → confirm fields có.

## Todo
- [ ] Backend: enum + capability bypass
- [ ] Backend: JWT encode/decode org_id
- [ ] Backend: /api/me trả org info
- [ ] Frontend: type Role + mirror config
- [ ] Frontend: auth store lưu org
- [ ] Curl test: GET /api/me

## Success criteria
- super_admin login → `/api/me` trả `{role: 'super_admin', organization_id: null}`.
- org_admin login → `/api/me` trả `{role: 'admin', organization_id: '<tthc_id>'}`.
- Mọi `require_capability` cũ đều pass cho super_admin (test qua 1 endpoint random).

## Risks
- Quên rà 1 chỗ check `role === 'admin'` → super_admin bị reject. Mitigation: grep `'admin'` ở frontend Phase 02 nhánh "checks toàn quyền".

## Security
- super_admin token nên có TTL ngắn hơn (vd 4h) so với org_admin (24h)? — đề xuất giữ chung, audit chặt.
- Impersonate: chuyển `acting_org_id` qua JWT mới (re-issue), không sửa token cũ.

## Câu hỏi mở
- TTL token super_admin có cần ngắn hơn không?
