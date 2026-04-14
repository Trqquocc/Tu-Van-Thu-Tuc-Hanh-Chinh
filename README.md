# Tư vấn Thủ tục Hành chính - Live Chat

Nền tảng live chat tư vấn thủ tục hành chính TP. Đà Nẵng, tích hợp AI bot qua Coze API.

## Kiến trúc

- **Backend**: FastAPI + WebSocket + SQLAlchemy (async)
- **Frontend**: React + TypeScript (Agent Dashboard)
- **Widget**: React embeddable chat widget
- **Database**: PostgreSQL
- **AI**: Coze API (SSE streaming)

## Cài đặt

### 1. Cấu hình

```bash
cp .env.example .env
# Chỉnh sửa .env: thêm COZE_BOT_ID và COZE_PAT
```

### 2. Khởi chạy

```bash
docker-compose up -d
```

### 3. Tạo database

```bash
docker-compose exec backend alembic upgrade head
docker-compose exec backend python seed.py
```

### 4. Truy cập

- **Agent Dashboard**: http://localhost:5173
- **Widget Dev**: http://localhost:5174
- **API Docs**: http://localhost:8000/docs

### Tài khoản mặc định

- Email: `admin@tthc.vn`
- Mật khẩu: `admin123`

## Nhúng Widget

```html
<script src="https://your-domain.com/widget/tthc-chat.js"
        data-server="https://your-domain.com"></script>
```

## Tích hợp kênh Facebook & Zalo

Mỗi kênh (`WidgetConfig`) có thể nhúng vào tổ hợp Web/Facebook/Zalo. Token & App Secret được lưu DB Fernet-encrypted.

### Biến môi trường mới
```
ENCRYPTION_KEY=<base64-fernet-key>   # bắt buộc cho production
PUBLIC_BASE_URL=https://your-domain  # dùng cho OAuth callback / webhook
```

Tạo key: `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"`

### Webhook URL
- Facebook: `{PUBLIC_BASE_URL}/webhooks/facebook/{channel_id}`
- Zalo: `{PUBLIC_BASE_URL}/webhooks/zalo/{channel_id}`

### Kết nối qua UI
1. Vào trang **Kênh** → chọn kênh → mở section "Nền tảng nhúng (FB / Zalo)".
2. Bấm **Kết nối** → nhập App ID + App Secret → OAuth flow.
3. Token tự động refresh trước khi hết hạn 2 giờ qua APScheduler. Profile khách (avatar, tên, SĐT/địa chỉ nếu có) sync 24h/lần.
4. Khi token hết hạn không refresh được → alert in-app + email admin (nếu SMTP cấu hình).

### Test local
Dùng ngrok: `ngrok http 8000` rồi set `PUBLIC_BASE_URL=https://xxx.ngrok.io` trong `.env`.

## API Endpoints

| Method | Path | Mô tả |
|--------|------|-------|
| POST | `/api/auth/login` | Đăng nhập |
| GET | `/api/conversations` | Danh sách hội thoại |
| PATCH | `/api/conversations/{id}/assign` | Nhận xử lý |
| PATCH | `/api/conversations/{id}/return-to-bot` | Trả về bot |
| PATCH | `/api/conversations/{id}/close` | Đóng hội thoại |
| GET | `/api/widget-config` | Cấu hình widget |
| WS | `/ws/chat/{session_id}` | Chat công khai |
| WS | `/ws/agent?token=JWT` | Dashboard nhân viên |
