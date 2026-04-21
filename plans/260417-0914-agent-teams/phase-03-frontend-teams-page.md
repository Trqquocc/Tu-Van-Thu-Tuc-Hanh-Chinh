# Phase 3 — Frontend Teams Management Page

**Status:** pending
**Depends on:** Phase 2

## Files to create

- `frontend/src/pages/teams-page.tsx` — main page (admin only)
- `frontend/src/components/teams/teams-list.tsx` — left list (teams + member count)
- `frontend/src/components/teams/team-detail-panel.tsx` — right panel (members CRUD, rename)
- `frontend/src/components/teams/team-create-dialog.tsx` — modal create/edit
- `frontend/src/api/teams-api.ts` — typed API client
- `frontend/src/types.ts` — add `AgentTeam`, `AgentTeamMember` types

## Files to modify

- `frontend/src/App.tsx` — register `/teams` route (admin only)
- `frontend/src/components/layout/app-sidebar.tsx` (or wherever nav is) — add "Nhóm" link
- `frontend/src/pages/agents-page.tsx` — show team badges under each agent row

## UI structure

```
/teams
 ├─ Header: [+ Tạo nhóm]  (admin only)
 ├─ Left (w-64)  TeamsList
 │     └─ row: [name] [member count] (click → select)
 └─ Right (flex-1) TeamDetailPanel
       ├─ Title + rename + delete buttons
       ├─ Members section
       │     ├─ Current members (remove button each)
       │     └─ [+ Thêm thành viên] opens agent picker
       └─ Description (optional)
```

## Todo

- [ ] Types + API client
- [ ] TeamsListTeamDetailPanel components
- [ ] Route + nav link (gate by admin)
- [ ] Team create/edit dialog (reuse existing modal pattern)
- [ ] Agent picker (multi-select from existing agents)
- [ ] Show team badges on agents-page

## Success criteria

- Admin navigates /teams, creates a team, adds/removes agents
- Non-admin sees read-only list (or page hidden via AdminOnly gate)
- Team badges visible on Agents page
