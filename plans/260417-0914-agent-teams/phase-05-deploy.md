# Phase 5 — Deploy + Sanity Test

**Status:** pending
**Depends on:** Phase 1–4

## Steps

1. **Local**
   - Run `ast.parse` on all modified .py files
   - `cd frontend && npx tsc --noEmit`
   - `git add` specific files (avoid dist/env)
   - `git commit -m "feat(teams): agent teams with scoped conversation visibility"`
   - `git push origin main`

2. **Server (on 178.104.135.236)**
   - `cd /opt/chathub && git pull origin main`
   - `docker compose -f docker-compose.prod.yml up -d --build`
   - `docker compose -f docker-compose.prod.yml exec -T backend alembic upgrade head`
   - `docker compose -f docker-compose.prod.yml ps` — verify all up

3. **Smoke test (browser)**
   - Login admin → open `/teams` → create team "Hỗ trợ Web", add 1 agent
   - Create team "Hỗ trợ OA Zalo", add another agent
   - Open an unassigned conversation → "Chuyển nhóm" → chọn "Hỗ trợ Web"
   - Login 2nd agent (not in team) → Inbox should NOT show that conv
   - Agent in team → Inbox shows it
   - Admin stays → sees everything

4. **Rollback plan**
   - Alembic downgrade: `alembic downgrade -1`
   - Revert commit + redeploy

## Todo

- [ ] Local syntax/type checks pass
- [ ] Push to git
- [ ] Server pull + build + migrate
- [ ] Smoke test (5 scenarios above)
- [ ] Fix any issue found

## Success criteria

- App reachable at https://chathub.hasontech.vn
- Teams CRUD works
- Scoped visibility works for non-admin
- No regression on existing inbox / customer / widget flows
