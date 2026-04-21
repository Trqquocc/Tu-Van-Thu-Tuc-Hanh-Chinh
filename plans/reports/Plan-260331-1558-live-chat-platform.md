# Plan: Live Chat Platform - Thay thế Chative, Tích hợp Coze AI Bot

**Date**: 2026-03-31  
**Status**: Draft  
**Tech Stack**: FastAPI + React (TypeScript) + PostgreSQL + WebSocket

---

## 1. Project Structure

```
Tu-van-TTHC/
├── docker-compose.yml
├── .env.example
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── alembic.ini
│   ├── alembic/versions/
│   ├── app/
│   │   ├── main.py                 # FastAPI app entry
│   │   ├── config.py               # Pydantic Settings
│   │   ├── database.py             # SQLAlchemy async engine + session
│   │   ├── models/
│   │   │   ├── conversation.py
│   │   │   ├── message.py
│   │   │   ├── user.py             # Agent users
│   │   │   └── widget_config.py
│   │   ├── schemas/                # Pydantic request/response
│   │   │   ├── conversation.py
│   │   │   ├── message.py
│   │   │   ├── user.py
│   │   │   └── widget_config.py
│   │   ├── api/                    # REST routers
│   │   │   ├── conversations.py
│   │   │   ├── messages.py
│   │   │   ├── auth.py
│   │   │   └── widget_config.py
│   │   ├── ws/                     # WebSocket endpoints
│   │   │   ├── manager.py          # ConnectionManager
│   │   │   ├── chat.py             # /ws/chat/{session_id}
│   │   │   └── agent.py            # /ws/agent
│   │   └── services/
│   │       ├── coze.py             # Coze API client (httpx)
│   │       ├── conversation.py
│   │       └── message.py
│   └── tests/
├── frontend/                       # Agent dashboard
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── App.tsx
│       ├── api/client.ts
│       ├── hooks/useWebSocket.ts
│       ├── pages/{Login,Dashboard}.tsx
│       ├── components/
│       │   ├── chat/{MessageBubble,MessageInput,ChatWindow}.tsx
│       │   └── dashboard/{ConversationList,ConversationDetail,Sidebar}.tsx
│       └── types/index.ts
├── widget/                         # Embeddable public chat
│   ├── package.json
│   ├── vite.config.ts              # Library mode output
│   └── src/
│       ├── index.tsx               # Mount entry
│       ├── Widget.tsx
│       └── components/{ChatBubble,ChatWindow,MessageList,WelcomeScreen}.tsx
└── nginx/nginx.conf
```

---

## 2. Database Schema

```sql
CREATE TABLE visitors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(100),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE agents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role VARCHAR(20) DEFAULT 'agent',  -- 'agent' | 'admin'
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visitor_id UUID NOT NULL REFERENCES visitors(id),
    assigned_agent_id UUID REFERENCES agents(id),
    status VARCHAR(20) DEFAULT 'bot',  -- 'bot' | 'agent' | 'closed'
    coze_conversation_id VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    closed_at TIMESTAMPTZ
);
CREATE INDEX idx_conv_status ON conversations(status);
CREATE INDEX idx_conv_agent ON conversations(assigned_agent_id);

CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES conversations(id),
    sender_type VARCHAR(10) NOT NULL,  -- 'visitor' | 'bot' | 'agent'
    sender_id UUID,
    content TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_msg_conv ON messages(conversation_id);
CREATE INDEX idx_msg_created ON messages(created_at);

CREATE TABLE widget_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_name VARCHAR(100) DEFAULT 'default',
    welcome_message TEXT DEFAULT 'Xin chào! Tôi có thể giúp gì cho bạn về thủ tục hành chính?',
    suggested_questions JSONB DEFAULT '["Thủ tục đăng ký khai sinh?", "Cấp lại CCCD như thế nào?", "Đăng ký kết hôn cần giấy tờ gì?"]',
    header_title VARCHAR(200) DEFAULT 'Tư vấn Thủ tục Hành chính',
    header_subtitle VARCHAR(200) DEFAULT 'Thành phố Đà Nẵng',
    theme_color VARCHAR(7) DEFAULT '#1890ff',
    widget_position VARCHAR(20) DEFAULT 'bottom-right',
    is_active BOOLEAN DEFAULT TRUE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

**Design notes:**
- Visitors are session-based (anonymous). No citizen auth needed for MVP.
- `conversations.status` is a simple state machine: bot -> agent -> closed (or bot -> closed).
- `coze_conversation_id` maintains Coze context continuity across messages.
- Single `widget_configs` row per channel. One channel for MVP.

---

## 3. Backend API Design

### 3.1 REST Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/login` | No | Agent login -> JWT |
| GET | `/api/auth/me` | Agent | Current agent info |
| GET | `/api/conversations` | Agent | List (filter: status, assigned) |
| GET | `/api/conversations/{id}` | Agent | Detail with last N messages |
| PATCH | `/api/conversations/{id}/assign` | Agent | Take over from bot |
| PATCH | `/api/conversations/{id}/return-to-bot` | Agent | Return to bot |
| PATCH | `/api/conversations/{id}/close` | Agent | Close conversation |
| GET | `/api/conversations/{id}/messages` | Agent | Paginated messages |
| GET | `/api/widget-config` | Public | Active widget config |
| PUT | `/api/widget-config` | Admin | Update widget config |

### 3.2 WebSocket Endpoints

**`/ws/chat/{session_id}`** (Public - citizen side)
- Connect: find-or-create visitor + active conversation
- Inbound: `{"type": "message", "content": "text"}`
- Outbound: `{"type": "message", "sender_type": "bot"|"agent", "content": "...", "id": "..."}`
- Outbound: `{"type": "typing", "sender_type": "bot"}`
- Outbound: `{"type": "status_change", "status": "agent"|"bot"}`

**`/ws/agent?token=JWT`** (Agent dashboard)
- Auth via JWT in query param
- Outbound: `{"type": "new_conversation", ...}`
- Outbound: `{"type": "new_message", "conversation_id": "...", ...}`
- Outbound: `{"type": "conversation_updated", ...}`
- Inbound: `{"type": "message", "conversation_id": "...", "content": "..."}`

### 3.3 ConnectionManager Design

```python
class ConnectionManager:
    # Two pools
    visitor_connections: dict[str, WebSocket]     # session_id -> ws
    agent_connections: dict[str, WebSocket]        # agent_id -> ws

    async def broadcast_to_agents(self, data: dict)
    async def send_to_visitor(self, session_id: str, data: dict)
    async def send_to_agent(self, agent_id: str, data: dict)
```

### 3.4 Coze Integration

```python
class CozeService:
    """Calls Coze API v3 with streaming."""

    async def create_conversation(self) -> str:
        # POST {base_url}/v1/conversation/create
        # Returns conversation_id for context continuity

    async def chat_stream(self, message: str, user_id: str,
                          conversation_id: str | None) -> AsyncGenerator[str, None]:
        # POST {base_url}/v3/chat
        # Headers: Authorization: Bearer {PAT}
        # Body: bot_id, user_id, additional_messages, stream=true
        # Yields text chunks from SSE stream
```

### 3.5 Core Message Flow

1. Visitor sends message via WS
2. Save to DB (sender_type='visitor')
3. Broadcast to all agents via agent WS
4. **If status='bot'**: call `CozeService.chat_stream()`, stream chunks to visitor WS, save final response
5. **If status='agent'**: route to assigned agent via agent WS; agent replies via WS -> save -> forward to visitor

---

## 4. Frontend - Chat Widget

### Embed snippet
```html
<script src="https://your-domain.com/widget/tthc-chat.js"
        data-server="https://your-domain.com"
        data-channel="default"></script>
```

### Build approach
- Vite library mode -> single `tthc-chat.js` + `tthc-chat.css`
- Renders inside Shadow DOM to isolate styles
- `session_id` persisted in localStorage

### Components
1. **ChatBubble** - Floating button, configurable position/color from widget config
2. **WelcomeScreen** - Header, subtitle, welcome message, suggested questions as chips
3. **ChatWindow** - Message list + input, typing indicator, auto-scroll
4. **MessageList** - Different styles for visitor vs bot vs agent bubbles

### Behavior
- Load: GET `/api/widget-config` -> apply theme
- Open: Connect `/ws/chat/{session_id}`
- Send: Emit via WS + optimistic UI
- Receive: Render streaming bot response with typing indicator
- All labels in Vietnamese (Gửi, Nhập câu hỏi..., etc.)

---

## 5. Frontend - Agent Dashboard

### Layout
```
┌──────────┬─────────────────┬───────────────────────────┐
│ Sidebar  │ Danh sách       │ Chi tiết hội thoại        │
│          │ hội thoại       │                           │
│ Tất cả   │ [Khách 1] ●    │ Thông tin khách           │
│ Bot      │ [Khách 2]      │ Tin nhắn (cuộn)           │
│ Nhân viên│ [Khách 3]      │ ─────────────────         │
│ Đã đóng  │                 │ Ô nhập tin (nếu assigned) │
│          │                 │ ─────────────────         │
│ Cài đặt ⚙│                 │ [Nhận xử lý] [Đóng]      │
└──────────┴─────────────────┴───────────────────────────┘
```

### Pages
- `/login` - Email + password -> JWT
- `/` - Dashboard (protected)
- `/settings` - Widget config editor (admin only)

### Key Features
- Real-time conversation list updates via agent WS
- Filter by status: Tất cả / Bot / Nhân viên / Đã đóng
- Conversation detail: full message history + live messages
- Agent actions: "Nhận xử lý" (assign), "Trả về bot" (return), "Đóng" (close)
- Unread badge on conversations with new visitor messages
- Settings: edit welcome message, suggested questions, theme color

### Tech
- React Router for routing
- Zustand or useContext for state (conversations, active conversation)
- Custom `useWebSocket` hook for agent WS
- Axios for REST calls

---

## 6. Implementation Order (Priority)

| # | Task | Files | Est. |
|---|------|-------|------|
| 1 | Docker Compose + project scaffolding | `docker-compose.yml`, Dockerfiles, configs | 1d |
| 2 | DB models + Alembic migration | `backend/app/models/*`, `alembic/` | 0.5d |
| 3 | Coze service | `backend/app/services/coze.py` | 1d |
| 4 | WS ConnectionManager | `backend/app/ws/manager.py` | 0.5d |
| 5 | Public chat WS + Coze flow | `backend/app/ws/chat.py` | 1.5d |
| 6 | Widget (basic chat UI) | `widget/src/*` | 2d |
| 7 | **Milestone: E2E visitor <-> Coze bot working** | | |
| 8 | REST APIs (conversations, messages, auth) | `backend/app/api/*` | 2d |
| 9 | Agent WS endpoint | `backend/app/ws/agent.py` | 1d |
| 10 | Dashboard: login + conversation list | `frontend/src/pages/*` | 1.5d |
| 11 | Dashboard: conversation detail + actions | `frontend/src/components/dashboard/*` | 2d |
| 12 | Widget config (API + settings page) | `backend/app/api/widget_config.py`, `frontend/` | 1d |
| 13 | Integration testing + polish | tests, bug fixes | 2d |
| | **Total** | | **~14d** |

---

## 7. Key Technical Decisions

1. **Single WS per visitor, single WS per agent.** No pub/sub needed for MVP. ConnectionManager holds all connections in memory. Scales to ~1000 concurrent for a single server.

2. **Coze streaming via SSE.** Coze API returns Server-Sent Events when `stream=true`. Backend parses SSE, forwards chunks to visitor WS. This gives real-time typing effect.

3. **No message queue for MVP.** Direct in-process routing. If scaling is needed later, add Redis pub/sub for cross-process WS.

4. **JWT for agent auth.** Simple, stateless. Token in Authorization header for REST, query param for WS.

5. **Widget as Shadow DOM.** Isolates CSS from host page. Alternative: iframe, but Shadow DOM is lighter.

6. **PostgreSQL JSONB for flexible fields.** `metadata`, `suggested_questions` avoid extra tables.

---

## 8. Environment Variables

```env
# Database
DATABASE_URL=postgresql+asyncpg://user:pass@db:5432/tthc_chat

# Coze API
COZE_API_BASE_URL=https://api.coze.com
COZE_BOT_ID=your_bot_id
COZE_PAT=your_personal_access_token

# Auth
JWT_SECRET=your_jwt_secret
JWT_ALGORITHM=HS256
JWT_EXPIRE_MINUTES=480

# App
CORS_ORIGINS=["http://localhost:3000","http://localhost:3001"]
```

---

## Unresolved Questions

1. **Coze API exact version** - Need to verify `/v3/chat` vs `/v1/chat` and SSE format from actual Coze documentation.
2. **File uploads** - Should citizens be able to upload documents? Excluded from MVP.
3. **Multiple Coze bots** - One bot covers all TTHC, or separate bots per category?
4. **Notification sounds** - Agent dashboard audio alerts for new messages?
5. **Rate limiting** - Should public chat have anti-abuse rate limiting? Recommend adding basic IP-based limiting.
6. **Data retention** - How long to keep conversation history?
7. **Coze conversation limits** - Does Coze impose limits on conversation length or API calls?
