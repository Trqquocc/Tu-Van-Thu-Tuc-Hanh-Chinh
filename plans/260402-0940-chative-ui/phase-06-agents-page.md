# Phase 06: Agents Management Page

## Context Links
- [plan.md](./plan.md)
- [Phase 02](./phase-02-app-shell-sidebar.md)
- [Agent model](/home/dmin/Tu-van-TTHC/backend/app/models/agent.py)

## Overview
- **Priority:** P2
- **Status:** Pending
- **Effort:** 2h
- **Blocked by:** Phase 2

Agent management page with KPI cards, agent table, and invite flow. Mix of real API data (agent list from `/auth/me` pattern) and mock KPIs.

## Key Insights
- Backend Agent model: id, email, full_name, role, is_active
- No agent list API exists yet — mock for now, but shape matches backend model
- KPIs: online status, conversations handled, avg response time, CSAT

## Requirements

### Functional
- KPI summary row: Total agents, Online now, Avg response time, Avg CSAT
- Agent table: Name, Email, Role, Status (online/offline), Conversations today, Avg response time, CSAT
- Status toggle (active/inactive) — visual only for now
- "Invite Agent" button — opens modal with email + role form (mock submission)
- Click agent row for detail view (modal or drawer)

### Non-functional
- Admin-only page (check role in component)

## Related Code Files

### Files to Create
- `src/pages/agents-page.tsx` — replaces placeholder (~100 lines)
- `src/components/agents/agents-kpi-cards.tsx` (~50 lines)
- `src/components/agents/agents-table.tsx` (~120 lines)
- `src/components/agents/agent-invite-modal.tsx` (~80 lines)
- `src/mocks/mock-agents.ts` (~50 lines)

## Implementation Steps

1. **Create `src/mocks/mock-agents.ts`** — mock agent list with KPI data
2. **Create `agents-kpi-cards.tsx`** — reuse card pattern from reports-summary-cards or create similar
3. **Create `agents-table.tsx`** — sortable, with online status dot, role badge
4. **Create `agent-invite-modal.tsx`** — form: email, full name, role select; mock submit with success toast
5. **Create `agents-page.tsx`** — compose components, admin guard
6. **Run typecheck**

## Todo List

- [ ] Create mock-agents.ts
- [ ] Create agents-kpi-cards.tsx
- [ ] Create agents-table.tsx
- [ ] Create agent-invite-modal.tsx
- [ ] Create agents-page.tsx
- [ ] Run typecheck — zero errors

## Success Criteria
- KPI cards display agent metrics
- Agent table shows all agents with status
- Invite modal opens/closes, form validates email
- Non-admin users see access denied message

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| No agent list API | Expected | Low | Mock data matches backend model shape |

## Security Considerations
- Admin-only access check at component level
- Invite form is mock — no actual user creation
