# Phase 02 — Permission Keys Registry

**Priority:** P0 (depended on by phase-03/05/06)
**Status:** pending

## Overview
Central registry of all feature keys. Single source of truth for backend checks + frontend capability map.

## Feature Keys (13 togglable + always-on)

### Togglable by Role 2 (stored in `permission_overrides`)
```python
FEATURE_KEYS = {
  # Conversations
  "conversation.view_all":         "Xem tất cả hội thoại (không chỉ được assign)",
  "conversation.close":            "Đóng hội thoại",
  "conversation.mark_spam":        "Đánh dấu spam",
  "conversation.reopen":           "Mở lại hội thoại đã đóng",

  # Visitors
  "visitor.view_guest":            "Xem khách vãng lai",
  "visitor.view_lead":             "Xem khách tiềm năng",
  "visitor.view_customer":         "Xem khách hàng",
  "visitor.add_label":             "Dán nhãn",
  "visitor.add_note":              "Ghi chú nội bộ",
  "visitor.view_history":          "Xem hoạt động khách",

  # Knowledge base
  "kb.view":                       "Xem kho tri thức",

  # Reports
  "report.submit":                 "Gửi report lên Role 2",
  "report.view_team_performance":  "Xem hiệu suất cả nhóm + cá nhân",
}
```

### Sub-toggle (affects report.view_team_performance display)
```python
"report.team_performance_show_names": True  # Role 2 only; default True (see names); False = anonymous rank
```
*Not a Role 3 capability — it's a display config. Stored in same `permission_overrides` table with role='manager_config'.*

### Hard-coded by role (NOT togglable)
| Capability | admin | manager | agent |
|---|---|---|---|
| `conversation.reply` | ✅ | ✅ | ✅ |
| `report.personal` | ✅ | ✅ | ✅ (always on) |
| `agent.create` | ✅ | ❌ | ❌ |
| `agent.enable_disable.role3` | ✅ | ✅ | ❌ |
| `agent.enable_disable.role2` | ✅ | ❌ | ❌ |
| `agent.reset_password` | ✅ | ❌ | ❌ |
| `agent.delete` | ✅ | ❌ | ❌ |
| `conversation.hard_delete` | ✅ | ❌ | ❌ |
| `visitor.hard_delete` | ✅ | ❌ | ❌ |
| `permission.manage_role3` | ✅ | ✅ | ❌ |
| `permission.manage_role2` | ✅ | ❌ | ❌ |
| `channel.manage` | ✅ | ❌ | ❌ |
| `bot.view_credentials` | ✅ | ❌ | ❌ |
| `audit.view` | ✅ | ✅ (limited to agent activity) | ❌ |

## Files to Create
- `backend/app/core/permissions.py` — NEW: `FEATURE_KEYS` dict, `ROLE_CAPABILITIES` matrix, helpers
- `frontend/src/config/permissions.ts` — NEW: mirror keys (for typed capability checks in UI)

## Helpers
```python
# backend/app/core/permissions.py
from enum import Enum

class Role(str, Enum):
    ADMIN = "admin"
    MANAGER = "manager"
    AGENT = "agent"

FEATURE_KEYS: dict[str, str] = { ... }
TOGGLABLE_KEYS: set[str] = set(FEATURE_KEYS.keys())

# Hard-coded role grants (not togglable)
ROLE_CAPABILITIES: dict[Role, set[str]] = {
    Role.ADMIN:   {"*"},  # everything
    Role.MANAGER: {"conversation.reply", "report.personal", "agent.enable_disable.role3",
                   "permission.manage_role3", "audit.view", ...},
    Role.AGENT:   {"conversation.reply", "report.personal"},  # toggles granted on top
}

def has_capability(role: Role, key: str, overrides: dict[str, bool]) -> bool:
    if role == Role.ADMIN:
        return True
    hard = ROLE_CAPABILITIES.get(role, set())
    if key in hard:
        return True
    if role == Role.AGENT and key in TOGGLABLE_KEYS:
        return overrides.get(key, True)  # default true if no override row
    return False
```

## Todo
- [ ] Write `permissions.py` with enum + keys + matrix
- [ ] Write `permissions.ts` mirror for frontend
- [ ] Add unit test: `has_capability` for each role × key combo

## Success Criteria
- Calling `has_capability(Role.AGENT, "conversation.close", {"conversation.close": False})` = False
- Calling `has_capability(Role.ADMIN, "anything", {})` = True
- Calling `has_capability(Role.MANAGER, "bot.view_credentials", {})` = False

## Next
→ phase-03 consumes these in FastAPI dependencies
