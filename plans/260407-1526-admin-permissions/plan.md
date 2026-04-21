# Plan — Quản trị viên phân quyền (Admin Permissions)

**Date:** 260407-1526 | **Status:** DRAFT | **Branch:** master

## Mục tiêu

Cho phép tài khoản **admin** quản lý quyền của các agent/user trong hệ thống: gán role, cấp/thu hồi quyền truy cập channel, quyền kết nối kênh FB/Zalo, quyền xem hội thoại.

## Phạm vi

- Trang `/admin/permissions` (chỉ admin truy cập).
- Quản lý: list user/agent, gán role (`admin`, `manager`, `agent`), gán channel access.
- Audit mọi thao tác phân quyền.

## Backend changes

### 1. Models

- `roles` (id, name, description) — seed: admin/manager/agent.
- `agent_roles` (agent_id, role_id) — many-to-many.
- `agent_channel_access` (agent_id, channel_id, level) — `read|write|manage`.
- Migration mới: `add_roles_and_permissions.py`.

### 2. Endpoints (`backend/app/api/admin_permissions.py` — file mới)

- `GET    /api/admin/agents` — list agent + role + channel access count.
- `GET    /api/admin/agents/{id}` — chi tiết.
- `PUT    /api/admin/agents/{id}/roles` — body `{ roles: [str] }`.
- `PUT    /api/admin/agents/{id}/channels` — body `{ items: [{channel_id, level}] }`.
- `GET    /api/admin/roles` — list role + permission template.
- Toàn bộ require `Depends(require_admin)`.

### 3. Dependency `require_admin`

Trong `app/services/auth.py`: kiểm tra `agent.roles` chứa `admin`, raise 403 nếu không.

### 4. Áp permission vào API hiện hữu

- `channel_integrations.py`: thay `get_current_agent` bằng `require_channel_manage(channel_id)`.
- Webhook/inbox API: `require_channel_read`.

## Frontend changes

- `frontend/src/pages/admin-permissions-page.tsx` (mới).
- Component:
  - `admin-agents-table.tsx` — list + filter.
  - `admin-agent-roles-modal.tsx` — checkbox role.
  - `admin-agent-channels-modal.tsx` — bảng channel × level.
- Sidebar admin section hiển thị link "Phân quyền" chỉ khi user là admin.

## Tests

- `test_admin_permissions.py`: non-admin gọi endpoint → 403; admin gán role thành công; revoke channel access chặn truy cập tiếp.
- `test_require_admin.py`: dependency hoạt động đúng.

## Files

**Backend (new):**

- `app/api/admin_permissions.py`
- `app/models/role.py`, `app/models/agent_role.py`, `app/models/agent_channel_access.py`
- `alembic/versions/add_roles_and_permissions.py`

**Backend (modify):**

- `app/services/auth.py` — thêm `require_admin`, `require_channel_*`.
- `app/api/channel_integrations.py` — đổi dependency.
- `app/main.py` — register router.

**Frontend (new):**

- `src/pages/admin-permissions-page.tsx`
- `src/components/admin/admin-agents-table.tsx`
- `src/components/admin/admin-agent-roles-modal.tsx`
- `src/components/admin/admin-agent-channels-modal.tsx`

## Todo

- [ ] Migration roles + agent_roles + agent_channel_access
- [ ] Models + relationships
- [ ] Dependencies `require_admin` / `require_channel_*`
- [ ] Endpoints admin
- [ ] Áp dependency mới vào channel/inbox API
- [ ] UI trang phân quyền
- [ ] Tests

## Success criteria

- Admin login → vào `/admin/permissions` → gán role cho user khác → user đó có/không quyền tương ứng.
- Non-admin truy cập trang → redirect 403.
- Revoke channel access → user mất quyền kết nối FB/Zalo cho channel đó.

## Câu hỏi cần xác nhận

1. Có cần permission mức field-level (vd: ẩn số điện thoại khách) hay chỉ channel-level?
   các role khác vẫn có quyền được nhìn thấy thông tin của khách hàng chỉ là không được truy cập và các dữ liệu như kết nối bot hoặc kết nối với các kênh như quản trị viên thôi
2. Default role khi tạo agent mới: `agent` hay không gán?
   Khả năng là sẽ gán
3. Có cần invitation flow (admin mời email → user đăng ký) hay tạo trực tiếp?
   Phải là admin mời bằng email
