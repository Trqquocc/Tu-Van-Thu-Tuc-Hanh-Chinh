# Phase 06 — Customer profile sync

**Status:** TODO | **Priority:** P1 | **Depends on:** phase-03, phase-04

## Mục tiêu
Đồng bộ profile khách (avatar, tên, SĐT, địa chỉ) từ FB/Zalo vào `visitors` lần đầu + định kỳ 24h.

## Trigger
1. **Lần đầu**: khi webhook tạo visitor mới (`external_user_id` chưa từng thấy) → enqueue sync ngay (background task).
2. **Định kỳ**: APScheduler job `sync_visitor_profiles` chạy mỗi **6 giờ**, query `visitors WHERE platform IN ('facebook','zalo') AND (last_profile_sync_at IS NULL OR last_profile_sync_at < now() - interval '24 hours') LIMIT 200`.

## Module
- `app/services/channels/profile_sync.py`
  - `async def sync_visitor(visitor, integration)` — gọi `adapter.fetch_profile`, mapping vào fields, update `last_profile_sync_at`.
  - `async def run_periodic_sync()` — batch loop, rate limit 5 req/s mỗi adapter.

## Mapping
| Source | Visitor field |
|---|---|
| name / display_name | `name` |
| profile_pic / avatar | `avatar_url` |
| shared_info.phone (Zalo) | `phone` (chỉ ghi nếu trống) |
| shared_info.address (Zalo) | `address` |
| shared_info.city (Zalo) | `city` |

**Quy tắc**: KHÔNG ghi đè field user đã tự nhập (kiểm `if not visitor.field: visitor.field = new_value`). Avatar/name luôn cập nhật.

## Rate limit handling
- Bắt 429 → backoff 60s rồi retry 1 lần.
- Bắt 401/190 → set integration `needs_reauth`, dừng sync cho integration đó.

## Todo
- [ ] `profile_sync.py`
- [ ] Đăng ký job 6h vào scheduler
- [ ] Hook trigger lần đầu trong webhook handler
- [ ] Test: tạo visitor mới → kiểm avatar điền sau < 5s
- [ ] Test định kỳ: chỉnh `last_profile_sync_at` về 25h trước → job pick up

## Success criteria
- Visitor mới có avatar + tên trong vòng 5s sau tin đầu.
- Sync 24h chạy đều, không vượt rate limit.
