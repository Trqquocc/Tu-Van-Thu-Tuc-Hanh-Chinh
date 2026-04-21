# Channels System - Quick Reference

## Key Files by Location

### Backend Models
- `/home/dmin/Tu-van-TTHC/backend/app/models/widget_config.py` - **Channel** (WidgetConfig)
- `/home/dmin/Tu-van-TTHC/backend/app/models/conversation.py` - Conversation + channel_id FK
- `/home/dmin/Tu-van-TTHC/backend/app/models/visitor.py` - **Customer data** (name, email, phone, etc.)

### Backend APIs
- `/home/dmin/Tu-van-TTHC/backend/app/api/widget_config.py` - **Channel CRUD** (/api/widget-config/*)
- `/home/dmin/Tu-van-TTHC/backend/app/api/conversations.py` - Conversation management
- `/home/dmin/Tu-van-TTHC/backend/app/api/visitors.py` - **Visitor/customer endpoints**
- `/home/dmin/Tu-van-TTHC/backend/app/ws/chat.py` - **WebSocket chat** (channel_id linking)

### Frontend Pages & Components
- `/home/dmin/Tu-van-TTHC/frontend/src/pages/channels-page.tsx` - **Main channel management UI**
- `/home/dmin/Tu-van-TTHC/frontend/src/components/channels/` - 18 config tab components

### Widget (Embeddable)
- `/home/dmin/Tu-van-TTHC/widget/src/Widget.tsx` - **Main widget logic**
- `/home/dmin/Tu-van-TTHC/widget/src/index.tsx` - Auto-mount via script tag
- `/home/dmin/Tu-van-TTHC/widget/src/components/` - ChatWindow, ChatBubble, WelcomeScreen

---

## Core Database Tables

```
widget_configs (= Channels)
├── id (UUID, PK)
├── channel_name (String)
├── welcome_message (Text)
├── suggested_questions (JSONB array)
├── header_title, header_subtitle (String)
├── theme_color (String, hex)
├── widget_position (String)
└── is_active (Boolean)

conversations
├── id (UUID, PK)
├── visitor_id (FK → visitors)
├── channel_id (FK → widget_configs) ← **Links conversation to channel**
├── assigned_agent_id (FK → agents)
├── status ('bot'|'agent'|'closed'|'spam')
└── topic, coze_conversation_id

visitors (= Customers)
├── id (UUID, PK)
├── session_id (String, unique)
├── name, type ('guest'|'lead'|'customer')
├── phone, email, country, city
├── timezone, gender, birthday
├── labels (JSONB array), notes, avatar_url
└── metadata (JSONB)
```

---

## API Routes

### Channel Management
```
GET    /api/widget-config              → Active config (public)
GET    /api/widget-config/channels     → List channels (agents)
GET    /api/widget-config/list         → List all (admin)
POST   /api/widget-config/create       → Create (admin)
GET    /api/widget-config/{id}         → Get one (admin)
PUT    /api/widget-config/{id}         → Update (admin)
DELETE /api/widget-config/{id}         → Delete (admin)
```

### Conversations (with channel info)
```
GET    /api/conversations              → List with channel_name
GET    /api/conversations/{id}         → Get with channel relation
PATCH  /api/conversations/{id}/assign  → Assign to agent
PATCH  /api/conversations/{id}/close   → Close
```

### Visitors (Customer Data)
```
GET    /api/visitors                   → Paginated list
GET    /api/visitors/live              → Online now
GET    /api/visitors/{id}              → Get one
PATCH  /api/visitors/{id}              → Update (name, email, etc.)
POST   /api/visitors/{id}/labels       → Add label
DELETE /api/visitors/{id}/labels/{lbl} → Remove label
```

### WebSocket
```
WS /ws/chat/{session_id}?channel_id={id} → Chat stream
```

---

## Frontend Configuration Sections (9 Tabs)

| # | Tab Name (Vietnamese) | Component File | Purpose |
|---|---|---|---|
| 1 | Giao diện | channels-appearance-tab.tsx | Colors, theme, header text |
| 2 | Hành vi | channels-behavior-tab.tsx | Position, animation timing |
| 3 | Thu thập KH | channels-lead-form-tab.tsx | **Customer form config** |
| 4 | Ngoài giờ | channels-offline-message-tab.tsx | Out-of-hours msg |
| 5 | Ngôn ngữ | channels-language-tab.tsx | Multi-language support |
| 6 | Thông báo | channels-notification-tab.tsx | Alert settings |
| 7 | Cài đặt mã | channels-installation-tab.tsx | Embed code snippets |
| 8 | Tích hợp Bot | channels-bot-integration.tsx | Coze bot management |
| 9 | Vùng nguy hiểm | channels-danger-zone-tab.tsx | Delete channel |

---

## Widget Flow

1. **Initialization**
   - Load config from `/api/widget-config` (public)
   - Generate/retrieve session_id from localStorage
   - Create shadow DOM for style isolation

2. **Connection**
   - Open WebSocket: `/ws/chat/{sessionId}?channel_id={config.id}`
   - Backend creates Visitor (if new)
   - Backend creates Conversation linked to channel

3. **Chat**
   - User sends message → `{ type: 'message', content: '...' }`
   - Backend saves message → routes to bot/agent
   - Bot responds → streams as `{ type: 'stream', content: chunk }`
   - Widget accumulates chunks, displays streaming effect

4. **Layout**
   - Fixed position (bottom-right, etc.) via ChatBubble
   - Theme color from config.theme_color
   - Suggested questions as buttons from config.suggested_questions

---

## Customer Data Collection

### Lead Form Configuration (Frontend)
- **Mode**: Non-skippable / Skippable / Disabled
- **Fields**: Name (always), Email (toggle), Phone (toggle)
- **GDPR**: Optional consent checkbox
- **Custom intro text**

### Visitor Model (Backend)
- name, email, phone
- country, city, timezone
- gender, birthday
- labels (segmentation tags)
- type ('guest'|'lead'|'customer')
- notes, avatar_url, metadata (JSONB)

### Collection Flow
```
Widget opens
  → Visitor auto-created (session_id only, type='guest')
  → Show lead form (if configured)
  → User fills form
  → PATCH /api/visitors/{id} with collected data
  → Type updated (guest → lead)
```

---

## Channel → Conversation → Visitor Relations

```
WidgetConfig (Channel)
    ↓
    └─→ Multiple Conversations (one per visitor)
            ├─→ Visitor (session_id, name, email, phone, etc.)
            └─→ Messages (visitor, bot, agent)
```

**Example**
```
Channel: "Mobile Banking Support"
  Conversation 1 (Alice): status=closed, channel_id=X, visitor_id=V1
  Conversation 2 (Bob): status=agent, channel_id=X, visitor_id=V2, assigned_agent_id=A1

Visitor V1: name="Alice", email="alice@example.com", type="lead"
Visitor V2: name="Bob", phone="+1234567890", type="customer"
```

---

## Important Details

### Session Management
- Session ID stored in localStorage: `tthc_session_id`
- Falls back to in-memory UUID if localStorage blocked (cross-origin iframe)
- One Visitor per unique session_id

### Widget Position Options
- `bottom-right` (default)
- `bottom-left`
- `top-right`
- `top-left`
- Stored in DB, but CSS classes/styling logic may be elsewhere

### Theme Color
- Hex format (e.g., `#2563EB`)
- Applied to: ChatWindow header, ChatBubble, buttons, question borders

### Suggested Questions
- Stored as JSONB array in DB
- Rendered as clickable buttons in WelcomeScreen
- Clicking sends text as visitor message

### Messages Table
Not directly in WidgetConfig but linked via Conversation:
- message.conversation_id → conversation.id
- conversation.channel_id → widget_config.id
- So: message → conversation → channel

---

## Lead Form Features (Tab 3)

**Configuration UI:**
- Mode dropdown (non-skippable, skippable, disabled)
- Toggle switches for each field
- Intro text textarea
- GDPR checkbox + custom text

**Current Status in Code:**
- UI fully implemented
- No visible widget-side form rendering (likely TODO or separate component)
- Visitor endpoints ready to accept PATCH data

---

## Coze Bot Integration (Tab 8)

**Features:**
- Add/edit/delete Coze bots
- Activate bot (make it the default)
- Platform connections (Telegram, Facebook, Zalo, LINE, Widget)
- Test session link

**Tables:**
- coze_bots: id, name, avatar_url, coze_bot_id, personal_token, is_active
- conversation.coze_conversation_id: tracks Coze session per conversation

---

## Migration Chain

1. `987fc19569c9_add_coze_bots_table.py` - Create coze_bots
2. `add_visitor_type_field.py` - Add visitor.type='guest'
3. `add_channel_id_to_conversations.py` - Add conversation.channel_id FK

---

## Architecture Diagram (Text)

```
[Website with Embedded Widget]
           ↓
    [widget/src/Widget.tsx]
           ↓
    Load /api/widget-config (public)
    Retrieve session_id from localStorage
           ↓
    Connect WebSocket:
    /ws/chat/{sessionId}?channel_id={id}
           ↓
    [Backend: app/ws/chat.py]
    Create Visitor & Conversation (linked to channel)
    Broadcast to agents
           ↓
    [Message Loop]
    Save message → Route to Coze bot → Stream response
           ↓
    [Agent Dashboard: frontend/pages/channels-page.tsx]
    Can take over conversation (status: bot → agent)
    Can view all channels in dropdown
    Can edit each channel's 9 configuration sections
           ↓
    [Admin Panel: channels-page.tsx]
    Create/update/delete channels
    Each channel has independent config
```

---

## Quick Navigation

| Need | File |
|------|------|
| Add new channel field | `backend/app/models/widget_config.py` + schema + migration |
| Change channel API behavior | `backend/app/api/widget_config.py` |
| Update widget config UI | `frontend/src/components/channels/channels-*.tsx` |
| Fix widget chat flow | `widget/src/Widget.tsx` or `widget/src/components/ChatWindow.tsx` |
| Change WebSocket channel linking | `backend/app/ws/chat.py` |
| Collect new customer field | Add to `backend/app/models/visitor.py` + UI component |
| Filter conversations by channel | `frontend/src/pages/inbox-page.tsx` (client-side or add API param) |

