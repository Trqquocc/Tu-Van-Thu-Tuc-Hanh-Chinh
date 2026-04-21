# Quick Reference Guide

## Customer Type System

### Visitor Type Values
- **guest** - New/anonymous visitors (default)
- **lead** - Interested prospects
- **customer** - Converted/paying customers

### Display (Frontend)
```
guest    → Gray badge "Guest"
lead     → Yellow badge "Lead"  
customer → Green badge "Customer"
```

### Editing
- Backend accepts: `PATCH /api/visitors/{id}` with `{type: "lead"|"guest"|"customer"}`
- **Currently UI is read-only** (no edit button)
- Backend stores in `Visitor.type` column

---

## Channel System

### WidgetConfig (Channel)
Each channel is a **WidgetConfig** with:
- `id` - UUID identifier
- `channel_name` - Display name (e.g., "Support", "Sales", "Billing")
- `welcome_message` - Bot greeting
- `suggested_questions` - Quick question buttons
- `theme_color` - Hex color for widget
- `is_active` - Whether to show in filters

### Conversation-Channel Link
```python
Conversation.channel_id → WidgetConfig.id
Conversation.channel_name (displayed in API response)
```

### Filtering
- Frontend: Single-select `filters.channel = channel_name`
- Backend: Loaded via `GET /api/widget-config/channels`
- Shows in collapsible "Kênh" section

---

## Conversation Statuses

| Status | Meaning | UI Label |
|--------|---------|----------|
| `bot` | Awaiting agent | "Bot" |
| `agent` | Agent claimed | "Mở" (Open) |
| `closed` | Conversation ended | "Đóng" (Closed) |
| `spam` | Flagged as spam | "Spam" |

**Status Tabs in UI**:
- **Mở**: Shows `bot` + `agent` conversations
- **Đóng**: Shows `closed` conversations
- **Spam**: Shows `spam` conversations

---

## API Endpoints Quick Reference

### Conversations
```
GET  /api/conversations                           # List all
GET  /api/conversations/{id}                      # Get detail with messages
PATCH /api/conversations/{id}/assign              # Assign to agent
PATCH /api/conversations/{id}/return-to-bot       # Unassign
PATCH /api/conversations/{id}/close               # Mark closed
PATCH /api/conversations/{id}/mark-spam           # Mark spam
PATCH /api/conversations/{id}/unmark-spam         # Remove spam
PATCH /api/conversations/{id}/topic               # Set topic
```

### Visitors
```
GET  /api/visitors                                # List (paginated)
GET  /api/visitors/{id}                           # Get profile
PATCH /api/visitors/{id}                          # Update profile
POST /api/visitors/{id}/labels                    # Add label
DELETE /api/visitors/{id}/labels/{label}          # Remove label
```

### Channels
```
GET  /api/widget-config                           # Get active config (public)
GET  /api/widget-config/channels                  # List for filter (auth required)
GET  /api/widget-config/list                      # List all (admin)
POST /api/widget-config/create                    # Create (admin)
PUT  /api/widget-config/{id}                      # Update (admin)
DELETE /api/widget-config/{id}                    # Delete (admin)
```

### WebSocket
```
WS /ws/agent?token={JWT}                          # Agent dashboard
WS /ws/chat/{session_id}                          # Visitor chat
```

---

## Frontend Filter State

```typescript
interface InboxFilters {
  statusTab: 'open' | 'closed' | 'spam'
  assignee: 'all' | 'unassigned' | 'me'
  label: string | null                    // Single-select
  topic: string | null                    // Single-select  
  channel: string | null                  // Single-select
}
```

### Filter Logic (Inbox)
```typescript
// All filters must match (AND logic)
const filteredConvs = conversations.filter(c => {
  // Status must be in allowed set
  if (!allowedStatuses.includes(c.status)) return false;
  
  // If assignee filter set, must match
  if (filters.assignee === 'unassigned' && c.assigned_agent_id) return false;
  if (filters.assignee === 'me' && c.assigned_agent_id !== agent.id) return false;
  
  // If topic filter set, must match exactly
  if (filters.topic && c.topic !== filters.topic) return false;
  
  // If label filter set, visitor must have label
  if (filters.label && !c.visitor_labels?.includes(filters.label)) return false;
  
  // If channel filter set, must match exactly
  if (filters.channel && c.channel_name !== filters.channel) return false;
  
  return true;
});
```

---

## Conversation Response Schema

```typescript
interface Conversation {
  id: string
  visitor_id: string
  visitor_name: string | null
  assigned_agent_id: string | null
  assigned_agent_name: string | null
  status: 'bot' | 'agent' | 'closed' | 'spam'
  topic: string | null
  created_at: string
  updated_at: string
  closed_at: string | null
  
  // For list view
  last_message: string | null
  unread_count: number
  visitor_labels: string[]
  
  // Channel association
  channel_id: string | null
  channel_name: string | null
}
```

---

## Visitor Profile Schema

```typescript
interface Visitor {
  id: string
  session_id: string
  name: string | null
  type: 'guest' | 'lead' | 'customer'
  phone: string | null
  email: string | null
  country: string | null
  city: string | null
  timezone: string | null
  gender: string | null
  birthday: string | null
  labels: string[]
  notes: string | null
  avatar_url: string | null
  created_at: string
}
```

---

## WebSocket Messages

### new_message
```json
{
  "type": "new_message",
  "conversation_id": "uuid",
  "message": {
    "id": "uuid",
    "sender_type": "visitor|bot|agent",
    "content": "message text",
    "created_at": "ISO-8601"
  }
}
```

### conversation_updated
```json
{
  "type": "conversation_updated",
  "conversation_id": "uuid",
  "status": "bot|agent|closed|spam",
  "assigned_agent_id": "uuid|null",
  "assigned_agent_name": "name|null"
}
```

### new_conversation
```json
{
  "type": "new_conversation",
  "data": {
    "id": "uuid",
    "visitor_id": "uuid",
    "visitor_name": "name",
    "status": "bot",
    "channel_name": "Support",
    ...
  }
}
```

---

## File Locations

### Key Backend Files
- **Models**: `/backend/app/models/` (visitor.py, conversation.py, agent.py, widget_config.py)
- **API Routes**: `/backend/app/api/` (visitors.py, conversations.py, widget_config.py)
- **Business Logic**: `/backend/app/services/conversation.py`
- **WebSocket**: `/backend/app/ws/manager.py`
- **Schemas**: `/backend/app/schemas/conversation.py`

### Key Frontend Files
- **Inbox Page**: `/frontend/src/pages/inbox-page.tsx` (main container + filtering logic)
- **Filter Sidebar**: `/frontend/src/components/inbox/inbox-filter-sidebar.tsx`
- **Conversation List**: `/frontend/src/components/inbox/inbox-conversation-list.tsx`
- **Profile Panel**: `/frontend/src/components/inbox/inbox-customer-profile.tsx`
- **Types**: `/frontend/src/types/index.ts`

---

## Common Tasks

### Add a new channel
1. Admin creates via `POST /api/widget-config/create`
2. Frontend fetches channels list from `GET /api/widget-config/channels`
3. Channel appears in filter sidebar

### Update visitor type
1. `PATCH /api/visitors/{id}` with `{type: "lead"}`
2. Profile panel refreshes on next load
3. Type badge updates in UI

### Assign conversation to agent
1. `PATCH /api/conversations/{id}/assign` with `{agent_id: "uuid"}`
2. WebSocket broadcasts `conversation_updated` to all agents
3. Status changes from "bot" to "agent"
4. Updated immediately in inbox

### Filter by channel
1. User clicks channel in sidebar filter
2. Frontend sets `filters.channel = channel_name`
3. Conversations filtered client-side: `c.channel_name === filters.channel`
4. Only matching conversations displayed

---

## Important Notes

- **Visitor vs Conversation**: One visitor can have multiple conversations
- **Unread count**: Currently hardcoded as 0 in API (tracked client-side only)
- **Single-select filters**: Label, topic, channel are mutually exclusive
- **Type editing**: Backend supports it, but UI doesn't expose edit button
- **Channel per conversation**: Only one channel per conversation (not multiple)

