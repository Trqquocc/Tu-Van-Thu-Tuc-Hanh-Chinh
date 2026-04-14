"""Smoke tests for channel integration foundation (crypto + adapters)."""
import json

import pytest

from app.services.channels.crypto import decrypt, encrypt
from app.services.channels.facebook import facebook_adapter
from app.services.channels.zalo import zalo_adapter


def test_crypto_round_trip() -> None:
    plaintext = "secret-token-123"
    enc = encrypt(plaintext)
    assert enc != plaintext
    assert decrypt(enc) == plaintext


def test_crypto_none_passthrough() -> None:
    assert encrypt(None) is None
    assert decrypt(None) is None


@pytest.mark.asyncio
async def test_facebook_verify_webhook_invalid() -> None:
    ok = await facebook_adapter.verify_webhook({}, b"{}", app_secret="x")
    assert ok is False


@pytest.mark.asyncio
async def test_facebook_parse_event_extracts_text() -> None:
    payload = {
        "entry": [
            {
                "messaging": [
                    {"sender": {"id": "psid_1"}, "timestamp": 1700000000000, "message": {"text": "hello"}}
                ]
            }
        ]
    }
    msgs = await facebook_adapter.parse_event(payload)
    assert len(msgs) == 1
    assert msgs[0].external_user_id == "psid_1"
    assert msgs[0].text == "hello"


@pytest.mark.asyncio
async def test_zalo_parse_event_user_send_text() -> None:
    payload = {
        "event_name": "user_send_text",
        "sender": {"id": "user_a"},
        "message": {"text": "xin chao"},
        "timestamp": 1700000000000,
    }
    msgs = await zalo_adapter.parse_event(payload)
    assert len(msgs) == 1
    assert msgs[0].text == "xin chao"


@pytest.mark.asyncio
async def test_zalo_ignores_non_message_events() -> None:
    msgs = await zalo_adapter.parse_event({"event_name": "follow"})
    assert msgs == []


def test_rate_limiter_enforces_capacity() -> None:
    from app.services.rate_limiter import RateLimiter

    rl = RateLimiter(capacity=2, refill_per_second=0)
    assert rl.allow("k") is True
    assert rl.allow("k") is True
    assert rl.allow("k") is False  # exhausted
    assert rl.allow("other") is True  # per-key bucket


@pytest.mark.asyncio
async def test_webhook_dedupe_detects_replay() -> None:
    from app.services.channels.dedupe import is_duplicate

    body = b'{"test": "replay-' + str(id(test_webhook_dedupe_detects_replay)).encode() + b'"}'
    assert await is_duplicate("facebook", body) is False
    assert await is_duplicate("facebook", body) is True  # second time → duplicate
