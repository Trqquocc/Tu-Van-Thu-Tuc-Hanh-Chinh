# Phase 06 — Role 3 UX (Hide / Gate / Disabled states)

**Priority:** P1
**Status:** pending
**Depends on:** phase-03, phase-05

## Overview
Role 3 UI must reflect current capability map. Hide or disable buttons the agent lacks. Bot credentials, API keys, channel config entirely hidden from sidebar. Webhook URLs / Coze PAT masked everywhere.

## Files to Modify
- `frontend/src/hooks/use-capabilities.ts` — NEW: subscribe to `/api/me/capabilities`
- `frontend/src/components/common/capability-guard.tsx` — NEW: `<Can key="conversation.close">...</Can>`
- `frontend/src/components/layout/sidebar.tsx` — hide menu items per role + capability
- `frontend/src/pages/inbox/*` — guard Close / Spam / Reopen / bulk-delete buttons
- `frontend/src/pages/visitors/*` — guard Label, Note, view filters
- `frontend/src/pages/kb/*` — guard view

## Sidebar Visibility Matrix
| Menu | admin | manager | agent |
|---|---|---|---|
| Hộp thư | ✅ | ✅ | ✅ |
| Khách hàng | ✅ | ✅ | if `visitor.view_*` any=on |
| Kho tri thức | ✅ | ✅ | if `kb.view` |
| Báo cáo | ✅ | ✅ | ✅ (personal always; team if allowed) |
| Cài đặt → Kênh | ✅ | ❌ | ❌ |
| Cài đặt → Kết nối (Bot/Coze) | ✅ | ❌ | ❌ |
| Cài đặt → Thành viên | ✅ | ✅ (only R3 tab) | ❌ |
| Cài đặt → Phân quyền | ✅ | ✅ | ❌ |
| Cài đặt → Audit log | ✅ | ✅ (agent actions only) | ❌ |

## Component pattern
```tsx
const { has } = useCapabilities();
return (
  <>
    {has("conversation.close") && <CloseButton />}
    {has("conversation.mark_spam") && <SpamButton />}
  </>
);
```

## Credential masking
- Any bot ID / PAT / webhook verify token field in UI shown as `••••••••` for non-admin
- Backend response strips these fields for non-admin (server-side)

## Toggle propagation to active sessions
- WS broadcast `capabilities.updated` to affected role when override changes
- Frontend refetches `/api/me/capabilities` on receiving event
- Fallback: poll every 60s if WS unavailable

## Todo
- [ ] `use-capabilities` hook + React context
- [ ] `<Can>` guard component
- [ ] Audit sidebar + strip menu items
- [ ] Guard action buttons in inbox/visitors/kb
- [ ] Backend: strip bot credentials from non-admin responses
- [ ] WS event for capability updates

## Success Criteria
- Role 3 never sees Coze PAT / bot ID anywhere in UI (including network response)
- Toggling off `conversation.close` → Role 3's close button disappears within 5s
- Role 3 direct-URL visit to `/settings/channels` → redirect to inbox with toast "Không có quyền"

## Next
→ phase-07 reports feature
