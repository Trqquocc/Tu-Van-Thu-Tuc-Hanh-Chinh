# Phase 09 — Testing & Rollout

## Overview

Priority: CRITICAL trước khi deploy prod.
Status: pending.

Chuỗi test + checklist deploy. Không được rollout nếu có item FAIL.

## Test layers

### 1. Unit tests

- `test_rbac.py` — role × endpoint × expected status (Phase 02 matrix).
- `test_cross_tenant_leak.py` — 2 org setup, verify không leak.
- `test_account_provisioning.py` — bootstrap super, tạo org, tạo agent, force change pw.
- `test_migration_idempotent.py` — chạy migration 2 lần, check không error.

### 2. Integration tests

- Flow hoàn chỉnh: super tạo org → org_admin tạo agent → agent login + đổi pw → gán dept → FB OAuth link page → gửi tin → bot reply → agent reply qua FB.
- Multi-org flow: 2 org, mỗi org 1 FB page, verify tin org A không chảy sang org B.

### 3. Manual QA checklist

**Super admin:**
- [ ] Login bằng super credentials
- [ ] Tạo org mới, nhận temp password
- [ ] Suspend org → agent org đó không login được
- [ ] Impersonate org → thấy đúng data, banner hiển thị
- [ ] Thoát impersonate → về super context

**Org admin:**
- [ ] Login với temp password → force đổi
- [ ] Tạo 2 dept
- [ ] Tạo 3 agent (1 dept_admin, 2 agent) assigned khác dept
- [ ] Tạo channel + bot Coze + connect FB page
- [ ] Xem conversation của agent mình

**Dept admin:**
- [ ] Chỉ thấy agent + conv của dept mình
- [ ] Gán conversation sang agent khác trong dept
- [ ] Không thấy dept khác

**Agent:**
- [ ] Chỉ thấy conversation của dept mình + assigned
- [ ] Reply tin khách
- [ ] Bot reply hiển thị format đúng (Markdown)

**Visitor (widget):**
- [ ] Welcome message hiển thị theo org config
- [ ] Primary color theo org config
- [ ] Bot trả lời qua Coze bot của org

## Performance

- Migration backfill trên DB có 10k conversations + 100k messages — đo thời gian, tối ưu nếu > 5 phút.
- WS broadcast scoped: đo overhead khi có 100 agent online.

## Rollout plan

### Pre-prod
1. Backup DB prod: `pg_dump`.
2. Test migration trên staging (clone prod).
3. Manual QA full checklist trên staging.
4. Performance test.

### Deploy window
1. Announce maintenance 30p.
2. `docker compose -f docker-compose.prod.yml down backend`.
3. `git pull` branch `feat/chathub-multi-tenant-pivot` trên server.
4. `alembic upgrade head` (migration idempotent).
5. `python -m app.scripts.bootstrap_super_admin` tạo super đầu tiên.
6. `python -m app.scripts.validate_tenant_migration` — exit 0.
7. `docker compose up -d` toàn bộ stack.
8. Smoke test: login super_admin, impersonate org cũ, gửi test message.
9. Monitor 30p error log.

### Rollback trigger
- Migration fail
- >5% request error rate
- Cross-tenant leak phát hiện
- WS broadcast broken

### Rollback steps
1. `docker compose down`.
2. Restore DB từ `.sql.gz` backup.
3. `git checkout main` (trước khi merge).
4. `docker compose up -d`.
5. Post-mortem.

## Post-rollout

- Monitor 48h: error rate, latency, WS stability.
- Org cũ TTHC vẫn chạy bình thường qua org default.
- Super_admin onboard 1 org test mới để validate end-to-end.
- Update `README.md` + `docs/system-architecture.md` với design mới.
- Retrospective trong 1 tuần: pain point, ưu tiên hoàn thiện.

## Success criteria

- 100% manual QA checklist pass.
- 0 cross-tenant leak phát hiện.
- Migration chạy < 5 phút trên prod.
- 48h sau rollout không có regression nghiêm trọng.

## Files to create

- `backend/tests/test_rbac.py`
- `backend/tests/test_cross_tenant_leak.py`
- `backend/tests/test_account_provisioning.py`
- `backend/tests/test_migration_idempotent.py`
- `plans/260421-1525-chathub-multi-tenant-pivot/rollout-checklist.md` (copy sau khi chạy)

## Risk

- Migration downtime kéo dài → maintenance window phải đủ rộng.
- Missed test case → cross-tenant leak phát hiện sau rollout. Mitigation: viết test dựa trên matrix Phase 02 đầy đủ.

## Final

Sau Phase 09 pass → merge `feat/chathub-multi-tenant-pivot` vào `main`.
