"""Tests for the static permission registry + capability predicate."""
from app.services.permissions import (
    FEATURE_KEYS,
    Role,
    capability_map,
    has_capability,
    normalize_role,
)


def test_admin_has_everything():
    assert has_capability(Role.ADMIN, "anything.random.key")
    assert has_capability(Role.ADMIN, "conversation.hard_delete")
    assert has_capability(Role.ADMIN, "bot.view_credentials")


def test_manager_grants():
    # Hard-coded grants
    assert has_capability(Role.MANAGER, "conversation.close")
    assert has_capability(Role.MANAGER, "permission.manage_role3")
    assert has_capability(Role.MANAGER, "agent.enable_disable.role3")
    assert has_capability(Role.MANAGER, "report.handle_inbox")
    # Denied for manager
    assert not has_capability(Role.MANAGER, "bot.view_credentials")
    assert not has_capability(Role.MANAGER, "channel.manage")
    assert not has_capability(Role.MANAGER, "agent.create")
    assert not has_capability(Role.MANAGER, "conversation.hard_delete")


def test_agent_defaults_on_without_overrides():
    # Without overrides, all togglable keys default True for agent
    assert has_capability(Role.AGENT, "conversation.close")
    assert has_capability(Role.AGENT, "visitor.add_label")
    assert has_capability(Role.AGENT, "report.submit")


def test_agent_respects_disabled_override():
    overrides = {"conversation.close": False}
    assert not has_capability(Role.AGENT, "conversation.close", overrides)
    # Other togglable keys default True since no override set
    assert has_capability(Role.AGENT, "visitor.add_label", overrides)


def test_agent_cannot_do_admin_things():
    assert not has_capability(Role.AGENT, "agent.create")
    assert not has_capability(Role.AGENT, "bot.view_credentials")
    assert not has_capability(Role.AGENT, "conversation.hard_delete")


def test_agent_always_on_keys():
    # Hard-coded role grants for agent — not togglable
    assert has_capability(Role.AGENT, "conversation.reply")
    assert has_capability(Role.AGENT, "report.personal")


def test_normalize_role_unknown_returns_agent():
    assert normalize_role(None) == Role.AGENT
    assert normalize_role("") == Role.AGENT
    assert normalize_role("superadmin") == Role.AGENT
    assert normalize_role("admin") == Role.ADMIN
    assert normalize_role("manager") == Role.MANAGER
    assert normalize_role("agent") == Role.AGENT


def test_capability_map_returns_dict_covering_keys():
    cmap = capability_map(Role.AGENT)
    # All togglable keys appear
    for key in FEATURE_KEYS.keys():
        assert key in cmap
    # Admin-only keys should be False for agent
    assert cmap["bot.view_credentials"] is False
    assert cmap["agent.create"] is False


def test_capability_map_admin_all_true():
    cmap = capability_map(Role.ADMIN)
    assert all(cmap.values())


# ---------------------------------------------------------------------------
# super_admin (Phase 02 — multi-tenant pivot)
# ---------------------------------------------------------------------------


def test_super_admin_has_everything():
    assert has_capability(Role.SUPER_ADMIN, "anything.random.key")
    assert has_capability(Role.SUPER_ADMIN, "conversation.hard_delete")
    assert has_capability(Role.SUPER_ADMIN, "bot.view_credentials")
    assert has_capability(Role.SUPER_ADMIN, "agent.create")


def test_super_admin_capability_map_all_true():
    cmap = capability_map(Role.SUPER_ADMIN)
    assert all(cmap.values())


def test_normalize_role_super_admin():
    assert normalize_role("super_admin") == Role.SUPER_ADMIN
    # legacy / unknown still falls back to agent for safety
    assert normalize_role("superadmin") == Role.AGENT
