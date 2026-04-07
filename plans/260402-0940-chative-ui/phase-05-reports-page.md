# Phase 05: Reports Page

## Context Links
- [plan.md](./plan.md)
- [Phase 02](./phase-02-app-shell-sidebar.md)

## Overview
- **Priority:** P2
- **Status:** Pending
- **Effort:** 3h
- **Blocked by:** Phase 2

Build a Reports page with two tabs: Traffic and Performance. Uses Recharts for visualization. All data mocked.

## Key Insights
- Recharts installed in Phase 1
- Two report categories match Chative: Traffic (visitor volume) and Performance (agent efficiency)
- No backend analytics API — all mock data
- Date range picker needed for both tabs

## Requirements

### Functional
- **Traffic tab**: Line chart (visitors over time), bar chart (by channel), summary cards (total visitors, new visitors, returning, avg session)
- **Performance tab**: Bar chart (response time by agent), pie chart (resolution by category), summary cards (avg response time, resolution rate, CSAT score, tickets closed)
- Date range selector (7d, 30d, 90d, custom)
- Export button placeholder

### Non-functional
- Charts render smoothly
- Responsive — charts resize with container

## Architecture

### Component Tree
```
ReportsPage
  ├── ReportsDateRangePicker
  ├── ReportsTabBar (Traffic | Performance)
  ├── [Traffic tab]
  │     ├── ReportsSummaryCards (4 metric cards)
  │     ├── TrafficLineChart (visitors over time)
  │     └── TrafficChannelBarChart (by source)
  └── [Performance tab]
        ├── ReportsSummaryCards (4 metric cards)
        ├── PerformanceResponseTimeChart
        └── PerformanceResolutionPieChart
```

## Related Code Files

### Files to Create
- `src/pages/reports-page.tsx` — replaces placeholder (~100 lines)
- `src/components/reports/reports-summary-cards.tsx` (~60 lines)
- `src/components/reports/reports-date-range-picker.tsx` (~50 lines)
- `src/components/reports/traffic-line-chart.tsx` (~70 lines)
- `src/components/reports/traffic-channel-bar-chart.tsx` (~60 lines)
- `src/components/reports/performance-response-time-chart.tsx` (~70 lines)
- `src/components/reports/performance-resolution-pie-chart.tsx` (~50 lines)
- `src/mocks/mock-reports.ts` — mock data generators (~80 lines)

## Implementation Steps

1. **Create `src/mocks/mock-reports.ts`**
   - Generate time-series data for traffic (daily visitors for last 90 days)
   - Generate channel breakdown (Web widget, API, Direct)
   - Generate agent performance data
   - Generate resolution categories

2. **Create `reports-summary-cards.tsx`**
   - Generic card grid (2x2 or 4 columns)
   - Each card: label, value, trend indicator (up/down arrow + percentage)
   - Accepts array of `{ label, value, trend, trendDirection }` 

3. **Create `reports-date-range-picker.tsx`**
   - Preset buttons: 7d, 30d, 90d
   - Returns date range to parent

4. **Create chart components** (4 files)
   - Use Recharts `<ResponsiveContainer>` for all
   - Traffic line chart: `<LineChart>` with tooltip
   - Channel bar chart: `<BarChart>` horizontal
   - Response time chart: `<BarChart>` per agent
   - Resolution pie chart: `<PieChart>` with legend

5. **Create `reports-page.tsx`**
   - Tab state (traffic/performance)
   - Date range state
   - Filter mock data by date range
   - Render appropriate tab content

6. **Run typecheck**

## Todo List

- [ ] Create mock-reports.ts
- [ ] Create reports-summary-cards.tsx
- [ ] Create reports-date-range-picker.tsx
- [ ] Create traffic-line-chart.tsx
- [ ] Create traffic-channel-bar-chart.tsx
- [ ] Create performance-response-time-chart.tsx
- [ ] Create performance-resolution-pie-chart.tsx
- [ ] Create reports-page.tsx
- [ ] Run typecheck — zero errors

## Success Criteria
- Traffic tab shows line chart + bar chart + 4 summary cards
- Performance tab shows bar chart + pie chart + 4 summary cards
- Date range picker filters data (updates charts)
- Charts are responsive (resize with window)
- Tooltips work on hover

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Recharts bundle size concern | Low | Low | Tree-shaking; only import used chart types |
| Mock data looks unrealistic | Low | Low | Use realistic Vietnamese gov service patterns |

## Security Considerations
None — mock data only.

## Next Steps
- When backend analytics API exists, swap mock data for real API calls
