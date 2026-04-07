# Phase 10: Settings Page (Tabbed)

## Context Links
- [plan.md](./plan.md)
- [Phase 02](./phase-02-app-shell-sidebar.md)
- [SettingsPage.tsx](/home/dmin/Tu-van-TTHC/frontend/src/pages/SettingsPage.tsx)

## Overview
- **Priority:** P2
- **Status:** Pending
- **Effort:** 3h
- **Blocked by:** Phase 2

Rebuild Settings as a tabbed page with 8 sections. Most tabs are placeholder UI with forms — only Profile has real API integration.

## Key Insights
- Current SettingsPage only wraps WidgetSettings (which moves to Channels page in Phase 7)
- After Phase 7, current SettingsPage becomes empty — perfect time to rebuild
- Chative has: Profile, Members, Channels, Customer, Conversation, Translation, Billing, Developer
- Adapt for this project: Profile, Members, Conversation, Translation, Billing, Developer
- Remove "Channels" tab (now its own page) and "Customer" tab (CRM page handles this)

## Requirements

### Functional
- Left tab navigation (vertical sidebar within settings)
- **Profile tab**: Edit agent name, email (read-only), change password form. Uses `/auth/me` data.
- **Members tab**: Agent list table (same data as Agents page but simpler), invite button
- **Conversation tab**: Auto-close timeout, default greeting, business hours config
- **Translation tab**: Language selector, auto-translate toggle (mock)
- **Billing tab**: Current plan card, usage stats, upgrade button (mock)
- **Developer tab**: API keys list, webhook URL config, API docs link

### Non-functional
- Admin-only access (preserved from current SettingsPage)
- Tab state preserved in URL: `/settings/profile`, `/settings/members`, etc.

## Architecture

### Component Tree
```
SettingsPage (reads tab from URL param)
  ├── SettingsTabNav (vertical left sidebar)
  └── [Active tab content]:
        ├── SettingsProfileTab
        ├── SettingsMembersTab
        ├── SettingsConversationTab
        ├── SettingsTranslationTab
        ├── SettingsBillingTab
        └── SettingsDeveloperTab
```

### Routing
```
/settings          -> redirect to /settings/profile
/settings/profile  -> SettingsProfileTab
/settings/members  -> SettingsMembersTab
/settings/conversation -> SettingsConversationTab
/settings/translation  -> SettingsTranslationTab
/settings/billing      -> SettingsBillingTab
/settings/developer    -> SettingsDeveloperTab
```

## Related Code Files

### Files to Create
- `src/pages/settings-page.tsx` — replaces existing SettingsPage (~60 lines)
- `src/components/settings/settings-tab-nav.tsx` (~50 lines)
- `src/components/settings/settings-profile-tab.tsx` (~100 lines)
- `src/components/settings/settings-members-tab.tsx` (~80 lines)
- `src/components/settings/settings-conversation-tab.tsx` (~80 lines)
- `src/components/settings/settings-translation-tab.tsx` (~50 lines)
- `src/components/settings/settings-billing-tab.tsx` (~60 lines)
- `src/components/settings/settings-developer-tab.tsx` (~80 lines)

### Files to Delete
- `src/pages/SettingsPage.tsx` — replaced by settings-page.tsx

## Implementation Steps

1. **Create `settings-tab-nav.tsx`** — vertical tab list, reads current path, renders NavLinks
2. **Create `settings-profile-tab.tsx`** — name edit field, email (read-only), password change form (current + new + confirm), save button (mock for password, real for name if API exists)
3. **Create `settings-members-tab.tsx`** — simple agent table + invite button (lighter than Agents page)
4. **Create `settings-conversation-tab.tsx`** — auto-close timeout input, default greeting textarea, business hours (day checkboxes + time inputs)
5. **Create `settings-translation-tab.tsx`** — language dropdown, auto-translate toggle
6. **Create `settings-billing-tab.tsx`** — plan card (Free tier), usage bars, upgrade CTA
7. **Create `settings-developer-tab.tsx`** — API key list (mock), create key button, webhook URL input, link to API docs (/api/docs)
8. **Create `settings-page.tsx`** — admin guard, left nav + nested Routes or tab switching based on URL
9. **Delete old SettingsPage.tsx**
10. **Run typecheck**

## Todo List

- [ ] Create settings-tab-nav.tsx
- [ ] Create settings-profile-tab.tsx
- [ ] Create settings-members-tab.tsx
- [ ] Create settings-conversation-tab.tsx
- [ ] Create settings-translation-tab.tsx
- [ ] Create settings-billing-tab.tsx
- [ ] Create settings-developer-tab.tsx
- [ ] Create settings-page.tsx
- [ ] Delete old SettingsPage.tsx
- [ ] Verify tab navigation works via URL
- [ ] Verify admin-only access guard
- [ ] Run typecheck — zero errors

## Success Criteria
- 6 tabs navigable via sidebar and URL
- Profile tab shows current agent info from auth context
- Each tab renders its form/content correctly
- URL reflects active tab (`/settings/profile`, etc.)
- Non-admin users see access denied

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Too many mock forms with no backend | Low | Low | Clear visual indicators for "coming soon" features |
| Settings URL conflicts with sidebar nav | Low | Low | Sidebar links to /settings which redirects to /settings/profile |

## Security Considerations
- Admin-only access enforced
- Password change form never stores plaintext (mock for now)
- API keys in Developer tab are mock — never expose real secrets

## Next Steps
- Backend APIs for settings CRUD will replace mock forms
- Password change requires backend endpoint (POST /auth/change-password)
