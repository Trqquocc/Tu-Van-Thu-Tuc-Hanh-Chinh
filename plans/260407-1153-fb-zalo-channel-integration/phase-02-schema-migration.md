# Phase 02 — Schema & Alembic migration

**Status:** TODO | **Priority:** P0 | **Depends on:** phase-01

## Bảng mới: `channel_integrations`
| Column | Type | Note |
|---|---|---|
| id | UUID PK | |
| channel_id | UUID FK widget_configs | |
| platform | varchar(20) | 'facebook' \| 'zalo' |
| external_id | varchar(100) | page_id / oa_id |
| display_name | varchar(200) | tên Page/OA |
| app_id_enc | text | Fernet |
| app_secret_enc | text | Fernet |
| access_token_enc | text | Fernet |
| refresh_token_enc | text | nullable, Fernet |
| token_expires_at | timestamptz | nullable |
| last_refreshed_at | timestamptz | |
| status | varchar(20) | active \| needs_reauth \| disabled |
| verify_token | varchar(100) | FB webhook verify |
| webhook_secret_enc | text | FB app secret signature |
| meta | jsonb | scope, page picture, ... |
| created_at / updated_at | | |

UNIQUE(channel_id, platform)

## Sửa bảng `conversations`
- Thêm `source` varchar(20) default `'web'` (web|facebook|zalo).
- Thêm `external_thread_id` varchar(255) nullable — PSID/user_id để gửi reply.

## Sửa bảng `visitors`
- Thêm `platform` varchar(20) default `'web'`.
- Thêm `external_user_id` varchar(255) nullable.
- Thêm `last_profile_sync_at` timestamptz nullable.
- Thêm `address` varchar(500) nullable (chưa có).
- UNIQUE partial: `(platform, external_user_id) WHERE external_user_id IS NOT NULL`.

## Sửa `widget_configs`
- Thêm `platforms_enabled` jsonb default `{"web": true, "facebook": false, "zalo": false}`.

## Migration file
`backend/alembic/versions/add_channel_integrations.py` — 1 file duy nhất chứa tất cả thay đổi trên.

## Models
- New: `app/models/channel_integration.py`
- Update: `conversation.py`, `visitor.py`, `widget_config.py`.

## Todo
- [ ] Tạo model `ChannelIntegration`
- [ ] Update 3 model còn lại
- [ ] Viết Alembic migration (upgrade + downgrade)
- [ ] Chạy `alembic upgrade head` trong docker, verify schema
- [ ] Backfill: `UPDATE conversations SET source='web' WHERE source IS NULL` (đã default, kiểm tra)

## Success criteria
- `\d channel_integrations` trong psql hiển thị đầy đủ cột.
- Tests model load không lỗi.
