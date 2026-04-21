# Plan — User kết nối kênh FB/Zalo (FB trước, bằng ID + Secret)

**Date:** 260407-1526 | **Status:** DRAFT | **Branch:** master

## Mục tiêu
Cung cấp luồng cho **end-user** (không phải admin) tự kết nối channel của mình với Facebook/Zalo bằng cách nhập **App ID + App Secret** (và Page ID nếu cần). Ưu tiên hoàn thiện **Facebook trước**, Zalo phase sau.

Phụ thuộc plan `260407-1457-fb-dual-connect-flow` (đã có endpoint backend) và `260407-1526-admin-permissions` (kiểm soát ai được kết nối kênh nào).

## Luồng người dùng (FB)
1. User vào `/channels` → chọn channel của mình (đã được admin gán quyền `manage`).
2. Bấm "Kết nối Facebook" → modal 2 tab:
   - **Tab OAuth (khuyến nghị)**: nhập `app_id`, `app_secret` → backend sinh URL OAuth → user login FB → chọn page.
   - **Tab Manual**: nhập `page_id`, `app_id`, `app_secret`, `page_access_token` → backend verify + auto subscribe webhook.
3. Sau khi kết nối: hiển thị page name, status, expires_at, webhook URL, verify_token (copy được).
4. Nút "Refresh", "Disconnect", "Test gửi tin nhắn".

## Khác biệt vs plan 1457
Plan này tập trung **trải nghiệm user** (không phải mechanism backend):
- Wizard hướng dẫn từng bước (lấy App ID ở đâu, tạo app FB Dev thế nào, scope cần gì).
- Validate từng bước inline (app_id format, secret length).
- Hiển thị lỗi FB Graph API thân thiện (dịch tiếng Việt).
- Permission check: chỉ user có `manage` channel mới thấy nút.

## Backend changes
Hầu như tái sử dụng từ plan 1457. Bổ sung:

### 1. Permission guard
Thay `get_current_agent` ở các endpoint sau bằng `require_channel_manage(channel_id)`:
- `POST /api/channels/{id}/integrations/{platform}/oauth-start`
- `POST /api/channels/{id}/integrations/facebook/manual`
- `POST /api/channels/{id}/integrations/facebook/select-page`
- `DELETE /api/channels/{id}/integrations/{platform}`
- `POST /api/channels/{id}/integrations/{platform}/refresh`

### 2. Endpoint helper "test message"
`POST /api/channels/{id}/integrations/facebook/test-send`
Body: `{ recipient_id, text }` → gọi Graph API send → trả result. Để user verify ngay sau khi nối.

### 3. Endpoint health check
`GET /api/channels/{id}/integrations/{platform}/health` → ping FB `/me` với token → trả `{ ok, expires_in_days, page_name }`.

## Frontend changes

### 1. Cải tiến `channels-fb-connect-modal.tsx`
- Thêm bước hướng dẫn (Stepper):
  1. Tạo FB App tại developers.facebook.com (link).
  2. Copy App ID + App Secret từ Settings → Basic.
  3. Add Product "Facebook Login" → cấu hình redirect URI (hiển thị URI chính xác để copy).
  4. Add Product "Webhooks" → Page → Subscribe `messages, messaging_postbacks` (verify token sẽ tự sinh).
  5. Bấm "Đăng nhập Facebook" hoặc nhập manual.
- Inline validation + tooltip giải thích từng field.
- Hiển thị lỗi backend dạng banner Vietnamese.

### 2. Card integration sau khi nối (`channels-integration-card.tsx` — mới hoặc tách từ existing)
- Page avatar + tên + status badge.
- Token expires countdown.
- Nút: Refresh / Test send / Disconnect.
- Section "Webhook info": URL, verify_token (copy button), App Secret hint.

### 3. Hide nút kết nối nếu thiếu quyền
- Frontend đọc `agent.permissions[channel_id]`; nếu không có `manage` → ẩn nút, hiện "Liên hệ admin".

### 4. Trang `/channels/connect-guide` (optional)
Hướng dẫn dài hơn (screenshot) tách khỏi modal cho user mới.

## Files
**Backend (modify):**
- `app/api/channel_integrations.py` — đổi dependency, thêm `test-send`, `health`.

**Frontend (modify):**
- `src/components/channels/channels-fb-connect-modal.tsx` — stepper + tooltips.
- `src/components/channels/channels-platform-integrations.tsx` — hide theo permission, dùng card mới.
- `src/pages/channels-page.tsx` — đọc permissions.

**Frontend (new):**
- `src/components/channels/channels-integration-card.tsx`
- `src/components/channels/channels-fb-connect-guide.tsx` (stepper content)

## Tests
- `test_channel_integrations_permission.py`: agent không có `manage` → 403 ở mọi endpoint connect/disconnect.
- `test_fb_test_send.py`: mock Graph API, response success/fail.
- `test_fb_health.py`: token hết hạn → trả `ok=false, reason='expired'`.
- E2E (Playwright optional): mở modal, nhập app_id/secret giả, expect form validation.

## Todo
- [ ] Áp `require_channel_manage` lên các endpoint integration
- [ ] Endpoint `test-send` + `health`
- [ ] Stepper UI trong modal FB
- [ ] Component `channels-integration-card.tsx`
- [ ] Permission gating ở frontend
- [ ] Vietnamese error mapping cho FB Graph errors
- [ ] Tests permission + test-send + health
- [ ] (Phase 2) Áp pattern tương tự cho Zalo

## Success criteria
- User được admin gán `manage` channel A → vào `/channels` thấy nút "Kết nối FB" ở channel A; channel B (chỉ `read`) không thấy.
- Nhập sai App Secret → modal hiện lỗi tiếng Việt cụ thể.
- Sau OAuth + chọn page → card hiển thị page name, expires_at, webhook URL.
- Bấm "Test send" với recipient_id thật → tin nhắn vào Messenger của tester.
- Disconnect → integration mất, nút quay lại trạng thái "Chưa kết nối".

## Phụ thuộc
- ✅ Plan `260407-1457-fb-dual-connect-flow` — backend endpoint OAuth + manual.
- ✅ Plan `260407-1526-admin-permissions` — `require_channel_manage` dependency.

## Câu hỏi cần xác nhận
1. Test send: dùng PSID nào để test? Có cần UI picker người đã từng nhắn page?
Tôi muốn test thực tế, ví dụ như tôi sẽ tạo luôn kênh fb rồi test kết nối trực tiếp với nó 


2. Health check: có chạy cron + cảnh báo email khi token sắp hết hạn không?
3. App ID/Secret: cho phép nhiều channel dùng chung 1 app, hay mỗi channel 1 FB App riêng?
4. Zalo phase 2 có cần wizard tương tự, hay user Zalo thường rành hơn → form đơn giản đủ?
