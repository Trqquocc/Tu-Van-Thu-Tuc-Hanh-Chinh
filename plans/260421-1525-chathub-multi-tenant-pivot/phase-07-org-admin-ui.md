# Phase 07 — Org Admin UI

## Overview

Priority: HIGH. Không có UI thì org_admin không dùng được.
Status: pending.

Xây trang quản lý org từ góc nhìn org_admin. Trong org họ có thể:
- Quản lý departments
- Quản lý agents (tạo, role, gán dept)
- Quản lý channels + connections + bots (đã có, chỉ thêm scope)
- Xem usage dashboard

## Site map mới

```
/inbox                     # agent chính
/customers                 # danh sách visitor
/reports                   # analytics
/agents                    # quản lý nhân viên (org_admin)
/departments               # NEW: quản lý phòng ban (org_admin)
/teams                     # quản lý nhóm (đã có, bật lại)
/channels                  # kênh (đã có, scope org)
/connections               # kết nối (đã có, scope org)
/bots                      # NEW: quản lý Coze bot (org_admin)
/knowledge-base            # KB (đã có, scope org)
/workflow                  # quy trình
/settings/organization     # NEW: org branding, plan info
/settings/profile          # profile cá nhân
```

## Pages mới

### /departments

- List departments với số agent, số conversation đang xử lý.
- Tạo / đổi tên / xoá department.
- Gán/xoá agent khỏi dept (multi-select).

### /bots

- List bot Coze của org (bot_id, PAT, assigned channels, status).
- Tạo bot mới: nhập bot_id, PAT, name.
- Test bot: form chat tạm để gọi Coze xem response.
- Assign bot vào channel (1 channel = 1 bot).

### /settings/organization

- Org name, slug (read-only cho org_admin, edit được cho super).
- Branding: logo upload, primary color picker, welcome text.
- Plan info (read-only).
- Danger zone: delete org (super only).

### /agents (enhanced)

- Filter theo department, role.
- "Tạo nhân viên" → dialog chọn role (dept_admin / agent) + dept(s).
- Sau tạo → hiển thị temp password 1 lần + nút Copy.
- Reset password nút per row.
- Suspend/reactivate nút per row.

## Components tái sử dụng

- `TempPasswordDialog` — hiển thị mật khẩu tạm với nút copy + warning.
- `RolePicker` — select role với description.
- `DepartmentMultiSelect` — multi-select dept với search.
- `BotTestWidget` — mini chat interface gọi Coze API với bot config.

## Auth context update

`AuthContext.currentAgent` phải expose:
```ts
{
  id, email, full_name,
  role: 'super_admin' | 'org_admin' | 'dept_admin' | 'agent',
  organization: { id, slug, name, plan } | null,  // null cho super_admin
  department_ids: string[],
  must_change_password: boolean,
}
```

Sidebar nav filter theo role:
```ts
const NAV_ITEMS_BY_ROLE = {
  super_admin: [...],   // chủ yếu /super-admin/*
  org_admin: [inbox, customers, reports, agents, departments, teams, channels, connections, bots, kb, workflow, settings/org],
  dept_admin: [inbox, customers, reports, agents (dept scope), teams, workflow, kb (read)],
  agent: [inbox, customers, kb (read), workflow (read)],
};
```

## Files to create

- `frontend/src/pages/departments-page.tsx`
- `frontend/src/pages/bots-page.tsx`
- `frontend/src/pages/settings-organization-page.tsx`
- `frontend/src/components/departments/*.tsx`
- `frontend/src/components/bots/*.tsx`
- `frontend/src/components/common/temp-password-dialog.tsx`
- `frontend/src/components/common/role-picker.tsx`
- `frontend/src/components/common/department-multi-select.tsx`
- `frontend/src/api/departments-api.ts`
- `frontend/src/api/bots-api.ts`
- `frontend/src/api/organizations-api.ts`

## Files to modify

- `frontend/src/App.tsx` — thêm route + guards
- `frontend/src/components/sidebar-navigation.tsx` — nav theo role
- `frontend/src/contexts/auth-context.tsx` — expose role + org + dept
- `frontend/src/pages/agents-page.tsx` — thêm dept filter, temp password flow
- `frontend/src/pages/channels-page.tsx` — badge hiện org, chọn bot per channel
- `frontend/src/pages/login-page.tsx` — kiểm tra must_change_password

## Success criteria

- Org_admin login → thấy menu đủ chức năng trong scope của mình.
- Tạo dept, agent, bot hoạt động.
- Assign bot vào channel hoạt động (widget pick đúng bot).
- Dept_admin login thấy menu hẹp hơn (không /bots, /connections).
- Agent login thấy menu hẹp nhất.

## Risk

- UI cần nhiều component mới → scope có thể phình to. Mitigation: reuse pattern teams page đã có cho departments + bots.
- Bot management cần test connectivity trước khi save → gọi Coze `/ping` endpoint.

## Next

→ Phase 08 (super_admin console).
