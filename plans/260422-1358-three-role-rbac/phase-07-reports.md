# Phase 07 — Reports Feature (Role 3 submit → Role 2 inbox)

**Priority:** P1
**Status:** pending
**Depends on:** phase-03

## Overview
Role 3 sends a "report up" to Role 2 (bug, customer escalation, request, feedback). Role 2 sees inbox, assigns to self, resolves. Role 3 sees their submitted reports with current status + Role 2 handler name.

## DB Schema (new table)
```sql
CREATE TABLE user_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  type VARCHAR(32) NOT NULL,            -- 'bug' | 'escalation' | 'request' | 'feedback'
  subject VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  context JSONB,                        -- optional: {conversation_id, visitor_id, screenshot_url}
  status VARCHAR(16) NOT NULL DEFAULT 'open',   -- 'open' | 'in_progress' | 'resolved' | 'dismissed'
  assignee_id UUID REFERENCES agents(id) ON DELETE SET NULL,
  resolution TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ix_user_reports_author ON user_reports(author_id);
CREATE INDEX ix_user_reports_status ON user_reports(status);
CREATE INDEX ix_user_reports_assignee ON user_reports(assignee_id);
```

## Endpoints
- `POST /api/reports` — author submits (requires `report.submit`)
- `GET /api/reports?mine=1` — Role 3 sees own only
- `GET /api/reports?status=open` — Role 2 inbox (requires `audit.view` or hard-coded manager)
- `PATCH /api/reports/{id}/assign` — Role 2 self-assigns
- `PATCH /api/reports/{id}/status` — Role 2 resolves/dismisses with resolution text
- `GET /api/reports/{id}` — includes `assignee_name` (respects Q4 = show name)

## Frontend Files
- `frontend/src/pages/reports/report-list-page.tsx` — routes by role
- `frontend/src/pages/reports/report-compose-dialog.tsx` — Role 3 submit
- `frontend/src/pages/reports/report-detail-drawer.tsx` — view + resolve
- `backend/app/api/reports.py` — NEW (different from existing `reports_queries.py` which is analytics)
- `backend/app/models/user_report.py` — NEW
- `backend/app/schemas/user_report.py` — NEW

## UI
Role 3 view = "Báo cáo của tôi": simple table `[Tiêu đề | Loại | Trạng thái | Người xử lý | Ngày]`

Role 2 view = "Hộp thư báo cáo": tabs `[Chờ xử lý][Đang xử lý][Đã xử lý]`, click row → drawer with body + context + assign button

## Status transitions
- `open` → `in_progress` (auto when assignee set)
- `in_progress` → `resolved` (with resolution text required)
- `in_progress` → `dismissed` (with reason required)
- No reopen (author creates a new one if needed — keep simple)

## Todo
- [ ] Model + migration
- [ ] 5 endpoints
- [ ] Role 3 compose dialog + list
- [ ] Role 2 inbox with tabs + drawer + resolve flow
- [ ] Badge count in sidebar for Role 2 (open reports count)

## Success Criteria
- Role 3 submit → Role 2 inbox shows it within 5s
- Role 3 report detail shows "Đang xử lý bởi: Trần Hương" after assign
- Toggling off `report.submit` → Role 3 compose button hidden

## Next
→ phase-08 performance dashboards
