# Three-Role RBAC + Feature Toggle System

**Status:** Planning → ready to implement
**Scope:** Single-tenant. Replace loose permission checks with a 3-role system (admin / manager / agent) + per-role feature toggles controlled by Role 2.
**Supersedes:** `plans/260421-1525-chathub-multi-tenant-pivot/` (obsolete — user rejected multi-tenant direction)

---

## Locked Decisions

| # | Decision |
|---|----------|
| Q1 | Toggle granularity = **medium (20-30)**. Expand later if needed. |
| Q2 | 13 initial toggles for Role 3 (see `phase-02` permission matrix) |
| Q3 | Team performance report: default = **show names**; Role 2 can toggle to anonymous rank. Flag: `report.team_performance_show_names` |
| Q4 | Role 3 sees **name of Role 2 handler** on their submitted reports |
| Q5 | **Only Role 1** can hard-delete (conversations, visitors, accounts). Role 2 max = soft actions. |
| Q6 | Location = `Cài đặt → Thành viên`. Role 1 sees tabs `[Role 2][Role 3]`, Role 2 sees only `[Role 3]`. Toggle on/off **inline** in list row. |
| Q7 | Feature toggle changes = **full history** in `audit_logs` (actor, feature_key, old_value, new_value, ts). |

---

## Role Capability Matrix (locked)

| Action | Role 1 (admin) | Role 2 (manager) | Role 3 (agent) |
|---|---|---|---|
| View all conversations | ✅ | ✅ | toggle |
| Reply / chat | ✅ | ✅ | ✅ |
| Close / spam / reopen | ✅ | ✅ | toggle |
| Hard delete conversation | ✅ | ❌ | ❌ |
| Label / note / view history | ✅ | ✅ | toggle |
| View visitor (guest/lead/customer) | ✅ | ✅ | toggle (3 separate) |
| Knowledge base (view) | ✅ | ✅ | toggle |
| Submit report up | — | ✅ (view inbox) | ✅ (submit) |
| Team performance report | ✅ | ✅ | toggle (with anonymity sub-toggle) |
| Personal performance report | ✅ | ✅ | ✅ (always) |
| Create Role 3 account | ✅ | ❌ | ❌ |
| Enable / disable Role 3 | ✅ | ✅ | ❌ |
| Reset password Role 3 | ✅ | ❌ | ❌ |
| Create Role 2 account | ✅ | ❌ | ❌ |
| Enable / disable Role 2 | ✅ | ❌ | ❌ |
| Feature toggles for Role 3 | ✅ | ✅ | ❌ |
| Bot ID / Coze PAT / API keys | ✅ | ❌ (hidden in UI) | ❌ (hidden in UI) |
| Channel / webhook config | ✅ | ❌ | ❌ |
| Activity log of Role 3 (fetch on click) | ✅ | ✅ | ❌ |

---

## Phase Plan

| # | Phase | File | Status |
|---|-------|------|--------|
| 01 | DB schema: roles + permission_overrides + audit_logs | `phase-01-db-schema.md` | pending |
| 02 | Permission matrix + feature-toggle keys registry | `phase-02-permission-keys.md` | pending |
| 03 | Backend RBAC: dependency chain + toggle check | `phase-03-backend-rbac.md` | pending |
| 04 | Role 1 admin: member management (Role 2 + Role 3) | `phase-04-member-management.md` | pending |
| 05 | Role 2 panel: Role 3 list + toggle UI + enable/disable | `phase-05-role2-panel.md` | pending |
| 06 | Role 3 UX: hide restricted UI + disabled-state messaging | `phase-06-role3-ux.md` | pending |
| 07 | Reports feature: submit (R3) + inbox (R2) + assignment | `phase-07-reports.md` | pending |
| 08 | Performance dashboards: personal + team (anonymity flag) | `phase-08-performance-reports.md` | pending |
| 09 | Activity log drawer (fetch on click) | `phase-09-activity-log.md` | pending |
| 10 | Rollout: migrate existing agents → role=3, seed toggles | `phase-10-rollout.md` | pending |

Target branch: continue on `feat/chathub-multi-tenant-pivot` → rename to `feat/three-role-rbac` before merge (or cherry-pick).

---

## Key Design Notes

- **Role model:** store `role` enum on `agents` table: `admin` | `manager` | `agent`. Drop/ignore `is_admin` bool.
- **Feature toggles:** table `permission_overrides(role, feature_key, enabled)` — seeded default `true` for role=agent, all keys. Role 2 mutates rows; Role 1 sees all.
- **Enforcement:** FastAPI dependency `require_permission("feature.key")` checks `role.permitted(key) AND override.enabled`.
- **Hidden-from-UI:** frontend sends `/api/me/capabilities` → returns dict `{feature_key: bool}`. UI hides buttons where false.
- **Audit:** every mutation to `permission_overrides` or `agents.enabled` writes `audit_logs` row.
- **No multi-tenant:** everything scoped to single org. No org_id/dept_id columns anywhere.

---

## Open items (non-blocking)
- Personal performance metrics exact set → decide in phase-08
- Should Role 2 see Role 2 teammates? → default No, Role 1 only (revisit if user asks)
