# Backend WebSocket & Chat Architecture Exploration Report

**Date:** 2026-04-02  
**Focus:** WebSocket chat flow, AI bot (Coze) integration, conversation management, database models

---

## 1. WebSocket Architecture Overview

### Entry Points
- **Chat WebSocket:** `/ws/chat/{session_id}` - Public endpoint for visitors
- **Agent WebSocket:** `/ws/agent` - Private endpoint for agents (requires JWT token)
- **Connection Manager:** Singleton `ConnectionManager` class managing all active connections

### Files
- `/home/dmin/Tu-van-TTHC/backend/app/ws/chat.py` - Visitor chat endpoint
- `/home/dmin/Tu-van-TTHC/backend/app/ws/agent.py` - Agent dashboard endpoint
- `/home/dmin/Tu-van-TTHC/backend/app/ws/manager.py` - Connection management (14-69 lines)

---

## 2. Chat Flow (Visitor Side)

### `/ws/chat/{session_id}` Endpoint Details

**Key Logic (lines 17-116 in chat.py):**

1. **Connection Setup:**
   - Accept visitor WebSocket connection
   - Get or create `Visitor` record (by session_id)
   - Get or create `Conversation` (status defaults to "bot")
   - Create Coze conversation if needed (stores coze_conversation_id)

2. **Message Processing Loop:**
   - Listen for JSON messages with `type: "message"`
   - **Save visitor message** to database (sender_type: "visitor")
   - **Broadcast to all agents** via `manager.broadcast_to_agents()`

3. **Bot Response Logic (Conditional on conversation status):**
   ```
   if conversation.status == "bot":
       - Send "typing" indicator to visitor
       - Call coze_service.chat_stream() with streaming chunks
       - Send stream chunks to visitor in real-time
       - Once complete, save full bot response to DB
       - Broadcast bot message to agents
   ```

4. **Agent Mode:**
   - If status is "agent", visitor message is saved but NO bot response
   - Agent must manually reply via `/ws/agent` endpoint

---

## 3. AI Bot Integration (Coze)

### Coze Service
**File:** `/home/dmin/Tu-van-TTHC/backend/app/services/coze.py` (95 lines)

**Class:** `CozeService`

**Configuration (from settings):**
- `coze_api_base_url` - Base URL for Coze API
- `coze_bot_id` - Bot ID to use
- `coze_pat` - Personal Access Token (Bearer auth)

**Methods:**

1. **`create_conversation()`** - Creates new Coze conversation for context continuity
   - POST to `/v1/conversation/create`
   - Returns Coze conversation ID (stored in `Conversation.coze_conversation_id`)

2. **`chat_stream(message, user_id, conversation_id)`** - Server-Sent Events (SSE) streaming
   - POST to `/v3/chat` with `stream: true`
   - Uses AsyncGenerator to yield text chunks incrementally
   - Filters for `type: "answer"` events
   - Returns on `[DONE]` marker
   - User_id uses visitor session_id

3. **`chat_sync()`** - Non-streaming fallback
   - Collects all chunks from `chat_stream()`
   - Returns complete response

**Bot Response Trigger:**
- **Always:** When conversation status is "bot"
- **Never:** When status is "agent" or "closed"
- No auto-escalation logic based on message content

---

## 4. Conversation Management

### Database Models

#### Conversation Model
**File:** `/home/dmin/Tu-van-TTHC/backend/app/models/conversation.py` (24 lines)

**Fields:**
- `id` - UUID primary key
- `visitor_id` - FK to Visitor
- `assigned_agent_id` - FK to Agent (nullable)
- `status` - String(20): "bot" | "agent" | "closed"
- `coze_conversation_id` - Stores Coze conversation ID for context
- `created_at` - Timestamp (from TimestampMixin)
- `updated_at` - Auto-updated timestamp
- `closed_at` - Set when conversation is closed

**Relationships:**
- `visitor` - Many-to-one relationship
- `assigned_agent` - Many-to-one relationship
- `messages` - One-to-many ordered by created_at

#### Visitor Model
**File:** `/home/dmin/Tu-van-TTHC/backend/app/models/visitor.py` (19 lines)

**Fields:**
- `id` - UUID primary key
- `session_id` - String unique index (browser session identifier)
- `name` - Optional visitor name
- `metadata_` - JSONB for additional data
- `conversations` - One-to-many relationship

#### Message Model
**File:** `/home/dmin/Tu-van-TTHC/backend/app/models/message.py` (21 lines)

**Fields:**
- `id` - UUID primary key
- `conversation_id` - FK to Conversation (indexed)
- `sender_type` - String(10): "visitor" | "bot" | "agent"
- `sender_id` - UUID of agent/visitor (nullable)
- `content` - Text field
- `metadata_` - JSONB for message metadata
- `created_at` - Timestamp

#### Agent Model
**File:** `/home/dmin/Tu-van-TTHC/backend/app/models/agent.py` (21 lines)

**Fields:**
- `id` - UUID primary key
- `email` - String unique (login credential)
- `password_hash` - Bcrypt hash
- `full_name` - Agent name
- `role` - "agent" | "admin"
- `is_active` - Boolean flag
- `conversations` - One-to-many relationship

---

## 5. Conversation State Transitions

### REST API Endpoints
**File:** `/home/dmin/Tu-van-TTHC/backend/app/api/conversations.py` (155 lines)

#### 1. **GET `/api/conversations`**
- List all conversations (optionally filtered by status)
- Returns preview with last message, visitor name
- Requires agent authentication

#### 2. **GET `/api/conversations/{id}`**
- Full conversation details with all messages
- Requires agent auth

#### 3. **PATCH `/api/conversations/{id}/assign`**
- **Bot → Agent transition**
- Sets `status = "agent"` and `assigned_agent_id`
- Notifies visitor: `{"type": "status_change", "status": "agent"}`
- Broadcasts to all agents

#### 4. **PATCH `/api/conversations/{id}/return-to-bot`**
- **Agent → Bot transition**
- Sets `status = "bot"` and clears `assigned_agent_id`
- Notifies visitor and broadcasts to agents

#### 5. **PATCH `/api/conversations/{id}/close`**
- Sets `status = "closed"` and `closed_at = now(UTC)`
- Prevents further messages
- Notifies visitor

### Automatic Transitions
- **NO automatic transitions exist**
- Status changes require explicit agent API calls
- No timeout-based auto-reassignment
- No presence detection for agents

---

## 6. Agent WebSocket Handler

### `/ws/agent` Endpoint Details
**File:** `/home/dmin/Tu-van-TTHC/backend/app/ws/agent.py` (87 lines)

**Authentication:**
- Requires `token` query parameter
- JWT token validation via `decode_token()`
- Closes with code 4001 if invalid

**Message Types:**

1. **`type: "message"`** - Agent sends message
   - Extract: `conversation_id`, `content`
   - Save to DB (sender_type: "agent", sender_id: agent_id)
   - Find visitor's session_id and forward message
   - Broadcast to all other agents

**No other message types implemented yet**

**Disconnect Handling:**
- Agent automatically unregistered from manager
- No re-notification logic

---

## 7. Connection Manager (Singleton)

**File:** `/home/dmin/Tu-van-TTHC/backend/app/ws/manager.py` (69 lines)

**State:**
```python
visitor_connections: dict[str, WebSocket]  # session_id -> ws
agent_connections: dict[str, WebSocket]    # agent_id -> ws
```

**Methods:**

1. **Visitor Operations:**
   - `connect_visitor(session_id, ws)` - Accept and register
   - `disconnect_visitor(session_id)` - Unregister
   - `send_to_visitor(session_id, data)` - Send JSON to specific visitor

2. **Agent Operations:**
   - `connect_agent(agent_id, ws)` - Accept and register
   - `disconnect_agent(agent_id)` - Unregister
   - `send_to_agent(agent_id, data)` - Send JSON to specific agent
   - `broadcast_to_agents(data)` - Send to ALL agents

**Error Handling:**
- Catches exceptions on send, auto-disconnects on failure
- No reconnection logic

---

## 8. Conversation Service

**File:** `/home/dmin/Tu-van-TTHC/backend/app/services/conversation.py` (131 lines)

**Key Functions:**

1. **`get_or_create_visitor(db, session_id)`**
   - Idempotent: returns existing or creates new Visitor
   - Commits and refreshes

2. **`get_or_create_conversation(db, visitor)`**
   - Gets active conversation (status != "closed")
   - Or creates new one with status="bot"
   - Ordered by created_at descending (most recent first)

3. **`save_message(db, conversation_id, sender_type, content, sender_id=None)`**
   - Creates Message record
   - Commits and returns with ID populated

4. **`list_conversations(db, status_filter, agent_id)`**
   - Lists conversations with last message preview
   - Formats for API response

5. **`get_conversation_with_messages(db, conversation_id)`**
   - Loads conversation with eager-loaded messages and visitor
   - Single query with selectinload

6. **`get_messages_paginated(db, conversation_id, page, page_size)`**
   - Returns messages + total count
   - Default 50 per page, max 100

---

## 9. Authentication & Authorization

**File:** `/home/dmin/Tu-van-TTHC/backend/app/services/auth.py` (59 lines)

**Key Functions:**

1. **`create_access_token(agent_id)`**
   - JWT token with 480-minute expiry (configurable)
   - Payload: `{"sub": agent_id, "exp": timestamp}`

2. **`decode_token(token)`**
   - Validates JWT
   - Returns UUID(agent_id)
   - Raises 401 on invalid

3. **`get_current_agent(credentials, db)`**
   - Dependency for REST endpoints
   - Decodes token, fetches Agent from DB
   - Verifies is_active=True
   - Returns Agent object

4. **`require_admin(agent)`**
   - Verifies role="admin"
   - Raises 403 if not admin

**Password Security:**
- Uses bcrypt for hashing
- `hash_password()` / `verify_password()`

---

## 10. Architecture Diagram

```
┌─── Visitor Browser ──────────┐
│  /ws/chat/{session_id}      │
└────────────┬────────────────┘
             │
             ▼
    ┌────────────────┐
    │ Chat WS        │ (chat.py)
    │ Handler        │
    └────────┬───────┘
             │
     ┌───────┴──────────┬──────────────────┐
     │                  │                  │
     ▼                  ▼                  ▼
┌────────────┐  ┌──────────────┐  ┌──────────────┐
│ Save Msg   │  │ Broadcast    │  │ If Status    │
│ to DB      │  │ to Agents    │  │ = "bot":     │
└────────────┘  │ (WS)         │  │ Call Coze API│
                └──────────────┘  └──────────────┘
                                        │
                                        ▼
                                  ┌──────────────┐
                                  │ Coze Service │
                                  │ /v3/chat     │
                                  │ (streaming)  │
                                  └──────────────┘

┌─── Agent Dashboard ─────────┐
│  /ws/agent?token=JWT       │
└────────────┬────────────────┘
             │
             ▼
    ┌────────────────┐
    │ Agent WS       │ (agent.py)
    │ Handler        │
    └────────┬───────┘
             │
     ┌───────┴─────────────┬──────────────┐
     │                     │              │
     ▼                     ▼              ▼
┌────────────┐  ┌──────────────┐  ┌──────────────┐
│ Save Msg   │  │ Find Visitor │  │ Broadcast to │
│ (agent)    │  │ Send Message │  │ All Agents   │
└────────────┘  │ via Manager  │  └──────────────┘
                └──────────────┘

┌──────────────────────────────────┐
│   ConnectionManager (Singleton)  │
│   visitor_connections: dict      │
│   agent_connections: dict        │
└──────────────────────────────────┘
         │           │
         ▼           ▼
    ┌─────────┐  ┌────────┐
    │ Visitor │  │ Agents │
    │   WSs   │  │  WSs   │
    └─────────┘  └────────┘

┌──────────────────────────────────┐
│   REST API (conversations.py)    │
│   - GET /conversations           │
│   - GET /conversations/{id}      │
│   - PATCH /assign (bot→agent)    │
│   - PATCH /return-to-bot         │
│   - PATCH /close                 │
└──────────────────────────────────┘
         │
         ▼
    Database
    - Conversation (status)
    - Message (all types)
    - Visitor (sessions)
    - Agent (users)
```

---

## 11. Key Findings

### ✅ What Exists

1. **WebSocket Infrastructure**
   - Dual endpoints for visitor and agent
   - Persistent connection management
   - JSON message serialization
   - Real-time broadcast capability

2. **Coze Integration**
   - Streaming response support (SSE)
   - Conversation context preservation (Coze conversation ID)
   - Automatic bot response when status="bot"
   - Fallback error messaging

3. **Conversation State Machine**
   - Three states: bot, agent, closed
   - Explicit transitions via REST API
   - Status-based routing for bot vs agent handling
   - Message history preserved across state changes

4. **Message Tracking**
   - All messages persisted (visitor, bot, agent)
   - Sender type and ID recorded
   - Chronological ordering
   - Pagination support

5. **Authentication**
   - JWT-based agent auth on WebSocket
   - Token validation on every agent WS connection
   - Password hashing with bcrypt

### ❌ What's Missing (Auto-Reply/Presence Detection)

1. **Agent Presence Detection**
   - No mechanism to detect if agents are online
   - No "presence" message broadcast
   - No agent availability tracking
   - Cannot auto-route to available agent

2. **Auto-Reply/Auto-Escalation**
   - No timeout-based escalation from bot to agent
   - No "first-response-time" tracking
   - No queue/waitlist for visitors
   - No round-robin agent assignment

3. **Offline Handling**
   - No offline message queue
   - If visitor offline, message lost from WebSocket
   - No reconnection restoration

4. **Agent Activity Tracking**
   - No "agent typing" indicator
   - No "seen" status for messages
   - No user presence in conversation list

---

## 12. Technology Stack

**Framework:** FastAPI 0.115.6  
**Async:** AsyncIO + AsyncPG (async PostgreSQL)  
**WebSocket:** WebSockets 14.1  
**Database:** PostgreSQL + SQLAlchemy 2.0  
**Auth:** JWT (python-jose) + bcrypt  
**HTTP Client:** httpx (for Coze API calls)  
**Migrations:** Alembic  
**Server:** Uvicorn  

---

## 13. File Reference Summary

| File | Lines | Purpose |
|------|-------|---------|
| `app/ws/chat.py` | 116 | Visitor chat endpoint, Coze integration trigger |
| `app/ws/agent.py` | 87 | Agent WS endpoint, message relay |
| `app/ws/manager.py` | 69 | Connection registry & broadcast |
| `app/services/coze.py` | 95 | Coze API client with streaming |
| `app/services/conversation.py` | 131 | DB queries & conversation lifecycle |
| `app/services/auth.py` | 59 | JWT token management |
| `app/api/conversations.py` | 155 | REST endpoints (assign/return-to-bot/close) |
| `app/api/messages.py` | 31 | Message pagination API |
| `app/api/auth.py` | 36 | Login & me endpoints |
| `app/models/conversation.py` | 24 | Conversation schema |
| `app/models/message.py` | 21 | Message schema |
| `app/models/visitor.py` | 19 | Visitor schema |
| `app/models/agent.py` | 21 | Agent schema |
| `app/models/base.py` | 14 | Base model + TimestampMixin |
| `app/database.py` | 12 | SQLAlchemy engine & session |
| `app/main.py` | 38 | FastAPI app, router registration |
| `app/config.py` | 25 | Settings from env |

---

## 14. Unresolved Questions

1. **Coze Conversation ID Lifecycle:**
   - Should coze_conversation_id be reset when conversation status changes from bot to agent?
   - Should it persist if conversation returns from agent to bot?

2. **Agent-Side Presence:**
   - How should agents announce they're online/offline?
   - Is there a separate "status" field needed for agents?

3. **Offline Message Recovery:**
   - Should messages sent while WebSocket is disconnected be queued?
   - How to handle visitor reconnection with different session_id?

4. **Coze Bot Fallback:**
   - If Coze API fails, should there be a default response?
   - Currently sends error message - is this visible to visitor?

5. **Auto-Escalation Trigger:**
   - What business logic should trigger bot→agent transition?
   - Keyword detection? Message count? Time elapsed?

6. **Message Metadata Usage:**
   - What data goes in `Message.metadata_` and `Visitor.metadata_`?
   - Are there specific use cases beyond audit trail?

7. **Admin Features:**
   - What admin-only endpoints should exist?
   - Agent management (create/disable)?
   - Conversation analytics?

