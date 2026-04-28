# Phase 05 — Super-admin Console (Frontend)

## Context
- Plan: [`plan.md`](plan.md)
- Phụ thuộc: [Phase 04](phase-04-super-admin-api.md).

## Mục tiêu
1. Sidebar item "Đơn vị" — chỉ super_admin thấy.
2. Trang `/super-admin/organizations` — list + create + edit + lock + delete + restore.
3. Trang `/super-admin/organizations/:id` — detail (info + counts + tab "Quản trị viên" + nút Impersonate).
4. Org-switcher dropdown ở header — super_admin chọn "Tất cả đơn vị" hoặc 1 đơn vị cụ thể (impersonate flow).
5. Banner cố định khi đang impersonate: "Đang ở đơn vị X — [Thoát impersonate]".
6. Trang `/super-admin/dashboard` — stats cards.

## Files

### Tạo
- `frontend/src/pages/super-admin-organizations-page.tsx` — list
- `frontend/src/pages/super-admin-organization-detail-page.tsx` — detail + admins tab
- `frontend/src/pages/super-admin-dashboard-page.tsx` — system stats
- `frontend/src/components/super-admin/organization-list-table.tsx`
- `frontend/src/components/super-admin/organization-create-modal.tsx` — form + show temp password
- `frontend/src/components/super-admin/organization-edit-modal.tsx`
- `frontend/src/components/super-admin/org-admin-section.tsx` — list + add + reset pw
- `frontend/src/components/super-admin/impersonate-banner.tsx` — top banner (visible khi acting_org_id != null)
- `frontend/src/components/super-admin/org-switcher.tsx` — dropdown ở header
- `frontend/src/api/super-admin.ts` — API client
- `frontend/src/hooks/use-organizations.ts` — React Query hooks

### Sửa
- `frontend/src/components/sidebar-navigation.tsx`
  - Thêm section "Hệ thống" (chỉ super_admin) với item "Đơn vị" (icon Building2 / Briefcase) + "Dashboard"
- `frontend/src/components/layout/header` (chỗ render top bar)
  - Render `<OrgSwitcher />` cho super_admin
  - Render `<ImpersonateBanner />` ở root layout
- `frontend/src/router.tsx` — routes mới
- `frontend/src/lib/auth-store.ts`
  - Action `switchOrg(orgId)` → call API → save new token → re-fetch user
  - Action `exitImpersonate()` → call API → save new token

## UX flow

### Tạo đơn vị
1. Bấm "+ Đơn vị mới" → modal:
   - Name, Slug (auto từ name, editable), Logo URL, Notes
   - Section "Tài khoản quản trị đầu tiên": Email, Full name
2. Submit → call `POST /api/super-admin/organizations`
3. Response trả `{org, admin: {email, temp_password}}` → modal đổi sang view "Đã tạo": copy email + temp password (chỉ hiện 1 lần).

### Impersonate
1. Org switcher dropdown → chọn "Tư vấn TTHC" → confirm modal "Bạn sẽ chuyển sang xem dữ liệu của đơn vị Tư vấn TTHC. Tiếp tục?".
2. POST `/api/super-admin/impersonate/{org_id}` → save token mới → re-fetch user → redirect `/inbox` (hoặc page mặc định của org).
3. Banner trên cùng: "👀 Đang ở đơn vị Tư vấn TTHC · [Thoát]".
4. Bấm "Thoát" → POST `/api/super-admin/impersonate/exit` → save token mới → reload.

### Lock đơn vị
- Nút "Tạm khóa" trong row hoặc detail → confirm → call API. Hiển thị badge "🔒 Đã khóa" trong list.

## Implementation steps
1. API client (`super-admin.ts`).
2. React Query hooks (`use-organizations.ts`).
3. Trang list + table + tạo modal (golden path).
4. Trang detail + admins tab.
5. Org-switcher + impersonate flow + banner.
6. Sidebar navigation update + route guards (redirect non-super_admin → /inbox khi truy cập `/super-admin/*`).
7. Dashboard page (đơn giản: 4 stat card + bảng top org).

## Todo
- [ ] API client
- [ ] React Query hooks
- [ ] Trang list + create modal
- [ ] Trang detail + admins tab + reset password flow
- [ ] Org-switcher dropdown
- [ ] Impersonate banner + exit flow
- [ ] Sidebar item + route guards
- [ ] Dashboard cards
- [ ] Test trên browser: full flow end-to-end

## Success criteria
- super_admin login → thấy sidebar "Đơn vị" + "Dashboard hệ thống".
- org_admin login → KHÔNG thấy 2 mục đó.
- Tạo đơn vị mới → thấy trong list ngay.
- Bấm impersonate → URL header có banner + sidebar đổi tên đơn vị (qua Phase 06).
- Bấm "Thoát impersonate" → quay về global view.

## Risks
- React Query cache cũ sau switch org → leak data hiển thị nhanh. Mitigation: `queryClient.clear()` khi switch.
- Token mới + WS connection cũ → WS vẫn đang ở room org cũ. Mitigation: disconnect + reconnect socket khi switch.

## Security
- Route `/super-admin/*` guard ở router level + backend luôn enforce role.
- Temp password modal: clipboard copy + cảnh báo "Mật khẩu sẽ không hiển thị lại".

## Câu hỏi mở
- Vị trí đặt org-switcher: header trên cùng hay cạnh avatar? (đề xuất: cạnh avatar, dropdown).
