"""Unit tests for token_scheduler refresh logic — mocks DB session.

We don't run a real Postgres query here because the production scheduler is
already validated by integration smoke against the live container. These unit
tests focus on the *decision logic*: how the loop reacts to adapter results.
"""
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.services.channels.base import TokenRefreshResult
from app.services.channels.crypto import decrypt
from app.services.channels.token_scheduler import refresh_expiring_tokens


class _FakeIntegration:
    def __init__(self, platform: str) -> None:
        self.id = f"{platform}-fake-id"
        self.platform = platform
        self.access_token_enc = None
        self.refresh_token_enc = None
        self.token_expires_at = None
        self.last_refreshed_at = None
        self.status = "active"
        self.app_id_enc = None
        self.app_secret_enc = None
        self.display_name = f"fake-{platform}"
        self.external_id = "x"


class _FakeSession:
    """Minimal async session double — returns one row from execute().scalars().all()."""

    def __init__(self, rows: list) -> None:
        self._rows = rows
        self.commit = AsyncMock()

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        pass

    async def execute(self, *_a, **_kw):
        result = MagicMock()
        result.scalars.return_value.all.return_value = self._rows
        return result


@pytest.mark.asyncio
async def test_scheduler_marks_needs_reauth_on_adapter_failure() -> None:
    integration = _FakeIntegration("zalo")

    async def fail(*_a, **_kw):
        raise RuntimeError("invalid token")

    fake_session = _FakeSession([integration])
    with patch("app.services.channels.token_scheduler.async_session", return_value=fake_session), \
         patch("app.services.channels.zalo.ZaloAdapter.refresh_token", new=fail), \
         patch("app.services.channels.token_scheduler.emit_token_alert", new=AsyncMock()):
        await refresh_expiring_tokens()

    assert integration.status == "needs_reauth"
    fake_session.commit.assert_awaited()


@pytest.mark.asyncio
async def test_scheduler_updates_token_on_success() -> None:
    integration = _FakeIntegration("facebook")
    new_expiry = datetime.now(timezone.utc) + timedelta(days=60)
    result = TokenRefreshResult(access_token="new_token", expires_at=new_expiry)

    async def ok(*_a, **_kw):
        return result

    fake_session = _FakeSession([integration])
    with patch("app.services.channels.token_scheduler.async_session", return_value=fake_session), \
         patch("app.services.channels.facebook.FacebookAdapter.refresh_token", new=ok):
        await refresh_expiring_tokens()

    assert integration.status == "active"
    assert decrypt(integration.access_token_enc) == "new_token"
    assert integration.token_expires_at == new_expiry
    assert integration.last_refreshed_at is not None
    fake_session.commit.assert_awaited()
