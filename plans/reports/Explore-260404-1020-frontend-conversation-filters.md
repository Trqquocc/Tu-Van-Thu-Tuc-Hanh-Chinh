# Frontend Conversation Filter & Customer Labels Codebase Exploration

**Date:** 2026-04-04  
**Location:** `/home/dmin/Tu-van-TTHC/frontend/src`

## Overview
Explored the frontend codebase to map conversation list filtering, customer labels/tags, and state management. Found a well-structured modular architecture with clear separation of concerns.

---

## 1. Conversation List & Filter Components

### A. Main Inbox Page (Page Container)
**File:** `/home/dmin/Tu-van-TTHC/frontend/src/pages/inbox-page.tsx`

- **Key Features:**
  - Orchestrates 4 main zones: filter sidebar, conversation list, chat area, customer profile
  - Manages conversation list state with WebSocket real-time updates
  - Implements filter logic with `InboxFilters` interface
  - Fetches conversations and channels on mount
  - Handles WebSocket messages for `new_message`, `conversation_updated`, `new_conversation`

- **Filter Architecture:**
  - Default filters: `statusTab: 'open'`, `assignee: 'all'`, `labels: []`, `topics: []`, `channels: []`
  - Maps UI tabs (open/closed/spam) to conversation statuses
  - Applies filters via `.filter()` on conversations array
  - Status tab to status mapping defined in `STATUS_TAB_MAP`

### B. Filter Sidebar Component
**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-filter-sidebar.tsx`

**Exports:**
- `InboxFilters` interface - State shape
- `StatusTab` type - 'open' | 'closed' | 'spam'
- `AssigneeFilter` type - 'all' | 'unassigned' | 'me'
- `ChannelInfo` interface - `{ id: string; channel_name: string }`

**Features:**
- **Status Tabs (Bottom):** Open, Closed, Spam buttons with border-top active state
- **Assignee Filter:** Radio buttons for All, Unassigned, Me
- **Channels Filter:** Collapsible section with dynamically loaded channels from API
- **Customer Labels:** 
  - Collapsible section with DEFAULT_LABELS array (Sales, Support, Complaint, Positive Feedback, Marketing)
  - Add new label via AddItemForm
  - Toggle labels with colored indicators
- **Conversation Topics:**
  - Collapsible section with DEFAULT_TOPICS array (Vietnamese government services: Đăng ký khai sinh, Cấp phép xây dựng, etc.)
  - Add new topic via AddItemForm
  - Each item has configurable color from 8-color preset palette

**Collapsible Sections:** Uses custom CollapsibleSection component with chevron icons (open/close state)

**Quick Filter Buttons:** "Tất cả" (All) and "Chưa phân công" (Unassigned) at top with count badges

### C. Conversation List Component
**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-conversation-list.tsx`

**Features:**
- Renders list of conversations with search + sort
- Search filters by visitor name or last message content
- Sort by newest/oldest based on `updated_at`
- Shows visitor name, last message preview, timestamp (formatted relative time)
- Status badge (Bot/Mở/Đóng) with color coding
- Unread count badge (red circle)
- Avatar with initials and color cycling
- Selection state with blue highlight and left border

**Props:**
```typescript
interface Props {
  conversations: Conversation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}
```

### D. Add Item Form
**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-filter-add-item-form.tsx`

**Exports:**
- `ColoredItem` interface - `{ name: string; color: string }`
- `PRESET_COLORS` constant - Array of 8 hex colors

**Features:**
- Inline form for adding labels/topics
- Text input for name
- Color swatch grid (8 preset colors)
- Color selection with visual feedback (border + scale)
- Add/Cancel buttons
- Auto-focus on mount

---

## 2. Customer Labels/Tags Management

### A. Profile Labels Component
**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-profile-labels.tsx`

**Features:**
- Display list of labels with remove button (X icon)
- Add new label via inline input (on demand)
- **API Integration:**
  - POST `/visitors/{visitorId}/labels` - Add label
  - DELETE `/visitors/{visitorId}/labels/{label}` - Remove label
- Color rotation from `LABEL_COLORS` array (5 color classes)
- Error handling with user feedback
- onChange callback to sync parent state

**Props:**
```typescript
interface Props {
  visitorId: string;
  labels: string[];
  onChange: (labels: string[]) => void;
}
```

### B. Customer Profile Panel
**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-customer-profile.tsx`

**Features:**
- Displays visitor profile with avatar, name, type badge
- Sections (collapsible):
  - **Thông tin** - Type, Phone, Email, Country, City (read-only)
  - **Nhãn khách hàng** - Uses InboxProfileLabels component
  - **Ghi chú nội bộ** - Textarea with onBlur save to API
  - **Hoạt động** - Message history via InboxProfileActivities

**API Integration:**
- GET `/visitors/{visitorId}` - Fetch visitor profile
- GET `/conversations/{conversationId}` - Fetch messages for activities
- PATCH `/visitors/{visitorId}` - Update notes field

**Visitor Types:** guest, lead, customer with different color badges

---

## 3. Type Definitions

**File:** `/home/dmin/Tu-van-TTHC/frontend/src/types/index.ts`

```typescript
// Key interfaces:
interface Conversation {
  id: string;
  visitor_id: string;
  assigned_agent_id: string | null;
  assigned_agent_name: string | null;
  status: 'bot' | 'agent' | 'closed';
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  visitor_name: string | null;
  last_message: string | null;
  unread_count: number;
  topic: string | null;  // <-- Topic/Label from conversation perspective
}

interface Visitor {
  id: string;
  session_id: string;
  name: string | null;
  type: VisitorType;
  phone: string | null;
  email: string | null;
  country: string | null;
  city: string | null;
  timezone: string | null;
  gender: string | null;
  birthday: string | null;
  labels: string[];  // <-- Customer labels array
  notes: string | null;
  avatar_url: string | null;
  created_at: string;
}

interface ConversationDetail extends Conversation {
  messages: Message[];
}
```

---

## 4. State Management & Hooks

### A. WebSocket Hook
**File:** `/home/dmin/Tu-van-TTHC/frontend/src/hooks/use-websocket.ts`

**Returns:**
```typescript
interface UseWebSocketResult {
  lastMessage: WsMessage | null;
  sendMessage: (msg: WsMessage) => void;
  isConnected: boolean;
}
```

**Features:**
- Auto-connect on mount with token from localStorage
- Reconnect logic with exponential backoff (max 10 attempts)
- Message parsing and state update
- Handles: `new_message`, `conversation_updated`, `new_conversation`
- Clean disconnect on unmount

### B. Chat Actions Hook
**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/use-inbox-chat-actions.ts`

**Handles:**
- `handleAssign()` - PATCH `/conversations/{id}/assign`
- `handleClose()` - PATCH `/conversations/{id}/close`
- `handleReturnToBot()` - PATCH `/conversations/{id}/return-to-bot`

**Returns:** Action handlers + shared loading/error state

### C. Auth Context
**File:** `/home/dmin/Tu-van-TTHC/frontend/src/contexts/auth-context.tsx`

- Provides `currentAgent: Agent | null`
- Manages JWT token in localStorage
- Used for assignee filtering ("me" filter uses `currentAgent?.id`)

---

## 5. API Client

**File:** `/home/dmin/Tu-van-TTHC/frontend/src/api/api-client.ts`

- Axios instance with baseURL `/api`
- Auto-attaches JWT Bearer token to all requests
- 401 redirect to login on auth failure
- Request/response logging

---

## 6. Key Component Relationships

```
InboxPage (Container)
├── InboxFilterSidebar
│   ├── StatusTab buttons (open/closed/spam)
│   ├── Assignee Filter (radio)
│   ├── Channels (dynamic list)
│   ├── Customer Labels (add/remove)
│   └── Topics (add/remove)
│       └── AddItemForm (reusable)
├── InboxConversationList
│   ├── Search (by name/message)
│   └── Sort (newest/oldest)
├── InboxChatArea
│   ├── InboxMessageBubble
│   ├── InboxMessageInput
│   ├── InboxChatTopicButton
│   └── useInboxChatActions
└── InboxCustomerProfile
    ├── CollapsibleSection (reusable)
    ├── EditableInfoRow (reusable)
    ├── InboxProfileLabels
    │   └── API: POST/DELETE /visitors/{id}/labels
    └── InboxProfileActivities
```

---

## 7. Filter Flow

1. **User Action** → Click filter in InboxFilterSidebar
2. **State Update** → setFilters() updates `filters` state in InboxPage
3. **Filter Application** → filteredConversations computed via `.filter()` logic
4. **Status Tab Map** → Converts UI tab to conversation statuses: `{ open: ['bot', 'agent'], closed: ['closed'], spam: [] }`
5. **Assignee Logic:**
   - `'all'` → No filter
   - `'unassigned'` → `assigned_agent_id === null`
   - `'me'` → `assigned_agent_id === currentAgent?.id`
6. **List Re-render** → InboxConversationList receives filtered array

**Note:** Labels and Topics filters are defined but NOT applied in the current filter logic (lines 87-97 in inbox-page.tsx). Only status and assignee are currently active.

---

## 8. Default Data

### Labels (Filter Sidebar)
```typescript
DEFAULT_LABELS: ColoredItem[] = [
  { name: 'Sales', color: '#3B82F6' },
  { name: 'Support', color: '#10B981' },
  { name: 'Complaint', color: '#EF4444' },
  { name: 'Positive Feedback', color: '#F59E0B' },
  { name: 'Marketing', color: '#8B5CF6' },
]
```

### Topics (Government Services)
```typescript
DEFAULT_TOPICS: ColoredItem[] = [
  { name: 'Đăng ký khai sinh', color: '#06B6D4' },
  { name: 'Cấp phép xây dựng', color: '#F97316' },
  { name: 'Đăng ký kinh doanh', color: '#8B5CF6' },
  { name: 'Thủ tục đất đai', color: '#22C55E' },
  { name: 'Cấp đổi CCCD', color: '#EF4444' },
  { name: 'Hộ tịch & Hộ khẩu', color: '#3B82F6' },
]
```

### Color Presets (Add Item Form)
```typescript
PRESET_COLORS = [
  '#F59E0B', '#3B82F6', '#10B981', '#8B5CF6',
  '#EC4899', '#EF4444', '#06B6D4', '#F97316',
]
```

---

## 9. File Organization

```
/frontend/src/
├── pages/
│   └── inbox-page.tsx                   (Main container, orchestrates filters)
├── components/
│   └── inbox/
│       ├── inbox-filter-sidebar.tsx     (Filter UI + state handlers)
│       ├── inbox-conversation-list.tsx  (List rendering + search/sort)
│       ├── inbox-filter-add-item-form.tsx (Reusable add form)
│       ├── inbox-chat-area.tsx          (Chat & topic management)
│       ├── inbox-customer-profile.tsx   (Visitor profile panel)
│       ├── inbox-profile-labels.tsx     (Customer labels management)
│       ├── inbox-profile-info-row.tsx   (Editable info + collapsible)
│       ├── inbox-profile-activities.tsx
│       ├── inbox-message-bubble.tsx
│       ├── inbox-message-input.tsx
│       ├── inbox-chat-topic-button.tsx
│       └── use-inbox-chat-actions.ts    (Custom hook for chat actions)
├── hooks/
│   └── use-websocket.ts                 (WebSocket management)
├── contexts/
│   └── auth-context.tsx                 (Auth state & agent info)
├── types/
│   └── index.ts                         (All TypeScript interfaces)
└── api/
    └── api-client.ts                    (Axios instance)
```

---

## 10. Key Observations & Gaps

### Strengths:
1. ✅ Clean component composition with reusable patterns
2. ✅ Clear filter interface with TypeScript types
3. ✅ Real-time updates via WebSocket
4. ✅ Inline API calls with error handling
5. ✅ Customer labels are backend-persisted (POST/DELETE endpoints)
6. ✅ Conversation topics stored in conversation.topic field

### Potential Issues:
1. ⚠️ **Filter not fully applied:** Labels/Topics filters defined but NOT applied in line 87-97 (inbox-page.tsx). Only status+assignee active.
2. ⚠️ **No persistence of filter sidebar labels/topics:** DEFAULT_LABELS/TOPICS are hardcoded, not fetched from API. Adding items via UI doesn't persist backend.
3. ⚠️ **No conflict handling:** If labels are added in sidebar filter form, they're only stored in local state, not synced to backend or customer profiles.
4. ⚠️ **Topic assignment:** Topics can be set per conversation but unclear if they sync with conversation.topic field automatically.
5. ⚠️ **Color assignment:** When adding labels/topics, color is selected but not persisted to backend.

---

## 11. API Endpoints Referenced

From code analysis:
- GET `/conversations` - Fetch conversation list
- GET `/conversations/{id}` - Fetch conversation detail with messages
- GET `/visitors/{id}` - Fetch visitor profile
- POST `/visitors/{id}/labels` - Add label to visitor
- DELETE `/visitors/{id}/labels/{label}` - Remove label from visitor
- PATCH `/visitors/{id}` - Update visitor (notes)
- GET `/widget-config/channels` - Fetch available channels
- PATCH `/conversations/{id}/assign` - Assign conversation to current agent
- PATCH `/conversations/{id}/close` - Close conversation
- PATCH `/conversations/{id}/return-to-bot` - Return to bot handling
- GET `/auth/me` - Get current agent profile
- POST `/auth/login` - Login

---

## Summary

The codebase has a well-structured inbox module with:
- **Modular components:** Sidebar filters, conversation list, chat area, customer profile are cleanly separated
- **TypeScript types:** Clear interfaces for Conversation, Visitor, ConversationDetail
- **Filter architecture:** Status, assignee, channels fully implemented; labels/topics defined but not filtering yet
- **Customer labels:** Fully backend-integrated with POST/DELETE endpoints
- **State management:** Minimal hooks pattern with WebSocket real-time sync
- **Reusable patterns:** AddItemForm, CollapsibleSection, EditableInfoRow extracted

Ready for feature expansion on label/topic filtering or persistence.
