# Phase 01 — DB Schema

**Priority:** P0 (blocks everything else)
**Status:** pending

## Context Links
- Role matrix: `plan.md`
- Existing agents table: `backend/app/models/agent.py`
- Alembic migrations: `backend/alembic/versions/`

## Overview
Add role enum + permission overrides + audit log. Migrate existing `is_admin` → `role` enum.

## Schema Changes

### 1. `agents` table
- ADD `role` ENUM('admin', 'manager', 'agent') NOT NULL DEFAULT 'agent'
- ADD `enabled` BOOLEAN NOT NULL DEFAULT TRUE  (may already exist as `is_active` — reuse if so)
- KEEP `is_admin` for migration only; drop in phase-10 after data migration verified

### 2. `permission_overrides` table (NEW)
```sql
CREATE TABLE permission_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role VARCHAR(16) NOT NULL,              -- 'agent' (only Role 3 togglable for now)
  feature_key VARCHAR(64) NOT NULL,       -- e.g. 'conversation.close'
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES agents(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (role, feature_key)
);
CREATE INDEX ix_permission_overrides_role ON permission_overrides(role);
```

### 3. `audit_logs` table (NEW or extend existing)
```sql
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES agents(id) ON DELETE SET NULL,
  action VARCHAR(64) NOT NULL,            -- 'permission.toggle', 'agent.enable', 'agent.disable'
  target_type VARCHAR(32),                -- 'permission_override', 'agent'
  target_id UUID,
  old_value JSONB,
  new_value JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ix_audit_logs_actor ON audit_logs(actor_id);
CREATE INDEX ix_audit_logs_action ON audit_logs(action);
CREATE INDEX ix_audit_logs_created_at ON audit_logs(created_at DESC);
```

## Files to Modify
- `backend/app/models/agent.py` — add `role`, `enabled` columns
- `backend/app/models/permission_override.py` — NEW
- `backend/app/models/audit_log.py` — NEW
- `backend/app/models/__init__.py` — export new models
- `backend/alembic/versions/rbac_001_roles_and_overrides.py` — NEW migration (idempotent via inspector pattern — same as `team_001`)

## Implementation Steps
1. Create SQLAlchemy models with proper indexes and constraints
2. Write Alembic migration using `sa.inspect(bind)` idempotent pattern
3. Data migration step inside the same revision:
   ```python
   op.execute("UPDATE agents SET role='admin' WHERE is_admin=TRUE")
   op.execute("UPDATE agents SET role='agent' WHERE is_admin=FALSE OR is_admin IS NULL")
   ```
4. Seed `permission_overrides` with default `true` for each of the 13 feature keys (see phase-02)
5. Update `create_tables.py` if still used in dev bootstrap

## Todo
- [ ] Write models (3 files)
- [ ] Write migration with idempotent inspector pattern
- [ ] Seed 13 default overrides
- [ ] Verify on dev DB: migration runs clean from scratch AND on existing DB with data
- [ ] Export models in `__init__.py`

## Success Criteria
- `alembic upgrade head` passes on both empty and existing prod DB
- `SELECT role, COUNT(*) FROM agents GROUP BY role` shows expected distribution
- `SELECT COUNT(*) FROM permission_overrides WHERE role='agent'` = 13

## Risk
- Idempotency bug like `team_001` — migration skipping column add. **Mitigate:** use inspector checks per-column, not per-table. Test explicitly.

## Next
→ phase-02 defines the feature key constants that phase-03 enforces
