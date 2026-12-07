# Navigation Menus Preview Rows on Expand Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The menu editor runs no list queries when a menu opens. A list node's results load into the tree only when the node is expanded, read as a dated preview with a refresh action, and the node form preview's "Show all (n)" opens a dialog.

**Architecture:** `GeneratedRowsPresenter` (core admin, `presentation/MenuEditor/GeneratedRows`) changes from one batched `refresh` on open, save and quiet reload to a per-node `load` on expand. It keeps one entry per expanded list node with the time it was read, and drops the entry on collapse. `toTreeNodes` shows rows only for expanded list nodes, always one level in, after an info row. The editor's "show generated" toggle, the generated count in the header and the count / URL tags on collapsed list rows go.

**Tech Stack:** React, mobx / mobx-react-lite, `@webiny/admin-ui` (`Tree`, `Dialog`, `Tag`, `Link`), vitest + Testing Library.

**Spec:** user decisions 2026-12-07 (below), changing plan `docs/.bruno/plans/2026-12-05-navigation-menus-7b-menu-editor.md` Decision 15 (generated rows under list nodes, loaded with the menu) and plan `docs/.bruno/plans/2026-12-07-navigation-menus-7c-list-node-forms.md` Decision 9 (list preview widget). Design spec `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` 5.12.

## User decisions (2026-12-07)

1. Generated rows load only on expansion; opening a menu runs no list queries.
2. Every list node (in-line and children placement) gets the expand arrow; expanding loads its preview.
3. The rows are a preview, not menu nodes: the query result changes with content at any time and can already differ from the live menu (the last build). The tree says so: tag "Preview", an info row "Preview from <time> · may differ from the live menu" with "Refresh".
4. The node form's preview widget stays (loads on selection); its "Show all (n)" opens a dialog with every row.

## Global Constraints

- Admin code follows `ai-context/code-style/admin-use-cases-return-result.md`: check every Result, no try/catch around use cases.
- No changes to existing packages; admin-ui components only, no custom colours or visuals.
- One abstraction / implementation / feature per file; no `Impl` suffix on new exports or files; no inline object types.
- Placeholder wording (designer list, plan 7c Task 15): "Preview", "Preview from <HH:mm> · may differ from the live menu", "Refresh", "Loading preview...", "Couldn't load the preview.", the dialog title "<node title> · preview".
- Tests run per file (`yarn test <path>`), one test command at a time.
- Before each commit: `yarn format:fix`, `yarn lint:fix`, `yarn adio`, `node scripts/generateTsConfigsInPackages.js`, `git add` again.

## Review Focus

1. A list node expanded, then collapsed while its load is in flight: the late result shows nothing and a later expand reads again (Task 1 test).
2. Expanding two list nodes at once: two requests, each node gets its own rows (Task 1 test).
3. A save, a quiet reload or a type change while a list node is expanded: its rows read again, an un-expanded node reads nothing (Task 1 test).
4. A failed preview read: the info row says "Couldn't load the preview." with "Refresh", no rows, the editor keeps working (Task 2 test).
5. Search in the tree while a list node is expanded: preview rows are not search hits and do not keep the list node visible on their own (Task 2 test).

---

### Task 1: Per-node preview loads in `GeneratedRowsPresenter`

**Files:**
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/GeneratedRows/abstractions.ts`, `GeneratedRowsPresenter.ts`
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/MenuEditorPresenter.ts` (load, save, `setExpandedIds`, `generatedRowsInput`), `QuietReload.ts`, `QuietReloadHost.ts`, `EditorHost.ts` if it names `refresh`
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/ListPreview/ListPreviewPresenter.ts` (the `previewFor` / `adopt` reuse keeps working on the new entries)
- Test: `GeneratedRows/GeneratedRowsPresenter.test.ts`, `MenuEditorPresenter.tree.test.ts`, `MenuEditorPresenter.save.test.ts`, `MenuEditorPresenter.reload.test.ts`, `MenuEditorPresenter.load.test.ts`

**Interfaces:**
- Produces in `GeneratedRows/abstractions.ts`:
  - `GeneratedRowsLoadInput { menuId: string; node: EditorNode; enabled: boolean }` (replaces `GeneratedRowsRefreshInput`).
  - `GeneratedRowsVm` gains `readAt: Record<string, string>` (list node id → ISO time of the read), `loadingIds: string[]`, `failedIds: string[]`; loses `generatedCount` and `showGenerated`.
  - `IGeneratedRowsPresenter`: `load(input: GeneratedRowsLoadInput): Promise<void>` (one `previewListNodes.execute(menuId, [node])` call; never rejects; a failure puts the id in `failedIds`), `drop(nodeId: string): void` (removes the entry, a running load of that node is ignored when it returns), `loadedIds(): string[]`. `refresh` and `setShowGenerated` are removed; `showAll`, `adopt`, `previewOf`, `previewFor`, `reset` stay.
- `MenuEditorPresenter`: expanding a list node (`setExpandedIds` adds an id whose node `expands`) calls `generated.load`; collapsing calls `generated.drop`; `load` (editor open) calls only `generated.reset()`; a save, a quiet reload and a list node's data change re-load the list nodes in `generated.loadedIds()` that are still expanded. `adopt` only replaces an existing entry (a selected but collapsed list node adds none).

- [ ] **Step 1: Failing tests.**
  - `GeneratedRowsPresenter.test.ts`: "loads one list node with one preview call and records the read time" (fake timers at `2026-12-07T14:32:00Z`; `readAt[id]` is that ISO time; `previewListNodes` called with `("main", [node])`); "drops a load whose node was collapsed meanwhile" (load pending, `drop`, resolve: no entry, `loadingIds` empty); "keeps two nodes' loads apart" (two pending loads resolved in reverse order: each id has its own rows); "marks a failed read" (`failedIds` contains the id, no rows); "adopt replaces a loaded entry and adds none for a node that is not loaded".
  - `MenuEditorPresenter.load.test.ts`: "opening a menu with list nodes runs no preview call" (`previewListNodes` not called after `load`).
  - `MenuEditorPresenter.tree.test.ts`: "expanding a list node loads its preview, collapsing drops it, expanding again reads again" (call count 1, then 2); "expanding a plain node reads nothing".
  - `MenuEditorPresenter.save.test.ts`: "a save reads again only the expanded list nodes" (two list nodes, one expanded: one preview call with that node after save).
  - `MenuEditorPresenter.reload.test.ts`: "a quiet reload reads again only the expanded list nodes".
- [ ] **Step 2: Run** each test file above, one at a time. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the interfaces above. Remove the batch `refresh` and its callers (`MenuEditorPresenter.ts:415`, `:761`, `QuietReload.ts:46`); `generatedRowsInput()` becomes `generatedRowsLoadInput(node: EditorNode): GeneratedRowsLoadInput`. Delete tests that assert the batch refresh on open or the `showGenerated` toggle; ledger each deletion.
- [ ] **Step 4: Run** each test file, one at a time. Expected: PASS.
- [ ] **Step 5: Commit** — `refactor(navigation-menus): list previews load per node on expand`

### Task 2: Preview rows in the tree

**Files:**
- Modify: `packages/navigation-menus/src/admin/domain/menuTree/toTreeNodes.ts`
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/components/NodeTreePanel.tsx` (remove the show-generated toggle and the generated count in the description), `NodeTreeRow.tsx` (row kinds, tags, refresh action), `NodeTreeFocusArea.tsx`, `rowFlags.ts` (no count or "URLs not built" tag from previews)
- Test: `packages/navigation-menus/src/admin/domain/menuTree/toTreeNodes.test.ts` (create if missing), `components/NodeTreePanel.test.tsx`, `rowFlags.test.ts`

**Interfaces:**
- Consumes: `GeneratedRowsVm.readAt`, `loadingIds`, `failedIds`, `rows` (Task 1).
- Produces: `EditorTreeRowData.kind` gains `"previewInfo"` and `"placeholder"`; `ToTreeNodesInput` gains `expandedIds: ReadonlySet<string>`, `listNodeIds: ReadonlySet<string>` (nodes whose type `expands`), `previewState: Record<string, "loading" | "failed" | string>` (ISO read time when loaded) and loses `showGenerated`.

- [ ] **Step 1: Failing tests.**
  - `toTreeNodes.test.ts`: a collapsed list node has one `placeholder` child (so the tree draws the arrow) and no rows; an expanded loading list node has one `previewInfo` child labelled "Loading preview..."; an expanded loaded node has `previewInfo` "Preview from 14:32 · may differ from the live menu", then its rows, then "Show all (n)" over 5 rows, all with `parentId` = the list node for both placements; a failed one has `previewInfo` "Couldn't load the preview."; with a search filter, preview rows are never hits and a list node is not kept visible by them.
  - `NodeTreePanel.test.tsx`: no "show generated" toggle; the description is "<n> nodes" without a generated count; an expanded list node shows rows tagged "Preview" and the info row with a "Refresh" button that reads again; preview rows are not draggable and not selectable; a collapsed in-line list row shows the expand arrow.
  - `rowFlags.test.ts`: no count tag and no "URLs not built" tag come from previews; build-status issues still give their tags.
- [ ] **Step 2: Run** each test file, one at a time. Expected: FAIL.
- [ ] **Step 3: Implement.** The time is `HH:mm` in the browser's time zone from `readAt`. "Refresh" calls `generated.load` for that node. In-line lists show their rows one level in like children lists (the tree cannot draw rows beside a node it collapses); the info row's placement wording stays the node's placement tag.
- [ ] **Step 4: Run** each test file, one at a time. Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): list previews load into the tree on expand`

### Task 3: "Show all" in the preview widget opens a dialog

**Files:**
- Create: `packages/navigation-menus/src/admin/presentation/MenuEditor/components/ListPreviewDialog.tsx`
- Modify: `components/ListPreviewWidget.tsx`, `ListPreview/ListPreviewPresenter.ts` and its abstractions (`showAll` state becomes `dialogOpen`)
- Test: `components/ListPreviewWidget.test.tsx`, `ListPreview/ListPreviewPresenter.test.ts`

**Interfaces:**
- Produces: `ListPreviewVm.dialogOpen: boolean`, `allRows: ListPreviewRowVm[]`; presenter `openDialog(): void`, `closeDialog(): void` (replace the in-place `showAll`).

- [ ] **Step 1: Failing tests:** "Show all (n)" opens a `Dialog` titled "<node title> · preview" with every row (title and URL, the same row markup as the widget) and the widget keeps its first 5 rows; closing it returns to the widget; selecting another node closes it.
- [ ] **Step 2: Run** both test files, one at a time. Expected: FAIL.
- [ ] **Step 3: Implement** with admin-ui `Dialog` (no footer actions besides close).
- [ ] **Step 4: Run** both test files. Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): the list preview's Show all opens a dialog`

### Task 4: Deploy and browser check

- [ ] **Step 1:** `yarn build`, `yarn webiny deploy admin --env dev`.
- [ ] **Step 2:** One agent-browser session at 1440 × 1040, profile `webiny-dev-admin`, on `seed7cfix-list-nodes` and `seed7cfix-list-extra`: opening a menu makes no preview request (browser network log); expanding each list kind loads rows with the info row and "Preview" tags; "Refresh" reads again; collapse and expand reads again; save reads again only expanded nodes; the widget's "Show all (8)" opens the dialog. Screenshots to the scratchpad; look at each one.
- [ ] **Step 3:** Record in the roadmap's "Notes from plan 7c into 7d–7e" that Decision 15 (7b) changed, and add the placeholders and "in-line rows shown one level in" to the designer list. Commit — `docs: navigation menus previews load on expand`
