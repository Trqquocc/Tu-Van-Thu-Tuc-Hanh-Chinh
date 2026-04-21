# Phase 05 — Token lifecycle & refresh scheduler

**Status:** TODO | **Priority:** P0 | **Depends on:** phase-03, phase-04

## Mục tiêu
Tự động refresh token FB/Zalo trước khi hết hạn 1–2 giờ; cảnh báo khi fail (in-app + email + fallback log).

## Implementation
- Thư viện: `apscheduler` (AsyncIOScheduler) khởi động trong `main.py` lifespan.
- Job `refresh_expiring_tokens` chạy mỗi **15 phút**.
- Query: `SELECT * FROM channel_integrations WHERE status='active' AND token_expires_at IS NOT NULL AND token_expires_at <= now() + interval '2 hours' FOR UPDATE SKIP LOCKED`.
- Với mỗi row → `adapter.refresh_token(integration)`:
  - Success → update `access_token_enc`, `refresh_token_enc` (nếu Zalo rotate), `token_expires_at`, `last_refreshed_at`.
  - Fail → `status='needs_reauth'` + emit alert.

## Module
- `app/services/channels/token_scheduler.py`
- `app/services/channels/alerts.py` — `send_token_alert(integration, error)`:
  1. Lưu vào bảng `system_alerts` (mới, đơn giản: id, level, title, body, channel_id, created_at, read_at).
  2. Nếu SMTP cấu hình → gửi email admin.
  3. Nếu SMTP fail / chưa cấu hình → log warning + chỉ in-app.

## SMTP config (phase A + fallback B)
- Thêm `system_settings` keys: `smtp_host`, `smtp_port`, `smtp_user`, `smtp_pass_enc`, `smtp_from`, `smtp_admin_to`.
- UI trong Settings → tab "Email & Cảnh báo" (phase 07 sẽ làm cùng).
- `app/services/email.py` (mới) — `send_email(to, subject, html)` dùng `aiosmtplib`.
- Fallback: nếu `smtp_host` rỗng → `logger.warning('SMTP not configured, alert in-app only')`.

## Concurrency
- Job locked qua `FOR UPDATE SKIP LOCKED` để 2 worker không refresh trùng.
- Mỗi adapter call có timeout 10s.

## In-app alert
- Bảng `system_alerts` + endpoint `GET /api/alerts?unread=1`.
- Frontend: badge chuông ở header (phase 07).

## Manual refresh
- `POST /api/channels/{id}/integrations/{platform}/refresh` — admin trigger refresh ngay.

## Todo
- [ ] Add `apscheduler`, `aiosmtplib` vào requirements.txt
- [ ] `token_scheduler.py` + đăng ký vào lifespan
- [ ] `alerts.py` + bảng `system_alerts` (migration nhỏ)
- [ ] `email.py` SMTP service
- [ ] Manual refresh endpoint
- [ ] Test: giả lập token sắp hết → job chạy → refresh thành công

## Success criteria
- Token Zalo refresh trước hạn ≥ 1h, log ghi rõ.
- Khi refresh fail, alert xuất hiện ở UI và email admin nhận được (nếu SMTP cấu hình).
- Không có token hết hạn mà chưa được xử lý.
