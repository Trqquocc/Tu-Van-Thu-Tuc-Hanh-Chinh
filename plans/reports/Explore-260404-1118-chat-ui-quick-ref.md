# Chat UI Components - Quick Reference

## Directory Structure
```
/home/dmin/Tu-van-TTHC/frontend/src/
├── pages/
│   └── inbox-page.tsx                    ← Main layout (4-zone layout)
├── components/inbox/
│   ├── inbox-filter-sidebar.tsx          ← Filter panel (Zone 1)
│   ├── inbox-conversation-list.tsx       ← Conversation list (Zone 2)
│   ├── inbox-chat-area.tsx               ← Chat messages & actions (Zone 3)
│   ├── inbox-customer-profile.tsx        ← Customer info panel (Zone 4)
│   ├── inbox-chat-topic-button.tsx       ← Topic inline editor
│   ├── inbox-message-bubble.tsx          ← Message display
│   ├── inbox-message-input.tsx           ← Message textarea + modes
│   ├── use-inbox-chat-actions.ts         ← Action hooks
│   ├── inbox-profile-info-row.tsx        ← Editable info rows
│   ├── inbox-profile-labels.tsx          ← Label management
│   ├── inbox-profile-activities.tsx      ← Activity timeline
│   └── inbox-filter-add-item-form.tsx    ← Add item form
├── types/index.ts                        ← Conversation & Visitor types
└── layouts/app-shell.tsx                 ← Main app container
```

## Component Locations by Feature

### 1. Sidebar - Conversation List
- **File**: `inbox-conversation-list.tsx`
- **Location**: Zone 2 (center-left, 280px wide)
- **Key Features**:
  - Search & sort (newest/oldest)
  - Status badges: Bot, Mở, Đóng, Spam
  - Unread counters
  - Last message preview
  - Avatar with initials

### 2. Chat Detail Area
- **File**: `inbox-chat-area.tsx`
- **Location**: Zone 3 (center, flexible width)
- **Sections**:
  - Header with visitor name + agent indicator
  - Participants popup ("Người tham gia")
  - Topic button ("Thêm chủ đề" / "Đổi chủ đề")
  - Action buttons: Close, Spam, Accept, Return-to-bot
  - Message bubbles (visitor/bot/agent)
  - Message input area

### 3. Action Buttons (in Chat Header)
- **"Người tham gia"** (Participants) - Popup with agent picker
- **"Thêm/Đổi chủ đề"** (Topic) - Inline editor
- **"Đóng"** (Close) - Mark as closed
- **"Spam" / "Bỏ spam"** (Mark/Unmark spam)
- **"Nhận xử lý"** (Accept) - Assign to self
- **"Trả về bot"** (Return) - Return to bot handling

### 4. Customer Info Panel
- **File**: `inbox-customer-profile.tsx`
- **Location**: Zone 4 (right, 280px wide)
- **Collapsible Sections**:
  - Header (avatar, name, type badge)
  - Thông tin (Information) - Read-only
  - Nhãn khách hàng (Customer Labels) - Add/remove
  - Ghi chú nội bộ (Internal Notes) - Textarea
  - Hoạt động (Activities) - Timeline

### 5. Filter Sidebar
- **File**: `inbox-filter-sidebar.tsx`
- **Location**: Zone 1 (left, 200px wide)
- **Filter Sections**:
  - Quick buttons (All, Unassigned)
  - Người xử lý (Assignee) - Radio buttons
  - Kênh (Channels) - Toggles
  - Nhãn khách hàng (Labels) - Toggles
  - Chủ đề hội thoại (Topics) - Toggles
  - Status tabs (Mở, Đóng, Spam)

## Vietnamese Text Locations

| Text | Component File | Line(s) | Context |
|------|----------------|---------|---------|
| "Người tham gia" | inbox-chat-area.tsx | 144, 153 | Participants popup title |
| "Chủ đề" / "chủ đề" | inbox-chat-topic-button.tsx | 76, 79 | Topic button labels |
| "Đóng" | inbox-conversation-list.tsx | 37 | Closed status badge |
| "Spam" | inbox-conversation-list.tsx | 38 | Spam status badge |
| "Ghi chú nội bộ" | inbox-customer-profile.tsx | 143 | Internal notes section title |
| "Ghi chú nội bộ" | inbox-message-input.tsx | 56 | Internal notes mode tab |
| "Nhận xử lý" | inbox-chat-area.tsx | 259 | Accept handling button |
| "Phân công cho" | inbox-chat-area.tsx | 184 | Agent picker section label |
| "Trợ lý tự động" | inbox-chat-area.tsx | 165 | Bot assistant description |
| "Đang xử lý bởi" | inbox-chat-area.tsx | 132 | Agent assignment indicator |

## Data Flow

### Conversation Statuses
```
bot        → agent (assign)
agent      → bot (return)
any        → closed (close)
any        → spam (mark spam)
spam       → bot (unmark spam)
```

### State Hierarchy
```
InboxPage (parent)
├─ conversations[] (all fetched)
├─ selectedId (active conversation)
├─ filters (InboxFilters)
├─ WebSocket updates
│
├─> InboxFilterSidebar (read filters)
├─> InboxConversationList (read conversations, selected)
├─> InboxChatArea (read detail, actions)
│   ├─ useInboxChatActions hook (mutations)
│   ├─ InboxMessageInput
│   └─ InboxMessageBubble
└─> InboxCustomerProfile (read visitor)
```

## Key API Endpoints

### Conversations
```
GET    /conversations              → Get all conversations
GET    /conversations/{id}         → Get detail with messages
PATCH  /conversations/{id}/assign  → Assign agent
PATCH  /conversations/{id}/close   → Close conversation
PATCH  /conversations/{id}/return-to-bot
PATCH  /conversations/{id}/mark-spam
PATCH  /conversations/{id}/unmark-spam
PATCH  /conversations/{id}/topic   → Set topic
```

### Visitors
```
GET    /visitors/{id}              → Get visitor profile
PATCH  /visitors/{id}              → Update (notes)
POST   /visitors/{id}/labels       → Add label
DELETE /visitors/{id}/labels/{name} → Remove label
```

### Other
```
GET    /agents                     → Agent list
GET    /widget-config/channels     → Channel list
```

## WebSocket Message Types

| Type | Handled In | Effect |
|------|-----------|--------|
| `new_message` | inbox-page.tsx (54-84) | Update list: last_message, unread_count |
| `new_message` | inbox-chat-area.tsx (62-70) | Append to messages array |
| `conversation_updated` | inbox-page.tsx | Patch conversation properties |
| `conversation_updated` | inbox-chat-area.tsx | Patch detail properties |
| `new_conversation` | inbox-page.tsx | Prepend to list |

## Form/Input Components

### Message Input Modes
- **Trả lời** (Reply) - White bg, sends as agent message
- **Ghi chú nội bộ** (Internal Notes) - Yellow bg, visibility TBD

### Edit Fields
- **Topic**: Inline input in header, triggers on button click
- **Internal Notes**: Textarea in right panel, auto-saves on blur
- **Labels**: Add via modal form, remove via button

## Color References

| Element | Color | Tailwind |
|---------|-------|----------|
| Active tab | Blue | `bg-blue-600` |
| Status: Agent/Open | Green | `bg-green-100` |
| Status: Closed | Gray | `bg-gray-100` |
| Status: Spam | Red | `bg-red-100` |
| Internal notes bg | Yellow | `bg-yellow-50` |
| Sidebar bg | Dark slate | `bg-sidebar` |
| Panel bg | White | `bg-white` |

