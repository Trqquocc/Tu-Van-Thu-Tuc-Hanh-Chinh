# Phase 10 — Documentation update

**Status:** TODO | **Priority:** P2 | **Depends on:** all impl phases

## Phạm vi
Cập nhật docs để team mới onboard hiểu kiến trúc kênh + cách kết nối FB/Zalo.

## File update
- `README.md`
  - Mục mới "Tích hợp kênh Facebook & Zalo": ENV mới (`ENCRYPTION_KEY`, `PUBLIC_BASE_URL`), URL OAuth callback, hướng dẫn ngrok để test local.
  - Update bảng API endpoints với webhook + channel integration routes.
- `docs/system-architecture.md`
  - Thêm section "Channel Integration Layer" với sơ đồ ER + sequence diagram inbound/outbound.
  - Liệt kê các adapter & responsibilities.
- `docs/code-standards.md`
  - Convention thêm adapter mới: kế thừa `ChannelAdapter`, đặt vào `app/services/channels/`.
- `docs/development-roadmap.md`
  - Đánh dấu phase channel integration hoàn thành.
- `docs/project-changelog.md`
  - Entry mới: "Added Facebook Messenger & Zalo OA channel integration with automatic token refresh and customer profile sync."

## Hướng dẫn vận hành
- Cách tạo FB App + lấy App ID/Secret + cấu hình webhook URL.
- Cách tạo Zalo OA + đăng ký callback.
- Cách rotate `ENCRYPTION_KEY` (re-encrypt migration).

## Todo
- [ ] Update README
- [ ] Update system-architecture.md (≤ 800 LoC)
- [ ] Update changelog + roadmap
- [ ] Verify mọi link còn sống

## Success criteria
- Dev mới đọc docs có thể tự kết nối FB/Zalo trong vòng 30 phút.
