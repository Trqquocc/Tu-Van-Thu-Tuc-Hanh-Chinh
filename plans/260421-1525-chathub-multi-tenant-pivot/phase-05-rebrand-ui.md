# Phase 05 — Rebrand UI

## Overview

Priority: MEDIUM. Chạy được song song với Phase 06+.
Status: pending.

Đổi thương hiệu `Tư vấn TTHC` → `ChatHub Hasontech` ở cả dashboard, widget,
email template, doc. Đồng thời làm copy động theo org config để mỗi org tự
custom được welcome message, logo, primary color.

## Quy tắc

- **Tên hệ thống** = "ChatHub Hasontech" (cố định, super_admin level).
- **Tên hiển thị trong dashboard** = `organization.name` (dynamic per org).
- **Welcome message widget** = `organization.meta.welcome_text` (fallback: channel.welcome_message nếu có).
- **Logo / primary color** = `organization.meta.logo_url` / `organization.meta.primary_color`.
- **Footer tagline** luôn hiển thị "Powered by ChatHub Hasontech" (trừ plan enterprise có option hide).

## Phạm vi sửa

### Frontend dashboard

| File | Đổi |
|---|---|
| `frontend/src/components/sidebar-navigation.tsx` | "Tư vấn TTHC" → "ChatHub" logo + org name dưới |
| `frontend/src/pages/login-page.tsx` | Logo ChatHub, heading generic |
| `frontend/index.html` | `<title>` → "ChatHub Hasontech Dashboard" |
| `frontend/public/favicon.*` | Thay favicon ChatHub |
| Mọi chỗ hardcode "TTHC" / "thủ tục hành chính" | Extract sang i18n string |

### Widget

| File | Đổi |
|---|---|
| `widget/index.html` | title |
| `widget/src/components/WelcomeScreen.tsx` | Text lấy từ channel config, fallback từ org config |
| `widget/src/Widget.tsx` | primary color nhận từ `organization.meta.primary_color` qua API |

### Backend

| File | Đổi |
|---|---|
| `backend/app/models/widget_config.py` defaults | `welcome_message`, `header_title`, `suggested_questions` default generic ("Xin chào! Tôi là trợ lý…") |
| `backend/app/models/organization.py` meta | Chứa branding (logo, color, welcome) |
| `backend/app/api/widget_config.py` public endpoint | Response kèm org branding |
| Seed data `backend/seed.py` | Giữ org TTHC seed riêng; org mặc định "Demo" generic |

## i18n (optional stretch)

- Thêm `frontend/src/i18n/vi.json`, `en.json`.
- Dùng `react-intl` hoặc `i18next`. Stub trước, giữ `vi` làm default.
- Nếu để sau thì ít nhất trích mọi string hardcode ra 1 file `copy.ts` để dễ replace.

## Search & replace checklist

Grep trước khi sửa:
```bash
grep -rn "Tư vấn TTHC\|thủ tục hành chính\|tthc\|TTHC\|dichvucong.danang" frontend/src/ widget/src/ backend/app/
```

Xử lý:
- **UI hardcode** → thay bằng generic hoặc i18n key.
- **DB seed** → giữ cho org TTHC, tách ra seed riêng.
- **Test fixtures** → có thể giữ vì là data test.

## Email / notification template (khi có SMTP)

- Reset password: "Your ChatHub Hasontech account …"
- Agent invite: "Welcome to {{organization.name}} on ChatHub Hasontech"

## Domain / URL

- Không đổi domain ngay. Sau rebrand có thể mua `chathub.hasontech.vn` (đã có) làm chính.
- Widget embed URL: `<script src="https://chathub.hasontech.vn/tthc-chat.js">` → đổi thành `chathub.js`. Giữ alias `tthc-chat.js` redirect 301 để không break khách cũ.

## Files to modify (highlights)

- `frontend/src/components/sidebar-navigation.tsx`
- `frontend/src/pages/login-page.tsx`
- `frontend/index.html`
- `widget/src/components/WelcomeScreen.tsx`
- `widget/src/Widget.tsx`
- `widget/nginx.conf` (alias route)
- `backend/app/models/widget_config.py` (default copy)
- `backend/seed.py` (tách seed org TTHC)
- `README.md`

## Success criteria

- Grep không tìm thấy "Tư vấn TTHC" ngoài doc/seed cho org TTHC.
- Login page hiển thị "ChatHub Hasontech".
- Widget cho org Demo hiển thị welcome generic; widget cho org TTHC hiển thị welcome TTHC.
- Page title, favicon, logo nhất quán.

## Risk

- Break SEO / bookmark của user cũ. Mitigation: 301 redirect alias.
- Widget embed script URL đổi → khách cũ phải re-embed. Mitigation: giữ alias.

## Next

→ Phase 06 (query scoping) chạy song song. Rebrand không chặn các phase kỹ thuật.
