# Phase 10 — Rollout

**Priority:** P0 (final step)
**Status:** pending

## Overview
Migrate existing accounts, seed overrides, rename branch, push to production.

## Steps

### 1. Data migration (part of phase-01 alembic, verified here)
```sql
-- Existing admin flag → admin role
UPDATE agents SET role='admin' WHERE is_admin=TRUE;
UPDATE agents SET role='agent' WHERE role IS NULL AND (is_admin=FALSE OR is_admin IS NULL);
-- No existing 'manager' role users → manually promote after deploy
```

### 2. Seed permission_overrides
Insert 13 rows for `role='agent'` with `enabled=TRUE` (default on). Plus 1 row `role='manager_config', feature_key='report.team_performance_show_names', enabled=TRUE`.

### 3. Rename/restructure branch
- Current branch: `feat/chathub-multi-tenant-pivot`
- Rename to `feat/three-role-rbac` OR cherry-pick RBAC commits into fresh branch
- Delete obsolete plan: `plans/260421-1525-chathub-multi-tenant-pivot/` (or mark archived)

### 4. Promote first Role 2
Admin logs in, goes to Cài đặt → Thành viên, creates manager account (temp password shown once).

### 5. Production deploy checklist
- [ ] `.dockerignore` still in place (don't regress)
- [ ] Backup prod DB before migration
- [ ] `docker compose -f docker-compose.prod.yml up --build -d`
- [ ] Verify `alembic_version` = new revision head
- [ ] Spot-check `/api/me/capabilities` for each role
- [ ] Smoke test: disable a toggle → Role 3 UI updates

### 6. Doc updates
- [ ] Update `docs/system-architecture.md` with role model
- [ ] Update `docs/project-changelog.md` with this release
- [ ] Update `docs/development-roadmap.md` status

### 7. Cleanup
- [ ] Drop `is_admin` column in a later migration (after ≥ 1 week stable)
- [ ] Remove old permission check helpers if any

## Risk
- Migration skips adding columns like `team_001` did. **Mitigate:** run on throwaway clone first, verify columns exist via `\d agents`.
- Role 2 can't be created before first Role 2 exists → **Role 1 bootstrap is fine because admin creates them.**
- In-flight sessions with stale capability cache → WS refetch + 60s poll fallback handles it.

## Success Criteria
- All existing admin accounts = `role=admin`
- All existing non-admin = `role=agent`
- No 500 errors in Sentry for 24h post-deploy
- Toggling works end-to-end in prod

## Docs impact: major
Need updates to system-architecture, changelog, roadmap, and (new) `docs/rbac.md` explaining role capabilities.
