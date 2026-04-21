# Phase 4 — Inbox Team Filter + Chat Header Assign

**Status:** pending
**Depends on:** Phase 2 (API), Phase 3 (Teams CRUD so filter dropdown has data)

## Files to modify

- `frontend/src/components/inbox/inbox-filter-sidebar.tsx` — add `team: string | null` to `InboxFilters`, render team selector (reusing CollapsibleSection)
- `frontend/src/pages/inbox-page.tsx` — pass team filter, fetch teams list, filter logic in `filteredConversations`
- `frontend/src/components/inbox/inbox-chat-area.tsx` (or wherever assign button lives) — add "Chuyển nhóm" button next to existing "Nhận xử lý"
- `frontend/src/components/inbox/inbox-conversation-list-item.tsx` — small team badge in row
- `frontend/src/types.ts` — add `assigned_team_id: string | null` and `assigned_team_name: string | null` to `Conversation`

## Filter behavior

- Dropdown "Nhóm" in filter sidebar — options: `Tất cả` | `Chưa gán` | `<team name>` (multi-select optional, single-select for MVP)
- Client-side filter on already-loaded conversations (since backend already scopes, no need to re-fetch)

## Assign UI

- Chat header: button "Chuyển nhóm" → popover list all teams → click team → PATCH `/conversations/{id}/assign-team`
- On success: local state update + WS will broadcast to new team members

## Backend addition

- `Conversation` API response needs `assigned_team_id` + `assigned_team_name` (join AgentTeam in serializer)
- Already covered in Phase 2, confirm.

## Todo

- [ ] Extend types (Conversation, InboxFilters)
- [ ] Add team filter UI in sidebar
- [ ] Filter logic in inbox-page
- [ ] Chat header "Chuyển nhóm" button + popover
- [ ] Team badge on list row
- [ ] Handle WS `conversation_team_changed` event (or reuse `conversation_updated`)

## Success criteria

- Agent sees only own-team + unassigned conversations
- Admin can re-assign conversation to different team → previous team members lose access in real-time
- Team filter narrows visible list
