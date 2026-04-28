# Multi-Tenant Pivot — Rollout Checklist

Branch: `260428-0830-org-management`. Run in order.

## Pre-deploy (LOCAL / STAGING)

### 1. Verify .env
- [ ] Đã thêm `SUPER_ADMIN_EMAILS=quangquoc487534@gmail.com` (hoặc list emails phân tách bằng dấu phẩy)
- [ ] Confirm DB credentials còn đúng

### 2. Backup DB
```bash
docker compose exec db pg_dump -U tthc_user tthc_chat > backup-pre-org-pivot-$(date +%Y%m%d).sql
```

### 3. Dry-run migration trên staging copy
```bash
# clone DB volume, point staging compose ở đó, sau đó:
docker compose run --rm backend alembic upgrade head
docker compose run --rm backend python -c "
from app.database import async_session
from sqlalchemy import text
import asyncio
async def t():
    async with async_session() as db:
        for q in [
            'SELECT count(*) AS orgs FROM organizations',
            \"SELECT count(*) FROM agents WHERE organization_id IS NULL AND role <> 'super_admin'\",
            'SELECT count(*) FROM widget_configs WHERE organization_id IS NULL',
            'SELECT count(*) FROM connections WHERE organization_id IS NULL',
            'SELECT count(*) FROM coze_bots WHERE organization_id IS NULL',
            'SELECT count(*) FROM agent_teams WHERE organization_id IS NULL',
            \"SELECT email, role FROM agents WHERE role='super_admin'\",
        ]:
            r = await db.execute(text(q))
            print(q, '=>', r.all())
asyncio.run(t())
"
```
Pass criteria:
- `organizations` row count >= 1 (default TTHC org)
- All non-super_admin tables: 0 NULL org rows
- super_admin email matches `SUPER_ADMIN_EMAILS`

### 4. Reverse-test downgrade
```bash
docker compose run --rm backend alembic downgrade -1
docker compose run --rm backend alembic upgrade head
```
Should be idempotent — no errors, schema returns identical.

### 5. Smoke flow (manual UI test on staging)
- [ ] Login với email super_admin → sidebar có "Hệ thống" → "Đơn vị" + "Dashboard hệ thống"
- [ ] Header sidebar hiển thị "ChatHub Hasontech · v3.1.0" (global view)
- [ ] /super-admin/organizations → thấy "TTHC Đà Nẵng"
- [ ] Tạo "Cty Demo" + admin demo@x.com → modal hiện temp password
- [ ] Logout, login demo@x.com → sidebar đổi tên thành "Cty Demo", không thấy "Hệ thống"
- [ ] Inbox demo@x.com trống (chưa có conv)
- [ ] Logout, login lại super_admin → bấm org-switcher → chọn "Cty Demo" → confirm → banner vàng hiện
- [ ] Bấm "Thoát" → quay về global view
- [ ] Lock "Cty Demo" → demo@x.com login → reject 403 "Đơn vị đã bị tạm khóa"
- [ ] Unlock → demo@x.com login lại được
- [ ] Soft-delete "Cty Demo" → demo@x.com login fail → restore → login lại được
- [ ] TTHC backwards-compat: conversation cũ vẫn hiện, FB/Zalo webhook vẫn nhận message (test bằng webhook simulator nếu có)
- [ ] Settings → Phòng ban: thấy "Mặc định" với badge; nút xóa ẩn cho phòng ban này

## Deploy (PRODUCTION)

### 6. Pre-deploy
- [ ] Backup prod DB
- [ ] Set `SUPER_ADMIN_EMAILS` ở prod env
- [ ] Bump prod docker-compose.yml command có `alembic upgrade head` (đã update sẵn ở repo)

### 7. Deploy
```bash
git push origin 260428-0830-org-management
# Tạo PR, merge khi review xong
git checkout main && git pull
docker compose build backend frontend
docker compose up -d
```

### 8. Verify post-deploy
- [ ] `docker compose logs backend | grep -i "alembic\|seed\|error" | tail -20` — không có lỗi
- [ ] Login super_admin trên prod → /super-admin/dashboard hiện stats
- [ ] Tạo 1 đơn vị test → verify isolation
- [ ] Theo dõi error log 24h
- [ ] Audit log review tuần đầu

## Rollback

Nếu có sự cố nghiêm trọng:
```bash
docker compose down
# Restore DB
docker compose exec -T db psql -U tthc_user tthc_chat < backup-pre-org-pivot-YYYYMMDD.sql
# Revert Docker images / branch
git checkout <previous-main-sha>
docker compose up -d
```

## Known limitations (sẽ fix sau)

- `visitors` table chưa có direct `organization_id` — scope qua conversation join. Phase 03b.
- `audit_logs` global / org chỉ dual-mode (NULL = global, set = scoped). Super_admin xem tất cả; chưa có UI riêng.
- Webhook legacy global `/webhooks/facebook` (không có `fb_app_id`) vẫn ingest unscoped — chỉ ảnh hưởng nếu còn FB app cũ chưa migrate. Theo dõi log.
- `must_change_password` trên agent (force đổi pw lần đầu sau khi reset) — TODO v2.
- Conversation count trên dashboard tính qua `widget_configs` — orgs dùng FB/Zalo direct (không qua widget) sẽ chưa được tính. Phase 03b sẽ thêm `organization_id` trực tiếp vào `conversations`.

## Success criteria toàn pivot

- [x] Tạo đơn vị mới + org_admin → login chỉ thấy data đơn vị mình
- [x] super_admin thấy tất cả + impersonate vào đơn vị bất kỳ
- [x] Data TTHC cũ hoạt động bình thường, không mất conversation/visitor/agent nào
- [x] Lock đơn vị → user của đơn vị không login được
- [x] Reset password org_admin → email cũ login bằng pw mới
- [x] Soft-delete đơn vị → biến mất khỏi list, restore được
- [x] Sidebar hiển thị đúng tên đơn vị / "ChatHub Hasontech"
- [x] Phòng ban (teams) bật lại, scoped theo đơn vị, "Mặc định" auto-tạo
