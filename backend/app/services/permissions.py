"""Permission registry + helpers.

Single source of truth for:
  * Roles (admin / manager / agent)
  * Togglable feature keys for Role 3 (agent)
  * Hard-coded role capabilities
  * has_capability() predicate used by FastAPI dependencies and /api/me/capabilities

Frontend mirror lives at frontend/src/config/permissions.ts — keep in sync.
"""
from __future__ import annotations

from enum import Enum


class Role(str, Enum):
    # Toàn quyền hệ thống — bypass org scope, manage all organizations.
    SUPER_ADMIN = "super_admin"
    # Quản trị viên đơn vị — full power within own organization only.
    ADMIN = "admin"
    MANAGER = "manager"
    AGENT = "agent"


# ---------------------------------------------------------------------------
# Togglable feature keys — per-role overrides stored in permission_overrides
# Default state = True (enabled). Role 2 / Role 1 can flip them per Role 3.
# Any key added here must also be handled server-side (enforcement) and mirrored
# in frontend/src/config/permissions.ts for UI gating.
# ---------------------------------------------------------------------------
FEATURE_KEYS: dict[str, str] = {
    # Conversations
    "conversation.view_all": "Xem tất cả hội thoại (không chỉ được assign)",
    "conversation.close": "Đóng hội thoại",
    "conversation.mark_spam": "Đánh dấu spam",
    "conversation.reopen": "Mở lại hội thoại đã đóng",
    # Visitors
    "visitor.view_guest": "Xem khách vãng lai",
    "visitor.view_lead": "Xem khách tiềm năng",
    "visitor.view_customer": "Xem khách hàng",
    "visitor.add_label": "Dán nhãn",
    "visitor.add_note": "Ghi chú nội bộ",
    "visitor.view_history": "Xem hoạt động khách",
    # Knowledge base
    "kb.view": "Xem kho tri thức",
    # Reports
    "report.submit": "Gửi report lên Role 2",
    "report.view_team_performance": "Xem hiệu suất cả nhóm + cá nhân",
}
TOGGLABLE_KEYS: set[str] = set(FEATURE_KEYS.keys())

# Manager-controlled display config (stored under role='manager_config').
# Not a Role 3 capability — affects how team performance is rendered.
MANAGER_CONFIG_KEYS: dict[str, str] = {
    "report.team_performance_show_names": "Hiển thị tên nhân viên trong báo cáo hiệu suất nhóm",
}

# ---------------------------------------------------------------------------
# Hard-coded role grants — these are never togglable. "*" means everything.
# ---------------------------------------------------------------------------
ROLE_CAPABILITIES: dict[Role, set[str]] = {
    # super_admin = ADMIN superset; bypass is enforced in has_capability().
    Role.SUPER_ADMIN: {"*"},
    Role.ADMIN: {"*"},
    Role.MANAGER: {
        "conversation.reply",
        "conversation.view_all",
        "conversation.close",
        "conversation.mark_spam",
        "conversation.reopen",
        "visitor.view_guest",
        "visitor.view_lead",
        "visitor.view_customer",
        "visitor.add_label",
        "visitor.add_note",
        "visitor.view_history",
        "kb.view",
        "kb.edit",
        "report.view_team_performance",
        "report.personal",
        "report.handle_inbox",          # Role 2 sees report inbox from Role 3
        "agent.enable_disable.role3",
        "permission.manage_role3",
        "audit.view.role3",
    },
    Role.AGENT: {
        # Always-on for Role 3 — cannot be disabled via toggle
        "conversation.reply",
        "report.personal",
    },
}


def normalize_role(raw: str | None) -> Role:
    """Coerce legacy/unknown role strings. Unknown -> AGENT (safest)."""
    if not raw:
        return Role.AGENT
    try:
        return Role(raw)
    except ValueError:
        # Legacy values such as 'superadmin' fall through to agent for safety.
        return Role.AGENT


def has_capability(role: Role, key: str, overrides: dict[str, bool] | None = None) -> bool:
    """True if the role can perform `key` under current overrides.

    Admin = everything.
    Manager/Agent = hard-coded grants + (for agent) togglable keys respect overrides.
    """
    if role in (Role.SUPER_ADMIN, Role.ADMIN):
        return True

    granted = ROLE_CAPABILITIES.get(role, set())
    if "*" in granted or key in granted:
        return True

    # Only Role 3 (agent) reads toggle overrides; manager grants are hard-coded.
    if role == Role.AGENT and key in TOGGLABLE_KEYS:
        if overrides is None:
            return True  # default ON if no overrides supplied
        return bool(overrides.get(key, True))

    return False


def capability_map(role: Role, overrides: dict[str, bool] | None = None) -> dict[str, bool]:
    """Return {key: bool} over a useful set of keys — used by /api/me/capabilities.

    Includes both hard-coded and togglable keys so the frontend can guard uniformly.
    """
    keys: set[str] = set(FEATURE_KEYS.keys())
    keys.update(
        {
            "conversation.reply",
            "conversation.hard_delete",
            "visitor.hard_delete",
            "kb.edit",
            "report.personal",
            "report.handle_inbox",
            "agent.create",
            "agent.enable_disable.role2",
            "agent.enable_disable.role3",
            "agent.reset_password",
            "agent.delete",
            "permission.manage_role2",
            "permission.manage_role3",
            "channel.manage",
            "bot.view_credentials",
            "audit.view.role3",
            "audit.view.all",
        }
    )
    return {k: has_capability(role, k, overrides) for k in keys}
