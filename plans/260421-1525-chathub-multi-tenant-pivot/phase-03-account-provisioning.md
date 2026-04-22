# Phase 03 — Account Provisioning

## Overview

Priority: HIGH. Cần để test end-to-end các phase sau.
Status: pending.

Thiết kế flow cấp phát tài khoản cho super_admin, org_admin, agent. Trước
mắt dùng mật khẩu tạm (không cần SMTP) để dev test. Sau này có thể bổ sung
email invite.

## Luồng 1 — Bootstrap super_admin đầu tiên

Chỉ chạy 1 lần, qua CLI:

```bash
docker compose exec backend python -m app.scripts.bootstrap_super_admin \
  --email ops@hasontech.vn --name "Hasontech Ops"
# In ra mật khẩu random; ghi xuống lần đầu.
```

Script:
- Tạo agent role=super_admin, org_id=NULL.
- Nếu đã có super_admin → idempotent, print "existing, skipping".

## Luồng 2 — super_admin tạo org + org_admin đầu tiên

UI: `/super-admin/organizations/new`

Form:
- Tên org + slug
- Plan (trial)
- Email + tên org_admin đầu tiên

Backend: `POST /api/super-admin/organizations`
1. Tạo `organizations` row.
2. Tạo `departments` default "General".
3. Tạo agent role=org_admin với org_id mới.
4. Sinh mật khẩu random 12 ký tự (alphanum + đặc biệt).
5. Lưu `password_must_change=True` vào `agents` table.
6. Trả về `{org, admin_email, temp_password}` — hiển thị 1 lần duy nhất cho super_admin copy.

## Luồng 3 — org_admin / dept_admin tạo agent

UI: `/agents/new`

2 chế độ:

### 3a. Single agent
- Form: email, full_name, role (`dept_admin | agent`), departments.
- Backend: `POST /api/agents` — tương tự luồng 2, sinh temp password.
- Response hiển thị password 1 lần.

### 3b. Bulk CSV
- Upload CSV: `email,full_name,role,departments`
- Backend: `POST /api/agents/bulk` — parse, validate, tạo batch.
- Response: CSV kèm `temp_password` cột cuối. Download về cho admin.

## Luồng 4 — Agent đổi mật khẩu lần đầu

- Login với temp_password → backend trả `must_change_password=True` trong JWT / `/auth/me`.
- Frontend redirect `/settings/change-password-force` (không skip được).
- Backend `POST /auth/change-password`:
  - Validate old password
  - Validate new password ≥ 8 ký tự
  - Hash + update, set `password_must_change=False`.

## Luồng 5 — Reset password (org_admin hỗ trợ agent quên)

- UI: nút "Reset password" ở trang `/agents/{id}`.
- `POST /api/agents/{id}/reset-password`:
  - Sinh new temp password
  - Set `password_must_change=True`
  - Trả password cho org_admin copy tay gửi agent.

## Luồng 6 — (Tương lai) Email invite

KHÔNG LÀM Ở PHASE NÀY. Structure cần chuẩn bị sẵn:
- `invite_tokens(id, agent_id, token, expires_at, used_at)`.
- Khi SMTP sẵn sàng → chuyển luồng 3 sang gửi link `/accept-invite/{token}` thay vì hiển thị temp password.

## Schema changes

```sql
ALTER TABLE agents ADD COLUMN password_must_change BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE agents ADD COLUMN created_by_agent_id UUID REFERENCES agents(id);
CREATE TABLE invite_tokens (  -- dự phòng tương lai
  id UUID PRIMARY KEY,
  agent_id UUID REFERENCES agents(id) ON DELETE CASCADE,
  token VARCHAR(64) UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ
);
```

## Security rules

- Temp password KHÔNG được lưu plaintext trong DB — chỉ hash. Plaintext chỉ nằm trong response HTTP, xuất hiện đúng 1 lần.
- UI hiển thị password phải có nút "Copy" + warning "Không hiện lại sau khi đóng dialog".
- `password_must_change=True` → user không thể gọi API nào ngoài `change-password`.
- Audit log mọi action: `org_created`, `agent_created`, `password_reset`, `first_login`.

## Files to create

- `backend/app/scripts/bootstrap_super_admin.py`
- `backend/app/api/super_admin.py` — `POST /organizations`, `GET /organizations`
- `backend/app/api/agents_bulk.py` — `POST /agents/bulk`
- `frontend/src/pages/super-admin-organizations-page.tsx`
- `frontend/src/pages/change-password-force-page.tsx`
- `frontend/src/components/agents/temp-password-dialog.tsx`

## Files to modify

- `backend/app/models/agent.py` — add `password_must_change`, `created_by_agent_id`
- `backend/app/api/agents_admin.py` — return `temp_password` when creating
- `backend/app/services/auth.py` — block all requests when `password_must_change=True` (except change-password endpoint)
- `frontend/src/App.tsx` — force redirect when `must_change_password` flag trong auth context

## Success criteria

- Bootstrap super_admin chạy, login được.
- Super_admin tạo 1 org + 1 org_admin, hiển thị temp password.
- Org_admin login bằng temp password → bị force đổi.
- Org_admin tạo 5 agent bulk CSV → download file kèm temp password.
- Reset password chạy OK, audit log đầy đủ.

## Risk

- Plaintext password lộ trong log / error report → scrub ở logger + phản hồi error tuyệt đối không echo password.
- Weak random → dùng `secrets.token_urlsafe(12)` không dùng `random`.
- Race condition bulk create: transaction isolation, chunk insert.

## Next

→ Phase 04 (data migration) để org `hasontech-tthc` nhận data cũ.
