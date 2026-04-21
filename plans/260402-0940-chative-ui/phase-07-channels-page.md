# Phase 07: Channels Page + Live Widget Preview

## Context Links
- [plan.md](./plan.md)
- [Phase 02](./phase-02-app-shell-sidebar.md)
- [WidgetSettings.tsx](/home/dmin/Tu-van-TTHC/frontend/src/components/WidgetSettings.tsx)
- [Widget source](/home/dmin/Tu-van-TTHC/widget/src/)
- [Widget config API](/home/dmin/Tu-van-TTHC/backend/app/api/widget_config.py)

## Overview
- **Priority:** P1
- **Status:** Pending
- **Effort:** 5h
- **Blocked by:** Phase 2

Build a Channels page with: widget configuration form (migrated from WidgetSettings), LIVE widget preview that updates in real-time as settings change, Coze bot integration config, and platform connection cards.

## Key Insights
- Existing WidgetSettings.tsx has working form + API calls to GET/PUT `/api/widget-config`
- Widget project at `/widget/` runs on port 5174 — can embed via iframe for live preview
- Alternative: build a mini preview component that mimics widget appearance (more reliable, no cross-origin issues)
- Coze bot config: COZE_BOT_ID and COZE_PAT are backend env vars, not user-configurable from frontend — show status only
- Backend `widget_config` model has: welcome_message, suggested_questions, header_title, header_subtitle, theme_color, widget_position

## Requirements

### Functional
- **Widget Config section**: Migrate WidgetSettings form, add Tailwind styling
- **Live Preview**: Mini widget preview on right side that updates as user edits form fields (no save required for preview)
- **Coze Bot section**: Show bot connection status, bot ID (masked), test connection button (mock)
- **Platform Connections**: Cards for channels: Web Widget (active), Facebook Messenger (coming soon), Zalo OA (coming soon)
- **Embed Code section**: Copyable script tag for embedding widget

### Non-functional
- Preview updates within 100ms of form field change (no debounce on preview, debounce on API save)
- Form saves via existing PUT /api/widget-config

## Architecture

### Layout
```
┌─────────────────────────────────────────────────────────────┐
│ Channels                                            [Save]  │
├────────────────────────────────┬────────────────────────────┤
│ Left: Config Form (scrollable) │ Right: Live Preview (fixed)│
│                                │                            │
│ ┌── Widget Appearance ──────┐  │  ┌──────────────────────┐  │
│ │ Header title              │  │  │ ╔══════════════════╗ │  │
│ │ Header subtitle           │  │  │ ║ Header Title     ║ │  │
│ │ Theme color               │  │  │ ║ Subtitle         ║ │  │
│ │ Position                  │  │  │ ╠══════════════════╣ │  │
│ │ Welcome message           │  │  │ ║ Welcome msg...   ║ │  │
│ │ Suggested questions       │  │  │ ║                  ║ │  │
│ └───────────────────────────┘  │  │ ║ [Suggestion 1]   ║ │  │
│                                │  │ ║ [Suggestion 2]   ║ │  │
│ ┌── Coze Bot ───────────────┐  │  │ ╠══════════════════╣ │  │
│ │ Status: Connected ●       │  │  │ ║ [Type message..] ║ │  │
│ │ Bot ID: coze_***          │  │  │ ╚══════════════════╝ │  │
│ │ [Test Connection]         │  │  └──────────────────────┘  │
│ └───────────────────────────┘  │                            │
│                                │  Position: bottom-right    │
│ ┌── Platforms ──────────────┐  │                            │
│ │ [Web Widget ✓] [Zalo 🔒] │  │                            │
│ │ [Messenger 🔒]           │  │                            │
│ └───────────────────────────┘  │                            │
│                                │                            │
│ ┌── Embed Code ─────────────┐  │                            │
│ │ <script src="...">        │  │                            │
│ │            [Copy]         │  │                            │
│ └───────────────────────────┘  │                            │
├────────────────────────────────┴────────────────────────────┤
```

### Data Flow
```
ChannelsPage
  ├── config state (from GET /api/widget-config)
  ├── localConfig state (tracks unsaved changes for live preview)
  │
  ├── ChannelWidgetConfigForm
  │     ├── reads: localConfig
  │     └── writes: setLocalConfig (every keystroke)
  │
  ├── ChannelWidgetPreview
  │     ├── reads: localConfig (renders mini widget)
  │     └── pure display component
  │
  ├── ChannelCozeSection
  │     ├── reads: connection status (mock)
  │     └── writes: test connection (mock)
  │
  ├── ChannelPlatformCards
  │     └── static cards with status badges
  │
  └── ChannelEmbedCode
        └── reads: server URL for embed snippet
```

## Related Code Files

### Files to Create
- `src/pages/channels-page.tsx` — replaces placeholder (~120 lines)
- `src/components/channels/channel-widget-config-form.tsx` — migrated from WidgetSettings (~150 lines)
- `src/components/channels/channel-widget-preview.tsx` — live mini widget (~150 lines)
- `src/components/channels/channel-coze-section.tsx` (~60 lines)
- `src/components/channels/channel-platform-cards.tsx` (~60 lines)
- `src/components/channels/channel-embed-code.tsx` (~40 lines)

### Files to Delete (after migration)
- `src/components/WidgetSettings.tsx` — logic migrated to channel-widget-config-form.tsx

## Implementation Steps

1. **Create `channel-widget-preview.tsx`**
   - Pure component: receives WidgetConfig, renders mini chat widget UI
   - Mimics actual widget appearance: header bar (with theme_color), welcome message bubble, suggested question chips, input bar
   - Scaled to fit ~320px width panel
   - Updates instantly on prop changes

2. **Create `channel-widget-config-form.tsx`**
   - Port all form fields from WidgetSettings.tsx
   - Replace inline styles with Tailwind
   - Calls `onChange` prop on every field change (for live preview)
   - Save button calls PUT /api/widget-config

3. **Create `channel-coze-section.tsx`**
   - Connection status indicator (green dot + "Connected" or red + "Disconnected")
   - Bot ID display (masked: show first 4 chars + "***")
   - "Test Connection" button (mock: shows success toast after 1s)

4. **Create `channel-platform-cards.tsx`**
   - 3 cards: Web Widget (active, green badge), Zalo OA (coming soon, gray), Facebook Messenger (coming soon, gray)
   - Each card: icon, name, status badge, description

5. **Create `channel-embed-code.tsx`**
   - Readonly code block with embed `<script>` tag
   - Copy button (uses navigator.clipboard)

6. **Create `channels-page.tsx`**
   - Split layout: left form (60%) + right preview (40%)
   - Load config from API on mount
   - localConfig state for instant preview updates
   - Save button persists to API

7. **Delete WidgetSettings.tsx**

8. **Run typecheck**

## Todo List

- [ ] Create channel-widget-preview.tsx (live mini widget)
- [ ] Create channel-widget-config-form.tsx (migrated from WidgetSettings)
- [ ] Create channel-coze-section.tsx
- [ ] Create channel-platform-cards.tsx
- [ ] Create channel-embed-code.tsx
- [ ] Create channels-page.tsx
- [ ] Delete WidgetSettings.tsx
- [ ] Verify live preview updates in real-time
- [ ] Verify save persists to backend API
- [ ] Run typecheck — zero errors

## Success Criteria
- Editing form fields instantly updates the live preview (no save required)
- Save button persists config to backend (PUT /api/widget-config)
- Preview accurately reflects: theme color, header title/subtitle, welcome message, suggested questions, position
- Coze bot section shows connection status
- Embed code is copyable
- Platform cards render with correct status

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Preview doesn't match actual widget | Medium | Medium | Build preview to match widget/src structure; compare visually |
| iframe approach has CORS issues | N/A | N/A | Using built-in mini preview component instead of iframe |
| Color picker browser inconsistency | Low | Low | Fallback to text input (already exists in WidgetSettings) |

## Security Considerations
- Embed code shows server URL — ensure it points to production URL in production
- Coze bot credentials stay on backend — never exposed to frontend

## Next Steps
- When Zalo/Messenger integrations are built, platform cards become clickable setup flows
