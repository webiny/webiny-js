# Navigation menus plan 15: designer answers round 5

> For agentic workers: use superpowers:subagent-driven-development. One implementer per task, a task review after each.

**Goal:** build answers 142, 143 and 144.

**Spec:** `docs/.bruno/specs/2026-12-14-navigation-menus-designer-answers-round5.md`.

Paths: `nm/` = `packages/navigation-menus/src/admin/presentation/`, `lq/` = `packages/navigation-menus/src/admin/domain/listQuery/`.

## Global Constraints

- Never edit `packages/admin-ui`, `packages/app-admin`, `packages/api-headless-cms`, `packages/api-website-builder`. admin-ui components and existing Tailwind token utilities only; no custom CSS.
- Read `ai-context/code-style` first. No inline types, one import per line, one class/component per file, no multi-line ternaries, no nested call arguments, no stateless private methods, no free-standing helpers (use value objects or classes).
- No code comments that cite plans, decisions, answers or rulings; no comments that restate code. Test names never cite them.
- Texts verbatim from the spec.
- Tests one file at a time by path, after `format:fix`; pass only on exit 0 and no "Unhandled Errors". If port 8001 is busy (another worktree), wait and re-run; never kill other processes. Leave no background process running.
- Never push, never switch branches. Commit all work; never commit `.superpowers/`.

## Decisions

1. **142, client-side block.** The server cannot do it: the CMS accepts a `null` value with `eq`/`not` as "is empty" (`navigation-menus-cms/src/api/domain/entryListQuerySchema.ts:~17-18`, `checkEntryListQuery.ts:~33-36`), and its texts are not the designer's. So the admin blocks Save.
   - Text by value input kind (`valueInputKind`, `lq/valueInputKind.ts`): text, number, textList, numberList, numberPair → "Enter a value."; boolean, choice, choiceList → "Choose a value."; date, dateTime → "Choose a date."; none (`empty` / `not_empty`) → no error. A value object (not a free helper), e.g. `EmptyValueText.for(kind)`.
   - `QueryRow` gets `untouched` (set by `addRow`, cleared by `setField`, `setOperator`, `setValue`). `addRow` preselects a field, so "brand-new row with no field picked" means an untouched row; it is removed on save without an error.
   - `ListQueryState`: an `unfinished` getter (conditions mode; rows not filled, not untouched, with a field, kind not `none`); `revealEmpty()` remembers the unfinished row keys (their errors show) and drops untouched rows; `errorsFor` merges the revealed text before `inputErrors` (an input error such as "numbers only" wins).
   - Only the selected node's form exists (the form is keyed by node id and its `ListQueryState` is gone on a node switch; unfilled rows are not in `where`), so the editor keeps one `unfinished` key list for the selected node, never a per-node map. Switching nodes with a touched empty row still drops it (today's behaviour); that goes to the designer as question 145.
   - `NodeDataFormProps` (and `ListFormInput`) get `onUnfinished(keys: string[])` and `saveAttempt: number`. The CMS and WB list presenters report through a MobX `reaction` on `query.unfinished.length > 0` set up in `init` and disposed in `dispose` (which also reports `[]`): `["where"]` or `[]`. When `saveAttempt` changes they call `query.revealEmpty()`. Third-party forms never report. Raw mode: the getter excludes it; a touched row comes back after leaving Raw (rows are kept).
   - The revealed error follows the current row: it shows only while the row is still unfinished, with the text for the row's current kind; revealed keys clear in `sync`, `reset` and `applyParsed`.
   - Dirty: the unfinished keys count in `isDirty()` (`MenuEditorPresenter.ts:~1389`), which enables Save, Publish, the leave guard and quiet-reload checks; `reset()` clears them. An untouched row alone keeps the editor clean.
   - `save()` bumps `saveAttempt` at its top, before the dirty early return, so a successful save also removes untouched rows. Then, if `unfinished` is not empty: bump the focus request, show "Fix the errors before saving.", do not call the API. `publish()` already goes through `save()` when dirty, so it needs no own check.
   - Focus: `NodeFormPresenter.issueKeys` also includes the selected node's unfinished keys, so the panel's effect finds the `where` wrapper. `ListQueryState` computes the unfinished row set once and passes it to `ConditionBuilder`; `ConditionRow`'s value wrapper gets `data-row-error` when its row is unfinished or has an error (row state, not rendered text). The focus effect tries `[data-row-error]` controls inside the wrapper first, then the current lookup. Child effects run before the parent's focus effect, so the reveal timing is not needed for focus.
2. **143.** The drawer keeps closing (opening a revision mounts a new editor scope); the leave guard already covers Open (`useEditorLeaveGuard`). New header action in `EditorToolbar.tsx`: `Button` ghost sm "Back to latest", shown only while an older revision is open, next to Revisions, navigating to the latest (`goToRoute(Routes.Editor, { menuId })`). The banner keeps its text "You're viewing revision <n>. Open the latest revision to edit." and drops its "Open latest" action (one control, ruling).
3. **144.** `MenuActionsMenu` no longer returns null while viewing. `MenuActionSubject` gets `viewingRevision`; `menuActionState` gives Detach, Duplicate as new menu and Delete menu the reason "Open the latest revision to use this." (in `SHARED_REASONS`), after the permission reasons and before the duplicating and unsaved reasons. Disabled items already show their reason in a tooltip.
   - `menuActionState` (`~53-58`) becomes an explicit order per action (detach, duplicate, delete): permission, then viewing, then duplicating, then unsaved. `viewingRevision` is optional on `MenuActionSubject` (the list passes `MenuSummary` straight in: `MenuListPresenter.ts:~405`, `MenuSummaryDataSource.ts:~301`). Update the doc comment at `MenuActionsMenu.tsx:~21-25`.
   - Copy node id: while read-only, the node form header (`NodeFormPanel.tsx` `HeaderActions` ~99-111) renders the flag header and `NodeActionsMenu` together. "Copy node id" stays enabled. A new presenter read-only reason, checked first by `NodeActionsMenu` for Add child, Move and Delete: revision → "Open the latest revision to use this.", permission → `SHARED_REASONS.notAllowedToEdit`, duplicating → `SHARED_REASONS.duplicatingReadOnly`. Delete gets a disabled state (today it is never disabled).
   - Removing the banner action also removes `OPEN_LATEST_TEXT` and the now unused `useRouter` in `ReadOnlyAlerts`.

## Task 1: empty condition values block save (Decision 1)

Files: `lq/valueInputKind.ts` (read), new `EmptyValueText` value object, `lq/QueryRow.ts`, `nm/ListQuery/ListQueryState.ts`, `NodeDataFormProps`, `navigation-menus-cms/src/admin/presentation/CmsEntryListForm/CmsEntryListFormPresenter.ts` (+ form wiring), `navigation-menus-wb/src/admin/presentation/WbPageListForm/WbPageListFormPresenter.ts` (+ form wiring), `nm/MenuEditor/MenuEditorPresenter.ts`, `nm/MenuEditor/NodeForm/NodeFormPresenter.ts`, `nm/MenuEditor/components/NodeFormPanel.tsx`, the condition row component, tests.

Tests: `EmptyValueText` per kind; `ListQueryState`: untouched is not unfinished, `empty` / `not_empty` exempt, `revealEmpty` sets the text and drops untouched rows, an input error wins, the revealed error clears when the value is filled / the operator becomes "is empty" / the row is removed, the row comes back after a Raw round trip; both list presenters report keys, report `[]` on dispose, reveal on `saveAttempt`; WB folder `extra` keeps `match: "all"`; editor: a touched unfinished row makes it dirty, save and publish blocked while unfinished, the API is not called, the toast shows, an untouched row is removed after a successful save, clean after a reload; focus lands on the unfinished row's value input (second row case) with a fake form inside navigation-menus that renders `data-node-field="where"`.

Commit: `feat(navigation-menus): block save on empty condition values`.


## Task 1b: keep incomplete rows across node switches (answer 145)

Spec: answer 145 in `docs/.bruno/specs/2026-12-14-navigation-menus-designer-answers-round5.md`. Feasible without a block: the editor keeps each node's incomplete rows and gives them back when the form mounts again; nothing goes into node data (the tree goes straight to the API, the dirty check, the unsaved-edits text and the previews).

Decisions (file refs from the 145 design note; `MEP` = `nm/MenuEditor/MenuEditorPresenter.ts`):
1. **Owner.** `MEP` keeps a private `keptForms: Record<nodeId, KeptFormState>` (observable ref) and `fixErrorIds: string[]`; no new DI scope; both reset with the editor.
2. **Props.** `NodeDataFormProps` (`~32-38`): `onUnfinished(keys)` becomes `onKeep(state: KeptFormState | null)` with `KeptFormState { unfinished: string[]; state: unknown }` (named types); new props `kept: unknown` (this node's stored state) and `showUnfinished: boolean` (the node is in `fixErrorIds`); `saveAttempt` stays. The editor treats `state` as opaque.
3. **Stored.** `ListQueryState.pendingRows(): PendingRow[]` with `PendingRow { index; row: QueryRow }`: every row that is not filled and not untouched, any mode, with key, field, operator and typed input. Not stored: mode, raw text, untouched rows.
4. **Restore.** List presenter `init`: `follow()` (saved `where`), then `query.restore(pending, reveal)`: rows back at their stored index (clamped), skipped if the key exists; `revealed` set from the restored keys when `reveal` (fields may still be loading).
5. **Shared reporting class.** One class in `nm/ListQuery/` (e.g. `KeptRowsReport`) owns the reaction over `{ unfinished, pendingRows }` that calls `onKeep`, the `saveAttempt` compare and `revealEmpty`, and the restore; both CMS and WB presenters own an instance (replaces the duplicated Task 1 block). It reports only after the fields are first set; until then the stored entry stands. `dispose` never clears.
6. **Editor reads.** Entry deleted when both `unfinished` and `state` are empty; a node leaves `fixErrorIds` when its `unfinished` is empty. `unfinishedKeys` (EditorHost, `NodeFormPresenter.issueKeys`) is the selected node's entry. `isDirty` counts any entry with `unfinished` keys.
7. **Tree tags.** `rowFlags.ts`: `INCOMPLETE_TEXT = "Incomplete"` (warning), input `incomplete: boolean`, shown only when the row has no validation issues. `NodeTreeRow` passes `hasValidationIssues: nodeIssues has id || fixErrorIds includes id` and `incomplete` from `keptForms`. `validationIds()` (`MEP ~1320`) returns `nodeIssues` ∪ `fixErrorIds`, so "Fix errors" counts and "Next flagged" reaches them; "Incomplete" stays out of the flag kinds.
8. **Unsaved edits.** `unsavedEdits()` (`MEP ~1628`) appends one entry per node with `unfinished` keys, in tree order: title `node.title || typeLabel`, description "Condition without a value". The dialog shows "<title> · Condition without a value"; the copied text keeps its existing separator.
9. **Save across nodes.** `save()` after `saveAttempts++`: if any entry has `unfinished`: set `fixErrorIds` to those ids, select the first in tree order (generalise `firstNodeWithIssues` to take a set), bump the focus request, toast "Fix the errors before saving.", return false.
10. **Focus after an async form.** The newly selected form is disabled while its fields load, so the focus request stays pending until a control takes focus: the NodeFormPanel effect also depends on the selected node's `keptForms` entry (the post-load report re-runs it); the pending request is scoped to the node `save()` selected and dropped when the user selects another node.
11. **Clearing.** `reset()` (reload, discard, revision view, copy switch) clears both; a successful save clears only `fixErrorIds` (kept forms survive it); type change and node removal drop entries for that node or subtree; read-only forms never report.
12. **Task 1 leftovers.** Remove `setUnfinished`, the `unfinishedKeys` field, `ListFormInput.onUnfinished`, the `onUnfinished([])` in both `dispose`, and its `DataForm` wiring. Keep `EmptyValueText` (make `text` a getter), `untouched`, `revealEmpty`, `saveAttempt`, `data-row-error` (set only when the row has a value control), the toast and focus selectors. Rewrite the test "forgets the unfinished keys when another node is selected" to the kept behaviour. Add a `ListQueryState` case for a date-kind field.

Review fixes (2026-12-14, architect; they override the decisions above where they differ):
- Focus (replaces 10): NodeFormPanel keeps a pending ref `{ nodeId, request }`; it retries focus from a `MutationObserver` on the form container (childList, subtree, `disabled` attribute), not from a `keptForms` dependency. The pending ref clears on the first successful focus, on node change, on unmount, and on any focusin or mousedown inside the panel (no late focus stealing). The CMS `where` wrapper renders only when fields are described and folders loaded, and the two loads finish independently, so only a DOM-based retry is reliable.
- Report gate (replaces 5's "after fields first set"): report once the load has settled (success or failure, or no model): `unfinished` needs fields, so on describe failure, empty model or a model change report `unfinished: []` with the state kept (a model change reports empty at once). Same for WB (`loadFields`, `loadFolders`). Never a stale entry that blocks Save with no visible rows.
- The reaction uses `equals: comparer.structural`; `pendingRows` is a getter next to `unfinished`; the editor skips a write when the entry is structurally equal.
- "Incomplete" (7) means the entry has `unfinished` keys, not that an entry exists (Raw-mode or field-gone rows are state only: no tag, not dirty).
- Reuse `MenuEditorPresenter.nodeTitle(node)` for 8; generalise `firstNodeWithIssues` to `firstNodeIn(ids: ReadonlySet<string>)` and use it from `applyIssues` and `save()`.
- `fixErrorIds` and the incomplete ids are exposed through the editor VM and `abstractions.ts` (`NodeTreeRow` reads the VM); `fixErrorIds` and `keptForms` are observable refs (`CopyEditorPresenter` and `NodeFormPresenter` read them reactively).
- `state` / `kept` are checked with a type guard (e.g. `isPendingRowsState`), never cast. `KeptFormState`, `PendingRow` and `KeptRowsReport` each in its own file.
- `isDirty` counts only entries whose node `findNode` finds (or prune in `replaceTree`).
- Copy menus use the same list forms: "Fix errors" counts in the copy review and the flagged walk reaches it; "Incomplete" stays out of `FLAG_KINDS`.

Tests: `ListQueryState` `pendingRows` / `restore` (index clamp, duplicate key, typed input kept, reveal before fields load); `KeptRowsReport`; CMS and WB presenters: remount with `kept` brings rows back, no report before fields load, dispose does not clear; `MEP.save`: blocked save on a non-selected node selects the first in tree order and fills `fixErrorIds`; unsaved edits list "Condition without a value"; reset, type change and delete clear entries; `rowFlags` "Incomplete" vs "Fix errors"; the flag walk includes `fixErrorIds`; `NodeFormPanel` focus lands after an async field load; switching nodes and back keeps the row (editor + form level); describe failure, empty model and model change clear `unfinished`; an unrelated change causes no report; pending focus is not stolen after a click elsewhere or a node switch and survives folders loading after describe; `publish()` and the leave guard with entries on non-selected nodes; a successful save clears `fixErrorIds` and keeps `keptForms`; an entry for a deleted node does not count toward dirty; a copy-menu node with "Fix errors" counts in the review and the walk reaches it; WB parity for every presenter case; a Raw-mode state-only entry shows no "Incomplete", does not block save and is dirty; `unsavedEdits()` built directly includes the entry.

Commit: `feat(navigation-menus): keep incomplete condition rows across nodes`.

## Task 2: back to latest and disabled menu actions (Decisions 2, 3)

Files: `nm/MenuEditor/components/EditorToolbar.tsx`, `nm/MenuEditor/components/MenuEditorView.tsx` (banner action), `nm/MenuEditor/components/MenuActionsMenu.tsx`, `menuActionState.ts` (+ subject), `sharedReasons.ts`, `MenuEditorPresenter.actionState()`, `NodeFormPanel.tsx` header, `NodeActionsMenu.tsx` reasons, tests.

Tests: toolbar shows "Back to latest" only while viewing and navigates without `revision`; the banner has no action; `menuActionState` viewing reason and its order; `MenuActionsMenu` rendered while viewing with three disabled items and the tooltip; read-only node header has Copy node id enabled and Add child, Move, Delete disabled with the reason for each read-only cause (revision, permission, duplicating).

Commit: `feat(navigation-menus): back to latest and disabled menu actions on older revisions`.

## Task 3: close-out

My own sweep of touched test files, static chain, build, deploy admin to dev, browser check, status doc, roadmap, memory.

## Review Focus

- An untouched new row never blocks save and is removed on save.
- `empty` / `not_empty` rows never get the error.
- Input errors keep their own text.
- Leaving the editor with a touched empty row asks first.
- Permission reasons win over the viewing reason.

Review (2026-12-14, architect opus): Needs fixes; applied (single unfinished list for the selected node, node-switch loss to designer q145, saveAttempt on every save, isDirty wiring, reaction reporting, revealed error follows row, menuActionState explicit order, read-only node action reason, banner cleanup, tests).

Addition (2026-12-14): Task 1b for answer 145 (design by architect opus, feasible).
Task 1b review (architect): Needs fixes; applied (DOM-retry focus, settled-load gate, structural reaction, incomplete = unfinished keys, VM exposure, type guard, dirty prune, tests).
