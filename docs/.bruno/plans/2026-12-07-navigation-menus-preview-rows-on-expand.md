# Navigation Menus Preview Rows on Expand Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The menu editor runs no list queries when a menu opens. A list node's results load into the tree only when the node is expanded, read as a dated preview with a refresh action, and the node form preview's "Show all (n)" opens a dialog.

**Architecture:** `GeneratedRowsPresenter` (core admin, `presentation/MenuEditor/GeneratedRows`) changes from one batched `refresh` on open, save and quiet reload to a per-node `load` on expand, guarded per node. `MenuEditorPresenter` routes every expansion path (tree toggle, keyboard, revealing the selected node's ancestors) through one method that loads newly expanded list nodes and drops collapsed ones. `toTreeNodes` shows preview rows only for expanded list nodes, always one level in, after an info row. The "show generated" toggle, the generated count in the header and the count / URL tags on collapsed list rows go.

**Tech Stack:** React, mobx / mobx-react-lite, `@webiny/admin-ui` (`Tree` with `droppable`, `lockedOpenNodeIds` and `data.loading`; `Dialog`, `Tag`, `Button`), vitest + Testing Library.

**Spec:** user decisions 2026-12-07 (below), changing plan `docs/.bruno/plans/2026-12-05-navigation-menus-7b-menu-editor.md` Decision 15 (generated rows under list nodes, loaded with the menu) and plan `docs/.bruno/plans/2026-12-07-navigation-menus-7c-list-node-forms.md` Decision 9 (list preview widget). Design spec `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` 5.12.

## User decisions (2026-12-07)

1. Generated rows load only on expansion; opening a menu runs no list queries.
2. Every list node (in-line and children placement) gets the expand arrow; expanding loads its preview.
3. The rows are a preview, not menu nodes: the query result changes with content at any time and can already differ from the live menu (the last build). The tree says so: tag "Preview", an info row "Preview from <time> · may differ from the live menu" with "Refresh".
4. The node form's preview widget stays (loads on selection); its "Show all (n)" opens a dialog with every row.

## Facts the plan relies on (checked in code)

- admin-ui `Tree` (`packages/admin-ui/src/Tree/Tree.tsx:100-115`) draws the expand trigger when the node is `droppable` and not in `lockedOpenNodeIds`, and shows a spinner on it when `node.data.loading` is true.
- `NodeTreePanel.tsx:61-98` (`lockedIds` at `:98`) puts every leaf row in `lockedIds`, so today a list node without loaded rows would get no arrow.
- Drops onto list nodes are refused by `canDropOnRow` (`components/treeDrop.ts:27-41`): a target whose `kind` is not `"node"` is refused, and a list node target fails `canMoveTo` through `canHaveChildren` (`domain/menuTree/canMoveTo.ts`), whatever `droppable` says. `dropIndex` (`treeDrop.ts:56-70`) counts only `kind: "node"` rows. `canDrag` (`NodeTreePanel.tsx:101`) allows only `kind: "node"` rows. Preview and info rows need no new drag or drop rule.
- admin-ui `useTree.changeOpen` (`packages/admin-ui/src/Tree/useTree.ts:81-97`) maps the open ids the tree library reports to node DTOs and passes them to `onChangeOpen`. The library's `handleToggle` (`node_modules/@minoru/react-dnd-treeview/dist/index.js:732-740`) adds or removes any toggled id, children or not, so a childless list node's toggle reaches `onChangeOpen`.
- `MenuEditorPresenter.reset` empties `expandedIds` (`MenuEditorPresenter.ts:928`) and each route has its own presenter, so an opened menu starts with no list node expanded.
- `GeneratedRowsRefreshInput.enabled` is `permissions.canEdit("menu")` (`MenuEditorPresenter.ts:861`): without it no preview call is made.
- `EditorHost.ts:13-14` only types `generated` as `GeneratedRowsPresenter.Interface`; it needs no change.
- Keyboard expansion (`components/NodeTreeFocusArea.tsx:12-21, 55-63`) only expands rows with `hasChildRows`.
- `MenuEditorPresenter.select` (`MenuEditorPresenter.ts:426-436`) and `setSearch` (`:650-663`, expanding the ancestors of search matches) write `expandedIds` directly.
- The tree's "Show all (n)" row calls `generated.showAll` from its own link (`NodeTreeRow.tsx:126-134`), not through `onNodeClick`; it stays.
- The batch refresh callers are `MenuEditorPresenter.ts:415` (load), `:761` (save) and `QuietReload.ts:46`; `QuietReloadHost.ts` names `GeneratedRowsRefreshInput` and `generatedRowsInput()`.
- toTreeNodes tests live in `packages/navigation-menus/src/admin/domain/menuTree/menuTree.test.ts` (`describe("toTreeNodes")`, line 234).

## Global Constraints

- Admin code follows `ai-context/code-style/admin-use-cases-return-result.md`: check every Result, no try/catch around use cases.
- No changes to existing packages (`admin-ui` included); admin-ui components only, no custom colours or visuals.
- One abstraction / implementation / feature per file; no `Impl` suffix on new exports or files; no inline object types. The existing `abstractions.ts` files keep their several interfaces (the package's pattern).
- Placeholder wording (designer list, plan 7c Task 15): tag "Preview"; info row "Preview from <HH:mm> · may differ from the live menu" and "Couldn't load the preview."; button "Refresh"; tree note "Preview rows show what a list returns now. They can't be dragged or edited."; dialog title "<node title> · preview".
- Tests run per file (`yarn test <path>`), one test command at a time.
- Before each commit: `yarn format:fix`, `yarn lint:fix`, `yarn adio`, `node scripts/generateTsConfigsInPackages.js`, `git add` again.

## Review Focus

1. A list node expanded, then collapsed while its load is in flight: the late result shows nothing and a later expand reads again (Task 1 test).
2. Expanding two list nodes at once, the first answer last: each node gets its own rows (Task 1 test).
3. A save or a quiet reload while a list node is expanded (its last read failed or is loaded): it reads again; a collapsed list node reads nothing (Task 1 tests).
4. A failed preview read: the info row says "Couldn't load the preview." with "Refresh", no rows, the editor keeps working (Task 2 test).
5. Search in the tree while a list node is expanded: preview rows are not search hits and do not keep the list node visible on their own (Task 2 test).

---

### Task 1: Per-node preview loads and one expansion path

**Files:**
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/GeneratedRows/abstractions.ts`, `GeneratedRowsPresenter.ts`
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/MenuEditorPresenter.ts` (`load` at `:415`, `save` at `:761`, `select` at `:426-436`, `setExpandedIds` at `:438`, `generatedRowsInput` at `:856`), `QuietReload.ts` (`:46`), `QuietReloadHost.ts`
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/ListPreview/ListPreviewPresenter.ts` (`:299-301` reuse gate, `:351` adopt)
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/components/NodeTreePanel.tsx` (`:86`, `:139-147`, `:158`), `components/NodeTreeRow.tsx` (`:52-57`)
- Test: `GeneratedRows/GeneratedRowsPresenter.test.ts`, `MenuEditorPresenter.load.test.ts`, `MenuEditorPresenter.tree.test.ts`, `MenuEditorPresenter.save.test.ts`, `MenuEditorPresenter.reload.test.ts`, `ListPreview/ListPreviewPresenter.test.ts`, `components/NodeTreePanel.test.tsx`, `components/NodeFormPanel.test.tsx`; regression only: `MenuEditorPresenter.typeChange.test.ts`, `MenuEditorPresenter.revisions.test.ts`

**Interfaces:**
- Produces in `GeneratedRows/abstractions.ts`:
  - `GeneratedRowsLoadInput { menuId: string; node: EditorNode; enabled: boolean }` (replaces `GeneratedRowsRefreshInput`; `enabled` is `permissions.canEdit("menu")`, and `load` returns at once without a call when it is false).
  - `GeneratedRowsVm` is exactly: `rows: Record<string, GeneratedRows>` (first 5 rows, then the tree's "Show all (n)" row until `showAll(nodeId)`), `queryErrors: Record<string, ListNodeQueryError>`, `readAt: Record<string, string>` (list node id → ISO time of the read), `loadingIds: string[]`, `failedIds: string[]`. Removed: `counts`, `generatedCount`, `showGenerated`, `loading`.
  - `IGeneratedRowsPresenter`: `load(input: GeneratedRowsLoadInput): Promise<void>` (one `previewListNodes.execute(menuId, [node])` call; never rejects; a failure puts the id in `failedIds`), `drop(nodeId: string): void` (removes the node's entry and its state; a running load of it is ignored when it returns), `showAll`, `adopt`, `previewOf`, `previewFor`, `reset` stay. Removed: `refresh`, `setShowGenerated`.
  - Each load takes a per-node token (`Map<string, number>`); a result applies only while its token is the node's current one. `drop` and `reset` clear tokens. The `adoptedSince` rule (a selection preview newer than the load wins) stays per node.
  - `adopt(node, preview)` stores or replaces the node's entry whether the node is expanded or not (the selection preview fills the cache the widget reuses) and stamps `readAt` with `new Date().toISOString()` itself; the tree shows entries only for expanded nodes (Task 2).
- `MenuEditorPresenter`:
  - New private `applyExpanded(ids: string[]): void`, used by `setExpandedIds`, by `select`'s ancestor reveal and by `setSearch`'s ancestor expansion (`:661`): it keeps only ids of nodes in the tree (preview row ids are dropped), loads every list node (type `expands`) that is newly in the list, and drops every list node that left it. An expand always loads anew, even with a cached entry.
  - `load` (editor open) calls only `generated.reset()`; list nodes start collapsed.
  - After a save and after a quiet reload's adoption: `generated.load` for every list node in `expandedIds` that is still in the tree (loaded, failed or loading alike).
  - New public `refreshPreview(nodeId: string): void` on `IMenuEditorPresenter` (the info row's "Refresh"): `generated.load(generatedRowsLoadInput(node))` for that list node.
  - `generatedRowsInput()` becomes `generatedRowsLoadInput(node: EditorNode): GeneratedRowsLoadInput`; `QuietReloadHost` names the new input and a method `reloadExpandedPreviews(): void` that `QuietReload.run` calls instead of `refresh`.
- `ListPreviewPresenter` reuse gate (`:300`, today `!generated.vm.loading`) becomes `!generated.vm.loadingIds.includes(node.id)` with `previewFor(node)`.
- Readers of the removed fields change in this task, minimally, so the commit renders: `NodeTreePanel.tsx:86` and `:139-147` (`showGenerated` and its toggle go), `:158` (the description loses the generated count; `countText` at `:54-55` becomes one-argument), and the now unused `IconButton`, `VisibilityIcon`, `VisibilityOffIcon`, `showGeneratedLabel` and `toggleGenerated` go (`:11`, `:22-23`, `:136-147`); `NodeTreeRow.tsx:52-58` (the count and `collapsedGenerated` go) and `:73` passes `collapsedGenerated: null` until Task 2 removes the field from `rowFlags`. Task 2 does the rest of the tree.

- [ ] **Step 1: Failing tests.**
  - `GeneratedRowsPresenter.test.ts`: "loads one list node with one preview call and records the read time" (fake timers at `2026-12-07T14:32:00Z`; `readAt[id]` is that ISO time; `previewListNodes` called with `("main", [node])`); "drops a load whose node was dropped meanwhile" (load pending, `drop`, resolve: no entry, `loadingIds` empty); "keeps two nodes' loads apart" (two pending loads resolved in reverse order: each id has its own rows); "marks a failed read" (`failedIds` contains the id, no rows); "adopt stores an entry for a node that was never loaded, with a read time".
  - `MenuEditorPresenter.load.test.ts`: "opening a menu with list nodes runs no preview call".
  - `MenuEditorPresenter.tree.test.ts`: "expanding a list node loads its preview, collapsing drops it, expanding again reads again" (call count 1, then 2); "expanding a plain node reads nothing"; "selecting a node under a list node's ancestors loads only list nodes the reveal expands"; "a reveal that expands no list node reads nothing"; "a search that expands ancestors loads only list nodes it expands"; "preview row ids passed to setExpandedIds are ignored"; "refreshPreview reads the node again"; "without canEdit an expand reads nothing".
  - `MenuEditorPresenter.save.test.ts`: "a save reads again only the expanded list nodes, a failed one included".
  - `MenuEditorPresenter.reload.test.ts`: "a quiet reload reads again only the expanded list nodes".
  - `ListPreviewPresenter.test.ts`: "reuses a selection preview for a collapsed list node" and "waits while the node's own load runs".
- [ ] **Step 2: Run** each test file above, one at a time. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the interfaces above. Rewrite test fakes and assertions that read removed fields to the new ones: `ListPreview/ListPreviewPresenter.test.ts` (fake `vm.loading` ~`:153`, `:405` → `loadingIds`), `MenuEditorPresenter.tree.test.ts:723` and `components/NodeFormPanel.test.tsx:971` (`generated.vm.loading` → `loadingIds`); `NodeTreePanel.test.tsx` assertions on the toggle and the generated count go. `GeneratedRows/GeneratedRowsPresenter.test.ts` (`input()` helper at `:73-74`, refresh tests at `:102-390`, the stale-result tests at `:250-390`) is rewritten to per-node `load(input)`: the stale-result tests become per-node token tests, the batch and count tests go. Delete tests that assert the batch refresh on open, `generatedCount` or the `showGenerated` toggle; ledger each deletion.
- [ ] **Step 4: Run** each test file in the Test list, the regression ones included, one at a time. Expected: PASS.
- [ ] **Step 5: Commit** — `refactor(navigation-menus): list previews load per node on expand`

### Task 2: Preview rows in the tree

**Files:**
- Modify: `packages/navigation-menus/src/admin/domain/menuTree/toTreeNodes.ts`
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/components/NodeTreePanel.tsx` (`lockedIds` at `:96`, the show-generated toggle at `:139-147`, the description at `:158`, `GENERATED_NOTE` at `:41`, `onNodeClick` at `:214`), `NodeTreeRow.tsx` (row kinds at `:146-148`, the tag at `:142`), `NodeTreeFocusArea.tsx` (`hasChildRows` at `:12-21`)
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/rowFlags.ts` (`GENERATED_TAG`, the count and URL tags, `queryError`)
- Create: `packages/navigation-menus/src/admin/presentation/MenuEditor/GeneratedRows/listPreviewStates.ts`
- Test: `packages/navigation-menus/src/admin/domain/menuTree/menuTree.test.ts` (`describe("toTreeNodes")`), `presentation/MenuEditor/GeneratedRows/listPreviewStates.test.ts`, `presentation/MenuEditor/components/NodeTreePanel.test.tsx`, `presentation/MenuEditor/rowFlags.test.ts`

**Interfaces:**
- Consumes: `GeneratedRowsVm` (Task 1).
- Produces in `toTreeNodes.ts`:
  - `ListPreviewState` (named interface, domain): `{ status: "loading" | "failed" | "loaded"; readLabel: string | null }`; `toTreeNodes` uses `readLabel` as given ("Preview from <readLabel> · may differ from the live menu").
- Produces in a new presentation file `presentation/MenuEditor/GeneratedRows/listPreviewStates.ts`: `listPreviewStates(vm: GeneratedRowsVm, formatTime: (iso: string) => string): Record<string, ListPreviewState>` (loading wins over failed, failed over loaded; a failed read (`failedIds`) is `failed`; a read that answered with a `queryError` is `loaded`, with empty rows and the query error tag). `NodeTreePanel` passes a `formatTime` that gives `HH:mm` in the browser's time zone (`toLocaleTimeString` with `hour: "2-digit"`, `minute: "2-digit"`, `hour12: false`). Test: `GeneratedRows/listPreviewStates.test.ts` with a fake `formatTime`.
  - `EditorTreeRowData.kind` gains `"previewInfo"`.
  - `ToTreeNodesInput` gains `expandedIds: ReadonlySet<string>`, `previewStates: Record<string, ListPreviewState>` and `previewsEnabled: boolean` (`canEdit("menu")`); loses `showGenerated`.
  - List nodes (type `expands`) are `droppable: true` (the arrow) when `previewsEnabled` and carry `data.loading` while their state is `loading`; drops onto them stay refused by `canDropOnRow`.
- `rowFlags.ts`: `GENERATED_TAG` becomes `PREVIEW_TAG` ("Preview"); no count tag and no "URLs not built" tag from previews; the preview `queryError` tag shows only while the node is expanded and loaded; build-status issues keep their tags.

- [ ] **Step 1: Failing tests.**
  - `menuTree.test.ts` (`toTreeNodes`): a collapsed list node (either placement) is `droppable` and has no child rows; an expanded loading one has `data.loading` and no child rows; an expanded loaded one (state `readLabel: "14:32"`) has a `previewInfo` child "Preview from 14:32 · may differ from the live menu", then its rows, then "Show all (n)" over 5 rows, all with `parentId` = the list node for both placements, all `droppable: false`; a failed one has one `previewInfo` child "Couldn't load the preview."; with a search filter, preview rows are never hits and a list node is not kept visible by them.
  - `NodeTreePanel.test.tsx`: no "show generated" toggle; the description is "<n> nodes"; the note reads the new tree note; a collapsed in-line list row shows the expand trigger; expanding it shows rows tagged "Preview" and the info row whose "Refresh" reads again; clicking a preview row or the info row selects nothing; preview rows are not draggable.
  - `NodeTreeFocusArea` (in `NodeTreePanel.test.tsx`): ArrowRight on a focused collapsed list node expands it and loads its preview.
  - `NodeTreePanel.test.tsx`: "clicking the trigger of a childless list node expands it" asserts `presenter.vm.expandedIds` contains the node id; "without canEdit a list node has no expand trigger".
  - `rowFlags.test.ts`: no count tag and no "URLs not built" tag from previews; the preview query error tag only when expanded and loaded; build-status issues still give their tags.
- [ ] **Step 2: Run** each test file, one at a time. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Rewrite the `toTreeNodes` fixtures in `menuTree.test.ts` (`:251`, `:278`, `:321` pass `showGenerated`) to the new input; ledger any deletion.
  - `lockedIds` leaves out list nodes, so a list node without rows keeps its trigger; without `canEdit("menu")` list nodes stay in `lockedIds` and are not `droppable`, so they have no trigger (no preview without edit rights).
  - `hasChildRows` is true for a list node only when `presenter.vm.canEdit` (`abstractions.ts:165`) is true; `previewsEnabled` is the same `vm.canEdit`.
  - `NodeTreeRow` renders `previewInfo` as text plus, when loaded or failed, a `Button` variant `ghost` size `sm` "Refresh" calling `presenter.refreshPreview(nodeId)`; preview rows render their title, URL text and the "Preview" tag.
  - `onNodeClick` ignores every row whose `kind` is not `"node"`.
  - In-line lists show their rows one level in like children lists (the tree can't draw rows beside a node it collapses).
- [ ] **Step 4: Run** each test file, one at a time. Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): list previews load into the tree on expand`

### Task 3: "Show all" in the preview widget opens a dialog

**Files:**
- Create: `packages/navigation-menus/src/admin/presentation/MenuEditor/components/ListPreviewDialog.tsx`
- Modify: `components/ListPreviewWidget.tsx` (the "Show all (n)" link at `:111-119`), `ListPreview/ListPreviewPresenter.ts` (`showAll` field at `:157`, `toggleShowAll` at `:234`) and `ListPreview/abstractions.ts`
- Test: `components/ListPreviewWidget.test.tsx`, `ListPreview/ListPreviewPresenter.test.ts`

**Interfaces:**
- Produces: `ListPreviewVm.dialogOpen: boolean` and `allRows` (every row; `rows` stays the first 5); presenter `openDialog(): void`, `closeDialog(): void` replace `toggleShowAll`; `showAll` is removed from the vm.

- [ ] **Step 1: Failing tests:** "Show all (n)" opens a `Dialog` titled "<node title> · preview" with every row (title and URL, the widget's row markup) and the widget keeps its first 5 rows; closing it returns to the widget; selecting another node closes it.
- [ ] **Step 2: Run** both test files, one at a time. Expected: FAIL.
- [ ] **Step 3: Implement** with admin-ui `Dialog` (no actions besides close). Rewrite the readers of `toggleShowAll` / `vm.showAll`: `ListPreview/ListPreviewPresenter.test.ts:679-714`, `components/ListPreviewWidget.test.tsx` (`:20`, `:37`, `:63`, `:112`, `:119`), and the typed fake in `NodeForm/NodeFormPresenter.test.ts:137` (`showAll: false` → `dialogOpen: false`, `allRows: []`).
- [ ] **Step 4: Run** both test files. Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): the list preview's Show all opens a dialog`

### Task 4: Deploy and browser check

- [ ] **Step 1:** `yarn build`, `yarn webiny deploy admin --env dev`.
- [ ] **Step 2:** One agent-browser session at 1440 × 1040, profile `webiny-dev-admin`, on `seed7cfix-list-nodes` and `seed7cfix-list-extra`: opening a menu makes no `previewListNodes` request (agent-browser network log); expanding each list kind (mouse and ArrowRight) shows the spinner, then the info row and "Preview" rows; "Refresh" reads again; collapse and expand reads again; a save reads again only expanded nodes; the widget's "Show all (8)" opens the dialog. Screenshots to the scratchpad; look at each one.
- [ ] **Step 3:** Record in the roadmap's "Notes from plan 7c into 7d–7e" that Decision 15 (7b) changed, and add the placeholders and "in-line rows shown one level in" to the designer list. Commit — `docs: navigation menus previews load on expand`
