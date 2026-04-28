# Phase 08 — Testing & Rollout

## Context
- Plan: [`plan.md`](plan.md)
- Phụ thuộc: tất cả phase 01–07.

## Mục tiêu
1. Integration test cross-tenant isolation (tự động).
2. Manual QA checklist trên staging.
3. Rollout checklist + rollback plan.

## Test tự động

### File mới
- `backend/tests/test_org_isolation.py`
- `backend/tests/test_super_admin_api.py`
- `backend/tests/test_impersonate.py`

### Test cases bắt buộc
- **Isolation**: tạo 2 org A/B, mỗi org có agent + channel + conversation.
  - Login agent A → list conversations → chỉ thấy A
  - Login agent A → GET conversation B → 403/404
  - Login agent A → POST message vào channel B → 403
- **Super admin**:
  - super_admin GET /super-admin/organizations → thấy cả A và B
  - super_admin POST tạo org C + admin → admin C login được, scope C
  - super_admin lock A → user A login → reject
  - super_admin soft-delete B → B biến mất khỏi list nhưng restore được
  - super_admin reset password admin A → password mới login được, password cũ fail
- **Impersonate**:
  - super_admin impersonate A → /api/me trả `acting_org_id=A`
  - super_admin impersonate A → list conversations → chỉ thấy A
  - super_admin exit impersonate → trở về global view
  - Audit log có entry `org.impersonate.start` + `org.impersonate.exit`
- **WS**:
  - 2 socket cùng login khác org → broadcast org A không tới socket org B

## Manual QA checklist (staging)

### Flow 1: super_admin lần đầu vào
- [ ] Login với email super_admin → sidebar hiện section "Hệ thống" với "Đơn vị" + "Dashboard"
- [ ] Header sidebar hiện "ChatHub Hasontech · v3.x.x"
- [ ] Bấm "Đơn vị" → thấy 1 đơn vị "TTHC Đà Nẵng" (data cũ)

### Flow 2: Tạo đơn vị mới
- [ ] Bấm "+ Đơn vị mới" → modal hiện
- [ ] Điền name "Cty Demo", email admin "demo@x.com", full name "Demo Admin"
- [ ] Submit → modal đổi sang view "Đã tạo": hiển thị email + temp password
- [ ] Copy password, đóng modal
- [ ] List có "Cty Demo"

### Flow 3: Login org_admin mới
- [ ] Logout super_admin
- [ ] Login với demo@x.com + temp password → vào được
- [ ] Sidebar hiện "Cty Demo" (KHÔNG hiện section "Hệ thống")
- [ ] Tạo channel widget mới → thành công, scope đúng org Demo
- [ ] Inbox trống (chưa có conversation)

### Flow 4: Impersonate
- [ ] Logout, login lại super_admin
- [ ] Bấm org-switcher → chọn "Cty Demo"
- [ ] Confirm modal → đồng ý
- [ ] Banner "👀 Đang ở Cty Demo · [Thoát]" xuất hiện
- [ ] Sidebar header đổi "Cty Demo"
- [ ] Inbox = inbox của Cty Demo
- [ ] Bấm "Thoát" → quay về global view, banner biến mất

### Flow 5: Lock / Soft-delete
- [ ] Lock "Cty Demo" → demo@x.com login → reject với "Đơn vị đã bị tạm khóa"
- [ ] Unlock → demo@x.com login lại được
- [ ] Soft-delete "Cty Demo" → biến mất khỏi list, demo@x.com login fail
- [ ] Restore → trở lại

### Flow 6: TTHC backward compat
- [ ] Login org_admin cũ của TTHC (trước khi promote) → nếu được upgrade thành super_admin thì thấy console; nếu là admin thường thì scope TTHC
- [ ] Conversations cũ vẫn hiện đầy đủ
- [ ] Channels cũ vẫn nhận message FB/Zalo (test webhook)

## Rollout

### Pre-deploy
- [ ] Backup DB production
- [ ] Run migration trên staging copy của prod DB → verify counts khớp
- [ ] Set env `SUPER_ADMIN_EMAIL` ở prod
- [ ] Build frontend, test smoke trên staging

### Deploy
- [ ] Deploy backend → run alembic upgrade
- [ ] Verify `/api/me` cho super_admin trả đúng
- [ ] Deploy frontend
- [ ] Verify sidebar đổi đúng

### Rollback (nếu fail)
- [ ] `alembic downgrade -1` → drop org tables + columns
- [ ] Redeploy backend cũ + frontend cũ
- [ ] Restore env

### Post-deploy
- [ ] Tạo 1 đơn vị test → verify isolation
- [ ] Theo dõi error log 24h
- [ ] Audit log review tuần đầu

## Todo
- [ ] Viết test cases tự động
- [ ] Manual QA trên staging full checklist
- [ ] DB backup + rollout checklist với DevOps
- [ ] Smoke test prod sau deploy
- [ ] Update docs/system-architecture.md với multi-tenancy

## Success criteria
- Test suite pass 100%.
- Manual QA full checklist tick hết.
- Prod rollout không có incident 24h đầu.
- 1 đơn vị test tạo trên prod hoạt động bình thường.

## Risks
- Migration prod fail giữa chừng → DB inconsistent. Mitigation: backup + dry-run trên copy.
- WS broadcast leak phát hiện sau deploy → hot-fix scope key.

## Câu hỏi mở
- Có muốn dryrun migration trên 1 copy prod DB local không trước khi merge? (đề xuất: có.)
