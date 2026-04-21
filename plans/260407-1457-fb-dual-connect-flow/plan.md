# Plan — Facebook dual connect flow (OAuth + Manual)

**Date:** 260407-1457 | **Status:** DRAFT (chờ user duyệt)
**Branch:** master

## Mục tiêu
Cho phép tạo "kênh Facebook" (1 kênh = 1 Page) rồi kết nối theo **2 cách**:
1. **OAuth**: login FB → list pages user quản lý → user chọn → lưu Page Access Token.
2. **Manual**: nhập tay `page_id, app_id, app_secret, verify_token, page_access_token` → backend verify rồi lưu.

Luồng tin nhắn (webhook in / send out) giữ nguyên — chỉ thay đổi bước thiết lập.

## Khác biệt vs hiện tại
| Hiện tại | Mới |
|---|---|
| OAuth callback tự pick `pages[0]` | Callback trả danh sách pages → frontend hiển thị → user chọn → POST `/select-page` |
| Không có nhập tay | Thêm endpoint `POST .../facebook/manual` |
| `prompt()` trong UI | Modal có 2 tab: OAuth / Manual |
| 1 integration / channel / platform | Vẫn 1 integration / channel (channel = 1 Page) |

## Backend changes

### 1. Model — không đổi schema
`channel_integrations` đã đủ field. Chỉ thêm `connect_method` (`oauth` | `manual`) — optional, để audit.
- Migration: `add_connect_method_to_channel_integrations.py` (nullable string).

### 2. Endpoints mới (`backend/app/api/channel_integrations.py`)

**a. Đổi OAuth callback**: không upsert ngay, mà:
- Exchange code → long-lived user token.
- Gọi `/me/accounts` lấy full list.
- Lưu `long_user_token` + `pages[]` vào bảng tạm `oauth_pending` (TTL 10 phút, key = state mới sinh) HOẶC đơn giản hơn: encode vào query của redirect về frontend (token có thể dài → dùng bảng `oauth_pending`).
- Redirect `/{frontend}/channels?fb_pick=<pending_id>`.

**b. `GET /api/channels/oauth/facebook/pending/{pending_id}`** → trả `pages[]` (id, name, picture). Yêu cầu auth.

**c. `POST /api/channels/{channel_id}/integrations/facebook/select-page`**
Body: `{ pending_id, page_id }`
→ Lookup pending → tìm page tương ứng → upsert integration (giống `_upsert_integration` cũ) → xóa pending.

**d. `POST /api/channels/{channel_id}/integrations/facebook/manual`**
Body:
```json
{
  "page_id": "...",
  "app_id": "...",
  "app_secret": "...",
  "verify_token": "...",
  "page_access_token": "...",
  "long_lived": true
}
```
- Validate token: gọi `GET /v19.0/{page_id}?fields=name,access_token` với token user nhập → confirm `id` match `page_id`.
- Gọi `debug_token` để lấy `expires_at` → set `token_expires_at`.
- Subscribe webhook: `POST /v19.0/{page_id}/subscribed_apps?subscribed_fields=messages,messaging_postbacks&access_token=...`.
- Upsert integration với `connect_method='manual'`.
- Trả integration đã serialize.

### 3. Bảng `oauth_pending` (mới)
```
state TEXT PK
channel_id UUID
app_id_enc TEXT
app_secret_enc TEXT
user_token_enc TEXT
pages_json TEXT       -- JSON list [{id,name,access_token_enc}]
expires_at TIMESTAMPTZ
```
Migration: `add_oauth_pending.py`. Cleanup theo kiểu `_cleanup_expired_states` đã có.

### 4. Auto subscribe webhook sau OAuth
Hiện code OAuth không gọi `subscribed_apps` → user phải tự subscribe trên FB Dev. Sửa: sau khi chọn page (cách 1) hoặc lưu manual (cách 2), backend tự subscribe.

## Frontend changes

### 1. Modal "Kết nối Facebook" (`channels-fb-connect-modal.tsx` — file mới)
Tabs:
- **Tab 1 — OAuth**: form `app_id`, `app_secret` → bấm "Đăng nhập Facebook" → gọi `oauth-start` (không đổi) → redirect FB.
- **Tab 2 — Nhập thủ công**: form 5 field → POST `/manual` → reload integrations.

### 2. Trang Channels — xử lý query `?fb_pick=<pending_id>`
- Detect query → mở modal "Chọn Page" → fetch `/oauth/facebook/pending/{id}` → render list page (avatar + tên + radio) → POST `/select-page` → close + reload.

### 3. Sửa `channels-platform-integrations.tsx`
- Bỏ `window.prompt`. Thay nút "Kết nối" → mở `ChannelsFbConnectModal`.
- Zalo giữ nguyên flow cũ (chỉ FB đổi).

## Thay đổi files
**Backend (modify):**
- `backend/app/api/channel_integrations.py` — thêm 3 endpoint, sửa fb_callback
- `backend/app/services/channels/facebook.py` — thêm helper `subscribe_page_webhook(page_id, page_token)`, `validate_page_token(...)`

**Backend (new):**
- `backend/app/models/oauth_pending.py`
- `backend/alembic/versions/add_oauth_pending.py`
- `backend/alembic/versions/add_connect_method_to_channel_integrations.py`

**Frontend (modify):**
- `frontend/src/components/channels/channels-platform-integrations.tsx`
- `frontend/src/pages/channels-page.tsx` — handle `?fb_pick=`

**Frontend (new):**
- `frontend/src/components/channels/channels-fb-connect-modal.tsx`
- `frontend/src/components/channels/channels-fb-page-picker-modal.tsx`

## Tests
- `test_channel_integrations_manual.py`: POST manual với token mock (httpx mock) → integration row tạo, status active.
- `test_oauth_pending.py`: callback lưu pending, select-page tạo integration, pending bị xóa.
- Signature/parse webhook: không đổi → tests cũ pass.

## Todo
- [ ] Migration `oauth_pending` + `connect_method`
- [ ] Helper `validate_page_token` + `subscribe_page_webhook` trong `facebook.py`
- [ ] Sửa `fb_callback` → lưu pending + redirect picker
- [ ] Endpoint `GET pending/{id}`, `POST select-page`, `POST manual`
- [ ] Modal connect (2 tabs) + modal page picker
- [ ] Sửa platform-integrations component
- [ ] Tests
- [ ] Update `phase-03-facebook-integration.md` doc

## Success criteria
- Tạo channel mới → bấm Kết nối FB → modal hiện 2 tab.
- OAuth: chọn được 1 trong N page user quản lý; integration lưu đúng page chọn; webhook auto subscribe.
- Manual: nhập 5 field → backend verify token thật → integration hoạt động; nhắn từ FB → vào inbox.
- Mỗi channel chỉ gắn 1 page; tạo channel khác để gắn page khác.

## Câu hỏi cần xác nhận
1. **Khi user OAuth nhưng chưa chọn page → thoát**: pending tự xóa sau 10 phút, OK?
2. **Page đã được kênh khác nối**: có chặn (unique `external_id` trong scope user) hay cho phép trùng?
3. **Verify token cách 2**: user tự nhập, hay backend tự sinh và hiển thị cho user copy sang FB Dev?
4. **Manual flow có cần auto subscribe webhook** hay để user tự cấu hình bên FB Dev console?
5. **App ID/Secret ở cách 2** dùng để verify HMAC webhook — bắt buộc; xác nhận giữ field này.
