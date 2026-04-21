# Frontend & Widget Codebase Exploration Report

Date: 2026-04-02 | Focus: Widget structure, frontend dashboard, embedding, routing

---

## 1. WIDGET CODEBASE STRUCTURE

### Root Files
- **/home/dmin/Tu-van-TTHC/widget/package.json** - React 19.2.4, minimal deps (only react/react-dom)
- **/home/dmin/Tu-van-TTHC/widget/vite.config.ts** - IIFE build (self-contained bundle with React bundled in), outputs to `tthc-chat.js`
- **/home/dmin/Tu-van-TTHC/widget/tsconfig.json** - TypeScript 6.0.2

### Source Files

#### Main Entry: `/widget/src/index.tsx`
- **Auto-mount via script tag**: Finds `<script data-server="...">` and initializes widget
- **Shadow DOM isolation**: Creates host element with shadow root to isolate CSS from host page
- **Session management**: Generates or retrieves session ID from localStorage (fallback to in-memory)
- **Exports `mountTTHCChat()`**: Programmatic API for manual mounting

#### Main Widget Component: `/widget/src/Widget.tsx` (8664 bytes)
**Key features:**
- WebSocket connection to `/ws/chat/{sessionId}` (converts http/https → ws/wss)
- Fetches widget config from `/api/widget-config`
- Session ID persistence in localStorage key: `tthc_session_id`
- Message streaming with `stream` frames → upserts into message list, finalized by `message` frame
- Three message types: `message` (final), `stream` (chunk), `typing` (indicator)
- Auto-reconnect after 3s if connection drops while widget is open
- Optimistic message rendering (visitor messages added immediately)

**Props:**
```tsx
interface WidgetProps {
  serverUrl: string;
}
```

**State management:**
- `isOpen` - widget panel visibility
- `config` - WidgetConfig from server
- `messages` - ChatMessage array
- `isConnected`, `isTyping`, `streamingContent`
- `wsRef` - WebSocket reference
- `streamingIdRef` - Tracks active streaming message ID

#### Component: `/widget/src/components/ChatBubble.tsx`
- Floating action button (60px circle, fixed bottom-right)
- Reads `theme_color` from config
- Inline styles with hover scale effect (1.08x)
- SVG chat icon inside

#### Component: `/widget/src/components/ChatWindow.tsx`
- Window container (380x560px, fixed bottom-right, shadow, border-radius 16px)
- **Header**: Theme color background, avatar, titles, connection dot, close button
- **Body**: Conditional render of WelcomeScreen (no messages) or MessageList
- **Input**: Rounded input + Send button, disabled when not connected
- **Status bar**: "Đang kết nối..." shown when not connected (amber bg)
- Responsive: fullscreen on mobile (<480px)
- CSS animations injected via `<style>` tag inside shadow DOM

#### Component: `/widget/src/components/MessageList.tsx`
- Renders ChatMessage[] with auto-scroll to bottom
- Message bubbles differ by `sender_type`: 'visitor' (user color, right-aligned), 'bot'/'agent' (gray, left-aligned)
- Shows avatar for bot/agent (gray dot for bot, green circle for agent)
- Typing indicator (3 bouncing dots)
- Time labels in HH:MM format
- Cursor animation for streaming messages (`tthc-blink` keyframe)

#### Component: `/widget/src/components/WelcomeScreen.tsx`
- Shown when `messages.length === 0 && !isTyping`
- Displays: Avatar (theme color bg) + header title + subtitle + welcome message + suggested questions
- Suggested questions are clickable buttons that trigger send
- Buttons have colored border + hover fill with theme color

#### Types: `/widget/src/types.ts`
```tsx
interface WidgetConfig {
  welcome_message: string;
  suggested_questions: string[];
  header_title: string;
  header_subtitle: string;
  theme_color: string;
  widget_position: string;
}

interface ChatMessage {
  id: string;
  sender_type: 'visitor' | 'bot' | 'agent';
  content: string;
  created_at: string;
  isStreaming?: boolean;
}

interface WsMessage {
  type: 'message' | 'stream' | 'typing' | 'status_change';
  sender_type?: string;
  content?: string;
  id?: string;
  status?: string;
}
```

---

## 2. WIDGET EMBEDDING (Script Tag Approach)

### How it Works

1. **Host page includes:**
   ```html
   <script src="https://api.example.com/tthc-chat.js" data-server="https://api.example.com"></script>
   ```

2. **Widget initialization** (auto-mount in `/widget/src/index.tsx`):
   - Waits for `DOMContentLoaded`
   - Finds `<script data-server>` tag
   - Extracts server URL from `data-server` attribute
   - Creates host `<div id="tthc-chat-host">` and appends to `<body>`
   - Attaches shadow root for CSS isolation
   - Calls `mountTTHCChat(mountPoint, serverUrl)`

3. **Session persistence:**
   - Session ID stored in `localStorage` key: `tthc_session_id`
   - If localStorage blocked (cross-origin iframe), falls back to in-memory UUID
   - UUID v4 generated inline (no external dependency)

4. **Z-index & Positioning:**
   - Host: `z-index: 2147483647` (max int)
   - Chat window: `z-index: 2147483646`
   - `pointer-events: none` on host, `auto` on children

---

## 3. FRONTEND DASHBOARD STRUCTURE

### Root: `/home/dmin/Tu-van-TTHC/frontend/src/`

#### App Router (App.tsx)
**Routes:**
- `/login` → LoginPage
- `/inbox` → InboxPage (default, post-login)
- `/customers` → CustomersPage
- `/reports` → ReportsPage
- `/agents` → AgentsPage
- `/channels` → ChannelsPage
- `/knowledge-base` → KnowledgeBasePage
- `/workflow` → WorkflowPage
- `/settings` → SettingsPage
- `/test-session` → TestSessionPage (demo/testing)

All protected by AppShell layout which checks `AuthProvider` for `currentAgent`

#### Layouts
- **AppShell** (`/layouts/app-shell.tsx`): Authenticated layout with SidebarNavigation + Outlet
  - Checks `isLoading` and `currentAgent` from auth context
  - Shows loading screen or redirects to /login if not authenticated
  - Main content in `<Outlet />`

#### Pages (10 main pages)
All located in `/frontend/src/pages/`

1. **login-page.tsx** - Authentication form
2. **inbox-page.tsx** - Main agent dashboard with 3-column layout:
   - Left: Filter sidebar (status, assignee, labels)
   - Middle: Conversation list with metadata (last message, unread count, status badge)
   - Right: Chat area + customer profile panel
   - Tracks WebSocket events: `new_message`, `conversation_updated`, `new_conversation`

3. **customers-page.tsx** - Customer management
4. **reports-page.tsx** - Analytics dashboards (team/individual performance, customer traffic)
5. **agents-page.tsx** - Agent management (list, performance cards, activity logs)
6. **channels-page.tsx** - Channel configuration (appearance, behavior, offline messages, lead forms)
7. **knowledge-base-page.tsx** - KB articles & categories
8. **workflow-page.tsx** - Automation builder (triggers, conditions, actions)
9. **settings-page.tsx** - Admin settings (profile, members, billing, preferences)
10. **test-session-page.tsx** - Demo/testing page for live chat simulation

#### Test Session Page (Debug Feature)
Path: `/frontend/src/pages/test-session-page.tsx`

**Purpose:** Manual chat testing with configurable bot ID / PAT

**Features:**
- Config bar: Bot ID, Personal Token, Visitor Name inputs
- Connect button: Creates WebSocket to `/ws/chat/{randomSessionId}`
- Chat UI: 3-column layout with messages, typing indicator, streaming
- Status indicators: Connected/Connecting/Disconnected with icons
- Clear button to reset conversation
- Auto-scroll to new messages

**WebSocket messages handled:**
- `typing` - Shows typing indicator
- `stream` + `sender_type === 'bot'` - Accumulates chunks into last message
- `message` + `sender_type === 'bot'` - Finalizes message

---

## 4. FRONTEND COMPONENTS ORGANIZATION

### `/frontend/src/components/` Structure

**Root components:**
- `sidebar-navigation.tsx` - Main nav with pages/settings

**Subdirectories (feature-based):**
- `/inbox/` - InboxFilterSidebar, InboxConversationList, InboxChatArea, InboxCustomerProfile, InboxMessageInput, InboxMessageBubble
- `/agents/` - AgentsPerformanceCard, AgentsActivityLog, AgentsInviteModal
- `/customers/` - CustomerProfilePanel, CustomersTable, VisitorsTable, CustomersFilterSidebar
- `/channels/` - ChannelsWidgetPreview, ChannelsInstallationTab, ChannelsBotIntegration, ChannelsAppearanceTab, ChannelsBehaviorTab, ChannelsOfflineMessageTab, ChannelsLeadFormTab, ChannelsLanguageTab, ChannelsNotificationTab, ChannelsDangerZoneTab
- `/knowledge-base/` - KnowledgeBaseEditor, KnowledgeBaseCategories, KnowledgeBaseArticles
- `/reports/` - ReportsIndividualPerformance, ReportsTeamPerformance, ReportsConversations, ReportsCustomerTraffic
- `/settings/` - SettingsProfileTab, SettingsPreferencesTab, SettingsCollaborationTab, SettingsBillingTab, SettingsTranslationTab, SettingsChannelsTab, SettingsMembersTab, SettingsConversationTab, SettingsCustomerTab, SettingsDeveloperTab
- `/workflow/` - WorkflowEditor, WorkflowTable, WorkflowTemplatePicker, WorkflowTriggerSelect, WorkflowConditionBuilder, WorkflowActionBuilder, WorkflowWaitCard

---

## 5. AUTHENTICATION & API

### Auth Context (`/frontend/src/contexts/auth-context.tsx`)
- Manages `currentAgent` (logged-in agent)
- Stores JWT in localStorage key: `tthc_token`
- Login endpoint: `POST /auth/login` (accepts email OR phone + password)
- Verify endpoint: `GET /auth/me` (fetches current agent profile)
- Logout: Clears token from localStorage

### API Client (`/frontend/src/api/api-client.ts`)
- Uses axios with baseURL `/api`
- Interceptor: Adds `Authorization: Bearer {token}` header
- Error handling: On 401, clears token and redirects to `/login`
- Console logging for all requests/responses

### WebSocket Hook (`/frontend/src/hooks/use-websocket.ts`)
- Connects to `/ws/agent?token={token}` for agent dashboard
- Handles: `new_message`, `conversation_updated`, `new_conversation`
- Auto-reconnect with exponential backoff (max 10 attempts, 3s delay)
- Returns: `{ lastMessage, sendMessage, isConnected }`

---

## 6. WIDGET CONFIGURATION API

### Default Config (fallback in Widget.tsx)
```tsx
{
  welcome_message: "Xin chào! Tôi có thể giúp gì cho bạn?",
  suggested_questions: [],
  header_title: "Tư vấn Thủ tục Hành chính",
  header_subtitle: "Thành phố Đà Nẵng",
  theme_color: "#0066CC",
  widget_position: "bottom-right",
}
```

### Fetch Endpoint
- `GET /api/widget-config` (called on widget mount)
- Returns WidgetConfig JSON

---

## 7. MESSAGE FLOW DIAGRAMS

### Widget → Server (Chat)
```
1. User types message → Click Send
2. handleSend() called with text
3. Optimistic msg added to state
4. WebSocket.send(JSON.stringify({ type: 'message', content: text }))
5. Server receives, processes, sends back stream/message frames
```

### Server → Widget (Chat)
```
1. Server sends: { type: 'typing' }
   → Widget shows typing indicator

2. Server sends: { type: 'stream', content: '...' }
   → Widget appends chunk to streaming message in list

3. Server sends: { type: 'message', id, content }
   → Widget replaces streaming message or appends final message
   → Clears streamingIdRef

4. Optional: { type: 'status_change', status: '...' }
   → Widget logs status (for agent takeover, etc.)
```

### Agent Dashboard ↔ Server (WebSocket)
```
/ws/agent?token={token}

Inbound messages:
- new_message: { conversation_id, message: { content, ... } }
- conversation_updated: { id, status, assigned_agent_id, ... }
- new_conversation: { id, customer_id, status, ... }

Outbound messages:
- Custom domain-specific messages (sent via sendMessage hook)
```

---

## 8. KEY TECHNICAL PATTERNS

### Session Management
- Widget: Session ID in localStorage (`tthc_session_id`)
- Dashboard: JWT token in localStorage (`tthc_token`)
- Auto-clear on 401 response

### Component State Management
- React hooks (no Redux/Zustand)
- useRef for WebSocket and timers
- useCallback for memoized handlers
- useEffect for side effects (mount, WS connect, auto-scroll)

### Styling Approach
- **Widget**: Inline styles (no external CSS) + shadow DOM for isolation
- **Dashboard**: Tailwind CSS (post-processed via @tailwindcss/vite)
- **Icons**: lucide-react in dashboard, SVG inline in widget

### Error Handling
- Widget: Graceful fallbacks (localStorage disabled → in-memory, missing config → defaults)
- Dashboard: API errors logged, 401 redirects to /login
- WebSocket: Reconnect logic with exponential backoff

### Build Configuration
- **Widget**: Vite IIFE format (self-contained, ~XXkb with React bundled)
- **Dashboard**: Vite SPA (development server + production build)

---

## 9. FILE PATH SUMMARY

### Widget Files
```
/home/dmin/Tu-van-TTHC/widget/
├── src/
│   ├── index.tsx                    (auto-mount script tag handler + API)
│   ├── Widget.tsx                   (main widget component)
│   ├── types.ts                     (WidgetConfig, ChatMessage, WsMessage)
│   └── components/
│       ├── ChatBubble.tsx           (FAB button)
│       ├── ChatWindow.tsx           (main panel container)
│       ├── MessageList.tsx          (message rendering + scroll)
│       └── WelcomeScreen.tsx        (initial state)
├── vite.config.ts                   (IIFE build, React bundled)
├── package.json                     (React 19, minimal deps)
└── tsconfig.json
```

### Frontend Files
```
/home/dmin/Tu-van-TTHC/frontend/src/
├── App.tsx                          (router definition)
├── main.tsx                         (ReactDOM.createRoot)
├── index.html                       (root element)
├── api/
│   └── api-client.ts                (axios + auth interceptors)
├── contexts/
│   └── auth-context.tsx             (JWT + currentAgent provider)
├── hooks/
│   └── use-websocket.ts             (agent WS connection)
├── layouts/
│   └── app-shell.tsx                (authenticated wrapper)
├── pages/
│   ├── login-page.tsx
│   ├── inbox-page.tsx               (main dashboard)
│   ├── customers-page.tsx
│   ├── reports-page.tsx
│   ├── agents-page.tsx
│   ├── channels-page.tsx
│   ├── knowledge-base-page.tsx
│   ├── workflow-page.tsx
│   ├── settings-page.tsx
│   └── test-session-page.tsx        (demo/testing)
└── components/
    ├── sidebar-navigation.tsx
    └── (11 subdirectories with ~50 component files)
```

---

## 10. INTEGRATION POINTS

### Widget Integration
- **Script tag**: `<script src="..." data-server="https://api.com"></script>`
- **Programmatic**: `window.mountTTHCChat(el, serverUrl)`
- **Session URL**: Connects to `/ws/chat/{sessionId}`
- **Config endpoint**: `GET /api/widget-config`

### Dashboard Integration
- **Routes**: `/inbox`, `/agents`, `/customers`, etc.
- **Auth**: `POST /auth/login`, `GET /auth/me`
- **WebSocket**: `/ws/agent?token={token}`
- **REST**: `/api/conversations`, `/api/agents`, etc. (axios)

---

## KEY INSIGHTS

1. **Widget is fully self-contained**: React bundled into IIFE, runs in shadow DOM
2. **Zero external CSS**: All styling is inline or injected via shadow DOM `<style>`
3. **Session-based chat**: Each widget instance has unique sessionId
4. **Streaming messages**: Handled via transient state (`streamingIdRef`) for smooth UX
5. **Dashboard is SPA**: React Router, context-based auth, Tailwind styling
6. **Two WebSocket channels**: `/ws/chat/{sessionId}` for widget, `/ws/agent?token={token}` for dashboard
7. **Responsive widget**: Fullscreen on mobile via CSS media query
8. **Test page included**: `/test-session` allows manual testing of bot responses

---

**Report generated:** 2026-04-02 13:20  
**Status:** Complete exploration of widget and frontend codebases
