# Phase 09 — Tests

**Status:** TODO | **Priority:** P1 | **Depends on:** all impl phases

## Scope
Unit + integration tests cho channel system. Reuse pytest async setup hiện có trong `backend/tests`.

## Test cases

### crypto.py
- [ ] Encrypt/decrypt round-trip
- [ ] Decrypt với key sai → raise

### facebook adapter
- [ ] `verify_webhook` HMAC valid / invalid / missing header
- [ ] `parse_event` trả đúng list InboundMessage cho payload mẫu
- [ ] `send_message` mock httpx → đúng URL & body
- [ ] `fetch_profile` parse name/avatar
- [ ] `refresh_token` happy path + error 190 → needs_reauth

### zalo adapter
- [ ] Tương tự FB
- [ ] `refresh_token` rotate refresh_token đúng

### token_scheduler
- [ ] Pick row có expires_at trong 2h
- [ ] Bỏ qua row đã needs_reauth
- [ ] Concurrent run không double refresh (skip locked)

### profile_sync
- [ ] Không ghi đè field user đã nhập
- [ ] Update last_profile_sync_at
- [ ] Skip khi integration needs_reauth

### webhook endpoints
- [ ] FB GET verify đúng/sai
- [ ] FB POST signature đúng/sai → 200/403
- [ ] Zalo POST signature
- [ ] Tin mới → tạo visitor + conversation + message

### alerts
- [ ] SMTP fail → fallback in-app, không raise
- [ ] Alert ghi DB

## Todo
- [ ] Viết test files trong `backend/tests/channels/`
- [ ] `pytest backend/tests/channels -v`
- [ ] Coverage ≥ 70% cho `app/services/channels`

## Success criteria
- Tất cả test pass.
- Không có test bị skip.
