# Channel (Kênh) Feature Architecture Map

## 1. Backend Endpoints

### Widget Config Routes (`/api/widget-config`)

**GET** `/` (public)  
Response: `WidgetConfigPublicResponse`
- Returns first active channel config for widget embedding

**GET** `/channels` (auth required)  
Returns: `[{id: UUID, channel_name: string}]`
- Authenticated endpoint to list channels for filtering

**GET** `/list` (admin)  
Response: `WidgetConfigResponse[]`
- List all channels; GET `/widget-config/list` line 59-66

**POST** `/create` (admin)  
Request: `WidgetConfigCreate`  
Response: `WidgetConfigResponse`  
- Line 69-80; creates new channel

**GET** `/{config_id}` (admin)  
Response: `WidgetConfigResponse`  
- Line 83-94; fetch single channel

**PUT** `/{config_id}` (admin)  
Request: `WidgetConfigUpdate`  
Response: `WidgetConfigResponse`  
- Line 97-116; primary edit endpoint

**DELETE** `/{config_id}` (admin)  
- Line 119-132; soft-delete support

**PUT** `/` (legacy/admin)  
- Line 138-161; backward-compat; updates active config only

### Visitor/Customer Model Routes (`/api/visitors`)

**PATCH** `/{visitor_id}` (auth)  
Request: `VisitorUpdateRequest`  
Response: serialized visitor  
- Line 163-182 in `/backend/app/api/visitors.py`
- Updates: name, phone, email, country, city, timezone, gender, birthday, labels, notes, avatar_url
- **Key**: Customer name+phone saved here after collection from chat

**GET** `/{visitor_id}` (auth)  
- Line 149-160; fetch visitor profile

**GET** `/live` (auth)  
- Line 104-146; live visitors with active conversation status

**POST** `/{visitor_id}/labels` (auth)  
- Line 185-206; add label to visitor

## 2. DB Models

### WidgetConfig Model
File: `/backend/app/models/widget_config.py` lines 9-29

**Table**: `widget_configs`

**Fields**:
- `id` (UUID, PK)
- `channel_name` (String 100) — channel display name
- `welcome_message` (Text)
- `suggested_questions` (JSONB array)
- `header_title` (String 200)
- `header_subtitle` (String 200)
- `theme_color` (String 7) — hex color
- `widget_position` (String 20) — "bottom-right"|"bottom-left"
- `is_active` (Boolean)
- `updated_at` (DateTime)

**Missing fields for customer-info-collection**:
- No `require_lead_form` or `lead_form_mode` field
- No `lead_form_fields` config (name/phone/email toggles)
- No `lead_form_intro_text`
- No `lead_form_required` boolean
- **Status**: Lead form UI exists in frontend but NOT persisted to DB

### Visitor Model
File: `/backend/app/models/visitor.py` lines 10-31

**Table**: `visitors`

**Fields**:
- `id` (UUID, PK)
- `session_id` (String 255, unique index) — browser session ID
- `name` (String 100) — **customer name collected from chat**
- `phone` (String 20) — **customer phone collected from chat**
- `type` (String 20) — 'guest'|'lead'|'customer'
- `email`, `country`, `city`, `timezone`, `gender`, `birthday`, `labels`, `notes`, `avatar_url`
- Created/updated timestamps from `TimestampMixin`

### Conversation Model
File: `/backend/app/models/conversation.py` lines 10-26

**Key field**:
- `channel_id` (UUID FK to `widget_configs.id`) — line 16
- `visitor_id` (UUID FK to `visitors.id`)
- `status` ('bot'|'agent'|'closed'|'spam')

## 3. Frontend: Channel Edit/Management

**Page**: `/frontend/src/pages/channels-page.tsx` (534 lines)

**URL**: `/channels`

**Data loading** (lines 62-82):
```
GET /api/widget-config/list → WidgetConfig[]
```
Falls back to `GET /api/widget-config` if list unavailable.

**Save flow** (lines 146-161):
```
PUT /api/widget-config/{selectedChannelId}
```
Full config object sent; response updates channels list.

**Cancel button** (lines 163-166):
- Resets `config` state to original from channels array
- **No dirty state tracking** — buttons always visible

**Save/Cancel buttons**:
- Lines 406-418
- Always visible if channel selected
- Save disabled only during `saving` state
- No conditional hide based on dirty changes

**Sections (collapsible tabs)**:
- Appearance (line 422)
- Behavior (line 426)
- Lead form (line 430)
- Offline message (line 434)
- Language (line 438)
- Notification (line 442)
- Installation (line 446)
- Bot integration (line 450)
- Danger zone (line 454)

**Lead form tab**: `channels-lead-form-tab.tsx` (109 lines)
- UI shows: mode (disabled|skippable|non-skippable), intro text, field toggles (name/email/phone), GDPR
- **Problem**: No persistence — state lost on page reload; doesn't load from DB

## 4. Frontend: Test Chat Pages

**Widget Demo Page**: `/frontend/src/pages/widget-demo-page.tsx`  
- URL: `/widget-demo`
- Renders widget in iframe at `${protocol}//${hostname}:5174`
- **No customer-info form rendering** in this page
- Link from channels-page line 391-398: "Xem demo" button

**Widget Preview Component**: `/frontend/src/components/channels/channels-widget-preview.tsx`  
- Static preview; read-only
- Shows welcome message, suggestions, input (disabled)
- **Does NOT render lead form**

**WebSocket chat handler**: `/backend/app/ws/chat.py`  
- Line 19: `@router.websocket("/ws/chat/{session_id}")`
- Query param: `channel_id` (optional)
- **No customer-info collection on connection**
- Accepts "init" message (line 75-81) with custom bot credentials for testing

## 5. Nav/Links to Test Chat

From channels-page.tsx:
- Line 391-398: `<a href="/widget-demo">` — opens demo in new tab
- **No per-channel test button** — single global demo only

From channels-page nav sidebar:
- Line 222-351: Channel dropdown (no test links)
- Line 325-350: Settings TOC (no test links)

## 6. Mismatches: FE vs BE

| Issue | Details |
|-------|---------|
| **Lead form missing fields** | `channels-lead-form-tab.tsx` UI has mode/intro/fields but WidgetConfig model (line 9-29) has NO corresponding DB columns. Form never saved. |
| **No require_lead_form flag** | FE can set mode="non-skippable" but no mode field in `WidgetConfigUpdate` schema. |
| **Customer info POST missing** | Visitor.name/phone can be PATCH'd (`/api/visitors/{id}`) but no dedicated endpoint to POST customer info from chat. |
| **No lead-form rendering in chat widget** | Widget preview (line 9-173) never renders form. WebSocket handler (chat.py line 19) never prompts for customer info. |
| **Global test URL only** | `/widget-demo` has no channel context. Should be `/widget-demo?channel_id={id}` or `/channels/{id}/demo`. |
| **Lead form state lost** | Lead form tab changes aren't persisted; state object only in React memory. |

## Summary

- **Backend**: Visitor model ready (name/phone fields exist; PATCH endpoint line 163-182)
- **Conversation model**: Links to channel_id (line 16) ✓
- **Missing**: WidgetConfig fields for lead form config, no endpoint to collect customer info during chat
- **Frontend**: Lead form UI designed but non-functional; not connected to backend persistence
- **Navigation**: No per-channel test chat link; only global demo at `/widget-demo`
