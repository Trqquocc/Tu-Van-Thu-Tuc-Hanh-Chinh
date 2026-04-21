# Tóm tắt công việc 14/04/2026

## Đã hoàn thành

### 1. Demo Chatbox lưu dữ liệu vào Inbox
- Thay `ChannelsWidgetPreview` (mockup tĩnh) bằng `ChannelsWidgetLivePreview` (iframe widget thật)
- Tin nhắn từ preview giờ lưu DB + hiện trong Hộp thư đến
- **Files**: `channels-widget-live-preview.tsx` (mới), `channels-page.tsx`

### 2. Cấu hình domain production
- Server production: `178.104.135.236` → `/opt/chathub/`
- Domain: `https://chathub.hasontech.vn` (đã có SSL)
- Cập nhật `.env` trên server: `PUBLIC_BASE_URL`, `FRONTEND_URL`, `CORS_ORIGINS`
- **Lưu ý**: `chathub.hasontech.com` (`.com`) chưa có DNS, chỉ `.vn` hoạt động

### 3. Fix OAuth callback crash
- Zalo/Facebook callback giờ xử lý error response thay vì crash
- `code`, `state` đổi thành optional, thêm xử lý `error` param
- **File**: `channel_integrations.py`

### 4. Token Facebook vĩnh viễn
- OAuth flow set `expires_at=None` cho permanent page token
- `fb_debug_token_expiry()` trả về `None` khi token never-expiring
- Scheduler tự bỏ qua token có `expires_at IS NULL`
- **Files**: `channel_integrations.py`, `facebook.py`

### 5. Fix thông báo tin nhắn Facebook
- `ingest.py`: broadcast `new_conversation` đầy đủ fields cho frontend
- `inbox-page.tsx`: re-sort conversation list khi có tin nhắn mới + luôn phát sound
- Thêm logging chi tiết vào `agent.py` cho luồng gửi FB
- **Files**: `ingest.py`, `inbox-page.tsx`, `agent.py`

### 6. Xóa data giả
- Xóa 4 fake visitors (fb_psid_1001, fb_psid_1002, zalo_uid_2001, zalo_uid_2002)
- Xóa 4 fake conversations + 16 messages liên quan
- Xóa 15 fake Zalo integrations + 2 fake Zalo connections
- **Chỉ trên DB local**, server production chưa xóa

### 7. Nâng cấp UI toàn bộ
- **Trang Kết nối**: card layout, pill filter tabs, skeleton loading, gradient header
- **Chi tiết Kết nối**: hero section, breadcrumb, info cards grid, copy-to-clipboard
- **Sidebar**: gradient background, active border accent, pulse dot, collapsible tools
- **Trang Đăng nhập**: gradient background, modern card, focus animations, 2FA flow
- **Files**: `connections-page.tsx`, `connection-detail-page.tsx`, `sidebar-navigation.tsx`, `login-page.tsx`

### 8. Deploy lên GitHub + Server
- Push code lên `https://github.com/Trqquocc/Tu-Van-Thu-Tuc-Hanh-Chinh.git` (private)
- Server production pull từ GitHub + rebuild frontend + restart backend
- Credential store cấu hình cho git trên server

---

## Chưa hoàn thành (việc cần làm tiếp)

### 1. Kết nối lại Facebook Page qua OAuth
- Webhook URL đã verify OK: `https://chathub.hasontech.vn/webhooks/facebook/917011804299928`
- **Nhưng Page chưa subscribe vào App** → tin nhắn thật không gửi về
- **Cần**: Vào web admin → Kết nối → TTHC → Kết nối OAuth → chọn Page → hệ thống tự subscribe
- **Lưu ý**: Cần đăng nhập FB account có quyền admin Page

### 2. Kiểm tra gửi tin nhắn từ web → Facebook
- Code đã thêm logging chi tiết (`agent.py`)
- Sau khi kết nối OAuth, test gửi reply → xem log để debug nếu lỗi
- Channel_id mismatch giữa conversation và integration (có fallback)

### 3. Zalo OA
- Chưa có Zalo OA → chưa thể kết nối
- Zalo webhook đang trả 403 liên tục (không có connection/integration hợp lệ)
- **Cần**: Tạo Zalo OA tại oa.zalo.me → liên kết App → OAuth trên web admin

### 4. Xóa data giả trên server production
- Server production vẫn còn fake visitors/conversations/integrations
- Chạy SQL DELETE tương tự như đã làm trên local

### 5. Kiểm tra UI mới trên production
- Frontend đã rebuild nhưng chưa xác nhận visual trên browser
- Test tất cả pages: Login, Inbox, Kết nối, Chi tiết kết nối

---

## Thông tin kỹ thuật

| Mục | Giá trị |
|-----|---------|
| Server production | `178.104.135.236` (SSH: `root@178.104.135.236`) |
| Domain | `https://chathub.hasontech.vn` |
| Project path server | `/opt/chathub/` |
| Docker compose file | `docker-compose.prod.yml` |
| GitHub repo | `https://github.com/Trqquocc/Tu-Van-Thu-Tuc-Hanh-Chinh.git` (private) |
| FB App ID | `917011804299928` |
| FB Verify Token | `uVs-mwAE3a2DkwsqWyWtGaGvuttGfIV5` |
| Zalo App ID | `3727840368761915755` |
| Admin account | `admin@tthc.vn` / `admin123` |

### Lệnh deploy nhanh
```bash
# Trên local
git add -A && git commit -m "feat: ..." && git push origin main

# Trên server
ssh root@178.104.135.236
cd /opt/chathub && git fetch origin main && git checkout -f origin/main -- .
docker compose -f docker-compose.prod.yml up -d --build frontend
docker compose -f docker-compose.prod.yml restart backend
```
