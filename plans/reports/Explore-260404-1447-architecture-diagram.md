# Architecture Diagram & Data Relationships

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    FRONTEND (React)                          │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ Inbox Page (inbox-page.tsx)                          │   │
│  │  - Fetches /api/conversations (with channel_name)    │   │
│  │  - Fetches /api/widget-config/channels              │   │
│  │  - Applies filters locally (status, assignee, etc)   │   │
│  │  - Listens to WebSocket for real-time updates        │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────┬──────────────┬──────────────────────────┐  │
│  │ Filter       │ Conversation │ Chat Area │ Profile      │  │
│  │ Sidebar      │ List         │           │ Panel        │  │
│  └──────────────┴──────────────┴──────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                            ↓ (HTTP + WebSocket)
┌─────────────────────────────────────────────────────────────┐
│                    BACKEND (FastAPI)                         │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ API Routes                                           │   │
│  │  • /api/conversations - List, update status, assign  │   │
│  │  • /api/visitors - Get/update profile, manage labels │   │
│  │  • /api/widget-config - Channel CRUD                │   │
│  │  • /api/messages - Send/receive messages            │   │
│  │  • /ws/agent - Agent WebSocket (real-time updates)  │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ Connection Manager (WebSocket)                       │   │
│  │  - agent_connections: agent_id → WebSocket          │   │
│  │  - broadcast_to_agents(data)                        │   │
│  │  - send_to_agent(agent_id, data)                    │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            ↓ (SQLAlchemy ORM)
┌─────────────────────────────────────────────────────────────┐
│                  PostgreSQL Database                         │
│  ┌──────────┬──────────────┬───────────┬──────────────┐     │
│  │ visitors │ conversations│ messages  │ widget_configs│     │
│  └──────────┴──────────────┴───────────┴──────────────┘     │
│  ┌──────────┬──────────┐                                    │
│  │  agents  │ coze_bot │                                    │
│  └──────────┴──────────┘                                    │
└─────────────────────────────────────────────────────────────┘
```

---

## Database Relationships

```
┌─────────────────────┐                 ┌──────────────────────┐
│    Visitor          │                 │  WidgetConfig        │
├─────────────────────┤                 │ (Channel)            │
│ id (PK)             │                 ├──────────────────────┤
│ session_id (UNIQUE) │                 │ id (PK)              │
│ name                │                 │ channel_name         │
│ type                │◄─────────────────┤ welcome_message      │
│ phone               │    1:M           │ suggested_questions  │
│ email               │                 │ header_title         │
│ country             │                 │ header_subtitle      │
│ city                │                 │ theme_color          │
│ timezone            │                 │ widget_position      │
│ gender              │                 │ is_active            │
│ birthday            │                 │ created_at           │
│ labels (JSONB)      │                 │ updated_at           │
│ notes               │                 └──────────────────────┘
│ avatar_url          │
│ created_at          │
└─────────────────────┘
        │
        │ 1:M (conversations)
        │
        ▼
┌──────────────────────────────────────┐       ┌──────────────────┐
│       Conversation                   │       │      Agent       │
├──────────────────────────────────────┤       ├──────────────────┤
│ id (PK)                              │       │ id (PK)          │
│ visitor_id (FK → Visitor)            │       │ email (UNIQUE)   │
│ assigned_agent_id (FK → Agent)◄──────┼───────┤ password_hash    │
│ channel_id (FK → WidgetConfig)       │       │ full_name        │
│ status ('bot'|'agent'|'closed'|'spam')│       │ role ('agent'|'admin')
│ coze_conversation_id                 │       │ is_active        │
│ topic                                │       │ avatar_url       │
│ created_at                           │       │ created_at       │
│ updated_at                           │       │ updated_at       │
│ closed_at                            │       └──────────────────┘
└──────────────────────────────────────┘
        │
        │ 1:M (messages)
        │
        ▼
┌──────────────────────┐
│      Message         │
├──────────────────────┤
│ id (PK)              │
│ conversation_id (FK) │
│ sender_type          │
│ sender_id            │
│ content              │
│ metadata (JSONB)     │
│ created_at           │
└──────────────────────┘
```

---

## Conversation Filtering Flow

```
┌─────────────────────────────────────────────────────────┐
│ User selects filters in sidebar                         │
│ • Status Tab (open/closed/spam)                        │
│ • Assignee (all/unassigned/me)                         │
│ • Channel (single-select)                              │
│ • Label (single-select)                                │
│ • Topic (single-select)                                │
└────────────────┬────────────────────────────────────────┘
                 │
                 ▼
      ┌──────────────────────────┐
      │ Front-end Filter Logic   │
      │ (inbox-page.tsx)         │
      │                          │
      │ For each conversation:   │
      │ 1. Check status match    │
      │ 2. Check assignee match  │
      │ 3. Check topic match     │
      │ 4. Check label match     │
      │ 5. Check channel match   │
      │    (c.channel_name === filter)
      └────────────┬─────────────┘
                   │
                   ▼
   ┌─────────────────────────────────┐
   │ Filtered Conversation List      │
   │ (Only matching conversations)   │
   └─────────────────────────────────┘
```

---

## Visitor Type Display Flow

```
Agent clicks conversation
        │
        ▼
┌──────────────────────────────────┐
│ Fetch Visitor Profile            │
│ GET /api/visitors/{visitor_id}   │
└────────────┬─────────────────────┘
             │
             ▼
    ┌────────────────────┐
    │ Visitor Data:      │
    │ - type: 'guest'    │
    │ - name: 'John'     │
    │ - labels: [...]    │
    │ - notes: '...'     │
    └────────┬───────────┘
             │
             ▼
┌──────────────────────────────────────────────────┐
│ Type Badge Rendering                            │
│ TYPE_LABELS = {                                 │
│   'guest': { label: 'Guest', color: gray }     │
│   'lead': { label: 'Lead', color: yellow }     │
│   'customer': { label: 'Customer', color: green}
│ }                                               │
└────────────┬─────────────────────────────────────┘
             │
             ▼
    ┌─────────────────────┐
    │ Display Profile:    │
    │ [Avatar] John       │
    │           Guest (gray badge)
    └─────────────────────┘
```

---

## Conversation Status Lifecycle

```
┌─────────────┐
│  Created    │
│ (status='bot')
└──────┬──────┘
       │
       ├─────────────────┬──────────────────┐
       │                 │                  │
       ▼                 ▼                  ▼
  ┌────────────┐    ┌──────────┐    ┌──────────┐
  │ Agent      │    │ Return   │    │ Close    │
  │ Claims     │    │ to Bot   │    │ (Final)  │
  │ (status    │    │ (status  │    │ (status  │
  │  ='agent') │    │  ='bot') │    │  ='closed')
  └─────┬──────┘    └──────────┘    └──────────┘
        │
        ├──────────────┐
        │              │
        ▼              ▼
   ┌─────────┐    ┌────────┐
   │ Mark    │    │ Close  │
   │ Spam    │    │(Final) │
   │(status  │    │(status │
   │='spam') │    │='closed')
   └─────────┘    └────────┘
```

---

## WebSocket Message Flow

```
┌──────────────────────────────────────────────────┐
│         Agent Dashboard                          │
│ (Listening on /ws/agent?token=JWT)              │
└────────────────┬─────────────────────────────────┘
                 │
                 │ WebSocket Messages
                 │
    ┌────────────┴────────────┬──────────────────┐
    │                         │                  │
    ▼                         ▼                  ▼
┌──────────────┐    ┌────────────────┐    ┌─────────────┐
│ new_message  │    │conversation_   │    │new_          │
│              │    │updated         │    │conversation │
│ {            │    │                │    │              │
│  type: ...   │    │ {              │    │ {            │
│  conv_id: .. │    │  type: ...     │    │  type: ...  │
│  message: .. │    │  conv_id: ...  │    │  data: {...}│
│ }            │    │  status: ...   │    │ }            │
│              │    │  agent_id: ... │    │              │
│              │    │ }              │    │              │
└──────────────┘    └────────────────┘    └─────────────┘
    │                   │                    │
    ▼                   ▼                    ▼
Updated in        Updated in            Added to
Conversation      Conversation          Conversation
List              List                  List

Backend triggers via:
• Message saved → broadcast new_message
• Status changed → broadcast conversation_updated
• New conversation → broadcast new_conversation
```

---

## API Call Sequence (Typical User Flow)

```
1. PAGE LOAD
   ┌─ GET /api/conversations
   │  └─ Returns: [{id, visitor_id, status, channel_id, channel_name, ...}]
   │
   └─ GET /api/widget-config/channels
      └─ Returns: [{id, channel_name}, ...]


2. USER SELECTS CONVERSATION
   ┌─ GET /api/visitors/{visitor_id}
   │  └─ Returns: {id, name, type, phone, email, labels, notes, ...}
   │
   └─ GET /api/conversations/{conversation_id}
      └─ Returns: {id, messages: [...], ...}


3. AGENT EDITS NOTES
   └─ PATCH /api/visitors/{visitor_id}
      └─ Request: {notes: "Updated notes"}
      └─ Response: {updated visitor object}


4. AGENT ADDS LABEL
   └─ POST /api/visitors/{visitor_id}/labels
      └─ Request: {label: "Support"}
      └─ Response: {labels: ["Support", ...]}


5. AGENT ASSIGNS CONVERSATION
   └─ PATCH /api/conversations/{conversation_id}/assign
      └─ Request: {agent_id: "uuid"}
      └─ Response: broadcasts to all agents via WebSocket


6. REAL-TIME UPDATES (WebSocket)
   ┌─ Connection: /ws/agent?token=JWT
   │
   └─ Receives:
      • new_message → Update last_message, unread_count
      • conversation_updated → Update status, assigned_agent_id
      • new_conversation → Add to list
```

