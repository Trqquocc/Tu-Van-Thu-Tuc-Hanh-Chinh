# Phase 01 — Backend model + migration

**Priority:** P1 · **Status:** pending · **Est:** 3h

## Goal
Introduce unified `connections` table (FB + Zalo) and link `channel_integrations` via `connection_id`. Dual-write compatible with old `facebook_apps` until Phase 05.

## Files to create
- `backend/app/models/connection.py` — `Connection` ORM model
- `backend/alembic/versions/add_connections_table.py` — create table + backfill
- `backend/alembic/versions/add_connection_id_to_channel_integrations.py` — new FK col

## Files to modify
- `backend/app/models/__init__.py` — export `Connection`
- `backend/app/models/channel_integration.py` — add `connection_id` FK (keep `facebook_app_id` temporarily)
- `backend/app/models/facebook_app.py` — mark deprecated in docstring

## Schema

```
connections
├── id          UUID PK
├── platform    VARCHAR(20) NOT NULL  -- 'facebook' | 'zalo'
├── name        VARCHAR(200) NOT NULL
├── app_id      VARCHAR(100) NOT NULL
├── app_secret_enc  TEXT NOT NULL
├── verify_token    VARCHAR(100) NULL  -- nullable (Zalo unused)
├── status      VARCHAR(20) DEFAULT 'active'
├── webhook_subscribed BOOLEAN DEFAULT false
├── meta        JSONB DEFAULT '{}'
├── created_at, updated_at
└── UNIQUE (platform, app_id)
```

## Migration logic
1. Create `connections` table.
2. Copy all `facebook_apps` rows → `connections` with `platform='facebook'` preserving `id` (so FKs stay valid).
3. Add `channel_integrations.connection_id UUID NULL` with FK `SET NULL`.
4. Backfill `connection_id = facebook_app_id` where not null.
5. For Zalo rows: decrypt `app_id_enc`+`app_secret_enc`, dedupe by (app_id, sha256(secret)), insert synthetic `connections` rows, backfill `connection_id`.
6. Index `(platform, app_id)` unique; `connection_id` btree.

## Risks
- Zalo migration requires `FERNET_KEY` present at alembic time. Mitigation: migration guarded with try/except; if key missing, skip Zalo portion and log warning (can re-run later via management script).
- ID preservation for FB: use raw SQL `INSERT ... SELECT` to avoid SQLAlchemy session collisions.

## Success
- `SELECT count(*) FROM connections WHERE platform='facebook'` equals `facebook_apps` count.
- All FB `channel_integrations` have `connection_id` set.
- All Zalo `channel_integrations` have `connection_id` set.

## Test
- Alembic upgrade + downgrade dry run on copy of prod.
- Unit test: model round-trip create/read.
