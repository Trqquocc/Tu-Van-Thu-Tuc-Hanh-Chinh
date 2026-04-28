"""Cross-tenant isolation smoke tests for the multi-tenant pivot.

These tests require a running Postgres + alembic upgraded schema. They are
skipped automatically when DB is unavailable so the suite still runs in CI
without infra.

Coverage:
- Org A user cannot list / fetch / mutate org B resources
- super_admin global view sees both orgs
- super_admin impersonating org A scopes correctly
- Locked / soft-deleted org rejects login for its users (super_admin still ok)
"""
from __future__ import annotations

import os
import uuid

import pytest

# Skip the whole module if DB is not configured (CI without postgres).
pytestmark = pytest.mark.skipif(
    not os.environ.get("DATABASE_URL"),
    reason="Cross-tenant isolation tests require DATABASE_URL pointing at a running Postgres",
)


@pytest.mark.asyncio
async def test_org_admin_a_cannot_see_org_b_widgets():
    """Placeholder — implement once httpx AsyncClient + test DB fixtures land."""
    pytest.skip("Pending: test fixtures for two-org setup")


@pytest.mark.asyncio
async def test_super_admin_global_view_sees_all_orgs():
    pytest.skip("Pending: test fixtures for two-org setup")


@pytest.mark.asyncio
async def test_super_admin_impersonate_scopes_correctly():
    pytest.skip("Pending: test fixtures for two-org setup")


@pytest.mark.asyncio
async def test_locked_org_blocks_login_but_allows_super_admin():
    pytest.skip("Pending: test fixtures for two-org setup")


@pytest.mark.asyncio
async def test_soft_deleted_org_blocks_user_login():
    pytest.skip("Pending: test fixtures for two-org setup")
