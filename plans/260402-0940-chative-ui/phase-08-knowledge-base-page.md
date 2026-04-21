# Phase 08: Knowledge Base Page

## Context Links
- [plan.md](./plan.md)
- [Phase 02](./phase-02-app-shell-sidebar.md)

## Overview
- **Priority:** P3
- **Status:** Pending
- **Effort:** 3h
- **Blocked by:** Phase 2

Build a Knowledge Base page with category navigation, article list, and article editor. All mock data — no backend KB API exists.

## Key Insights
- Knowledge base feeds the Coze bot's context — articles are training material
- Chative-style: left category tree, right article list/editor
- Keep editor simple (textarea, not rich text) — YAGNI

## Requirements

### Functional
- Left panel: category tree (collapsible, nested)
- Right panel: article list for selected category
- Article editor: title, content (markdown textarea), status (draft/published), tags
- Create/edit/delete articles (mock, local state)
- Search across all articles

### Non-functional
- Responsive within the shell layout

## Architecture

### Component Tree
```
KnowledgePage
  ├── KnowledgeCategoryTree (left, ~250px)
  │     └── CategoryItem (recursive for nesting)
  ├── KnowledgeArticleList (middle)
  │     └── ArticleListItem
  └── KnowledgeArticleEditor (right panel or modal)
```

### Mock Data
```ts
interface KBCategory {
  id: string;
  name: string;
  parent_id: string | null;
  article_count: number;
}

interface KBArticle {
  id: string;
  category_id: string;
  title: string;
  content: string;
  status: 'draft' | 'published';
  tags: string[];
  created_at: string;
  updated_at: string;
}
```

## Related Code Files

### Files to Create
- `src/pages/knowledge-page.tsx` — replaces placeholder (~100 lines)
- `src/components/knowledge/knowledge-category-tree.tsx` (~80 lines)
- `src/components/knowledge/knowledge-article-list.tsx` (~80 lines)
- `src/components/knowledge/knowledge-article-editor.tsx` (~120 lines)
- `src/mocks/mock-knowledge-base.ts` (~70 lines)

### Files to Modify
- `src/types/index.ts` — add KBCategory, KBArticle types

## Implementation Steps

1. **Add types** to `src/types/index.ts`
2. **Create `src/mocks/mock-knowledge-base.ts`** — categories (TTHC topics: Hộ tịch, Đất đai, BHXH, etc.) + sample articles
3. **Create `knowledge-category-tree.tsx`** — recursive tree with expand/collapse, click to select, article count badge
4. **Create `knowledge-article-list.tsx`** — filtered by selected category, shows title + status badge + date
5. **Create `knowledge-article-editor.tsx`** — form: title input, content textarea, status toggle, tags input, save/cancel buttons
6. **Create `knowledge-page.tsx`** — 3-column layout, state management for selected category/article, CRUD operations on local state
7. **Run typecheck**

## Todo List

- [ ] Add KB types to types/index.ts
- [ ] Create mock-knowledge-base.ts
- [ ] Create knowledge-category-tree.tsx
- [ ] Create knowledge-article-list.tsx
- [ ] Create knowledge-article-editor.tsx
- [ ] Create knowledge-page.tsx
- [ ] Run typecheck — zero errors

## Success Criteria
- Category tree renders with collapsible nesting
- Selecting category filters article list
- Can create new article (appears in list)
- Can edit existing article (content updates)
- Can delete article (removed from list)
- Search filters articles by title/content

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| No backend persistence | Expected | Low | Clear "mock data" indicator; state resets on refresh |

## Security Considerations
None — mock data only.

## Next Steps
- Backend KB API will persist articles and feed Coze bot context
