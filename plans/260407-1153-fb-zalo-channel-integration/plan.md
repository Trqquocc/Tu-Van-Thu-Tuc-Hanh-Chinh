# Plan: Tích hợp kênh Facebook Messenger & Zalo OA

**Created:** 2026-04-07 11:53 | **Branch:** master | **Status:** Draft (chờ duyệt)

## Mục tiêu
1. Nhúng box chat hiện tại vào **Facebook Page** và **Zalo OA** — tin nhắn từ FB/Zalo chảy vào cùng inbox của agent.
2. Dùng token FB/Zalo để **đồng bộ profile khách** (avatar, tên, SĐT, địa chỉ nếu có) → ghi vào `visitors`.
3. **Theo dõi & refresh token** định kỳ; refresh trước khi hết hạn 1–2 giờ để có buffer xử lý lỗi.
4. **Đổi badge trạng thái** ở danh sách hội thoại: thay `Bot / Mở` bằng nguồn kênh `Web / Zalo / Facebook`.

## Phạm vi
- Backend: model kênh + token store, webhook FB/Zalo, profile sync, scheduler refresh, chuẩn hoá `Conversation.source`.
- Frontend: badge nguồn kênh, UI cấu hình kết nối FB/Zalo (App ID/Secret, OAuth, Page/OA chọn, trạng thái token).
- Widget: không đổi (web vẫn dùng widget hiện tại); FB/Zalo dùng webhook không cần widget JS.

## Phases

| # | Phase | File | Trạng thái |
|---|-------|------|-----------|
| 01 | Khảo sát & quyết định kiến trúc kênh | phase-01-architecture.md | TODO |
| 02 | Schema: bảng `channels`, `channel_tokens`, thêm `source` cho conversation/visitor | phase-02-schema-migration.md | TODO |
| 03 | Facebook Messenger: OAuth Page, webhook nhận tin, gửi tin qua Send API, sync profile (Graph API `/me?fields=name,picture`) | phase-03-facebook-integration.md | TODO |
| 04 | Zalo OA: OAuth OA, webhook nhận tin, gửi tin qua OA Message API, sync profile (`/oa/getprofile`: name, avatar, phone nếu user cấp quyền) | phase-04-zalo-integration.md | TODO |
| 05 | Token lifecycle service: lưu `expires_at`, scheduler APScheduler chạy mỗi 15 phút, refresh khi `expires_at - now <= 2h`, log + alert nếu fail | phase-05-token-refresh-scheduler.md | TODO |
| 06 | Profile sync job: chạy khi nhận webhook lần đầu + định kỳ (mỗi 24h) cho khách active; ghi `visitors.name/avatar_url/phone/city` | phase-06-customer-profile-sync.md | TODO |
| 07 | UI cấu hình kênh trong Settings: thêm tab "Kênh kết nối" — kết nối/ngắt FB & Zalo, hiển thị trạng thái token (còn `X` giờ), nút refresh thủ công | phase-07-frontend-channel-settings.md | TODO |
| 08 | Đổi badge `bot/agent` → `web/zalo/facebook` ở `inbox-conversation-list.tsx`; giữ trạng thái xử lý (bot/agent/closed) ở chỗ khác (bên trong chat header) | phase-08-frontend-source-badge.md | TODO |
| 09 | Tests: webhook signature verify, token refresh edge cases, profile sync idempotent | phase-09-tests.md | TODO |
| 10 | Docs: cập nhật README + `docs/system-architecture.md` mục channels | phase-10-docs.md | TODO |

## Kiến trúc tóm tắt

```
[FB Page] --webhook--> /webhooks/facebook --+
[Zalo OA] --webhook--> /webhooks/zalo ------+--> ChannelService --> Conversation/Message
[Web Widget] --ws--> /ws/chat --------------+                          |
                                                                       v
                                                                   ProfileSync
                                                                       |
                                              GraphAPI/ZaloAPI <-- TokenStore <-- RefreshScheduler
```

- **Channel** = (type: web|facebook|zalo, external_id: page_id|oa_id, display_name)
- **ChannelToken** = (channel_id, access_token, refresh_token, expires_at, scope, last_refreshed_at)
- **Conversation.source** (mới) = `web|facebook|zalo`; giữ `status` cho `bot/agent/closed/spam`.

## Token refresh policy
- FB Page Access Token (long-lived) ≈ 60 ngày → refresh ở mốc `expires_at - 2h` (thực tế chạy lại OAuth exchange qua user token; nếu user token hết hạn → đánh dấu kênh `needs_reauth` và alert agent).
- Zalo OA access_token sống 25h, refresh_token sống ~3 tháng → refresh khi còn ≤ 2h, dùng `refresh_token` qua endpoint `oauth/access_token`.
- Scheduler tick 15 phút; mỗi tick query channels có `expires_at <= now + 2h AND status='active'`.

## Phụ thuộc
- `httpx` (đã có), `apscheduler` (cần thêm), `cryptography` cho HMAC verify webhook FB.
- ENV mới: `FB_APP_ID`, `FB_APP_SECRET`, `FB_VERIFY_TOKEN`, `ZALO_APP_ID`, `ZALO_APP_SECRET`, `PUBLIC_BASE_URL` (cho webhook callback).

## Rủi ro
- FB/Zalo policy: phải public HTTPS để verify webhook → cần ngrok hoặc deploy staging.
- Quyền lấy SĐT/địa chỉ trên FB Graph rất hạn chế (cần app review); Zalo cho phép nếu user share. → Plan: chỉ ghi nếu API trả về, không bắt buộc.
- Long-lived FB token vẫn cần user re-login định kỳ → cần UI báo `needs_reauth`.
- Race condition khi refresh đồng thời → dùng row-level lock (`SELECT … FOR UPDATE`).

## Quyết định (chốt 2026-04-07)
1. **Multi-channel per record**: mỗi `WidgetConfig` (kênh) có thể bật bất kỳ tổ hợp Web/FB/Zalo. Một bản ghi `channel_integration` (channel_id, platform, external_id, token) cho mỗi nền tảng được bật. Tin từ tất cả nền tảng dồn về cùng inbox.
2. **App ID/Secret + token lưu trong DB** (`channel_integrations` table), **mã hoá at-rest** bằng Fernet (key trong `.env: ENCRYPTION_KEY`). Lý do: token là per-page/per-OA động, ENV chỉ phù hợp App credential cố định — nhưng để thống nhất và đổi runtime được, đưa hết vào DB encrypted. ENV chỉ giữ `ENCRYPTION_KEY` + `PUBLIC_BASE_URL`.
3. **Test bằng FB/Zalo cá nhân của user**: phase 03/04 hướng dẫn từng bước tạo FB App (Dev mode) và Zalo OA sandbox + setup ngrok. Thêm script `scripts/setup-ngrok.sh`.
4. **Badge dạng chữ thuần**: `WEB` / `ZALO` / `FB` — viết hoa, 2-3 ký tự, màu nền khác nhau (xanh/xanh dương/xanh lá).
5. **Status (bot/agent/closed)**: BỎ badge status khỏi danh sách, chỉ giữ badge nguồn. Status hiển thị qua: (a) màu border-left trái của item (xám=bot, xanh=agent, mờ=closed), (b) chat header như hiện tại. Lý do: list view ưu tiên nguồn kênh; status dùng tín hiệu trực quan nhẹ thay vì badge thứ 2 gây rối.
6. **Profile sync 24h** + sync ngay lần đầu khi visitor mới xuất hiện. Lưu `last_profile_sync_at` trên `visitors`.
7. **FB token hết hạn không refresh được** → alert in-app (toast + chỉ báo đỏ ở Settings/Kênh) + gửi email admin qua SMTP (dùng `system_settings` SMTP nếu có; nếu chưa có SMTP, fallback in-app only và log warning).

## Câu hỏi còn lại
- SMTP đã cấu hình trong `system_settings` chưa? Nếu chưa, phase 05 cần thêm SMTP config UI hay tạm log + in-app alert?
