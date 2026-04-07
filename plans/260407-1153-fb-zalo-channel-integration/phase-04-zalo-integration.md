# Phase 04 — Zalo OA integration

**Status:** TODO | **Priority:** P0 | **Depends on:** phase-02

## Phạm vi
- OAuth OA lấy access_token + refresh_token.
- Webhook nhận message events.
- Send Message API outbound.
- Profile sync (`getprofile`).

## Endpoints
- `POST /webhooks/zalo/{channel_id}` — verify HMAC `X-ZEvent-Signature` (sha256 với `app_secret + raw_body + timestamp`).
- `GET /api/channels/{id}/zalo/oauth-start` → redirect Zalo OAuth.
- `GET /api/channels/zalo/oauth-callback?code=...&state=channel_id` → exchange code → lưu access_token (TTL ~25h) + refresh_token (~3 tháng).

## Zalo OA API
- Token exchange: `POST https://oauth.zaloapp.com/v4/oa/access_token`
- Refresh: cùng endpoint với `grant_type=refresh_token`
- Send text: `POST https://openapi.zalo.me/v3.0/oa/message/cs` header `access_token`, body `{recipient:{user_id}, message:{text}}`.
- Profile: `GET https://openapi.zalo.me/v3.0/oa/user/detail?data={"user_id":"..."}` → trả `display_name, avatar, user_id_by_app, shared_info{phone,address,city,district,name}` nếu user share.

## Module
- `app/services/channels/zalo.py` — `ZaloAdapter`
- `app/api/webhooks_zalo.py`
- `app/api/oauth_zalo.py`

## Token refresh
- TTL access_token chỉ ~25h → scheduler refresh khi còn ≤ 2h (xem phase 05).
- Refresh response trả `access_token` mới + `refresh_token` mới (Zalo rotate refresh token) → MUST cập nhật cả 2.
- Nếu refresh fail (401 / refresh_token expired) → `status='needs_reauth'`.

## Profile sync — phone/address
- Zalo trả `shared_info.phone`, `shared_info.address` chỉ khi user bấm "Chia sẻ thông tin" trong chat → dùng tính năng request_user_info qua message template để xin (optional, tài liệu sau).
- Mặc định chỉ ghi `name + avatar`. Nếu có `shared_info` → ghi luôn `phone, address, city`.

## Webhook event types xử lý
- `user_send_text` → message
- `user_send_image` → message với attachment URL
- `follow` → tạo visitor mới
- `unfollow` → đánh dấu visitor inactive

## Todo
- [ ] `ZaloAdapter` 5 method
- [ ] Webhook handler + signature verify
- [ ] OAuth start/callback + lưu cả refresh_token
- [ ] Profile sync với fallback shared_info
- [ ] Test với Zalo OA cá nhân + ngrok

## Success criteria
- Tin Zalo OA → inbox với badge `ZALO`.
- Reply từ inbox → user nhận được trên Zalo.
- Refresh token tự động trước khi hết hạn.
