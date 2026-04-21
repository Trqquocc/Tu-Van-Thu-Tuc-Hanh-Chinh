# Phase 03: Inbox Page Redesign (4-Zone Layout)

## Context Links
- [plan.md](./plan.md)
- [Phase 02](./phase-02-app-shell-sidebar.md)
- [DashboardPage.tsx](/home/dmin/Tu-van-TTHC/frontend/src/pages/DashboardPage.tsx) — source of existing logic
- [ConversationList.tsx](/home/dmin/Tu-van-TTHC/frontend/src/components/ConversationList.tsx)
- [ConversationDetail.tsx](/home/dmin/Tu-van-TTHC/frontend/src/components/ConversationDetail.tsx)

## Overview
- **Priority:** P1
- **Status:** Pending
- **Effort:** 6h
- **Blocked by:** Phase 2

Migrate DashboardPage into a Chative-style 4-zone inbox layout. This is the core page — most agent time is spent here.

## Key Insights
- Current DashboardPage has sidebar filters + conversation list + detail — needs to become 4 zones
- Existing components (ConversationList, ConversationDetail, MessageBubble, MessageInput) contain working logic — refactor, don't rewrite
- WebSocket hook works well — keep as-is, consume in InboxPage
- Backend already provides all needed APIs: GET /conversations, GET /conversations/:id, PATCH assign/return/close, WS /ws/agent

## Requirements

### Functional
- **Zone 1 — Filter sidebar** (~200px): Status filters (All/Mine/Unassigned/Bot/Closed), search box, tag filters
- **Zone 2 — Conversation list** (~280px): Sorted by last activity, unread badges, status indicators, visitor name, last message preview
- **Zone 3 — Chat area** (flex): Message thread, action bar (assign/return/close), message input
- **Zone 4 — Customer profile panel** (~280px): Visitor info, conversation history, notes, collapsible

### Non-functional
- Smooth real-time message updates (existing WebSocket)
- Conversation list updates without full reload
- Messages auto-scroll to bottom

## Architecture

### 4-Zone Layout
```
┌──────────┬───────────────┬─────────────────────────┬──────────────┐
│ Filter   │ Conversations │     Chat Area           │ Customer     │
│ Sidebar  │ List          │                         │ Profile      │
│          │               │  [Action Bar]           │              │
│ Status   │ [Search]      │  ┌─────────────────┐    │ Name         │
│ filters  │ ┌───────────┐ │  │ Messages...     │    │ Email        │
│          │ │ Conv 1    │ │  │                 │    │ Phone        │
│ Tags     │ │ Conv 2  * │ │  │                 │    │ ─────────    │
│          │ │ Conv 3    │ │  │                 │    │ History      │
│ Search   │ └───────────┘ │  └─────────────────┘    │ Notes        │
│          │               │  [Message Input]        │              │
└──────────┴───────────────┴─────────────────────────┴──────────────┘
  200px        280px              flex 1                 280px
```

### Data Flow
```
InboxPage
  ├── useWebSocket() — real-time events
  ├── conversations state (fetched from API)
  ├── selectedId state
  │
  ├── InboxFilterSidebar
  │     ├── reads: filter state, conversation counts
  │     └── writes: setFilter, setSearchQuery
  │
  ├── InboxConversationList (refactored from ConversationList)
  │     ├── reads: filtered conversations, selectedId
  │     └── writes: setSelectedId
  │
  ├── InboxChatArea (refactored from ConversationDetail)
  │     ├── reads: selectedId, currentAgent, WS messages
  │     └── writes: sendWsMessage, conversation actions
  │
  └── InboxCustomerPanel
        ├── reads: selected conversation's visitor info
        └── writes: notes (mock for now)
```

## Related Code Files

### Files to Create
- `src/pages/inbox-page.tsx` — replaces placeholder, orchestrates 4 zones (~120 lines)
- `src/components/inbox/inbox-filter-sidebar.tsx` — Zone 1 (~100 lines)
- `src/components/inbox/inbox-conversation-list.tsx` — Zone 2, refactored from ConversationList (~130 lines)
- `src/components/inbox/inbox-chat-area.tsx` — Zone 3, refactored from ConversationDetail (~150 lines)
- `src/components/inbox/inbox-chat-header.tsx` — Action bar within Zone 3 (~80 lines)
- `src/components/inbox/inbox-customer-panel.tsx` — Zone 4 (~120 lines)
- `src/components/inbox/inbox-message-bubble.tsx` — Tailwind version of MessageBubble (~60 lines)
- `src/components/inbox/inbox-message-input.tsx` — Tailwind version of MessageInput (~70 lines)

### Files to Keep (still used by other features or as reference)
- `src/hooks/use-websocket.ts` — used as-is
- `src/types/index.ts` — extend with visitor detail types
- `src/api/api-client.ts` — used as-is

### Files to Delete (after migration complete)
- `src/pages/DashboardPage.tsx` — replaced by inbox-page.tsx
- `src/components/ConversationList.tsx` — replaced by inbox-conversation-list.tsx
- `src/components/ConversationDetail.tsx` — replaced by inbox-chat-area.tsx
- `src/components/MessageBubble.tsx` — replaced by inbox-message-bubble.tsx
- `src/components/MessageInput.tsx` — replaced by inbox-message-input.tsx

## Implementation Steps

1. **Extend types** in `src/types/index.ts`
   - Add `VisitorDetail` type: `{ id, session_id, name, email?, phone?, metadata, conversations_count, first_seen, last_seen }`
   - Add `InboxFilter` type: `{ status, search, assignedToMe }`

2. **Create `src/components/inbox/inbox-filter-sidebar.tsx`**
   - Filter buttons: All, Mine, Unassigned, Bot, Closed
   - Search input with debounce
   - Count badges per filter
   - Tailwind dark theme to match sidebar aesthetic

3. **Create `src/components/inbox/inbox-conversation-list.tsx`**
   - Port logic from existing ConversationList.tsx
   - Add search filtering (by visitor name / last message)
   - Add "Mine" filter (assigned_agent_id matches current agent)
   - Add "Unassigned" filter (status === 'bot')
   - Tailwind styling

4. **Create `src/components/inbox/inbox-message-bubble.tsx`**
   - Port from MessageBubble.tsx with Tailwind classes
   - Visitor messages right-aligned (blue), bot/agent left-aligned

5. **Create `src/components/inbox/inbox-message-input.tsx`**
   - Port from MessageInput.tsx with Tailwind classes
   - Enter to send, Shift+Enter for newline

6. **Create `src/components/inbox/inbox-chat-header.tsx`**
   - Visitor name + status badge
   - Action buttons: Assign, Return to Bot, Close
   - Port action logic from ConversationDetail.tsx

7. **Create `src/components/inbox/inbox-chat-area.tsx`**
   - Compose: chat header + message list + message input
   - Port WebSocket message handling from ConversationDetail.tsx
   - Auto-scroll on new messages
   - Empty state when no conversation selected

8. **Create `src/components/inbox/inbox-customer-panel.tsx`**
   - Show visitor name, session info
   - Conversation metadata (created_at, status history)
   - Notes section (local state / mock for now)
   - Collapsible sections

9. **Create `src/pages/inbox-page.tsx`**
   - 4-zone flex layout
   - State management: conversations, selectedId, filter
   - WebSocket hook integration
   - Wire all 4 zone components

10. **Delete old files** — DashboardPage.tsx, ConversationList.tsx, ConversationDetail.tsx, MessageBubble.tsx, MessageInput.tsx

11. **Run typecheck + verify**

## Todo List

- [ ] Extend types/index.ts with VisitorDetail, InboxFilter
- [ ] Create inbox-filter-sidebar.tsx
- [ ] Create inbox-conversation-list.tsx
- [ ] Create inbox-message-bubble.tsx
- [ ] Create inbox-message-input.tsx
- [ ] Create inbox-chat-header.tsx
- [ ] Create inbox-chat-area.tsx
- [ ] Create inbox-customer-panel.tsx
- [ ] Create inbox-page.tsx (orchestrator)
- [ ] Delete old DashboardPage + old components
- [ ] Verify real-time WebSocket updates work
- [ ] Verify conversation actions (assign/return/close)
- [ ] Run typecheck — zero errors

## Success Criteria
- 4-zone layout renders correctly at 1440px+ width
- Conversation list filters work (All/Mine/Unassigned/Bot/Closed)
- Search filters conversations by name/message
- Selecting conversation loads messages in chat area
- Real-time messages appear via WebSocket
- Agent can assign, return to bot, close conversations
- Customer panel shows visitor info for selected conversation
- All existing DashboardPage functionality preserved

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Regression in real-time messaging | Medium | High | Port WS logic carefully; test with running backend |
| Layout breaks on narrow screens | Medium | Medium | Set min-width on container; mobile not in scope |
| State management complexity with 4 zones | Low | Medium | Single state in InboxPage, pass down via props |

## Security Considerations
- Conversation actions still use JWT-authenticated API calls
- No new endpoints needed — all existing

## Next Steps
- After this phase, the Inbox is fully functional
- Customer panel visitor data will be enriched when CRM (Phase 4) adds backend
