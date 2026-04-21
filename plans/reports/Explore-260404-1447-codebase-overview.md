# Codebase Exploration Report: Tư vấn TTHC Live Chat System

**Date**: April 4, 2026  
**Project**: Tu-van-TTHC (Vietnamese administrative procedure advisory chatbot)  
**Structure**: Monorepo with Backend (FastAPI), Frontend (React), Widget (React), and Configuration

---

## 1. Project Architecture Overview

### Directory Structure
```
Tu-van-TTHC/
├── backend/          # FastAPI + SQLAlchemy async ORM
├── frontend/         # React + TypeScript (Agent Dashboard)
├── widget/           # React embeddable chat widget
├── nginx/            # Reverse proxy config
├── docs/             # Documentation
├── docker-compose.yml
└── README.md
```

### Tech Stack
- **Backend**: FastAPI, SQLAlchemy (async), PostgreSQL, WebSocket
- **Frontend**: React 18+, TypeScript, Axios, Tailwind CSS, Lucide icons
- **Widget**: React, TypeScript (embeddable)
- **AI Integration**: Coze API (SSE streaming)
- **Real-time**: WebSocket with connection manager

---

## 2. Customer/Contact Types Definition

### Visitor Model (`backend/app/models/visitor.py`)
**Visitor represents a customer/contact with the following properties**:

```python
class Visitor:
    id: UUID (primary key)
    session_id: str (unique, indexed) - Client-side tracking ID
    name: str (optional)
    type: str = "guest"  # Values: 'guest' | 'lead' | 'customer'
    
    # Extended Profile Fields
    phone: str (optional)
    email: str (optional)
    country: str (optional)
    city: str (optional)
    timezone: str (optional)
    gender: str (optional)
    birthday: str (optional)
    labels: JSONB (array, default=[]) - Custom tags
    notes: str (optional) - Internal notes
    avatar_url: str (optional)
    
    created_at: DateTime (timestamp mixin)
    
    # Relationships
    conversations: List[Conversation] (back_populates)
```

### Visitor Type Classification
| Type | Use Case | Frontend Badge |
|------|----------|---|
| `guest` | New visitors | Gray ("Guest") |
| `lead` | Potential customers | Yellow ("Lead") |
| `customer` | Converted customers | Green ("Customer") |

**Frontend Display** (`frontend/src/components/inbox/inbox-customer-profile.tsx`):
- Color-coded badges: Gray (guest), Yellow (lead), Green (customer)
- Located in customer profile panel header
- Displayed in inbox profile info section as read-only field

### Visitor Management API (`backend/app/api/visitors.py`)
**Endpoints**:
- `GET /api/visitors` - List with pagination (20 per page)
- `GET /api/visitors/{visitor_id}` - Get single visitor
- `PATCH /api/visitors/{visitor_id}` - Update profile (name, type, contact info, labels, notes)
- `POST /api/visitors/{visitor_id}/labels` - Add label
- `DELETE /api/visitors/{visitor_id}/labels/{label}` - Remove label

---

## 3. Channel System

### WidgetConfig Model (`backend/app/models/widget_config.py`)
**Represents chat channels/widget configurations**:

```python
class WidgetConfig:
    id: UUID (primary key)
    channel_name: str = "default" - Channel identifier
    welcome_message: str - Initial bot greeting
    suggested_questions: JSONB (array) - Quick question suggestions
    header_title: str - Widget title
    header_subtitle: str - Widget subtitle
    theme_color: str - Hex color (#0066CC)
    widget_position: str - Widget placement (bottom-right)
    is_active: bool = True
    updated_at: DateTime
```

### Channel Filtering
**Frontend Implementation** (`frontend/src/components/inbox/inbox-filter-sidebar.tsx`):

```typescript
interface ChannelInfo {
    id: string;
    channel_name: string;
}

// Channels fetched via API and displayed in filter sidebar
// Single-select: filters.channel = channel_name
// Shown in collapsible "Kênh" section
```

### Channel API (`backend/app/api/widget_config.py`)
**Key Endpoints**:
- `GET /api/widget-config` - Get active config (public)
- `GET /api/widget-config/channels` - List active channels for agents (requires auth)
- `GET /api/widget-config/list` - Admin: List all channels
- `POST /api/widget-config/create` - Admin: Create channel
- `PUT /api/widget-config/{config_id}` - Admin: Update channel
- `DELETE /api/widget-config/{config_id}` - Admin: Delete channel

---

## 4. Conversation Model & Channel Association

### Conversation Model (`backend/app/models/conversation.py`)

```python
class Conversation:
    id: UUID (primary key)
    visitor_id: UUID (FK → Visitor, indexed)
    assigned_agent_id: UUID (FK → Agent, nullable)
    channel_id: UUID (FK → WidgetConfig, nullable) ← CHANNEL LINK
    
    status: str (default="bot")
        # Values: 'bot' | 'agent' | 'closed' | 'spam'
    coze_conversation_id: str (Coze bot link, optional)
    topic: str (conversation subject, optional)
    
    created_at: DateTime
    updated_at: DateTime
    closed_at: DateTime (nullable)
    
    # Relationships
    visitor: Relationship[Visitor]
    assigned_agent: Relationship[Agent]
    channel: Relationship[WidgetConfig] - **CHANNEL ASSOCIATION**
    messages: List[Message]
```

### Conversation Lifecycle
1. **Creation** (`backend/app/services/conversation.py`):
   - `get_or_create_conversation(db, visitor, channel_id)` checks for active (non-closed, non-spam) conversation
   - Returns existing conversation or creates new with `channel_id` parameter
   - Status starts as "bot"

2. **Status Flow**:
   - `bot` → Agent receives incoming message
   - `agent` → Agent claims conversation
   - `bot` → Agent returns to bot
   - `closed` → Conversation ends
   - `spam` → Flagged as spam

3. **Agent Assignment** (`backend/app/api/conversations.py`):
   - `PATCH /api/conversations/{id}/assign` - Assign to agent
   - `PATCH /api/conversations/{id}/return-to-bot` - Unassign
   - Triggers WebSocket broadcast to all agents

---

## 5. Inbox Filtering Logic

### Filter State (`frontend/src/components/inbox/inbox-filter-sidebar.tsx`)

```typescript
interface InboxFilters {
    statusTab: 'open' | 'closed' | 'spam'
    assignee: 'all' | 'unassigned' | 'me'
    label: string | null          // Single-select
    topic: string | null          // Single-select
    channel: string | null        // Single-select
}
```

### Filter Application (`frontend/src/pages/inbox-page.tsx`)

```typescript
const filteredConversations = conversations.filter((c) => {
    // 1. Status Tab Mapping
    const allowedStatuses = STATUS_TAB_MAP[filters.statusTab];
    // open → ['bot', 'agent']
    // closed → ['closed']
    // spam → ['spam']
    
    // 2. Assignee Filter
    if (filters.assignee === 'unassigned' && c.assigned_agent_id !== null) return false;
    if (filters.assignee === 'me' && c.assigned_agent_id !== currentAgent?.id) return false;
    
    // 3. Topic Filter (single-select)
    if (filters.topic && c.topic !== filters.topic) return false;
    
    // 4. Label Filter (single-select)
    if (filters.label) {
        const vLabels = c.visitor_labels ?? [];
        if (!vLabels.includes(filters.label)) return false;
    }
    
    // 5. Channel Filter (single-select)
    if (filters.channel && c.channel_name !== filters.channel) return false;
    
    return true;
});
```

### Filter UI Components
- **Status Tabs**: Bottom of sidebar (Mở/Đóng/Spam)
- **Assignee**: Radio buttons (Tất cả/Chưa phân công/Của tôi)
- **Channels**: Collapsible section with channel list
- **Labels**: Collapsible section with default + custom labels
- **Topics**: Collapsible section with predefined + custom topics
- **Active Filters Display**: Chip badges showing active selections

---

## 6. Conversation Listing & Display

### Conversation Response Schema (`backend/app/schemas/conversation.py`)

```python
class ConversationResponse:
    id: UUID
    visitor_id: UUID
    assigned_agent_id: UUID | None
    status: str                    # 'bot' | 'agent' | 'closed' | 'spam'
    created_at: DateTime
    updated_at: DateTime
    closed_at: DateTime | None
    topic: str | None
    assigned_agent_name: str | None
    visitor_name: str | None
    last_message: str | None
    unread_count: int = 0
    visitor_labels: list[str] = []
    channel_id: str | None         # CHANNEL LINK
    channel_name: str | None       # CHANNEL NAME FOR DISPLAY
```

### Conversation Fetching (`backend/app/services/conversation.py`)

```python
async def list_conversations(db, status_filter=None, agent_id=None):
    # Eagerly loads: visitor, assigned_agent, channel
    # Fetches last message for preview
    # Returns rich conversation data with channel info
```

### Conversation List UI (`frontend/src/components/inbox/inbox-conversation-list.tsx`)
- Displays conversations with avatar, name, last message, timestamp
- Shows status badge (Bot/Mở/Đóng/Spam)
- Unread count indicator
- Search by visitor name or message content
- Sort by newest/oldest

---

## 7. Customer Profile Panel

### Profile Display (`frontend/src/components/inbox/inbox-customer-profile.tsx`)

**Collapsible Sections**:
1. **Header**: Avatar, name, visitor type badge, more menu
2. **Information** (read-only):
   - Type (Guest/Lead/Customer)
   - Phone, Email, Country, City
3. **Customer Labels**:
   - Add/remove visitor labels
   - API: `POST /api/visitors/{id}/labels`
   - API: `DELETE /api/visitors/{id}/labels/{label}`
4. **Internal Notes**:
   - Textarea for agent notes
   - Auto-save on blur via `PATCH /api/visitors/{id}`
   - Yellow sticky-note styling
5. **Activities**:
   - Message history
   - Fetched from conversation detail

**Data Loading**:
- `GET /api/visitors/{visitor_id}` - Load full visitor profile
- `GET /api/conversations/{id}` - Load conversation messages

---

## 8. Customer Type Management

### Frontend Display Rules
**Visitor Type Badge**:
```typescript
const TYPE_LABELS: Record<VisitorType, { label: string; color: string }> = {
    guest: { label: 'Guest', color: 'bg-gray-100 text-gray-600' },
    lead: { label: 'Lead', color: 'bg-yellow-100 text-yellow-700' },
    customer: { label: 'Customer', color: 'bg-green-100 text-green-700' },
};
```

**Visitor Type Update**:
- API: `PATCH /api/visitors/{id}` with `type` field
- Currently **read-only** in UI (no edit button visible)
- Backend accepts: 'guest' | 'lead' | 'customer'

### Agent Roles

**Agent Model** (`backend/app/models/agent.py`):
```python
class Agent:
    id: UUID
    email: str (unique, indexed)
    password_hash: str
    full_name: str
    role: str = "agent"  # Values: 'agent' | 'admin'
    is_active: bool = True
    avatar_url: str (optional)
    conversations: List[Conversation] (relationship)
```

**Role-based Access Control** (`backend/app/services/auth.py`):
- `get_current_agent()` - Validates JWT token
- `require_admin()` - Requires role == "admin"
- Admins can manage channels; agents can assign conversations

---

## 9. Real-time Updates via WebSocket

### Connection Manager (`backend/app/ws/manager.py`)

```python
class ConnectionManager:
    visitor_connections: dict[session_id → WebSocket]
    agent_connections: dict[agent_id → WebSocket]
    
    # Key methods:
    - connect_agent(agent_id, ws)
    - broadcast_to_agents(data)  # ALL agents
    - send_to_agent(agent_id, data)  # Single agent
    - send_to_visitor(session_id, data)  # Single visitor
```

### WebSocket Message Types
**Agent Dashboard** (`frontend/src/pages/inbox-page.tsx`):
- `new_message` - New message in conversation
- `conversation_updated` - Status, assignment, or metadata change
- `new_conversation` - New conversation created

**Updates Trigger**:
- Message received → Broadcast `new_message` to all agents
- Conversation status change → Broadcast `conversation_updated`
- Conversation created → Broadcast `new_conversation`

---

## 10. Data Flow Summary

### Conversation Creation Flow
1. Widget receives user message via `POST /api/conversations/{id}/messages`
2. Service calls `get_or_create_conversation(visitor, channel_id)` with channel_id
3. Conversation created with `channel_id` reference to WidgetConfig
4. WebSocket broadcasts new conversation to agents
5. Agents see conversation in inbox with channel name filter available

### Conversation Filtering Flow
1. Agent opens inbox page
2. Fetch `/api/conversations` → List with `channel_name` included
3. Fetch `/api/widget-config/channels` → List available channels
4. User selects filter: `channel` filter applied locally
5. Only conversations matching `c.channel_name === filters.channel` displayed

### Customer Profile Update Flow
1. Agent clicks conversation → Profile panel loads
2. Fetch `/api/visitors/{visitor_id}` → Display profile with type badge
3. Agent edits notes → `PATCH /api/visitors/{id}` on blur
4. Agent adds label → `POST /api/visitors/{id}/labels`
5. Changes reflected in profile panel and conversation list

---

## 11. Key Files Reference

### Backend Models
- `/backend/app/models/visitor.py` - Visitor (guest/lead/customer)
- `/backend/app/models/conversation.py` - Conversation with channel_id link
- `/backend/app/models/message.py` - Message content
- `/backend/app/models/agent.py` - Agent user with role
- `/backend/app/models/widget_config.py` - Channel configuration

### Backend API
- `/backend/app/api/visitors.py` - Visitor CRUD + label management
- `/backend/app/api/conversations.py` - Conversation status, assignment
- `/backend/app/api/widget_config.py` - Channel CRUD + listing
- `/backend/app/services/conversation.py` - Business logic
- `/backend/app/ws/manager.py` - WebSocket connection management

### Frontend Components
- `/frontend/src/pages/inbox-page.tsx` - Main inbox layout + filtering logic
- `/frontend/src/components/inbox/inbox-filter-sidebar.tsx` - Filter controls
- `/frontend/src/components/inbox/inbox-conversation-list.tsx` - Conversation list
- `/frontend/src/components/inbox/inbox-customer-profile.tsx` - Profile display
- `/frontend/src/types/index.ts` - TypeScript interfaces

### Types
- `Visitor` type: 'guest' | 'lead' | 'customer'
- `Conversation.status`: 'bot' | 'agent' | 'closed' | 'spam'
- `Agent.role`: 'agent' | 'admin'

---

## 12. Observations & Notes

### Strengths
1. **Clean separation**: Visitor (person) separate from Conversation (interaction)
2. **Multi-channel support**: WidgetConfig allows multiple channels; conversations linked via `channel_id`
3. **Rich filtering**: Status, assignee, topic, label, channel all independently filterable
4. **Real-time sync**: WebSocket ensures all agents see updates instantly
5. **Type-safe**: TypeScript interfaces in frontend, Pydantic in backend

### Current Limitations
1. **Visitor type editing**: UI is read-only (no edit button for guest→lead→customer promotion)
2. **Single-select filters**: Label, topic, channel are mutually exclusive; can't combine
3. **No bulk operations**: Cannot update multiple conversations at once
4. **Unread count**: Hardcoded as 0 in API response (tracked only client-side)
5. **Channel filtering**: Only one channel per conversation; no multi-channel support

### Extension Points
- Add visitor type upgrade flows (guest → lead → customer)
- Implement multi-select label/topic/channel filters
- Add conversation assignment to teams/groups
- Implement conversation templates/macros
- Add reporting/analytics per channel

---

## 13. Development Workflow

**Running Locally**:
```bash
docker-compose up -d
# Backend: http://localhost:8000 (FastAPI + WebSocket)
# Frontend: http://localhost:5173 (Vite dev server)
# Widget: http://localhost:5174 (Widget test page)
# Database: postgres://localhost:5432
```

**Default Account**: `admin@tthc.vn` / `admin123`

**API Documentation**: http://localhost:8000/docs (Swagger UI)

