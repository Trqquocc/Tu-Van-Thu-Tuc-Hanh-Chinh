# Phase 04: Customers CRM Page

## Context Links
- [plan.md](./plan.md)
- [Phase 02](./phase-02-app-shell-sidebar.md)
- [Visitor model](/home/dmin/Tu-van-TTHC/backend/app/models/visitor.py)

## Overview
- **Priority:** P2
- **Status:** Pending
- **Effort:** 3h
- **Blocked by:** Phase 2

Build a CRM page with customer segments, searchable table, and detail drawer. All data mocked until backend CRM API exists.

## Key Insights
- Backend has `visitors` table with: id, session_id, name, metadata (JSONB)
- No CRM-specific API exists yet — use mock data service
- Chative segments: Customers, Leads, Guests, Visitors — map to engagement level

## Requirements

### Functional
- Segment tabs: Customers / Leads / Guests / Visitors (with counts)
- Searchable, sortable table: Name, Email, Phone, Last Seen, Conversations, Segment
- Click row to open detail drawer (right panel)
- Detail drawer: contact info, conversation history list, tags, notes
- Bulk actions placeholder (select multiple, future: assign tag)

### Non-functional
- Table handles 100+ rows smoothly (virtual scroll not needed for mock data)
- Responsive column hiding on narrower screens

## Architecture

### Component Tree
```
CustomersPage
  ├── CustomerSegmentTabs (tabs with counts)
  ├── CustomerSearchBar (search + filters)
  ├── CustomerTable (sortable columns)
  │     └── CustomerTableRow (per row)
  └── CustomerDetailDrawer (slide-in panel)
        ├── Contact info section
        ├── Conversation history section
        └── Notes section
```

### Mock Data
```ts
// src/mocks/mock-customers.ts
interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  segment: 'customer' | 'lead' | 'guest' | 'visitor';
  conversations_count: number;
  last_seen: string;
  first_seen: string;
  tags: string[];
  notes: string;
}
```

## Related Code Files

### Files to Create
- `src/pages/customers-page.tsx` — replaces placeholder (~120 lines)
- `src/components/customers/customer-segment-tabs.tsx` (~50 lines)
- `src/components/customers/customer-table.tsx` (~130 lines)
- `src/components/customers/customer-detail-drawer.tsx` (~120 lines)
- `src/mocks/mock-customers.ts` — mock data generator (~60 lines)

### Files to Modify
- `src/types/index.ts` — add Customer type

## Implementation Steps

1. **Add Customer type** to `src/types/index.ts`

2. **Create `src/mocks/mock-customers.ts`**
   - Generate 30+ mock customers across 4 segments
   - Vietnamese names for authenticity
   - Realistic dates, email patterns

3. **Create `customer-segment-tabs.tsx`**
   - Horizontal tabs with count badges
   - Active tab styling

4. **Create `customer-table.tsx`**
   - Column headers: Name, Email, Phone, Last Seen, Conversations, Segment
   - Click column header to sort
   - Click row to select (triggers detail drawer)
   - Checkbox column for bulk selection (visual only for now)

5. **Create `customer-detail-drawer.tsx`**
   - Slide-in from right (~350px)
   - Contact info, tags, notes textarea
   - Conversation history (mock list)
   - Close button

6. **Create `customers-page.tsx`**
   - Compose all sub-components
   - State: segment filter, search query, selected customer, sort config

7. **Run typecheck**

## Todo List

- [ ] Add Customer type to types/index.ts
- [ ] Create mock-customers.ts with Vietnamese mock data
- [ ] Create customer-segment-tabs.tsx
- [ ] Create customer-table.tsx with sorting
- [ ] Create customer-detail-drawer.tsx
- [ ] Create customers-page.tsx
- [ ] Run typecheck — zero errors

## Success Criteria
- 4 segment tabs filter the table correctly
- Search filters by name/email/phone
- Column sorting works (asc/desc toggle)
- Click row opens detail drawer
- Detail drawer shows customer info

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Mock data diverges from future API | Medium | Low | Match mock shape to backend Visitor model |
| Table performance with many rows | Low | Low | Mock data <100 rows; add virtualization later if needed |

## Security Considerations
None — mock data only, no API calls.

## Next Steps
- When backend CRM API is built, swap mock data service for real API calls
- Add bulk actions (tag assignment, segment change)
