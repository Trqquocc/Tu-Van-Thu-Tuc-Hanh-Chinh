# Channel Architecture Exploration Report

**Date:** 2026-04-04  
**Scope:** Complete channel system across backend, frontend, and widget  
**Focus:** Models, schemas, API endpoints, services, and customer data collection

---

## Executive Summary

The project implements a **multi-channel chat platform** where channels are managed widget configurations (stored as `WidgetConfig` in the database). Each channel represents an independent chat interface that can be embedded on a website. Conversations are linked to channels, and customer data is collected through visitor profiles during the chat flow.

**Key Components:**
- Backend: FastAPI with PostgreSQL, channel CRUD operations, WebSocket chat
- Frontend: React admin panel for channel management with comprehensive settings
- Widget: Lightweight embeddable React component that loads config and connects to chat
- Database: Channel model (WidgetConfig), conversation linking, visitor data collection

---

## 1. Backend Channel Architecture

### 1.1 Database Schema

#### WidgetConfig Model
**File:** `/home/dmin/Tu-van-TTHC/backend/app/models/widget_config.py`

```python
class WidgetConfig(Base):
    __tablename__ = "widget_configs"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    channel_name = Column(String(100), default="default")
    welcome_message = Column(Text, default="...")
    suggested_questions = Column(JSONB, default=[...])
    header_title = Column(String(200), default="Tư vấn Thủ tục Hành chính")
    header_subtitle = Column(String(200), default="Thành phố Đà Nẵng")
    theme_color = Column(String(7), default="#0066CC")
    widget_position = Column(String(20), default="bottom-right")
    is_active = Column(Boolean, default=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now())
```

**Key fields:**
- `channel_name`: Display name for the channel
- `welcome_message`: Initial greeting shown to visitors
- `suggested_questions`: List of quick-reply questions (JSONB array)
- `theme_color`: Hex color for UI (affects widget appearance)
- `widget_position`: CSS position (bottom-right, bottom-left, etc.)
- `is_active`: Enable/disable channel

#### Conversation Model
**File:** `/home/dmin/Tu-van-TTHC/backend/app/models/conversation.py`

```python
class Conversation(Base, TimestampMixin):
    __tablename__ = "conversations"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    visitor_id = Column(UUID(as_uuid=True), ForeignKey("visitors.id"), nullable=False)
    assigned_agent_id = Column(UUID(as_uuid=True), ForeignKey("agents.id"), nullable=True)
    channel_id = Column(UUID(as_uuid=True), ForeignKey("widget_configs.id"), nullable=True)
    status = Column(String(20), default="bot")  # 'bot' | 'agent' | 'closed' | 'spam'
    topic = Column(String(200), nullable=True)
    
    # Relationships
    channel = relationship("WidgetConfig", foreign_keys=[channel_id])
    visitor = relationship("Visitor", back_populates="conversations")
```

**Key linking:**
- `channel_id` (FK to WidgetConfig): Which channel the conversation occurred on
- `visitor_id` (FK to Visitor): Who the conversation is with
- `status`: Tracks routing (bot, agent, closed, spam)

#### Visitor Model
**File:** `/home/dmin/Tu-van-TTHC/backend/app/models/visitor.py`

```python
class Visitor(Base, TimestampMixin):
    __tablename__ = "visitors"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_id = Column(String(255), unique=True, nullable=False, index=True)
    name = Column(String(100))
    type = Column(String(20), default="guest")  # 'guest' | 'lead' | 'customer'
    
    # Customer data fields
    phone = Column(String(20), nullable=True)
    email = Column(String(255), nullable=True)
    country = Column(String(100), nullable=True)
    city = Column(String(100), nullable=True)
    timezone = Column(String(50), nullable=True)
    gender = Column(String(20), nullable=True)
    birthday = Column(String(20), nullable=True)
    labels = Column(JSONB, default=[])
    notes = Column(Text, nullable=True)
    avatar_url = Column(String(500), nullable=True)
    metadata = Column("metadata", JSONB, default={})
```

**Customer data collection:**
- Extended profile fields for lead generation
- Type classification (guest → lead → customer)
- Labels for tagging/segmentation
- Metadata JSONB for flexible extensions

### 1.2 API Endpoints

**File:** `/home/dmin/Tu-van-TTHC/backend/app/api/widget_config.py`

**Public Endpoints (no auth required):**

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/widget-config` | GET | Get active widget configuration (used by embedded widget) |

**Agent Endpoints (authenticated):**

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/widget-config/channels` | GET | List all active channels with IDs and names |

**Admin Endpoints (require admin role):**

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/widget-config/list` | GET | List all channels with full details |
| `/api/widget-config/create` | POST | Create new channel |
| `/api/widget-config/{config_id}` | GET | Get single channel |
| `/api/widget-config/{config_id}` | PUT | Update channel configuration |
| `/api/widget-config/{config_id}` | DELETE | Delete channel |
| `/api/widget-config` | PUT | Legacy: update active config (backward compat) |

**Request/Response Schemas:**

```python
class WidgetConfigCreate(BaseModel):
    channel_name: str = "Kênh mới"
    welcome_message: str = "Xin chào!..."
    suggested_questions: list[str] = []
    header_title: str = "Tư vấn TTHC"
    header_subtitle: str = "Hỗ trợ 24/7"
    theme_color: str = "#7C3AED"
    widget_position: str = "bottom-right"

class WidgetConfigUpdate(BaseModel):
    channel_name: str | None = None
    welcome_message: str | None = None
    suggested_questions: list[str] | None = None
    header_title: str | None = None
    header_subtitle: str | None = None
    theme_color: str | None = None
    widget_position: str | None = None
    is_active: bool | None = None

class WidgetConfigResponse(BaseModel):
    id: UUID
    channel_name: str
    welcome_message: str
    suggested_questions: list[str]
    header_title: str
    header_subtitle: str
    theme_color: str
    widget_position: str
    is_active: bool

class WidgetConfigPublicResponse(BaseModel):  # Minimal response for widget
    id: UUID
    welcome_message: str
    suggested_questions: list[str]
    header_title: str
    header_subtitle: str
    theme_color: str
    widget_position: str
```

### 1.3 Service Layer

**File:** `/home/dmin/Tu-van-TTHC/backend/app/services/conversation.py`

**Key Functions:**

```python
async def get_or_create_conversation(
    db: AsyncSession, 
    visitor: Visitor, 
    channel_id: str | None = None
) -> tuple[Conversation, bool]:
    """Get active conversation or create new one for visitor.
    Returns (conversation, is_new).
    Links conversation to channel if provided."""
    # Returns True for new conversation
    
async def list_conversations(
    db: AsyncSession,
    status_filter: str | None = None,
    agent_id: UUID | None = None,
) -> list[dict]:
    """List conversations with channel information included.
    Loads channel relationships eagerly."""
    # Returns dicts with channel_id and channel_name
    
async def get_conversation_with_messages(
    db: AsyncSession, 
    conversation_id: UUID
) -> Conversation | None:
    """Get conversation with all related data including channel."""
```

### 1.4 WebSocket Chat Handler

**File:** `/home/dmin/Tu-van-TTHC/backend/app/ws/chat.py`

**Flow:**
1. Client connects to `/ws/chat/{session_id}?channel_id={channel_id}`
2. System creates visitor and conversation linked to channel
3. WebSocket broadcasts new conversation to agents with channel info
4. Messages are routed to Coze bot or assigned agent based on status

**Key Channel Usage:**
- Channel ID passed as query parameter in WebSocket URL
- Conversation created with `channel_id` on first message
- New conversation notification includes `channel_name` for agents
- Lazy conversation creation updates channel_id if provided

```python
@router.websocket("/ws/chat/{session_id}")
async def websocket_chat(
    ws: WebSocket, 
    session_id: str, 
    channel_id: str | None = Query(None)
):
    visitor = await get_or_create_visitor(db, session_id)
    conversation, is_new = await get_or_create_conversation(
        db, visitor, channel_id=channel_id  # Links to channel
    )
```

---

## 2. Frontend Channel Management

### 2.1 Main Page

**File:** `/home/dmin/Tu-van-TTHC/frontend/src/pages/channels-page.tsx`

**Features:**
- Multi-channel dropdown selector
- Individual channel configuration UI
- Settings table of contents (TOC) with smooth scrolling
- Live widget preview on right sidebar
- Create/delete channel dialogs
- Save/cancel actions with toast notifications

**State Management:**
```typescript
const [channels, setChannels] = useState<WidgetConfig[]>([]);
const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
const [config, setConfig] = useState<WidgetConfig>(DEFAULT_CONFIG);
const [activeSection, setActiveSection] = useState<SectionId>(SECTIONS[0].id);
```

**Settings Sections (9 tabs):**
1. **Giao diện** (Appearance) - Colors, theme, styling
2. **Hành vi** (Behavior) - Widget positioning, animation
3. **Thu thập KH** (Lead Form) - Customer data collection
4. **Ngoài giờ** (Offline Message) - Out-of-hours messaging
5. **Ngôn ngữ** (Language) - Multi-language support
6. **Thông báo** (Notifications) - Alert settings
7. **Cài đặt mã** (Installation) - Embed code for various platforms
8. **Tích hợp Bot** (Bot Integration) - Coze bot configuration
9. **Vùng nguy hiểm** (Danger Zone) - Delete channel

**API Calls:**
```typescript
// Load channels
GET /api/widget-config/list  → WidgetConfig[]
GET /api/widget-config       → WidgetConfig (fallback)

// CRUD operations
POST /api/widget-config/create  → WidgetConfig
GET /api/widget-config/{id}     → WidgetConfig
PUT /api/widget-config/{id}     → WidgetConfig
DELETE /api/widget-config/{id}  → 204 No Content
```

### 2.2 Channel Configuration Components

All in `/home/dmin/Tu-van-TTHC/frontend/src/components/channels/`:

| Component | Purpose |
|-----------|---------|
| `channels-page.tsx` | Main page and layout |
| `channels-appearance-tab.tsx` | Theme, colors, header text |
| `channels-behavior-tab.tsx` | Animation, positioning, timing |
| `channels-lead-form-tab.tsx` | Customer data form fields |
| `channels-offline-message-tab.tsx` | Out-of-hours messaging |
| `channels-language-tab.tsx` | Translations for all messages |
| `channels-notification-tab.tsx` | Agent notification settings |
| `channels-installation-tab.tsx` | Platform-specific embed codes |
| `channels-bot-integration.tsx` | Coze bot management |
| `channels-danger-zone-tab.tsx` | Delete channel |
| `channels-widget-preview.tsx` | Live preview of widget |
| `channels-bot-card.tsx` | Bot info display |
| `channels-bot-form.tsx` | Bot add/edit form |
| `channels-color-picker.tsx` | Color selection UI |
| `channels-icon-selector.tsx` | Icon chooser |
| `channels-avatar-upload.tsx` | Bot avatar upload |
| `channels-collapsible-section.tsx` | Expandable section wrapper |
| `channels-translation-editor.tsx` | Multi-language text editor |

### 2.3 Type Definitions

**File:** `/home/dmin/Tu-van-TTHC/frontend/src/types/index.ts`

```typescript
export interface WidgetConfig {
  id?: string;
  channel_name?: string;
  welcome_message: string;
  suggested_questions: string[];
  header_title: string;
  header_subtitle: string;
  theme_color: string;
  widget_position: string;
  is_active?: boolean;
}

export interface Conversation {
  id: string;
  visitor_id: string;
  assigned_agent_id: string | null;
  status: 'bot' | 'agent' | 'closed' | 'spam';
  channel_id: string | null;
  channel_name: string | null;
  // ... other fields
}

export type VisitorType = 'guest' | 'lead' | 'customer';

export interface Visitor {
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
  labels: string[];
  notes: string | null;
  avatar_url: string | null;
}
```

---

## 3. Widget (Embeddable Chat Component)

### 3.1 Architecture

**File:** `/home/dmin/Tu-van-TTHC/widget/src/Widget.tsx`

**Mount Methods:**

1. **Programmatic API:**
   ```typescript
   export function mountTTHCChat(el: HTMLElement, serverUrl: string): void
   ```

2. **Auto-mount via Script Tag:**
   ```html
   <script src="widget.js" data-server="https://api.example.com"></script>
   ```
   - Auto-discovers script tag with `data-server` attribute
   - Creates shadow DOM host element
   - Mounts React component inside

### 3.2 Widget Flow

**Initialization:**
1. Load widget config from `/api/widget-config` (public endpoint)
2. Create/retrieve session ID from localStorage (tthc_session_id)
3. Connect WebSocket to `/ws/chat/{session_id}?channel_id={channel_id}`

**Session Management:**
```typescript
function getOrCreateSessionId(): string {
  const KEY = 'tthc_session_id';
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = generateUuid();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    // localStorage may be blocked (cross-origin iframe) → in-memory fallback
    return generateUuid();
  }
}
```

**WebSocket Communication:**

```typescript
const wsUrl = `${wsBase}/ws/chat/${sessionId.current}?channel_id=${config.id}`;

ws.onmessage = (event) => {
  const data: WsMessage = JSON.parse(event.data);
  
  switch (data.type) {
    case 'typing':        // Bot is typing
      setIsTyping(true);
      break;
    case 'stream':        // Streaming response chunk
      appendStreamingContent(data.content);
      break;
    case 'message':       // Final message from bot/agent
      finalizeMessage(data);
      break;
    case 'status_change': // Agent took over / conversation closed
      updateStatus(data.status);
      break;
  }
};
```

**Message Sending:**
```typescript
function handleSend(text: string) {
  if (!wsRef.current?.open) return;
  
  // Optimistic UI update
  setMessages(prev => [...prev, {
    id: generateUuid(),
    sender_type: 'visitor',
    content: text,
    created_at: new Date().toISOString(),
  }]);
  
  // Send over WebSocket
  wsRef.current.send(JSON.stringify({ 
    type: 'message', 
    content: text 
  }));
}
```

### 3.3 UI Components

**ChatWindow** (`/home/dmin/Tu-van-TTHC/widget/src/components/ChatWindow.tsx`)
- Styled fixed-position container
- Header with config theme color
- Message list / welcome screen
- Input bar with send button
- Connection status indicator
- Animations: slide-up on open

**WelcomeScreen** (`/home/dmin/Tu-van-TTHC/widget/src/components/WelcomeScreen.tsx`)
- Displays config.welcome_message
- Shows config.header_title and subtitle
- Renders suggested_questions as clickable buttons
- Avatar badge with theme color

**ChatBubble** (`/home/dmin/Tu-van-TTHC/widget/src/components/ChatBubble.tsx`)
- Fixed floating button with theme color
- Click toggles ChatWindow
- Positioned via config.widget_position

**MessageList** (`/home/dmin/Tu-van-TTHC/widget/src/components/MessageList.tsx`)
- Displays messages with sender type styling
- Handles streaming/typing indicators
- Auto-scrolls to newest message

### 3.4 Types

**File:** `/home/dmin/Tu-van-TTHC/widget/src/types.ts`

```typescript
export interface WidgetConfig {
  id?: string;
  welcome_message: string;
  suggested_questions: string[];
  header_title: string;
  header_subtitle: string;
  theme_color: string;
  widget_position: string;
}

export interface ChatMessage {
  id: string;
  sender_type: 'visitor' | 'bot' | 'agent';
  content: string;
  created_at: string;
  isStreaming?: boolean;
}

export interface WsMessage {
  type: 'message' | 'stream' | 'typing' | 'status_change';
  sender_type?: string;
  content?: string;
  id?: string;
  status?: string;
}
```

---

## 4. Customer Data Collection

### 4.1 Visitor Data Model

Customer information is collected through the **Visitor** model and stored in PostgreSQL:

**Core Fields:**
- `name`: Customer name
- `type`: Classification (guest → lead → customer)
- `phone`: Phone number
- `email`: Email address
- `country`, `city`: Location
- `timezone`: Timezone
- `gender`: Gender
- `birthday`: Birth date
- `labels`: Tags for segmentation (JSONB array)
- `notes`: Internal notes
- `avatar_url`: Profile picture
- `metadata`: Flexible JSONB for extensions

**Collection Points:**

1. **Lead Form Tab** (Frontend UI)
   - File: `/home/dmin/Tu-van-TTHC/frontend/src/components/channels/channels-lead-form-tab.tsx`
   - Configurable form modes:
     - **Non-skippable**: Required form before chatting
     - **Skippable**: Optional form (can skip)
     - **Disabled**: No form
   - Selectable fields:
     - Name (always available)
     - Email (toggle)
     - Phone (toggle)
     - GDPR consent checkbox (toggle)
   - Customizable intro text

2. **Visitor API** (Backend)
   - File: `/home/dmin/Tu-van-TTHC/backend/app/api/visitors.py`
   - Endpoints:
     - `GET /api/visitors` - List with pagination
     - `GET /api/visitors/live` - Currently online visitors
     - `GET /api/visitors/{id}` - Get one visitor
     - `PATCH /api/visitors/{id}` - Update visitor data
     - `POST /api/visitors/{id}/labels` - Add label
     - `DELETE /api/visitors/{id}/labels/{label}` - Remove label

3. **Widget Integration**
   - Session ID created on first visit (stored in localStorage)
   - Visitor auto-created on WebSocket connection
   - Initial data: session_id only
   - Data enriched over time (name, email, etc.)

### 4.2 Visitor Classification

```python
type: 'guest' | 'lead' | 'customer'
```

- **Guest**: Default, no contact info provided
- **Lead**: Provided contact info (email/phone)
- **Customer**: Completed purchase or higher engagement

### 4.3 Data Flow

```
[Website Visitor]
    ↓
[Widget Embedded]
    ↓
[Session ID Generated] → localStorage
    ↓
[WebSocket Connection] → /ws/chat/{session_id}?channel_id=X
    ↓
[Visitor Auto-Created] → DB (session_id, type='guest')
    ↓
[Conversation Created] → Linked to channel_id and visitor_id
    ↓
[Chat/Lead Form]
    ↓
[Visitor Data Updated] → PATCH /api/visitors/{id}
    ↓
[Type Updated] → guest → lead → customer
    ↓
[Labels Added] → PATCH /api/visitors/{id}/labels
```

---

## 5. Database Migrations

### 5.1 Schema Evolution

**File:** `/home/dmin/Tu-van-TTHC/backend/alembic/versions/add_channel_id_to_conversations.py`

```python
def upgrade() -> None:
    op.add_column(
        "conversations",
        sa.Column("channel_id", UUID(as_uuid=True), 
                  sa.ForeignKey("widget_configs.id"), 
                  nullable=True),
    )

def downgrade() -> None:
    op.drop_column("conversations", "channel_id")
```

**Migration Chain:**
1. `987fc19569c9_add_coze_bots_table.py` - Create coze_bots table
2. `add_visitor_type_field.py` - Add visitor.type field
3. `add_channel_id_to_conversations.py` - Link conversations to channels

---

## 6. API Routes Summary

### 6.1 Route Registration

**File:** `/home/dmin/Tu-van-TTHC/backend/app/main.py`

```python
app.include_router(widget_config_router, prefix="/api/widget-config", 
                   tags=["Cấu hình widget"])
app.include_router(conversations_router, prefix="/api/conversations", 
                   tags=["Hội thoại"])
app.include_router(visitors_router, prefix="/api/visitors", 
                   tags=["Khách"])
app.include_router(ws_chat_router)  # /ws/chat/{session_id}
```

### 6.2 Complete Endpoint List

**Widget Config (Channels):**
- `GET /api/widget-config` - Public config
- `GET /api/widget-config/channels` - List (authenticated)
- `GET /api/widget-config/list` - List all (admin)
- `POST /api/widget-config/create` - Create (admin)
- `GET /api/widget-config/{id}` - Get (admin)
- `PUT /api/widget-config/{id}` - Update (admin)
- `DELETE /api/widget-config/{id}` - Delete (admin)

**Conversations:**
- `GET /api/conversations` - List with status filter
- `GET /api/conversations/{id}` - Get with messages
- `PATCH /api/conversations/{id}/assign` - Assign to agent
- `PATCH /api/conversations/{id}/return-to-bot` - Unassign
- `PATCH /api/conversations/{id}/close` - Close
- `PATCH /api/conversations/{id}/mark-spam` - Mark spam

**Visitors:**
- `GET /api/visitors` - List paginated
- `GET /api/visitors/live` - Currently online
- `GET /api/visitors/{id}` - Get one
- `PATCH /api/visitors/{id}` - Update data
- `POST /api/visitors/{id}/labels` - Add label
- `DELETE /api/visitors/{id}/labels/{label}` - Remove label

**WebSocket:**
- `WS /ws/chat/{session_id}?channel_id={id}` - Chat stream

---

## 7. File Structure Reference

### Backend
```
backend/
├── app/
│   ├── api/
│   │   ├── widget_config.py      ← Channel CRUD
│   │   ├── conversations.py       ← Conversation endpoints
│   │   └── visitors.py            ← Visitor/customer endpoints
│   ├── models/
│   │   ├── widget_config.py       ← WidgetConfig (Channel)
│   │   ├── conversation.py        ← Conversation with channel_id FK
│   │   └── visitor.py             ← Visitor with customer fields
│   ├── schemas/
│   │   ├── widget_config.py       ← Request/response DTO
│   │   └── conversation.py        ← Conversation DTO
│   ├── services/
│   │   └── conversation.py        ← Business logic
│   ├── ws/
│   │   └── chat.py                ← WebSocket handler
│   └── main.py                    ← Route registration
└── alembic/versions/
    ├── add_channel_id_to_conversations.py
    └── add_visitor_type_field.py
```

### Frontend
```
frontend/src/
├── pages/
│   └── channels-page.tsx          ← Main channel management UI
├── components/channels/
│   ├── channels-page.tsx          ← Channel layout (duplicate?)
│   ├── channels-appearance-tab.tsx
│   ├── channels-behavior-tab.tsx
│   ├── channels-lead-form-tab.tsx ← Lead form config
│   ├── channels-bot-integration.tsx
│   ├── channels-installation-tab.tsx
│   ├── channels-widget-preview.tsx ← Live preview
│   └── [11 other components]
└── types/index.ts                 ← WidgetConfig, Conversation types
```

### Widget
```
widget/src/
├── Widget.tsx                     ← Main component
├── index.tsx                      ← Auto-mount script
├── types.ts                       ← WidgetConfig, ChatMessage
└── components/
    ├── ChatWindow.tsx             ← Main UI
    ├── ChatBubble.tsx             ← Floating button
    ├── WelcomeScreen.tsx          ← Welcome message + suggested Q's
    ├── MessageList.tsx            ← Chat history
    └── ChatBubble.tsx
```

---

## 8. Key Concepts

### 8.1 Channel Lifecycle

```
1. CREATE: Admin creates channel via /api/widget-config/create
   → WidgetConfig row inserted with defaults

2. CONFIGURE: Admin updates via channels-page.tsx
   → Each tab updates specific fields (appearance, behavior, etc.)
   → PUT /api/widget-config/{id} with partial updates

3. DEPLOY: Installation tab shows embed code
   → HTML snippet with <script data-server=...>
   → Widget auto-mounts and loads config

4. USE: Visitor accesses website with embedded widget
   → Widget fetches /api/widget-config (public, gets active channel)
   → Connects to /ws/chat/{session_id}?channel_id=X

5. TERMINATE: Admin deletes via danger-zone tab
   → DELETE /api/widget-config/{id}
   → Conversations remain, but channel reference becomes NULL
```

### 8.2 Session & Conversation Lifecycle

```
[Visitor visits website]
  ↓
[Widget mounts, generates/loads session_id from localStorage]
  ↓
[User opens chat bubble]
  ↓
[WebSocket connects to /ws/chat/{session_id}?channel_id=X]
  ↓
[Backend: create Visitor if not exists]
  ↓
[Backend: create Conversation if not exists (linked to channel)]
  ↓
[Broadcast new_conversation to agents]
  ↓
[Visitor types message]
  ↓
[Message sent over WS, saved to DB]
  ↓
[Coze bot responds (if status='bot')]
  ↓
[Response streamed to visitor, saved to DB]
  ↓
[Agent can take over (status → 'agent')]
  ↓
[Agent or visitor ends chat (status → 'closed')]
  ↓
[Conversation archived, visitor can restart new one]
```

### 8.3 Message Flow

```
[Widget sends] → { type: 'message', content: 'Hello' }
       ↓
[Backend receives] → save to Message table
       ↓
[Broadcast] → notify agents of new message
       ↓
[Coze chat_stream] → get response chunks
       ↓
[For each chunk] → send { type: 'stream', content: chunk }
       ↓
[Widget accumulates] → build up streaming message
       ↓
[Final message] → { type: 'message', id: X, content: 'Full response' }
       ↓
[Widget replaces streaming] → finalized message in list
```

---

## 9. Integration Points

### 9.1 Theme Customization

All theme colors flow from `WidgetConfig.theme_color`:

```
Backend DB (hex color)
    ↓
Frontend channels-page.tsx
    ↓
Widget receives in config
    ↓
Applied to: ChatWindow header, ChatBubble, buttons, suggested Q's
```

### 9.2 Suggested Questions

Stored as JSONB array in `WidgetConfig.suggested_questions`:

```
Admin edits in channels-appearance-tab.tsx
    ↓
Sent to backend as JSON array
    ↓
Stored in widget_configs.suggested_questions
    ↓
Widget loads via /api/widget-config
    ↓
Rendered as buttons in WelcomeScreen
    ↓
Clicking sends question text as message
```

### 9.3 Platform-Specific Embed

Installation tab shows hardcoded code snippets for:
- Manual (vanilla HTML/JS)
- Shopify
- WooCommerce
- WordPress
- Wix
- Squarespace
- Webflow
- Webnode

Each with placeholder `YOUR_BOT_ID` and `data-server=...`

---

## 10. Outstanding Questions / Notes

1. **Lead Form Storage**: The lead-form-tab UI is configured but actual form submission logic isn't visible in widget code. How is form data captured and saved to Visitor?

2. **Lead Form Persistence**: Where is the state of "which fields are enabled" stored? Not visible in WidgetConfig model.

3. **Visitor Type Transitions**: How does guest → lead → customer transition happen? Should happen on lead form submission or manually?

4. **Channel Names Display**: Agents see channel_name in conversation list. How is this displayed in main inbox filtering?

5. **Widget Position Flexibility**: `widget_position` stored but not actively used in ChatWindow inline styles. Is this handled by CSS classes?

6. **Translation Editor**: Language tab exists but storage mechanism for translations not visible. Are translations stored per channel in a separate table?

7. **Offline Message**: Offline-message-tab UI visible but logic for actually sending offline message not found. How are out-of-hours submissions handled?

8. **Notification Settings**: Notification-tab UI exists but actual notification dispatch logic not visible. Email/Slack webhooks?

9. **Multi-Language Support**: Frontend suggests full i18n support but only Vietnamese strings visible. What's the full i18n strategy?

10. **Conversation Filtering by Channel**: Conversation list API has no channel filter parameter. Must be filtered client-side?

---

## Summary

The channel system is well-architected with clear separation of concerns:
- **Channels** (WidgetConfig) define the UI/UX for a specific embedding
- **Conversations** link visitors to channels, tracking chat flow
- **Visitors** store customer data collected during interaction
- **Widget** loads config and maintains persistent session
- **Backend APIs** provide CRUD and real-time communication
- **Frontend** provides comprehensive admin panel for management

All components are designed for multi-tenancy and independent channel management.

