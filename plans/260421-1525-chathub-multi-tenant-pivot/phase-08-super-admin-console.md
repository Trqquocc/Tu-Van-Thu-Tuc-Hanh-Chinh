# Phase 08 — Super Admin Console

## Overview

Priority: MEDIUM — Hasontech ops cần để quản vận hành, nhưng không block
end-user.
Status: pending.

Xây console riêng cho `super_admin` tách biệt hẳn dashboard thông thường.
Đường dẫn `/super-admin/*`, theme khác (tối, đỏ cảnh báo) để tránh nhầm.

## Chức năng

### /super-admin/organizations
- List tất cả org (name, slug, plan, status, seats, created_at, agent_count, msg_count).
- Search, filter by plan / status.
- Action: view detail, suspend/reactivate, reset org_admin password.

### /super-admin/organizations/new
- Form tạo org + org_admin đầu tiên (như Phase 03 Luồng 2).
- Response hiển thị temp password.

### /super-admin/organizations/{id}
- Overview: usage metrics (conversations/day, messages/day, active agents).
- List agents, channels, connections, bots (read-only cho super).
- Action: suspend org (tất cả agent không login được), reset password org_admin.
- **Impersonate button**: "View as org_admin" — issue short-lived JWT role=org_admin, org_id=<org>, redirect `/inbox` có banner "🔒 Bạn đang impersonate X — [Thoát]".

### /super-admin/system
- Global settings:
  - SMTP config (khi có)
  - Default Coze token pool (nếu Hasontech cung cấp)
  - Feature flags global (TEAMS_ENABLED, ZALO_MULTI_OA, ...)
- System health: DB status, WS connection count, Coze latency.

### /super-admin/audit
- Global audit log — mọi org.
- Filter by actor, org, action, date range.

### /super-admin/impersonate
Cơ chế:
- `POST /api/super-admin/impersonate/{org_id}` → trả JWT có claim `impersonated_by: <super_id>`.
- Frontend lưu token mới vào sessionStorage (không localStorage để khi đóng tab là hết).
- Mọi request kèm header `X-Impersonated-By`.
- Backend audit log mỗi request impersonate.
- Nút "Thoát impersonation" clear session token → về super_admin context.

## Security

- `super_admin` role không bao giờ expose qua regular `/auth/me` response cho non-super agent.
- Impersonate JWT expire sau 1 giờ, không refresh được (phải impersonate lại).
- Impersonate log ghi rõ super_id, org_id, action_done, timestamp.

## UI theme

- Sidebar màu đỏ đậm (cảnh báo).
- Banner top "SUPER ADMIN MODE — chỉ dùng khi vận hành".
- Không nhầm với dashboard thường.

## Files to create

- `frontend/src/pages/super-admin-layout.tsx` — layout riêng
- `frontend/src/pages/super-admin-organizations-page.tsx`
- `frontend/src/pages/super-admin-organization-detail-page.tsx`
- `frontend/src/pages/super-admin-system-page.tsx`
- `frontend/src/pages/super-admin-audit-page.tsx`
- `frontend/src/components/super-admin/*.tsx`
- `frontend/src/api/super-admin-api.ts`
- `backend/app/api/super_admin.py`
- `backend/app/api/impersonate.py`

## Files to modify

- `frontend/src/App.tsx` — thêm route `/super-admin/*` với guard `SuperAdminOnly`
- `frontend/src/contexts/auth-context.tsx` — support impersonation state
- `backend/app/services/auth.py` — verify impersonation JWT + audit

## Success criteria

- Super_admin login vào `/super-admin/organizations`, tạo org mới.
- Impersonate org X → UI giống org_admin X, thấy đúng data org X.
- Thoát impersonate → về super_admin.
- Audit log đầy đủ.

## Risk

- Impersonate bypass scope nếu implement sai → test kỹ.
- JWT 2 tầng (real + impersonated) dễ confuse → UI phải clear.

## Next

→ Phase 09 (testing + rollout).
