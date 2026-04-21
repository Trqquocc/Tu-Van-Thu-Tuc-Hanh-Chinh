# Frontend Chat/Conversation UI Structure Analysis

## Date: 2026-04-04
## Project: Tư vấn TTHC

## Executive Summary

The frontend implements a comprehensive inbox/chat system with a 4-zone layout: Filter Sidebar → Conversation List → Chat Area → Customer Profile. The architecture uses React hooks and a centralized state management approach, with real-time WebSocket updates.

---

## 1. SIDEBAR COMPONENT (Conversation List)

**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-conversation-list.tsx`

### Purpose
Displays filtered list of conversations with visitor names, last messages, status badges, and unread counts.

### Key Features
- Search functionality (lines 85-92)
- Sort order toggle: "Mới nhất" / "Cũ nhất" (newest/oldest) (lines 94-101)
- Status badges with Vietnamese labels (lines 34-39):
  - `bot`: "Bot" (blue)
  - `agent`: "Mở" (green) - Open/Agent handling
  - `closed`: "Đóng" (gray) - Closed
  - `spam`: "Spam" (red)
- Unread message counter (lines 159-163)
- Avatar with initials (lines 130-134)
- Relative time display: "Vừa xong", "X phút trước", "X giờ trước", "X ngày trước" (lines 14-23)

### Component Props
```typescript
interface Props {
  conversations: Conversation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  title?: string; // Dynamic title based on active filter
}
```

### Dimensions
- Width: `w-[280px]` (280px)
- Responsive to parent height
- Flex column layout with scrollable content area

---

## 2. CHAT/CONVERSATION DETAIL COMPONENT (Main Chat Area)

**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-chat-area.tsx`

### Purpose
Core conversation display with messages, topic setting, participant management, and action buttons.

### Architecture
- Fetches conversation detail on selection (lines 45-54)
- Handles WebSocket messages for real-time updates (lines 59-79)
- Auto-scrolls to latest message (lines 82-84)
- State management for topic, note mode, participants visibility (lines 26-32)

### Key Sections

#### A. Header (lines 125-273)
Contains:
- **Visitor name & assigned agent indicator** (lines 127-135)
  - Shows "Đang xử lý bởi: [Agent Name]" when assigned
- **Action buttons** (lines 138-272):
  - Participants avatar button (lines 141-210)
  - Topic button (inline editor) (lines 212-220)
  - Close button: "Đóng" (lines 222-231)
  - Spam/Unmark spam buttons (lines 233-251)
  - "Nhận xử lý" (Accept handling) button for bot status (lines 253-261)
  - "Trả về bot" (Return to bot) button (lines 263-271)

#### B. Participants Popup (lines 150-209)
**Title:** "Người tham gia" (Participants)

Shows:
- Bot AI: "Trợ lý tự động" (Automatic assistant)
- Current assigned agent: "Đang xử lý" (Handling)
- Agent picker section: "Phân công cho" (Assign to)
- Lists active agents available for assignment

#### C. Messages Area (lines 283-289)
- Displays message bubbles (component: `InboxMessageBubble`)
- Shows "Chưa có tin nhắn nào" (No messages yet) when empty
- Auto-scroll reference at bottom

#### D. Info Bar & Input (lines 292-309)
- Info bar for conversations handled by another agent (lines 293-296)
- Message input component (conditional on assignment status)

### Conversation Detail Type
```typescript
interface ConversationDetail extends Conversation {
  messages: Message[];
}

interface Conversation {
  id: string;
  visitor_id: string;
  assigned_agent_id: string | null;
  assigned_agent_name: string | null;
  status: 'bot' | 'agent' | 'closed' | 'spam';
  topic: string | null;
  visitor_labels: string[];
  // ... timestamps and metadata
}
```

---

## 3. TOPIC BUTTON COMPONENT

**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-chat-topic-button.tsx`

### Purpose
Inline editor for setting/changing conversation topic (chủ đề).

### Features
- Badge display of current topic (lines 67-70)
- Click to edit inline input (lines 49-61)
- Submit on Enter or blur (lines 54-57)
- API endpoint: `PATCH /conversations/{id}/topic` (line 37)
- Button labels:
  - "Thêm chủ đề" (Add topic) when no topic set
  - "Đổi chủ đề" (Change topic) when topic exists
  - "Nhập chủ đề..." placeholder

### State
- `open`: Whether editor is active
- `draft`: Current input value
- `saving`: API call in progress
- `error`: Error message display

---

## 4. MESSAGE BUBBLE COMPONENT

**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-message-bubble.tsx`

### Message Types
- `sender_type: 'visitor'`: Visitor message (left, white bubble with border)
- `sender_type: 'agent'`: Agent message (right, blue bubble)
- `sender_type: 'bot'`: Bot message (left, light blue with AI icon)

### Display Format
```
[Sender Type] · [Time (HH:mm)]
[Message content bubble]
```

Examples:
- "Nhân viên · 14:30"
- "Bot · 13:45"
- "Khách · 12:20"

---

## 5. MESSAGE INPUT COMPONENT

**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-message-input.tsx`

### Purpose
Textarea-based message input with mode toggle and attachment options.

### Mode Toggle Tabs
- "Trả lời" (Reply) - White background
- "Ghi chú nội bộ" (Internal Notes) - Yellow background (#FEF3C7)

### Text Area
- Placeholder: "Nhập tin nhắn..." (Input message...) when enabled
- Disabled placeholder: "Nhận xử lý để gửi tin nhắn" (Accept handling to send message)
- Enter to send (without Shift)
- Shift+Enter for new line

### Action Buttons (lines 79-101)
- Bookmark icon
- Attach file: "Đính kèm tệp" (Attach file)
- Attach image: "Đính kèm ảnh" (Attach image)
- Emoji picker: "Emoji"
- Send button: "Gửi" (disabled when no text or can't send)

---

## 6. CUSTOMER INFO PANEL

**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-customer-profile.tsx`

### Purpose
Right-side panel showing visitor profile, labels, notes, and activity history.

### Dimensions
- Width: `w-[280px]` (280px)
- Scrollable, flex column layout

### Collapsible Sections

#### A. Header (lines 86-109)
- Avatar with initials or uploaded image
- Visitor name
- Visitor type badge: "Guest", "Lead", "Customer"
- More options menu (placeholder)

#### B. Thông tin (Information) Section (lines 118-124)
Read-only fields with icons:
- Tag: Type
- Phone: "Điện thoại"
- Email: "Email"
- Globe: Country "Quốc gia"
- MapPin: City "Thành phố"

#### C. Nhãn khách hàng (Customer Labels) Section (lines 127-140)
- Displays assigned labels
- Add/remove label functionality (component: `InboxProfileLabels`)

#### D. Ghi chú nội bộ (Internal Notes) Section (lines 143-154)
- Textarea for internal notes (line 145-152)
- Auto-saves on blur: `PATCH /visitors/{id}` (line 76)
- Placeholder: "Thêm ghi chú về khách hàng này..." (Add notes about this customer...)

#### E. Hoạt động (Activities) Section (lines 157-159)
- Displays last 10 messages (reversed chronological)
- Activity descriptions in Vietnamese (component: `InboxProfileActivities`)

### Visitor Type Colors
- "Guest": Gray
- "Lead": Yellow
- "Customer": Green

---

## 7. FILTER SIDEBAR

**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-filter-sidebar.tsx`

### Purpose
Left-side filter panel for narrowing conversation list.

### Dimensions
- Width: `w-[200px]` (200px)
- Background: Light gray (`bg-[#F8FAFC]`)

### Filter Sections

#### A. Quick Buttons (lines 139-153)
- "Tất cả" (All) - with count badge
- "Chưa phân công" (Unassigned) - with count badge

#### B. Người xử lý (Handler/Assignee) Section (lines 156-172)
Radio button options:
- "Tất cả" (All)
- "Chưa phân công" (Unassigned)
- "Của tôi" (Mine)

#### C. Kênh (Channels) Section (lines 175-195)
- Collapsible section
- Lists available channels with green dot indicator
- Single-select toggle

#### D. Nhãn khách hàng (Customer Labels) Section (lines 198-217)
- Collapsible section
- Pre-populated with: "Sales", "Support", "Complaint", "Positive Feedback", "Marketing"
- Add new label button (line 214): "Thêm nhãn"
- Single-select toggle

#### E. Chủ đề hội thoại (Conversation Topics) Section (lines 220-239)
**DEFAULT_TOPICS:**
- "Đăng ký khai sinh" - Birth registration
- "Cấp phép xây dựng" - Construction permit
- "Đăng ký kinh doanh" - Business registration
- "Thủ tục đất đai" - Land procedure
- "Cấp đổi CCCD" - ID card replacement
- "Hộ tịch & Hộ khẩu" - Civil records & household registration

Features:
- Add new topic button (line 236): "Thêm chủ đề"
- Single-select toggle

#### F. Status Tabs (lines 244-262)
Bottom tabs with counts:
- "Mở" (Open) - Blue tab when active
- "Đóng" (Closed)
- "Spam"

### Filter State Interface
```typescript
export interface InboxFilters {
  statusTab: StatusTab; // 'open' | 'closed' | 'spam'
  assignee: AssigneeFilter; // 'all' | 'unassigned' | 'me'
  label: string | null;
  topic: string | null;
  channel: string | null;
}
```

---

## 8. MAIN LAYOUT (Inbox Page)

**File:** `/home/dmin/Tu-van-TTHC/frontend/src/pages/inbox-page.tsx`

### Four-Zone Layout (lines 153-196)
```
┌─────────────────────────────────────────────────┐
│ AppShell (SidebarNavigation) │ InboxPage         │
├──────┬──────────────┬──────────────┬────────────┤
│Zone1 │   Zone2      │    Zone3     │   Zone4    │
│Filter│Conversation │  Chat Area   │  Customer  │
│Side  │    List      │              │  Profile   │
│bar   │              │              │            │
│      │              │              │            │
└──────┴──────────────┴──────────────┴────────────┘
```

### Component Composition
1. **InboxFilterSidebar** (left)
2. **InboxConversationList** (center-left)
3. **InboxChatArea** (center-right)
4. **InboxCustomerProfile** (right)

### State Management
- `conversations`: Full list (filtered and rendered)
- `selectedId`: Currently selected conversation ID
- `filters`: Active filter state (statusTab, assignee, label, topic, channel)
- WebSocket integration for real-time updates

### Filter Logic (lines 87-109)
Conversations are filtered by:
1. Status tab (open/closed/spam mapping)
2. Assignee (all/unassigned/me)
3. Topic (exact match)
4. Label (exact match)
5. Channel (exact match)

### Status Mapping (lines 24-28)
```typescript
const STATUS_TAB_MAP = {
  open: ['bot', 'agent'],   // Bot handling OR Agent handling
  closed: ['closed'],        // Closed conversations
  spam: ['spam'],            // Spam marked conversations
};
```

---

## 9. CHAT ACTIONS HOOK

**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/use-inbox-chat-actions.ts`

### Purpose
Encapsulates conversation state-changing actions with shared loading/error state.

### Actions Implemented

#### A. handleAssign(targetAgentId?, targetAgentName?)
- Endpoint: `PATCH /conversations/{id}/assign`
- Body: `{ agent_id: targetAgentId }` (optional)
- Sets status to `'agent'`
- Updates `assigned_agent_id` and `assigned_agent_name`
- Error: "Không thể phân công. Vui lòng thử lại."

#### B. handleClose()
- Endpoint: `PATCH /conversations/{id}/close`
- Sets status to `'closed'`
- Sets `closed_at` timestamp
- Error: "Không thể đóng hội thoại. Vui lòng thử lại."

#### C. handleReturnToBot()
- Endpoint: `PATCH /conversations/{id}/return-to-bot`
- Sets status back to `'bot'`
- Clears `assigned_agent_id` and `assigned_agent_name`
- Error: "Không thể trả về bot. Vui lòng thử lại."

#### D. handleMarkSpam()
- Endpoint: `PATCH /conversations/{id}/mark-spam`
- Sets status to `'spam'`
- Clears agent assignment
- Error: "Không thể đánh dấu spam. Vui lòng thử lại."

#### E. handleUnmarkSpam()
- Endpoint: `PATCH /conversations/{id}/unmark-spam`
- Sets status back to `'bot'`
- Error: "Không thể bỏ đánh dấu spam. Vui lòng thử lại."

---

## 10. PROFILE HELPER COMPONENTS

### A. EditableInfoRow
**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-profile-info-row.tsx`

- Show/hide toggle with localStorage persistence (key: `profile_vis_{fieldKey}`)
- Click to inline edit (when not read-only)
- Save on Enter or blur
- Hidden state shows "(ẩn)" suffix

### B. CollapsibleSection
**File:** Same file

- Title with chevron indicator
- `defaultOpen` prop controls initial state
- Arrow character toggling: "▾" / "▸"

### C. InboxProfileLabels
**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-profile-labels.tsx`

- Displays labels as colored badges
- Remove button on each label: `DELETE /visitors/{id}/labels/{name}`
- Add new label: `POST /visitors/{id}/labels` with `{ label: name }`
- Preset suggestions: "Sales", "Support", "Complaint", "Positive Feedback", "Marketing"
- 5 color rotation for labels

### D. InboxProfileActivities
**File:** `/home/dmin/Tu-van-TTHC/frontend/src/components/inbox/inbox-profile-activities.tsx`

Activity type descriptions:
- `visitor`: "Gửi tin nhắn: {preview}"
- `bot`: "Bot trả lời: {preview}"
- `agent`: "Nhân viên tiếp nhận: {preview}"

Shows last 10 messages in reverse chronological order.

---

## 11. VIETNAMESE TEXT MAPPINGS

### Vietnamese Keywords Found

| Vietnamese | English | Context |
|-----------|---------|---------|
| "người tham gia" | Participants | Chat header popup |
| "chủ đề" | Topic | Chat action button & filter |
| "đóng" | Close | Chat action button & status tab |
| "spam" | Spam | Chat action button & status |
| "ghi chú nội bộ" | Internal notes | Customer profile section & input mode |
| "nhận xử lý" | Accept handling | Chat action button for bot status |
| "Hội thoại" | Conversation/Chat | Default list title |
| "Trả về bot" | Return to bot | Chat action button |
| "Bỏ spam" | Unmark spam | Chat action button |
| "Đang xử lý bởi" | Being handled by | Agent assignment indicator |
| "Trợ lý tự động" | Automatic assistant | Bot participant description |
| "Phân công cho" | Assign to | Agent picker section |
| "Nhãn khách hàng" | Customer labels | Profile section |
| "Hoạt động" | Activities | Profile section |

---

## 12. KEY API ENDPOINTS

### Conversation Operations
- `GET /conversations` - Fetch conversation list
- `GET /conversations/{id}` - Fetch conversation detail with messages
- `PATCH /conversations/{id}/assign` - Assign to agent
- `PATCH /conversations/{id}/close` - Close conversation
- `PATCH /conversations/{id}/return-to-bot` - Return to bot handling
- `PATCH /conversations/{id}/mark-spam` - Mark as spam
- `PATCH /conversations/{id}/unmark-spam` - Unmark spam
- `PATCH /conversations/{id}/topic` - Set/update topic

### Visitor Operations
- `GET /visitors/{id}` - Fetch visitor profile
- `PATCH /visitors/{id}` - Update visitor (notes)
- `POST /visitors/{id}/labels` - Add label
- `DELETE /visitors/{id}/labels/{name}` - Remove label

### Other
- `GET /widget-config/channels` - Fetch channel list
- `GET /agents` - Fetch available agents list

---

## 13. WEBSOCKET MESSAGE TYPES

### Inbox Page Handling (inbox-page.tsx lines 54-84)

1. **new_message**
   - Updates last_message and unread_count in list
   - Updates timestamp

2. **conversation_updated**
   - Applies partial updates to conversation object
   - Can update: status, assigned_agent_id

3. **new_conversation**
   - Prepends new conversation to list

### Chat Area Handling (inbox-chat-area.tsx lines 59-79)

1. **new_message**
   - Appends message to conversation detail
   - Updates last_message
   - Deduplicates by message ID

2. **conversation_updated**
   - Merges partial updates into detail object

---

## 14. FILE STRUCTURE SUMMARY

```
frontend/src/
├── pages/
│   └── inbox-page.tsx                    # Main layout orchestrator
├── components/
│   └── inbox/
│       ├── inbox-filter-sidebar.tsx      # Left filter panel
│       ├── inbox-conversation-list.tsx   # Conversation list
│       ├── inbox-chat-area.tsx           # Main chat component
│       ├── inbox-customer-profile.tsx    # Right profile panel
│       ├── inbox-chat-topic-button.tsx   # Topic editor
│       ├── inbox-message-bubble.tsx      # Message display
│       ├── inbox-message-input.tsx       # Message input area
│       ├── use-inbox-chat-actions.ts     # Action handlers hook
│       ├── inbox-profile-info-row.tsx    # Info row component
│       ├── inbox-profile-labels.tsx      # Labels component
│       ├── inbox-profile-activities.tsx  # Activities list
│       └── inbox-filter-add-item-form.tsx # Form for new items
├── types/index.ts                        # TypeScript interfaces
└── layouts/app-shell.tsx                 # Main app layout
```

---

## 15. UI/UX OBSERVATIONS

### Color Scheme
- Primary blue: `#3B82F6` / `bg-blue-600`
- Success green: `#10B981` / `bg-green-100`
- Danger red: `#EF4444` / `bg-red-100`
- Neutral gray: Various shades from `gray-100` to `gray-900`
- Sidebar: Dark theme (`bg-sidebar`)
- Secondary color: Yellow for internal notes mode

### Responsive Design
- Fixed-width zones (200px, 280px, flexible, 280px)
- Scrollable content areas within zones
- Overflow handling with `overflow-y-auto`

### Typography
- Icons from `lucide-react` library
- Vietnamese locale for time formatting
- Font weights: semibold, medium, normal

---

## 16. UNRESOLVED QUESTIONS

1. **Attachment Handling**: Message input has attachment buttons but no implementation visible - are attachments handled elsewhere?
2. **Emoji Picker**: Button exists but no component/modal found - what's the implementation?
3. **Bookmark Feature**: "Bookmark" button in message input has no visible implementation
4. **Note Mode Storage**: Internal notes in message input (yellow background) - where are these persisted?
5. **Voice Messages**: No audio/recording functionality visible - planned feature?
6. **Message Editing**: Can users edit/delete their own messages? No UI for this found.
7. **Search Implementation**: Conversation search works, but global message search not found
8. **Read Receipts**: Messages show timestamps but not read status indicators
9. **Typing Indicators**: Real-time "typing..." status not implemented in current visible code

