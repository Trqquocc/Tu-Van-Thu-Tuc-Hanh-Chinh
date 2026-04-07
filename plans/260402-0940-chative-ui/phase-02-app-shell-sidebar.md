# Phase 02: App Shell + Sidebar + Routing

## Context Links
- [plan.md](./plan.md)
- [Phase 01](./phase-01-tailwind-setup.md)
- [App.tsx](/home/dmin/Tu-van-TTHC/frontend/src/App.tsx)
- [DashboardPage.tsx](/home/dmin/Tu-van-TTHC/frontend/src/pages/DashboardPage.tsx)

## Overview
- **Priority:** P0 (blocks all page phases)
- **Status:** Pending
- **Effort:** 4h
- **Blocked by:** Phase 1

Replace current flat routing with a nested layout: `AppShell` wraps a persistent sidebar + `<Outlet>` for page content. The sidebar occupies 1/6 screen width with 3 navigation groups.

## Key Insights
- Current DashboardPage has its own sidebar (filter nav) baked in — must extract inbox filters INTO the inbox page
- Current routing: `/` = Dashboard, `/settings` = Settings, `/login` = Login
- New routing: `/inbox`, `/customers`, `/reports`, `/agents`, `/channels`, `/knowledge`, `/workflow`, `/settings/*`
- Auth context needed globally — extract from App.tsx into a context provider

## Requirements

### Functional
- Sidebar always visible on authenticated pages (1/6 screen width, ~240px min)
- 3 navigation groups: Work (Inbox, Customer, Reports, Agents), Tools (Channels, Knowledge, Workflow), Settings
- Active nav item highlighted based on current URL
- Connection status dot in sidebar header
- Agent name + role in sidebar header
- Logout button in sidebar footer
- Unread badge on Inbox nav item (real-time from WebSocket)
- Collapsible on mobile (stretch goal, not required now)

### Non-functional
- Sidebar renders in <50ms
- No layout shift when navigating between pages

## Architecture

### Component Tree
```
<BrowserRouter>
  <AuthProvider>              # NEW context
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<AppShell />}>    # NEW layout wrapper
        <Route index element={<Navigate to="/inbox" />} />
        <Route path="/inbox" element={<InboxPage />} />
        <Route path="/customers" element={<CustomersPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/agents" element={<AgentsPage />} />
        <Route path="/channels" element={<ChannelsPage />} />
        <Route path="/knowledge" element={<KnowledgePage />} />
        <Route path="/workflow" element={<WorkflowPage />} />
        <Route path="/settings/*" element={<SettingsPage />} />
      </Route>
    </Routes>
  </AuthProvider>
</BrowserRouter>
```

### Data Flow
```
AuthProvider (holds currentAgent, loading, logout)
  -> AppShell reads auth context, guards access, renders sidebar
    -> Sidebar reads: currentAgent (name/role), location (active item), unread count
    -> <Outlet> renders matched page
```

### Sidebar Layout (1/6 width)
```
┌─────────────────────┐
│ Logo + Brand        │
│ Agent name / role   │
│ ● Connected         │
├─────────────────────┤
│ WORK                │
│  📥 Inbox      (3)  │
│  👤 Customer        │
│  📊 Reports         │
│  🧑‍💼 Agents          │
├─────────────────────┤
│ TOOLS               │
│  📡 Channels        │
│  📚 Knowledge       │
│  ⚡ Workflow         │
├─────────────────────┤
│ ⚙️ Settings         │
├─────────────────────┤
│ [Logout]            │
└─────────────────────┘
```
(Icons will use Lucide React, not emoji)

## Related Code Files

### Files to Create
- `src/contexts/auth-context.tsx` — AuthProvider + useAuth hook
- `src/layouts/app-shell.tsx` — Shell with sidebar + outlet
- `src/components/sidebar-navigation.tsx` — Sidebar component
- `src/config/navigation-config.ts` — Nav items definition (label, icon, path, group)
- Placeholder pages (one-liner each, will be fleshed out in later phases):
  - `src/pages/inbox-page.tsx`
  - `src/pages/customers-page.tsx`
  - `src/pages/reports-page.tsx`
  - `src/pages/agents-page.tsx`
  - `src/pages/channels-page.tsx`
  - `src/pages/knowledge-page.tsx`
  - `src/pages/workflow-page.tsx`

### Files to Modify
- `src/App.tsx` — replace routing, wrap with AuthProvider, remove inline GLOBAL_STYLE
- `src/pages/SettingsPage.tsx` — rename to `settings-page.tsx`, remove standalone nav bar (now in shell)

### Files to Eventually Delete (after inbox migration in Phase 3)
- `src/pages/DashboardPage.tsx` — replaced by InboxPage (Phase 3 handles migration)

## Implementation Steps

1. **Create `src/contexts/auth-context.tsx`** (~60 lines)
   - Extract auth logic from App.tsx: token check, `/auth/me` fetch, currentAgent state
   - Export `AuthProvider` component and `useAuth()` hook
   - Expose: `currentAgent`, `isLoading`, `logout()`

2. **Create `src/config/navigation-config.ts`** (~50 lines)
   - Define nav items array with: `id`, `label`, `path`, `icon` (Lucide component), `group`
   - Groups: `work`, `tools`, `settings`
   - Include badge support (for unread count on Inbox)

3. **Create `src/components/sidebar-navigation.tsx`** (~150 lines)
   - Renders nav groups from config
   - Uses `useLocation()` to highlight active item
   - Uses `useAuth()` for agent info + connection status
   - Accepts `unreadCount` prop for Inbox badge
   - Dark theme (`bg-slate-800` / `bg-slate-900`)
   - Width: `w-60` (240px) — approximately 1/6 of 1440px screen

4. **Create `src/layouts/app-shell.tsx`** (~50 lines)
   - Auth guard (redirect to `/login` if no token)
   - Flex layout: Sidebar + `<Outlet />`
   - Passes WebSocket connection state to sidebar

5. **Create placeholder pages** (~15 lines each)
   - Each exports a simple component with page title
   - Example: `export default function CustomersPage() { return <div className="p-6"><h1>Customers</h1></div> }`

6. **Update `src/App.tsx`** (~30 lines)
   - Remove auth state management (moved to context)
   - Remove GLOBAL_STYLE (moved to index.css in Phase 1)
   - Wrap with `AuthProvider`
   - Nested routes under `AppShell`

7. **Rename + update `SettingsPage.tsx` -> `settings-page.tsx`**
   - Remove top nav bar (back button, title) — shell provides navigation
   - Keep WidgetSettings content (will be expanded in Phase 10)

8. **Run typecheck + verify**

## Todo List

- [ ] Create auth-context.tsx with AuthProvider + useAuth hook
- [ ] Create navigation-config.ts with nav items
- [ ] Create sidebar-navigation.tsx component
- [ ] Create app-shell.tsx layout
- [ ] Create 7 placeholder page files
- [ ] Update App.tsx with new routing structure
- [ ] Migrate settings-page.tsx (remove standalone nav)
- [ ] Verify all routes navigate correctly
- [ ] Verify auth guard redirects unauthenticated users
- [ ] Verify sidebar highlights active route
- [ ] Run typecheck — zero errors

## Success Criteria
- All 9 sidebar nav items clickable + navigate to correct route
- Active nav item visually highlighted
- Agent name/role shown in sidebar header
- Logout works (clears token, redirects to login)
- Auth guard: unauthenticated users see login page
- `npm run typecheck` passes
- Sidebar width is 1/6 of screen (flex or fixed 240px)

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Breaking existing Dashboard functionality | Medium | High | DashboardPage.tsx kept until Phase 3 migrates its logic to InboxPage |
| Route change breaks bookmarks | Low | Low | `/` redirects to `/inbox`; `/settings` path preserved |
| Auth context re-renders all children | Low | Medium | Memoize context value; auth state rarely changes |

## Security Considerations
- Auth guard at layout level — no authenticated page renders without valid token
- Token cleared on 401 (existing interceptor in api-client.ts preserved)

## Next Steps
- Phase 3 will migrate DashboardPage logic into the new InboxPage
- All other phases (4-10) create their page content inside the shell
