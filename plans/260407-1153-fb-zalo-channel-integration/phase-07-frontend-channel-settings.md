# Phase 07 — Frontend: Channel settings UI + alerts

**Status:** TODO | **Priority:** P1 | **Depends on:** phase-03/04/05

## Phạm vi
- Thêm tab "Kênh kết nối" trong trang Settings cho mỗi `WidgetConfig`.
- UI cấu hình SMTP & alert chuông notification.

## Thành phần
1. `frontend/src/components/settings/settings-channels-tab.tsx`
   - List integrations theo channel hiện tại.
   - Mỗi card platform (FB / Zalo): trạng thái (`active` / `needs_reauth` / `disabled`), `display_name`, `expires_at` còn bao lâu, nút **Kết nối**, **Refresh now**, **Ngắt kết nối**.
   - Nút "Kết nối" → `window.location = /api/channels/{id}/{platform}/oauth-start`.
2. `frontend/src/components/settings/settings-smtp-tab.tsx`
   - Form: host, port, user, pass, from, admin_to, nút "Gửi email test".
3. `frontend/src/components/header/alert-bell.tsx`
   - Polling `/api/alerts?unread=1` mỗi 60s, badge số.
   - Dropdown danh sách alert + đánh dấu đã đọc.

## API hooks
- `apiClient.get('/channels/:id/integrations')`
- `apiClient.post('/channels/:id/integrations/:platform/refresh')`
- `apiClient.delete('/channels/:id/integrations/:platform')`
- `apiClient.get('/alerts?unread=1')`
- `apiClient.patch('/alerts/:id/read')`
- SMTP: `apiClient.get/put('/settings/smtp')`, `apiClient.post('/settings/smtp/test')`

## UX cảnh báo
- `needs_reauth` → card đỏ + dòng "Token hết hạn, vui lòng kết nối lại".
- `expires_at` < 24h → cam.
- > 24h → xanh.

## Todo
- [ ] Channel tab UI + integration card
- [ ] SMTP tab UI + test
- [ ] Alert bell component + tích hợp header layout
- [ ] Type defs trong `frontend/src/types`
- [ ] Test thủ công đầy đủ flow OAuth round-trip

## Success criteria
- Admin kết nối FB/Zalo qua UI mà không cần touch DB/ENV.
- Khi token sắp hết, badge cảnh báo hiện ngay.
