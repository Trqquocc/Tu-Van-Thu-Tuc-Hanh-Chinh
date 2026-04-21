# Channel Lead Form & Test Navigation Implementation

## Files Changed

### Backend
- `backend/app/models/widget_config.py` — added 5 columns: `lead_form_mode`, `lead_form_intro`, `lead_form_fields` (JSONB), `gdpr_enabled`, `gdpr_text`
- `backend/app/schemas/widget_config.py` — added same fields to `WidgetConfigResponse`, `WidgetConfigPublicResponse`, `WidgetConfigCreate`, `WidgetConfigUpdate`. Added `LeadFormFields` sub-model.
- `backend/app/api/widget_config.py` — added `GET /api/widget-config/public/{id}` (unauthenticated, returns `WidgetConfigPublicResponse`)
- `backend/app/api/visitors_public.py` — **new file**: `POST /api/visitors/public` (no auth) creates/upserts visitor by `session_id`, sets `type='lead'`
- `backend/app/main.py` — registered `visitors_public_router` under `/api/visitors`
- `backend/alembic/versions/add_lead_form_fields_to_widget_configs.py` — **new migration** (revision `a1b2c3d4e5f6`, depends on `987fc19569c9`)

### Frontend
- `frontend/src/types/index.ts` — added `LeadFormFields` interface and lead form optional fields to `WidgetConfig`
- `frontend/src/components/channels/channels-lead-form-tab.tsx` — **rewritten**: now controlled (`config`/`onChange` props), no internal state, no internal Save/Cancel buttons
- `frontend/src/components/channels/channels-collapsible-section.tsx` — added `headerExtra?: React.ReactNode` prop rendered beside chevron
- `frontend/src/pages/channels-page.tsx` — added `originalConfig` state, `isDirty` memo, dirty-conditional Save/Hủy buttons, per-section Test buttons (`ExternalLink`), fixed lead form tab to use `{config, onChange}` props, "Xem demo" changed to `window.open` button with `?channel_id=`
- `frontend/src/pages/widget-demo-page.tsx` — reads `?channel_id` from URL, passes it to iframe URL (`${widgetBase}?channel_id=${id}`), fetches and displays channel name

### Widget
- `widget/src/types.ts` — added `LeadFormFields` and lead form fields to `WidgetConfig`
- `widget/src/components/LeadForm.tsx` — **new component**: renders name/phone/email fields per config, GDPR checkbox, "Bỏ qua" for skippable mode, POSTs to `/api/visitors/public`
- `widget/src/Widget.tsx` — reads `?channel_id` from `window.location.search`, fetches `/api/widget-config/public/{id}` when present (falls back to `/api/widget-config`), added `leadFormDone` state, renders lead form header+body before chat when `lead_form_mode` is `non-skippable` or `skippable`

## Migration Command

```bash
cd backend
alembic upgrade head
```

The migration adds 5 nullable columns with server defaults to `widget_configs`, so existing rows remain valid without data loss.

## Manual Test Steps

1. Start stack: `docker compose up` (or `cd backend && uvicorn app.main:app --reload` + frontend/widget dev servers)
2. Open admin UI → Kênh → select a channel
3. In "Thu thập khách hàng" section: change mode to "Bật – Bắt buộc điền", set intro text, toggle fields
4. Verify Save/Hủy buttons only appear after making a change (dirty check)
5. Click "Lưu tất cả" → verify DB persists (reload page, reopen channel → values restored)
6. Click "Test chat với form này" button in the section header → new tab opens at `/widget-demo?channel_id={id}&section=lead-form`
7. In demo page: widget iframe loads, click chat bubble → lead form appears (not chat)
8. Fill name/phone → "Bắt đầu chat" → verify POST to `/api/visitors/public` succeeds, chat opens
9. Check visitors list in admin → visitor type = `lead`, name/phone populated
10. Test "Bỏ qua" with skippable mode: chat opens without saving info
11. Test `GET /api/widget-config/public/{id}` directly returns lead form fields

## Unresolved Questions

- `leadFormDone` is in-memory per widget mount; if user closes and reopens the bubble in same session, form shows again. Storing completion in `localStorage` keyed by `session_id+channel_id` would prevent re-showing — not implemented (not requested).
- The `add_visitor_type_field.py` and `add_channel_id_to_conversations.py` migrations in `alembic/versions/` have no `down_revision` chain to `987fc19569c9` — check if `alembic_version` table already tracks them before running `upgrade head`.

**Status:** DONE
