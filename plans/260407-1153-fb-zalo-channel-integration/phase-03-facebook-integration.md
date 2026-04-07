# Phase 03 — Facebook Messenger integration

**Status:** TODO | **Priority:** P0 | **Depends on:** phase-02

## Phạm vi
- OAuth flow lấy Page Access Token long-lived.
- Webhook GET (verify) + POST (events).
- Send API outbound.
- Profile fetch qua Graph API.

## Endpoints
- `GET /webhooks/facebook/{channel_id}` — verify với `hub.verify_token`.
- `POST /webhooks/facebook/{channel_id}` — verify HMAC SHA256 `X-Hub-Signature-256`, parse `entry[].messaging[]`.
- `GET /api/channels/{id}/facebook/oauth-start` → redirect FB OAuth dialog.
- `GET /api/channels/facebook/oauth-callback?code=...&state=channel_id` → exchange code → short-lived user token → long-lived user token → list pages → user chọn page → lưu Page Access Token.

## Graph API endpoints
- Exchange: `GET /v19.0/oauth/access_token?grant_type=fb_exchange_token`
- List pages: `GET /v19.0/me/accounts`
- Send: `POST /v19.0/me/messages` with `recipient.id` (PSID).
- Profile: `GET /v19.0/{psid}?fields=name,first_name,last_name,profile_pic`
- Token debug: `GET /v19.0/debug_token` → `data.expires_at` để biết hạn.

## Module
- `app/services/channels/facebook.py` — `FacebookAdapter`
- `app/api/webhooks_facebook.py`
- `app/api/oauth_facebook.py`

## Token refresh policy
- FB không có refresh_token thuần; "refresh" = exchange lại Page Access Token nếu vẫn còn user grant.
- Nếu `debug_token` báo expired hoặc `error.code=190` → set `status='needs_reauth'`.

## Profile sync
- Trả về `ProfileDTO(name, avatar_url, phone=None, address=None)`. FB không cho phone/address mặc định.

## Webhook signature verify
```python
expected = 'sha256=' + hmac.new(app_secret, body, sha256).hexdigest()
hmac.compare_digest(expected, header)
```

## Todo
- [ ] `FacebookAdapter` implement 5 method ABC
- [ ] Webhook GET/POST handlers
- [ ] OAuth start/callback
- [ ] Inbound parse → `save_message` → broadcast agent
- [ ] Outbound: hook vào `ChannelDispatcher`
- [ ] Test với FB cá nhân + ngrok

## Success criteria
- Tin nhắn từ FB Page test → hiện trong inbox với badge `FB`.
- Agent reply từ inbox → hiện trên Messenger user.
- Avatar/tên tự động điền vào visitor card.
