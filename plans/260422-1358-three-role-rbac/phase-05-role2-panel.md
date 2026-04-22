# Phase 05 — Role 2 Feature Toggle Panel

**Priority:** P1
**Status:** pending
**Depends on:** phase-02, phase-03

## Overview
Role 2 (and Role 1) can toggle the 13 Role 3 feature keys + the sub-toggle `report.team_performance_show_names`. Page lives under `Cài đặt → Phân quyền Role 3`.

## Files to Modify
- `frontend/src/pages/settings/permissions-page.tsx` — NEW
- `frontend/src/components/settings/permission-toggle-row.tsx` — NEW
- `backend/app/api/permissions.py` — NEW: GET list + PATCH toggle
- `backend/app/services/permission_service.py` — extend with `update_override()` + audit log write

## Backend
- `GET /api/permissions/overrides?role=agent` → `[{feature_key, enabled, updated_at, updated_by_name}]`
- `PATCH /api/permissions/overrides` body `{feature_key, enabled}` → writes override + audit row in single txn
- Guarded by `require_capability("permission.manage_role3")`

## UI Layout
```
┌─ Cài đặt → Phân quyền Role 3 ───────────────────────┐
│                                                      │
│ Hội thoại                                            │
│   Xem tất cả hội thoại               [•On ]         │
│   Đóng hội thoại                     [•On ]         │
│   Đánh dấu spam                      [•On ]         │
│   Mở lại hội thoại đã đóng           [Off ]         │
│                                                      │
│ Khách hàng                                           │
│   Xem khách vãng lai                 [•On ]         │
│   Xem khách tiềm năng                [•On ]         │
│   Xem khách hàng                     [•On ]         │
│   Dán nhãn                           [•On ]         │
│   Ghi chú nội bộ                     [•On ]         │
│   Xem hoạt động khách                [•On ]         │
│                                                      │
│ Kho tri thức                                         │
│   Xem kho tri thức                   [•On ]         │
│                                                      │
│ Báo cáo                                              │
│   Gửi report lên Role 2              [•On ]         │
│   Xem hiệu suất cả nhóm              [•On ]         │
│     └─ Hiển thị tên nhân viên khác   [•On ]  ← sub  │
│                                                      │
└──────────────────────────────────────────────────────┘
Cập nhật lần cuối: 10:45 · bởi Trần Hương
```

## UI Rules
- Group keys by prefix (`conversation.*`, `visitor.*`, `kb.*`, `report.*`)
- Display Vietnamese label from `FEATURE_KEYS` dict
- Sub-toggle indented under parent, disabled if parent=off
- Each row shows last updater + timestamp (hover tooltip)
- Optimistic update, rollback on error

## Todo
- [ ] Backend endpoints + permission_service.update_override + audit write
- [ ] Frontend page with grouped list
- [ ] Sub-toggle for team_performance_show_names
- [ ] Refetch `/api/me/capabilities` in active Role 3 sessions (via WS event or poll)
- [ ] Show "Cập nhật lần cuối" metadata

## Success Criteria
- Toggle off `conversation.close` → Role 3 tab hides Close button within 5s
- Audit log row created on every toggle (actor, key, old→new)
- Role 3 cannot access this page (hidden + 403)

## Next
→ phase-06 Role 3 UX respecting toggles
