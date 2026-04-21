---
title: "Connections module refactor (FB + Zalo unified)"
description: "Rename Facebook Apps module to Connections, absorb all OAuth flows, add Zalo as first-class app entity."
status: pending
priority: P2
effort: ~14h
branch: master
tags: [backend, frontend, refactor, facebook, zalo, oauth]
created: 2026-04-08
---

## Goal

Merge the `Facebook Apps` module and the per-channel Facebook/Zalo connect UI on the Channels page into one `Connections` module that manages FB + Zalo platform apps and owns all OAuth/manual connect flows. Channels page becomes read-only for integration status.

## Key decision: unified `connections` table vs per-platform

**Chosen: unified `connections` table with `platform` column.**

Why:
- FB and Zalo share nearly identical fields (name, app_id, app_secret_enc, verify_token, status, webhook_subscribed, meta).
- Avoids a 2nd near-duplicate `zalo_apps` table plus a discriminator elsewhere.
- Single FK from `channel_integrations.connection_id` replaces `facebook_app_id` FK.
- KISS + DRY over YAGNI-violating parallel tables.

Tradeoff: platform-specific fields (e.g. Zalo has no `verify_token` concept today; FB has signature verify) stored as nullable columns + `meta` JSONB. Accepted.

## Phases

| # | File | Owner | Status | Est |
|---|------|-------|--------|-----|
| 01 | [phase-01-backend-model-and-migration.md](phase-01-backend-model-and-migration.md) | backend | pending | 3h |
| 02 | [phase-02-backend-api-unification.md](phase-02-backend-api-unification.md) | backend | pending | 3h |
| 03 | [phase-03-frontend-connections-module.md](phase-03-frontend-connections-module.md) | frontend | pending | 4h |
| 04 | [phase-04-remove-old-channels-connect-ui.md](phase-04-remove-old-channels-connect-ui.md) | frontend | pending | 2h |
| 05 | [phase-05-testing-and-migration.md](phase-05-testing-and-migration.md) | qa | pending | 2h |

Dependencies: 01 → 02 → 03 → 04 → 05. Phase 02 unblocks 03; 03 must land before 04 (otherwise channel users lose connect UI with no replacement).

## Breaking changes (summary)

- DB: `facebook_apps` renamed/migrated to `connections` with `platform` col. `channel_integrations.facebook_app_id` renamed to `connection_id` (FK to `connections.id`).
- API: `/api/facebook/apps/*` → `/api/connections/*` (old kept as 308 redirect for 1 release).
- OAuth start body: `facebook_app_id` → `connection_id` (old key still accepted, emits deprecation log).
- Frontend sidebar: "Facebook Apps" → "Connections"; route `/settings/facebook-apps` → `/settings/connections` (old path redirects).
- Channels page loses Connect/Disconnect buttons; disconnect moves to Connection detail.

## Data migration

- New `connections` table created and populated from existing `facebook_apps` rows with `platform='facebook'`.
- `channel_integrations.connection_id` backfilled from `facebook_app_id`.
- Existing zalo ChannelIntegration rows: synthesize one `connections` row per distinct (`app_id_enc`, `app_secret_enc`) tuple with `platform='zalo'`; link rows. Name auto-generated `"Zalo App (migrated)"`.
- Old columns dropped in a follow-up migration once code stops reading them (phase 05).

## Risks & mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Zalo migration produces duplicate apps (encrypted secrets non-deterministic) | High | Med | Migrate by decrypting then hashing (app_id + sha256(secret)) inside migration script |
| Webhook URL format change breaks FB/Zalo platform callbacks | Med | High | Keep webhook paths identical; only rename internal table. Webhook lookup key unchanged |
| Users in-flight with OAuth state row referencing old column | Low | Low | Run migration during low-traffic window; oauth_state TTL is 10min |
| Frontend route change 404s bookmarks | Med | Low | 308 redirect old path |
| Deleting Connection while pages still linked (FK) | Med | Med | Existing 409 check preserved |

## Rollback plan

- Each phase ships as a separate PR.
- DB migration is additive in Phase 01 (new table + copy + new FK col, old table/col still populated dual-write). Phase 05 drops old columns. Rollback before Phase 05 = revert code only, no data loss.
- After Phase 05, rollback requires restoring `facebook_apps` table from backup + code revert.

## Success criteria

- Channels page renders zero connect/oauth buttons; only status + "Manage in Connections" link.
- Connections list shows FB + Zalo rows side-by-side with platform badge.
- Connection detail shows distinct Webhook section + OAuth section + Connect action.
- Existing FB integrations still work (tokens refresh, webhooks receive).
- Existing Zalo integrations still work (webhooks receive, reply works).
- All old API routes either work via redirect or respond 410 with clear message.

## Unresolved questions

1. Should Zalo verify_token be synthesized (for UI parity) or left null since Zalo doesn't use GET verify? (Proposed: synthesize but mark "unused by Zalo" in UI.)
2. Do we want multi-tenancy isolation on Connections now, or keep it global like facebook_apps today? (Proposed: global, out of scope.)
3. Should the new route be `/connections` (top-level nav) or `/settings/connections` (under settings)? (Proposed: top-level `/connections`, promoted above Channels.)
