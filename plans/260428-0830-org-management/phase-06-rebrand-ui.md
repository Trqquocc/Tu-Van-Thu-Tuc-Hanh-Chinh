# Phase 06 — Rebrand UI (TTHC → ChatHub Hasontech / per-org)

## Context
- Plan: [`plan.md`](plan.md)
- Phụ thuộc: [Phase 03](phase-03-org-scoped-queries.md) — cần biết current org từ API.
- Có thể chạy song song với Phase 05.

## Mục tiêu
Hardcoded "Tư vấn TTHC" / "TP. Đà Nẵng · v3.0.0" → dynamic theo:
- super_admin global view: "ChatHub Hasontech · v{VERSION}"
- super_admin impersonating org X / org_admin/manager/agent: "<org.name>" + logo (nếu có) + "· v{VERSION}"

## Strings cần đổi (đã grep)

| File | Line | Hiện tại | Đổi |
|---|---|---|---|
| `frontend/src/components/sidebar-navigation.tsx` | 117 | `Tư vấn TTHC` | `currentOrg?.name ?? 'ChatHub Hasontech'` |
| `frontend/src/components/sidebar-navigation.tsx` | 119 | `TP. Đà Nẵng · v3.0.0` | `${tagline} · v${VERSION}` |
| `frontend/src/pages/login-page.tsx` | 215 | `<h1>Tư vấn TTHC</h1>` | `<h1>ChatHub Hasontech</h1>` (login = chưa biết org → branding mặc định) |
| `frontend/src/components/settings/settings-organization-tab.tsx` | 18 | default `'Tư vấn TTHC'` | default `'ChatHub Hasontech'` |
| `frontend/src/components/channels/channels-widget-preview.tsx` | 80 | `'Tư vấn TTHC'` fallback | giữ — đây là widget customer-facing, default theo widget config |
| `frontend/src/pages/channels-page.tsx` | 21 | `header_title: 'Tư vấn TTHC'` | `header_title: '${currentOrg.name}'` (khi tạo channel mới) |
| `frontend/src/components/channels/channels-translation-editor.tsx` | 6 | defaultVi `'Tư vấn TTHC'` | giữ (default i18n, user override được) |
| `frontend/src/pages/settings-page.tsx` | 119 | `Tư vấn TTHC` (heading?) | check context — nếu đang là tên app → đổi dynamic |

(Ngoài ra grep tiếp `header_title`, `<title>`, `manifest.json`, `index.html`, `public/` để rà sạch.)

## Files

### Tạo
- `frontend/src/hooks/use-current-org.ts` — return current org info từ auth store
- `frontend/src/lib/branding.ts` — constants `DEFAULT_APP_NAME = 'ChatHub Hasontech'`, `APP_VERSION = 'v3.1.0'` (bump version)

### Sửa
- `sidebar-navigation.tsx` — dùng `useCurrentOrg()` cho name + logo
- `login-page.tsx` — tĩnh "ChatHub Hasontech"
- `settings-organization-tab.tsx` — default branding
- `pages/channels-page.tsx` — dynamic header_title default
- `index.html` — `<title>` đổi
- `public/manifest.json` (nếu có) — đổi name
- `frontend/package.json` — bump version
- `frontend/src/pages/settings-page.tsx` — heading dynamic

### Backend (nếu có hardcode)
- `backend/app/main.py` — title FastAPI (nếu có)
- Email/notification templates (chưa có thì bỏ qua)

## Implementation steps
1. Tạo `branding.ts` constant.
2. Tạo `use-current-org.ts` hook (lấy từ /api/me + /api/super-admin/organizations/{id} khi impersonate).
3. Replace từng file theo bảng trên.
4. Grep lại `Tư vấn TTHC` và `TP. Đà Nẵng` ở `frontend/` — đảm bảo còn 0 occurrence (trừ chỗ là default i18n cho widget).
5. Test: login global view → header "ChatHub Hasontech"; impersonate TTHC → "Tư vấn TTHC"; tạo org B name "Cty XYZ" → impersonate → "Cty XYZ".

## Todo
- [ ] `branding.ts` + `use-current-org.ts`
- [ ] Sửa sidebar-navigation
- [ ] Sửa login-page
- [ ] Sửa settings tabs / pages
- [ ] Sửa index.html `<title>`
- [ ] Bump version
- [ ] Grep verify

## Success criteria
- Sidebar header đổi đúng theo context org.
- Login page hiện "ChatHub Hasontech".
- Tạo org tên tùy ý → impersonate → sidebar hiện đúng tên đó.
- Không còn string "TP. Đà Nẵng" ở UI trừ trong data widget config của org TTHC.

## Risks
- Sót chỗ nào đó hardcoded → grep miss. Mitigation: grep cả `TTHC`, `Đà Nẵng`, `tthc-danang`.
- Widget customer-facing (script embedded ở web khách hàng) — branding ở đó là `widget_config`, không touch ở phase này.

## Security
- Logo URL: validate là http/https URL, không cho javascript: / data: ở backend khi PATCH org.

## Câu hỏi mở
- Version v3.1.0 hay giữ v3.0.0? (đề xuất bump khi merge plan này.)
