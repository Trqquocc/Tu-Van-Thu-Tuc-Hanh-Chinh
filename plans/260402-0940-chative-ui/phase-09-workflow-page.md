# Phase 09: Workflow Page

## Context Links
- [plan.md](./plan.md)
- [Phase 02](./phase-02-app-shell-sidebar.md)

## Overview
- **Priority:** P3
- **Status:** Pending
- **Effort:** 2h
- **Blocked by:** Phase 2

Build a Workflow page for automation rules (auto-assign, auto-reply, escalation triggers). All mock — no backend workflow engine exists.

## Key Insights
- Chative-style: rule list with enable/disable toggles + rule builder
- Keep simple: table of rules + modal to create/edit rules
- Rule structure: trigger (event) + condition + action
- No visual flow builder — YAGNI for now

## Requirements

### Functional
- Rule list table: Name, Trigger, Condition summary, Action summary, Status (active/inactive toggle)
- Create rule modal: name, trigger select (new conversation, keyword match, idle timeout), condition builder (simple), action select (assign to agent, auto-reply, close)
- Edit/delete rules
- Enable/disable toggle per rule

### Non-functional
- Mock data, local state only

## Architecture

### Component Tree
```
WorkflowPage
  ├── WorkflowRuleTable
  │     └── WorkflowRuleRow (per rule, with toggle)
  └── WorkflowRuleModal (create/edit)
        ├── Trigger selector
        ├── Condition fields
        └── Action selector
```

### Mock Data
```ts
interface WorkflowRule {
  id: string;
  name: string;
  trigger: 'new_conversation' | 'keyword_match' | 'idle_timeout';
  condition: { field: string; operator: string; value: string } | null;
  action: 'assign_agent' | 'auto_reply' | 'close_conversation';
  action_config: Record<string, string>;
  is_active: boolean;
  created_at: string;
}
```

## Related Code Files

### Files to Create
- `src/pages/workflow-page.tsx` — replaces placeholder (~80 lines)
- `src/components/workflow/workflow-rule-table.tsx` (~100 lines)
- `src/components/workflow/workflow-rule-modal.tsx` (~130 lines)
- `src/mocks/mock-workflows.ts` (~40 lines)

### Files to Modify
- `src/types/index.ts` — add WorkflowRule type

## Implementation Steps

1. **Add WorkflowRule type** to `src/types/index.ts`
2. **Create `src/mocks/mock-workflows.ts`** — 3-5 sample rules
3. **Create `workflow-rule-table.tsx`** — table with toggle switches, edit/delete buttons
4. **Create `workflow-rule-modal.tsx`** — form: name, trigger dropdown, condition fields (shown conditionally), action dropdown, action config fields
5. **Create `workflow-page.tsx`** — compose table + modal, CRUD on local state, "Create Rule" button
6. **Run typecheck**

## Todo List

- [ ] Add WorkflowRule type to types/index.ts
- [ ] Create mock-workflows.ts
- [ ] Create workflow-rule-table.tsx
- [ ] Create workflow-rule-modal.tsx
- [ ] Create workflow-page.tsx
- [ ] Run typecheck — zero errors

## Success Criteria
- Rule table displays mock rules with toggles
- Toggle switch enables/disables rules visually
- Create modal lets user define new rule
- Edit modal pre-fills existing rule data
- Delete removes rule from table

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Rule builder complexity creep | Medium | Medium | Keep to simple trigger/condition/action; no visual flow |

## Security Considerations
None — mock data only.

## Next Steps
- Backend workflow engine will execute rules in real-time
