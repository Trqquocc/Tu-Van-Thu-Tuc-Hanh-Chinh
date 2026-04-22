# Phase 09 — Activity Log (Fetch on Click)

**Priority:** P2
**Status:** pending
**Depends on:** phase-04

## Overview
In member drawer (phase-04), "Hoạt động gần đây" section is **lazy-loaded** only when user clicks the tab. No preload in list view. Audit-log consumer.

## What Activity is Tracked
Sourced from `audit_logs` (phase-01) + existing event streams:
- Login / logout
- Conversation closed / reopened / marked spam
- Label added / removed
- Note added
- Report submitted / resolved
- Permission toggle (for Role 2 drawer, Role 1 only)
- Account enabled / disabled (actor view)

Write these events wherever the action happens. Add audit emits where missing.

## Endpoint
- `GET /api/agents/{id}/activity?limit=50&before=<cursor>` — requires `audit.view`; Role 2 can read only Role 3 agents' activity

## UI
```
Member Drawer
┌──────────────────────────────────┐
│ Trần A   role=agent   [• On]    │
│ tran@abc.com                     │
├──────────────────────────────────┤
│ [Thông tin] [Hoạt động gần đây]  │
│ ─────────────                    │ ← click tab → fetch
│                                  │
│ 14:32  Đóng hội thoại #1234     │
│ 14:20  Dán nhãn "VIP" vào KH... │
│ 13:55  Đăng nhập                │
│ ...                              │
│       [Tải thêm]                 │
└──────────────────────────────────┘
```

- Show empty state + spinner on first load
- Pagination via cursor (created_at < before)
- Items formatted with Vietnamese action label + timestamp (relative + absolute tooltip)

## Files
- `backend/app/api/agents.py` — add `/{id}/activity` endpoint
- `backend/app/services/audit_service.py` — NEW helper `write_audit(actor, action, target, old, new)`
- Instrument audit emits across services (conversation close, label add, note, etc.)
- `frontend/src/components/settings/activity-log-tab.tsx` — NEW
- `frontend/src/lib/activity-formatter.ts` — NEW: map `action` enum → Vietnamese label

## Action labels (sample)
```ts
const LABELS: Record<string, string> = {
  "conversation.close":    "Đóng hội thoại",
  "conversation.reopen":   "Mở lại hội thoại",
  "conversation.spam":     "Đánh dấu spam",
  "visitor.label.add":     "Dán nhãn",
  "visitor.note.add":      "Thêm ghi chú",
  "auth.login":            "Đăng nhập",
  "auth.logout":           "Đăng xuất",
  "report.submit":         "Gửi báo cáo",
  "permission.toggle":     "Thay đổi phân quyền",
  "agent.enable":          "Kích hoạt tài khoản",
  "agent.disable":         "Vô hiệu hoá tài khoản",
};
```

## Todo
- [ ] audit_service.write_audit helper
- [ ] Instrument all covered actions
- [ ] Endpoint with cursor pagination
- [ ] Drawer tab loads on click only
- [ ] Action label formatter

## Success Criteria
- Opening member drawer makes NO activity request until tab clicked (verified in DevTools)
- Scrolling in activity paginates with cursor (no offset drift)
- Role 2 blocked from viewing Role 1's activity (403)

## Next
→ phase-10 rollout
