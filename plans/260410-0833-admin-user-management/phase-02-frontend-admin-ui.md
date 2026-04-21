# Phase 2: Frontend Invite Modal Fix + Admin Actions

## Context

- [Invite modal](../../frontend/src/components/agents/agents-invite-modal.tsx) — fake handleSend with setTimeout, needs real API call
- [Members tab](../../frontend/src/components/settings/settings-members-tab.tsx) — read-only table, needs admin action buttons
- [Auth context](../../frontend/src/contexts/auth-context.tsx) — provides `currentAgent` with `role` field
- Phase 1 endpoints available: POST create, PATCH role, PATCH toggle-active, DELETE, PATCH reset-password

## Overview

- **Priority:** P1
- **Status:** Pending
- **Depends on:** Phase 1
- **Description:** Wire invite modal to real POST endpoint. Add admin action controls to members table row.

## Data Flow

```
useAuth().currentAgent.role === "admin"
  -> show action column in members table
  -> each row: role dropdown, active toggle, delete btn, reset password btn

Invite modal:
  entries[] -> POST /api/agents (one per entry, sequential)
    -> success: close modal, parent re-fetches list
    -> error: show inline error per entry (email exists, etc.)

Members tab admin actions:
  role change   -> PATCH /api/agents/{id}/role     -> re-fetch list
  toggle active -> PATCH /api/agents/{id}/toggle-active -> re-fetch list
  delete        -> DELETE /api/agents/{id}         -> re-fetch list (with confirm dialog)
  reset password-> PATCH /api/agents/{id}/reset-password -> toast/alert
```

## Files

### Modify
- `frontend/src/components/agents/agents-invite-modal.tsx` — wire to real API
- `frontend/src/components/settings/settings-members-tab.tsx` — add admin actions column

### Create
- `frontend/src/components/settings/settings-member-actions.tsx` — admin action buttons per row (keeps members tab under 200 lines)

## Implementation Steps

### Step 1: Fix `agents-invite-modal.tsx`

Replace fake `handleSend()`:

```typescript
async function handleSend() {
  const valid = entries.every((e) => e.email.trim().includes('@'));
  if (!valid) return;
  setSending(true);
  try {
    for (const entry of entries) {
      await apiClient.post('/agents', {
        email: entry.email.trim(),
        password: entry.password,  // ADD password field to InviteEntry
        full_name: entry.fullName, // ADD fullName field
        role: entry.role,
      });
    }
    setSent(true);
    setTimeout(onClose, 800);
  } catch (err: any) {
    setError(err.response?.data?.detail || 'Có lỗi xảy ra');
  } finally {
    setSending(false);
  }
}
```

Changes to modal form:
- Add `password` input field per entry (required, min 8 chars)
- Add `fullName` input field per entry (required)
- Add error display state
- Update `InviteEntry` interface: add `password`, `fullName`
- Update `onClose` prop to `onClose: (created?: boolean) => void` so parent can re-fetch

### Step 2: Create `settings-member-actions.tsx`

Extracted component for action buttons per member row. Receives:
- `member: Member` — the agent row data
- `currentAgentId: string` — to prevent self-actions
- `onRefresh: () => void` — callback to re-fetch list

Renders (admin only):
- **Role dropdown** — select admin/agent, calls PATCH role on change
- **Active toggle** — switch/button, calls PATCH toggle-active
- **Reset password** — button, opens small inline form or prompt for new password, calls PATCH reset-password
- **Delete** — button with confirm dialog, calls DELETE

All actions show loading state and call `onRefresh()` on success.

### Step 3: Update `settings-members-tab.tsx`

- Import `useAuth` to get `currentAgent`
- If admin: add "Thao tac" (Actions) column header
- If admin: render `<SettingsMemberActions>` in each row
- Pass `fetchAgents` as refresh callback
- Extract fetch function from useEffect so it can be called on demand
- Update `onClose` handler for invite modal to re-fetch on success
- Add `is_active` to Member interface (already returned by backend)

## Guard Rails

| Edge Case | Handler |
|-----------|---------|
| Admin deletes self | Backend rejects (403), show error toast |
| Non-admin sees actions | Actions column hidden via `currentAgent.role !== "admin"` |
| Create with existing email | Backend returns 409, show error in modal |
| Empty password on create | Frontend validates min 8 chars before submit |
| Confirm before delete | Window.confirm() or custom dialog |
| Network error | Try-catch with error message display |

## Todo List

- [ ] 2.1 Fix invite modal: add password + fullName fields, wire to POST /api/agents
- [ ] 2.2 Create `settings-member-actions.tsx` with role/active/delete/reset-password controls
- [ ] 2.3 Update members tab: add actions column for admins, refresh on changes
- [ ] 2.4 Verify compile — `npm run build` or dev server check

## Success Criteria

- Invite modal creates real agents in DB
- Admin sees action buttons on each member row (except self for destructive actions)
- Non-admin sees no action buttons
- All actions reflect immediately in table after re-fetch
- Vietnamese text throughout

## Security

- Admin-only actions gated both client-side (hide UI) and server-side (require_admin)
- Password field in invite modal uses `type="password"`
- No password data displayed in members table
