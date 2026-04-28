# Phase 07 — Phòng ban (Departments) trong đơn vị

## Context
- Plan: [`plan.md`](plan.md)
- Phụ thuộc: [Phase 03](phase-03-org-scoped-queries.md) — `agent_teams` đã có `organization_id`.
- Bảng `agent_teams` + `channel_teams` đã tồn tại nhưng UI hiện đang **hidden** (commit `b5fdd4c chore: hide teams UI`).
- v1: bật lại UI teams, đổi label "Team" → "Phòng ban" (UI), scope theo org. Không đổi tên bảng/code (tránh churn).

## Mục tiêu
1. Bật lại tab "Teams" trong Settings → đổi label "Phòng ban".
2. Scope: org_admin chỉ thấy/quản phòng ban trong org mình.
3. Manager (role 2) — gán vào 1+ phòng ban; chỉ xem được conversation của phòng ban mình.
4. Conversation team-scoping (đã có code, đang disabled) — bật lại có điều kiện theo org.

## Files

### Sửa
- `frontend/src/pages/teams-page.tsx` — un-hide route, đổi UI label "Phòng ban"
- `frontend/src/components/sidebar-navigation.tsx` — un-hide team item (chỉ org_admin / super_admin trong impersonate thấy)
- `frontend/src/components/teams/*` — đổi label tiếng Việt "Phòng ban"
- `backend/app/api/teams.py` — scope theo current_org_id (đã có từ Phase 03, double-check)
- `backend/app/services/team_scope.py` — re-enable conversation team scoping; check org match
- `backend/app/api/conversations.py` — re-enable filter `team_id` trong query (đã có code, hidden)

### Tạo
- `frontend/src/components/teams/department-section.tsx` (nếu cần wrapper UI mới)

## Implementation steps
1. Audit code hiện đang hidden (grep `// hidden` / commit `b5fdd4c` diff).
2. Bật lại từng phần một, test tăng dần:
   - Tab UI hiện
   - Tạo phòng ban → check có org_id
   - Gán manager + agent vào phòng ban
   - Conversation team scoping bật → manager A chỉ thấy conv assign cho phòng ban A
3. Test cross-org: phòng ban org A không hiện ở org B (Phase 03 phải xử rồi, double-check).

## Todo
- [ ] Un-hide route + sidebar item
- [ ] Update labels tiếng Việt
- [ ] Re-enable backend team scoping (org-aware)
- [ ] Test: 2 org, mỗi org 2 phòng ban, manager mỗi phòng ban chỉ thấy conv mình
- [ ] Smoke test full org_admin flow

## Success criteria
- org_admin tạo "Phòng ban A" + "Phòng ban B" trong đơn vị mình.
- Manager X gán vào "Phòng ban A" → chỉ thấy conversation của Phòng ban A.
- super_admin impersonate → quản lý phòng ban giống org_admin.
- Cross-org: không leak.

## Risks
- Code teams cũ có thể đã rotten sau khi disabled — phải test kỹ.
- Conversation scoping đè lên RBAC capability — order of checks: super_admin > role > team scope.

## Security
- API tạo/sửa team yêu cầu role `admin` (org_admin) trở lên + scope org.
- Manager gán mình vào team khác — không cho.

## Câu hỏi mở
- v1 có cho 1 manager vào nhiều phòng ban không? (đề xuất: có — đã có `agent_team_member` join table.)
- Có "default department" cho org mới không? (đề xuất: có — auto tạo "Mặc định" khi tạo org để conversation không cần assign team cũng hoạt động.)
