# Phase 01: Tailwind CSS + Dependencies Setup

## Context Links
- [plan.md](./plan.md)
- [vite.config.ts](/home/dmin/Tu-van-TTHC/frontend/vite.config.ts)
- [package.json](/home/dmin/Tu-van-TTHC/frontend/package.json)

## Overview
- **Priority:** P0 (blocks all other phases)
- **Status:** Pending
- **Effort:** 1h

Install Tailwind CSS v4 (Vite plugin), Lucide React icons, and Recharts. Configure build pipeline. Add base styles.

## Key Insights
- Currently NO CSS framework; all styles are inline `style={{}}` objects
- Tailwind v4 uses `@tailwindcss/vite` plugin — no PostCSS config needed
- Existing `GLOBAL_STYLE` in App.tsx injects reset CSS via `<style>` tag — replace with Tailwind's preflight

## Requirements

### Functional
- Tailwind classes work in all `.tsx` files
- Lucide icons render correctly
- Recharts available for Reports phase

### Non-functional
- Build time stays under 10s
- No breaking changes to existing pages during migration

## Architecture

```
frontend/
  ├── src/
  │   ├── index.css          # NEW: @import "tailwindcss"
  │   └── main.tsx           # UPDATE: import "./index.css"
  ├── vite.config.ts         # UPDATE: add @tailwindcss/vite plugin
  └── package.json           # UPDATE: new deps
```

## Related Code Files

### Files to Modify
- `frontend/package.json` — add dependencies
- `frontend/vite.config.ts` — add Tailwind Vite plugin
- `frontend/src/main.tsx` — import index.css

### Files to Create
- `frontend/src/index.css` — Tailwind entry point + custom CSS variables

## Implementation Steps

1. **Install dependencies**
   ```bash
   cd frontend
   npm install tailwindcss @tailwindcss/vite lucide-react recharts
   ```

2. **Update `vite.config.ts`** — add tailwindcss plugin
   ```ts
   import tailwindcss from '@tailwindcss/vite';
   // Add to plugins array: tailwindcss()
   ```

3. **Create `src/index.css`**
   ```css
   @import "tailwindcss";

   /* Design tokens */
   :root {
     --color-primary: #0066CC;
     --color-sidebar: #1E293B;
     --color-sidebar-hover: #334155;
     --color-danger: #DC2626;
     --color-success: #16A34A;
     --color-warning: #D97706;
   }

   /* Base reset (replaces GLOBAL_STYLE in App.tsx) */
   html, body, #root {
     height: 100%;
   }
   body {
     font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
     -webkit-font-smoothing: antialiased;
   }
   ```

4. **Update `src/main.tsx`** — add `import './index.css';` at top

5. **Run typecheck** — `npm run typecheck` to verify no breakage

6. **Verify build** — `npm run build` succeeds

## Todo List

- [ ] Install tailwindcss, @tailwindcss/vite, lucide-react, recharts
- [ ] Update vite.config.ts with Tailwind plugin
- [ ] Create src/index.css with Tailwind import + CSS variables
- [ ] Update main.tsx to import index.css
- [ ] Run typecheck — zero errors
- [ ] Run build — succeeds
- [ ] Verify existing Login + Dashboard pages still render

## Success Criteria
- `npm run build` succeeds
- `npm run typecheck` passes
- Tailwind utility classes (e.g., `className="text-red-500"`) work in browser
- Existing pages render identically (inline styles still work alongside Tailwind)

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Tailwind v4 API differences | Low | Medium | Use official v4 docs; `@tailwindcss/vite` is stable |
| Inline styles conflict with Tailwind | Low | Low | Inline styles have higher specificity; no conflict |
| Bundle size increase | Low | Low | Tailwind tree-shakes; Recharts ~45KB gzipped |

## Security Considerations
None — frontend-only dependency changes.

## Next Steps
- Phase 2 depends on this phase completing successfully
- Do NOT migrate existing inline styles to Tailwind yet — that happens incrementally in phases 2-10
