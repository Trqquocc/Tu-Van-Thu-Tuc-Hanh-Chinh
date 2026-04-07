---
title: "Chative-like Customer Service Dashboard UI"
description: "Comprehensive UI overhaul: sidebar nav, inbox 4-zone layout, CRM, reports, channels with live preview, knowledge base, workflow, settings"
status: pending
priority: P1
effort: 32h
branch: master
tags: [frontend, ui, tailwind, dashboard]
created: 2026-04-02
---

# Chative-like Customer Service Dashboard UI

## Current State

- 3 pages: Login, Dashboard (basic inbox), Settings (widget config only)
- Inline CSS everywhere, no CSS framework
- 13 source files total in frontend
- Backend has: auth, conversations, messages, widget-config APIs + WebSocket
- Separate widget project at `/widget/`

## Target Architecture

```
App.tsx (router + auth context)
  |
  +-- LoginPage
  +-- AppShell (sidebar + content area)
        |
        +-- Sidebar (1/6 width, 3 groups)
        +-- <Outlet> routed content:
              +-- /inbox         -> InboxPage (4-zone layout)
              +-- /customers     -> CustomersPage (CRM)
              +-- /reports       -> ReportsPage (charts)
              +-- /agents        -> AgentsPage (management)
              +-- /channels      -> ChannelsPage (config + live preview)
              +-- /knowledge     -> KnowledgePage (articles)
              +-- /workflow      -> WorkflowPage (automation)
              +-- /settings/*    -> SettingsPage (tabbed)
```

## Data Flow

```
Browser
  -> React Router (auth guard at AppShell level)
    -> Sidebar (nav state from URL, unread count from context)
    -> Page components
      -> apiClient (axios, JWT from localStorage)
        -> /api/* (FastAPI backend)
      -> useWebSocket hook (real-time updates)
      -> Mock data service (pages without backend API)
```

## Phase Overview

| # | Phase | Files | Effort | Status |
|---|-------|-------|--------|--------|
| 1 | [Tailwind + Dependencies Setup](./phase-01-tailwind-setup.md) | vite.config, package.json, tailwind.config, index.css | 1h | Pending |
| 2 | [App Shell + Sidebar + Routing](./phase-02-app-shell-sidebar.md) | App.tsx, AppShell, Sidebar, route config | 4h | Pending |
| 3 | [Inbox Page Redesign (4-zone)](./phase-03-inbox-page.md) | InboxPage, filter sidebar, conversation list, chat area, customer panel | 6h | Pending |
| 4 | [Customers CRM Page](./phase-04-customers-page.md) | CustomersPage, customer table, segment tabs, customer detail | 3h | Pending |
| 5 | [Reports Page](./phase-05-reports-page.md) | ReportsPage, traffic charts, performance charts | 3h | Pending |
| 6 | [Agents Management Page](./phase-06-agents-page.md) | AgentsPage, agent table, KPI cards | 2h | Pending |
| 7 | [Channels Page + Live Widget Preview](./phase-07-channels-page.md) | ChannelsPage, widget config form, live preview, Coze bot config | 5h | Pending |
| 8 | [Knowledge Base Page](./phase-08-knowledge-base-page.md) | KnowledgePage, categories, article editor | 3h | Pending |
| 9 | [Workflow Page](./phase-09-workflow-page.md) | WorkflowPage, rule list, rule builder | 2h | Pending |
| 10 | [Settings Page (Tabbed)](./phase-10-settings-page.md) | SettingsPage, 8 tab panels | 3h | Pending |

## Key Dependencies

- Phase 1 BLOCKS all others (Tailwind must be set up first)
- Phase 2 BLOCKS phases 3-10 (shell + routing needed)
- Phases 3-10 are PARALLEL (independent pages)

## Rollback Strategy

- Phase 1: revert Tailwind, restore inline styles (git revert)
- Phase 2: old App.tsx + DashboardPage still work standalone
- Phases 3-10: each page is isolated; revert individual page without affecting others

## New Dependencies to Install

```
tailwindcss @tailwindcss/vite lucide-react recharts
```

## Backwards Compatibility

- Login flow unchanged (same JWT mechanism)
- Existing API endpoints still used (`/api/conversations`, `/api/widget-config`, etc.)
- WebSocket hook reused as-is
- Mock data for pages without backend API (CRM, Reports, Agents, Knowledge, Workflow)
- Existing widget at `/widget/` untouched; Channels page embeds it via iframe

## Test Matrix

| Level | What | How |
|-------|------|-----|
| Compile | All files compile | `npm run typecheck` after each phase |
| Visual | Each page renders correctly | Manual browser check |
| Integration | Inbox works with real WebSocket | Test with running backend |
| Routing | All nav links work, auth guard blocks | Manual navigation test |
