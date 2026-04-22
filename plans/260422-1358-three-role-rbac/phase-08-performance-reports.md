# Phase 08 — Performance Dashboards

**Priority:** P2
**Status:** pending
**Depends on:** phase-03

## Overview
Two views:
1. **Personal** — always on for every role (each agent sees their own stats)
2. **Team** — Role 1/2 always, Role 3 if `report.view_team_performance`. Names shown by default; hidden if Role 2 sets `report.team_performance_show_names` = false → shows rank only.

## Metrics (initial set — minimal)
| Metric | Calc |
|---|---|
| Tổng hội thoại | `COUNT(*) WHERE assigned_agent_id=?` |
| Hội thoại đóng trong kỳ | `COUNT(*) WHERE closed_at BETWEEN ?` |
| Thời gian phản hồi TB | `AVG(first_reply_time_seconds)` |
| Tỷ lệ spam | `COUNT(spam)/COUNT(*)` |
| Tin nhắn gửi đi | `COUNT messages WHERE sender_type='agent'` |

## Endpoints
- `GET /api/analytics/personal?from=&to=` — returns stats for `current_user`
- `GET /api/analytics/team?from=&to=` — returns list of agents (name + stats) OR ranked list without names

## Response shapes
```json
// Personal
{
  "conversations_total": 42, "conversations_closed": 38,
  "avg_reply_seconds": 75, "spam_rate": 0.02, "messages_sent": 312
}

// Team — show names
[{ "agent_id": "...", "name": "Trần A", "stats": { ... } }, ...]

// Team — anonymous (show_names=false)
[{ "rank": 1, "stats": { ... } }, ...]  // current user sees own row highlighted via `is_self: true`
```

## UI
- Reuse existing `reports` page structure; split into tabs `[Cá nhân][Cả nhóm]`
- Charts: simple bar/line using existing chart lib (don't add new dep)
- Date range picker (default last 7 days)

## Files
- `backend/app/api/analytics.py` — extend (or `reports_queries.py`)
- `backend/app/services/analytics_service.py` — compute stats
- `frontend/src/pages/reports/performance-page.tsx` — NEW

## Todo
- [ ] Backend metrics query (single SQL or multiple small queries)
- [ ] Anonymity flag respected server-side (don't return names at all when false)
- [ ] Personal tab — works for all 3 roles
- [ ] Team tab — hide for Role 3 if toggle off
- [ ] Self row highlight in anonymous mode

## Success Criteria
- Role 3 with `report.view_team_performance` off → sees only personal tab
- Role 3 with `team_performance_show_names` off → team tab shows `#1 · [bạn]` style, no other names
- Metrics match raw SQL spot-check

## Next
→ phase-09 activity log
