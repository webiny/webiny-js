# Navigation Menus Preview on Request Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The node form's list preview widget runs no query until the user asks: it starts with a "Load preview" button, and once loaded it follows the node's edits, debounced 600 ms, until another node is selected.

**Architecture:** `ListPreviewPresenter` (`packages/navigation-menus/src/admin/presentation/MenuEditor/ListPreview/`) gains a per-selection `requested` state. Selecting a node no longer requests; it shows a preview the tree already loaded for that node (the user expanded it) or an idle state. `load()` marks the selection requested and requests now; edits schedule the debounced request only while requested. `ListPreviewWidget` renders the idle state with a "Load preview" button.

**Tech Stack:** React, mobx, `@webiny/admin-ui` (`Widget`, `Button`), vitest + Testing Library.

**Spec:** user decisions 2026-12-07 (below), changing plan `docs/.bruno/plans/2026-12-07-navigation-menus-7c-list-node-forms.md` Decision 9 (the widget loads on selection) and its "field errors come from the live preview" decision.

## User decisions (2026-12-07)

1. No preview loads unless the user asks for it (a click on "Load preview" in the widget, or expanding the node in the tree).
2. After the user loaded the widget's preview, edits to the node re-run it, debounced 600 ms, until another node is selected.

## Facts the plan relies on (checked in code)

- `ListPreviewPresenter.select` (`ListPreviewPresenter.ts:298-319`) requests at once on a new selection unless `generated.previewFor(node)` gives a preview the tree loaded for the unchanged node and no tree load of it runs.
- `follow` (`:279-291`) calls `schedule` (`DEBOUNCE_MS = 600`, `:31`, `:322-330`) on every edit of the selected node.
- `IListPreviewPresenter.refresh()` (`abstractions.ts:56`) requests the selected node's preview now; the widget's "Refresh preview" icon button calls it.
- The node form's preview field errors come from the widget's answer (`NodeForm/NodeFormPresenter.ts:367`, `previewFieldErrors`). Without a requested preview the form shows only save errors from the server.

## Global Constraints

- Admin code follows `ai-context/code-style/admin-use-cases-return-result.md`.
- No changes to existing packages; admin-ui components only, no custom colours or visuals.
- One abstraction / implementation / component per file; no `Impl` suffix; no inline object types.
- Placeholder wording (designer list): button "Load preview"; idle description "Load the preview to see what this list returns now."
- Tests run per file (`yarn test <path>`), one test command at a time.
- Before each commit: `yarn format:fix`, `yarn lint:fix`, `yarn build -p @webiny/navigation-menus`, `git add` again.

## Review Focus

1. Opening a menu whose first node is a list node: no `previewListNodes` call (Task 1 test).
2. Selecting a list node the tree already loaded (expanded, unchanged): the widget shows those rows without a request and counts as requested, so edits re-run it (Task 1 test).
3. Load, then select another list node, then come back: idle again, no request (Task 1 test).
4. An edit before "Load preview": no request; after it: one request 600 ms after the last edit (Task 1 test, fake timers).
5. "Load preview" while a debounced request is pending or a request runs: one answer shown, the newest (Task 1 test).

---

### Task 1: Preview on request

**Files:**
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/ListPreview/abstractions.ts`, `ListPreviewPresenter.ts`
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/components/ListPreviewWidget.tsx`
- Test: `ListPreview/ListPreviewPresenter.test.ts`, `components/ListPreviewWidget.test.tsx`, `components/NodeFormPanel.test.tsx` (preview field errors now need a load), `MenuEditorPresenter.load.test.ts` (no call on open)

**Interfaces:**
- `ListPreviewVm` gains `requested: boolean` (false: the widget shows the idle state).
- `IListPreviewPresenter` gains `load(): void` (marks the selection requested and requests now); `refresh()` stays for the loaded state and does the same.
- `select` no longer requests: it sets `requested` to true and shows the tree's preview when `previewFor(node)` gives one (as today's reuse rule), else `requested` false and no request. `follow` schedules only while `requested`.

- [ ] **Step 1: Failing tests.**
  - `ListPreviewPresenter.test.ts`: "selecting a list node requests nothing and is idle"; "load requests now and marks the selection requested"; "an edit before load requests nothing"; "after load, edits request once 600 ms after the last edit" (fake timers); "selecting another node and coming back is idle again"; "selecting a node the tree loaded shows its rows without a request and is requested"; "load while a debounced request is pending shows only the newest answer".
  - `ListPreviewWidget.test.tsx`: idle state shows the description "Load the preview to see what this list returns now." and a "Load preview" button that calls `load`; no rows and no "Show all" while idle.
  - `MenuEditorPresenter.load.test.ts`: "opening a menu whose first node is a list node runs no preview call".
  - `NodeFormPanel.test.tsx`: preview field errors appear after "Load preview", not before.
- [ ] **Step 2: Run** each test file, one at a time. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the interfaces above; rewrite existing tests that assumed a request on selection (ledger each).
- [ ] **Step 4: Run** each test file, one at a time, plus `GeneratedRows/GeneratedRowsPresenter.test.ts`, `components/NodeTreePanel.test.tsx` and the CMS / WB list form tests (`packages/navigation-menus-cms/src/admin/nodeTypes/CmsEntryListForm.test.tsx`, `packages/navigation-menus-wb/src/admin/nodeTypes/WbPageListForm.test.tsx`) as regression. Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): the list preview loads when the user asks`

### Task 2: Deploy and browser check

- [ ] **Step 1:** `yarn build -p @webiny/navigation-menus`, `yarn webiny deploy admin --env dev`.
- [ ] **Step 2:** One agent-browser session at 1440 × 1040: opening `seed7cfix-list-nodes` (first node a list) sends no `PreviewListNodes`; the widget shows "Load preview"; a click loads; an edit re-runs once after 600 ms; another node and back is idle; a node expanded in the tree shows its rows in the widget without a request. Screenshots to the scratchpad; look at each one.
- [ ] **Step 3:** Add the placeholders and "field errors from the preview need a load" to the roadmap's designer list and notes. Commit — `docs: navigation menus preview on request`
