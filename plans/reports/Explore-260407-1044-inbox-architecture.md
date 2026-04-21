# Inbox Architecture Exploration Report

## Executive Summary
The application uses a WebSocket-based real-time messaging system with React hooks for local state management. The sidebar contains the "Hộp thư đến" (Inbox) menu item, and conversation/message updates arrive via WebSocket with badge support for unread messages. Customer labeling is implemented through REST APIs with JSONB storage.

---

## 1. Sidebar Component ("Hộp thư đến" Menu Item)

**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/sidebar-navigation.tsx`

### Key Details:
- **Line 24:** Menu item defined in `WORK_ITEMS` array:
  ```tsx
  { label: 'Hộp thư đến', path: '/inbox', icon: MessageSquare }
  ```
- **Lines 36-54:** `NavItemLink` component renders each menu item with active state styling (purple background `#54517b` when active)
- **Lines 70-171:** Main `SidebarNavigation` component exports the complete sidebar with:
  - Brand section (lines 76-87)
  - WebSocket connection status indicator (lines 89-100) - shows green dot when connected
  - Navigation groups (lines 103-125)
  - Agent info and logout (lines 128-168)

### Badge/Notification Rendering:
**Current Status:** No badge displayed on the sidebar "Hộp thư đến" menu item itself. Badges are rendered in the conversation list, not the sidebar navigation.

**Badge Location:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-conversation-list.tsx`
- **Lines 159-163:** Unread count badge:
  ```tsx
  {conv.unread_count > 0 && (
    <span className="text-[10px] font-bold text-white bg-red-500 rounded-full px-1.5 py-0.5 min-w-[18px] text-center">
      {conv.unread_count}
    </span>
  )}
  ```
- Red background, white text, rounded pill shape
- Shows per-conversation, not aggregated in sidebar

---

## 2. Inbox Page and Message Delivery

**File:** `/home/dmin/Tu-van-TTHC/frontend/src/pages/inbox-page.tsx`

### Architecture Flow:

1. **Initial Load (Lines 42-53):**
   - GET `/conversations` - fetches all conversations
   - GET `/widget-config/channels` - fetches available channels
   - Conversations stored in local state: `conversations: Conversation[]`

2. **Real-Time Updates via WebSocket (Lines 56-85):**
   - Subscribes to `useWebSocket()` hook
   - Listens for three message types:
     - **`new_message`** (lines 59-68): Updates list with new content, increments `unread_count`
     - **`conversation_updated`** (lines 71-79): Patches status or assignment
     - **`new_conversation`** (lines 81-84): Prepends new conversation to list
   - State updated optimistically on client side (no polling)

3. **Filter Application (Lines 88-110):**
   - Supports filtering by: status tab, assignee, label, topic, channel
   - Uses `STATUS_TAB_MAP` to map UI tabs to backend conversation statuses

### WebSocket Hook
**File:** `/home/dmin/Tu-van-TTHC/frontend/src/hooks/use-websocket.ts`

- **Lines 32:** WebSocket URL pattern: `ws://[host]/ws/agent?token=[jwt_token]`
- **Lines 37-65:** Automatic reconnection with 3-second delays, max 10 attempts
- **Lines 43-50:** Message parsing and state update
- **Type:** `WsMessage` interface allows any message type with flexible payload

### Message Reception Method:
- **Transport:** WebSocket (bidirectional, persistent connection)
- **No polling** - real-time push from server
- **Backend broadcasts to all connected agents** via `manager.broadcast_to_agents()`

---

## 3. Customer/Conversation Tagging & Labeling System

### Models

**Visitor Labels Model:**
**File:** `/home/dmin/Tu-van-TTHC/backend/app/models/visitor.py` (lines 27)
```python
labels = Column(JSONB, default=[])  # Stored as JSON array
```

**Conversation Model:**
**File:** `/home/dmin/Tu-van-TTHC/backend/app/models/conversation.py` (line 22)
```python
visitor_labels: string[]  # Denormalized from visitor.labels
```

### Frontend UI

**Component:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-profile-labels.tsx`

- **Lines 5-13:** Preset labels: `['Sales', 'Support', 'Complaint', 'Positive Feedback', 'Marketing']`
- **Lines 31-52:** Add label via API: `POST /visitors/{visitorId}/labels` with `{label: string}`
- **Lines 54-62:** Remove label via API: `DELETE /visitors/{visitorId}/labels/{label}`
- **Lines 65-127:** UI with color-coded pills, add button, and preset suggestions

**Conversation Filtering:**
**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-filter-sidebar.tsx` (lines 29-35)
- Default labels shown in filter sidebar
- Single-select filter (lines 134, 101-104)
- Color-coded display (hex colors like `#3B82F6`, `#10B981`, etc.)

### API Endpoints

**File:** `/home/dmin/Tu-van-TTHC/backend/app/api/visitors.py`

| Endpoint | Method | Purpose | Lines |
|----------|--------|---------|-------|
| `/visitors/{visitor_id}` | GET | Fetch visitor profile with labels | 149-160 |
| `/visitors/{visitor_id}` | PATCH | Update visitor (type, notes, labels) | 163-182 |
| `/visitors/{visitor_id}/labels` | POST | Add a label | 185-206 |
| `/visitors/{visitor_id}/labels/{label}` | DELETE | Remove a label | 209-229 |

All endpoint responses include full `labels: string[]` array.

---

## 4. Backend: New Customer Conversation Creation

**File:** `/home/dmin/Tu-van-TTHC/backend/app/ws/chat.py` (WebSocket endpoint)

### Creation Flow:

1. **Visitor Connection (Lines 19-31):**
   - Client establishes WebSocket at `/ws/chat/{session_id}?channel_id=[optional]`
   - **Lines 29-30:** Call `get_or_create_visitor()` and `get_or_create_conversation()`
   - Returns `(Conversation, is_new: bool)` tuple

2. **Service Function (Lines 23-48):**
   **File:** `/home/dmin/Tu-van-TTHC/backend/app/services/conversation.py`
   - **Lines 23-48:** `get_or_create_conversation()` logic:
     - Queries for active conversation (status not in `["closed", "spam"]`)
     - If none exists, creates new `Conversation(visitor_id, status="bot", channel_id)`
     - Commits and returns `(conversation, is_new=True)`
   - **Lines 12-20:** `get_or_create_visitor()` creates visitor if needed

3. **Broadcast to Agents (Lines 36-65):**
   - Only if `is_new == True`:
     - Sends `type: "new_conversation"` WebSocket message to all connected agents
     - Includes full conversation object with `visitor_name`, `status: "bot"`, etc.
     - Unread count initialized to 0

4. **Message Flow (Lines 67-158):**
   - Client sends message payload: `{type: "message", content: "..."}`
   - **Lines 106-118:** Saves message to DB, broadcasts `type: "new_message"` to agents
   - **Lines 125-158:** If conversation status is "bot", streams response from Coze AI service

### Key Models

**Conversation Table:**
```python
class Conversation(Base):
    id: UUID (primary key)
    visitor_id: UUID (foreign key to Visitor)
    assigned_agent_id: UUID | None
    channel_id: UUID | None
    status: str = "bot"  # 'bot' | 'agent' | 'closed' | 'spam'
    topic: str | None
    updated_at: DateTime (auto-updated)
    closed_at: DateTime | None
```

**Initial Status:** Always `"bot"` (awaiting bot response)
**Transition:** To `"agent"` when agent sends first message (auto-assign)

---

## 5. State Management for Unread Messages

### Architecture: Local React State (NOT Redux/Zustand)

**Primary Location:** `/home/dmin/Tu-van-TTHC/frontend/src/pages/inbox-page.tsx`

**State Variables (Lines 34-39):**
```tsx
const [conversations, setConversations] = useState<Conversation[]>([]);
const [selectedId, setSelectedId] = useState<string | null>(null);
const [filters, setFilters] = useState<InboxFilters>(DEFAULT_FILTERS);
const [loadError, setLoadError] = useState<string | null>(null);
const [channels, setChannels] = useState<ChannelInfo[]>([]);
const [profileRefreshKey, setProfileRefreshKey] = useState(0);
```

**Unread Count Management (Lines 135-140):**
```tsx
function handleSelect(id: string) {
  setSelectedId(id);
  setConversations((prev) =>
    prev.map((c) => (c.id === id ? { ...c, unread_count: 0 } : c))
  );
}
```
- Zero out unread count when conversation selected
- Increment on new message (lines 65)

**WebSocket Update Handlers (Lines 59-68):**
- Increments `unread_count` on `new_message` event
- Updates `last_message` and `updated_at` timestamps
- Re-renders conversation list automatically

### State Shape (Type Definition)

**File:** `/home/dmin/Tu-van-TTHC/frontend/src/types/index.ts`
```tsx
export interface Conversation {
  id: string;
  visitor_id: string;
  assigned_agent_id: string | null;
  status: 'bot' | 'agent' | 'closed' | 'spam';
  created_at: string;
  updated_at: string;
  visitor_name: string | null;
  last_message: string | null;
  unread_count: number;  // <-- Key field
  visitor_labels: string[];
  channel_name: string | null;
}
```

### Why NOT Redux?

- **Complexity:** Single-page app with 1-2 major state objects (conversations, filters)
- **WebSocket Architecture:** Real-time updates don't benefit from Redux time-travel
- **Colocation:** State kept near where it's used (InboxPage component)
- **Trade-off:** Local state is simpler than Redux boilerplate for this use case

### No Persistence to Backend

- Unread counts are **transient**
- Lost on page refresh (recalculated from new API call)
- No database field for "agent_unread_count" - only frontend-tracked

---

## 6. Connection Flow Summary

```
┌─────────────────────────────────────────────────────────────────┐
│                     FRONTEND INBOX PAGE                          │
│  conversations: Conversation[] (contains unread_count)           │
│  selectedId: string | null                                       │
└────┬──────────────────────────────────────────────────────┬──────┘
     │                                                      │
     ├─ Initial Load                                       ├─ WebSocket
     │  GET /conversations                                 │  ws://host/ws/agent
     │  GET /widget-config/channels                        │
     │                                                      ├─ Listens for:
     └─ Sets conversations[]                               │  - new_message
                                                           │  - new_conversation
                                                           │  - conversation_updated
                                                           │
                                                           └─ Updates unread_count

┌─────────────────────────────────────────────────────────────────┐
│                    BACKEND (Node.js/FastAPI)                     │
│                                                                  │
│  /ws/chat/{session_id} ─ Visitor connection                      │
│  ├─ get_or_create_visitor()                                      │
│  ├─ get_or_create_conversation() ──► broadcasts                  │
│  │                                   "new_conversation"          │
│  │                                   to all agents               │
│  └─ On visitor message:                                          │
│     ├─ save_message()                                            │
│     ├─ broadcast "new_message"                                   │
│     └─ stream bot reply (Coze AI)                                │
│                                                                  │
│  /ws/agent ─ Agent connection                                    │
│  ├─ receive "message" payload                                    │
│  ├─ save_message()                                               │
│  ├─ broadcast "new_message" to all agents                        │
│  └─ send to visitor                                              │
│                                                                  │
│  /visitors/{id}/labels ─ CRUD labels                             │
│  ├─ POST to add                                                  │
│  ├─ DELETE to remove                                             │
│  └─ response: {labels: string[]}                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 7. Key Files Summary

| # | File | Purpose | Key Lines |
|---|------|---------|-----------|
| 1 | `frontend/src/components/sidebar-navigation.tsx` | Main sidebar with "Hộp thư đến" menu | 24, 36-54 |
| 2 | `frontend/src/pages/inbox-page.tsx` | Inbox page, conversation list state, filters | 34-39, 56-85, 135-140 |
| 3 | `frontend/src/components/inbox/inbox-conversation-list.tsx` | Renders conversation items with unread badges | 159-163 |
| 4 | `frontend/src/components/inbox/inbox-filter-sidebar.tsx` | Filter UI with label/topic selectors | 29-35, 170-177 |
| 5 | `frontend/src/components/inbox/inbox-profile-labels.tsx` | Add/remove customer labels | 31-52, 54-62 |
| 6 | `frontend/src/hooks/use-websocket.ts` | WebSocket connection management | 26-85, 32 |
| 7 | `backend/app/ws/chat.py` | Visitor WebSocket, conversation creation | 19-31, 36-65 |
| 8 | `backend/app/ws/agent.py` | Agent WebSocket, message receiving | 17-102 |
| 9 | `backend/app/services/conversation.py` | Core conversation CRUD logic | 23-48 |
| 10 | `backend/app/api/visitors.py` | Label API endpoints | 185-229 |
| 11 | `backend/app/models/visitor.py` | Visitor with labels JSONB column | 27 |
| 12 | `backend/app/models/conversation.py` | Conversation model | 1-27 |

---

## 8. Notes & Observations

1. **No Global State:** Redux is imported in `package.json` but not actively used - authentication uses Context API
2. **Unread Tracking:** Frontend-only; reset when conversation selected; lost on refresh
3. **Labels:** Flexible string array stored in Visitor.labels (JSONB), referenced in Conversation.visitor_labels
4. **Auto-Assignment:** When agent sends message to bot-mode conversation, status auto-changes to "agent" with agent_id set
5. **Live Visitor Tracking:** WebSocket connection manager (`manager.py`) tracks connected visitors for "live visitor" feature
6. **Coze AI Integration:** Bot responses streamed from external Coze service (lazy-initialized per connection)

---

## Recommendations for Enhancement

1. **Sidebar Badge:** Consider aggregating unread count globally and displaying on "Hộp thư đến" nav item
2. **Persistence:** Store `unread_count` in database if users expect counts to survive page refresh
3. **Optimistic Updates:** All updates already optimistic (good!) but consider adding loading states
4. **State Management:** Current approach scales well up to ~1000 conversations; if larger, consider React Query or Zustand
5. **Label Sync:** Consider WebSocket broadcast when labels updated so other agents see changes in real-time

