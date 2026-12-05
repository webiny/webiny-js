# Navigation Menus 7b — plan review 1

Plan: `docs/.bruno/plans/2026-12-05-navigation-menus-7b-menu-editor.md`. Reviewed against the code on `bruno/feat/headless-cms/tree-structure-field` (read only, no tests or builds run).

**Verdict: not ready.** The API surface the plan names exists and the operation names, arguments, permissions and error codes are right. Two points make the editor wrong or blocked as written: the plan adopts the `menu` of a publish / unpublish result as the editor's menu (it is the published revision, not the latest), and a copy's editor has no source for the original's language with the calls the plan makes. Fifteen more points are likely bugs or rework, mostly where the plan meets the real `Tree`, `useHotkeys` and FormModel. All fixes are plan text; no API change is needed.

Paths below are under `packages/` unless they start with `docs/`.

## Critical

### C1 — Publish, rollback and unpublish results are not the latest revision
- **Where:** Task 11 ("success adopts menu and token"), Task 13 ("Unpublish / publish revision use the latest token, adopt the write result"), Decision 6.
- **Problem:** `publishMenu` returns the revision it published and `unpublishMenu` the revision it unpublished. After a rollback, or an unpublish while a newer draft exists, that is an older revision. Adopting it as the working menu puts the old tree in the editor next to a token of the latest revision: the next save writes the old tree over the latest one, with no stale error. It also drops unsaved edits when the drawer action runs on a dirty editor.
- **Evidence:** `navigation-menus/src/api/features/PublishMenu/PublishMenuUseCase.ts:98-115` (`menu` = `repository.execute({ revisionId })`, `token` from a fresh `getMenu`); `UnpublishMenu/UnpublishMenuUseCase.ts:75-90` (`revisionId: publishedRevisionId`).
- **Fix:** State one adoption rule in Task 11 and use it in Task 13: always adopt `token`; adopt `menu` (tree, status, version) only when `result.menu.id === result.token.latestRevisionId`; otherwise keep the working and loaded trees. Derive the toolbar status from the token (`publishedRevisionId` null / equal / different from `latestRevisionId`). Add tests: rollback keeps the working tree and unsaved edits; unpublish with a newer draft keeps the tree; publish of the latest adopts it.

### C2 — A copy's editor cannot know the original's language
- **Where:** Task 9 (load calls, `sourceLanguageLabel`, `languageOptions`), Decisions 7, 10, 12, 18.
- **Problem:** `getMenuCopies` returns `rootMenuId` and the copies only; the root is not in the list. `getMenu` gives `group.rootMenuId` without a language. So with the Task 9 calls a copy's editor cannot build "<language> · original" for the switcher, nor the source language label used by the stale `sync` text, the move-in-copy dialog and the mode-switch dialog. The Task 9 test asserts both.
- **Evidence:** `navigation-menus/src/api/features/GetMenuCopies/abstractions.ts:12-32`; `api/graphql/NavigationMenuSchema.ts:221-238`.
- **Fix:** Take the root's language from `getMenuBuildStatus.languages` (one entry per group menu with `menuId` and `language`, `GetMenuBuildStatus/GetMenuBuildStatusUseCase.ts:80-95`), matched by `group.rootMenuId`. That moves the first `getMenuBuildStatus` read into the Task 9 load (the gateway is Task 6, so the order allows it) and Task 12 keeps polling and state. Also: `getMenuCopies` "works from the root or from any copy" (`abstractions.ts:40`), so call it with `menuId` in the same `Promise.all` instead of after `getMenu`.

## Important

### I1 — Deleting the latest revision leaves a dead editor
- **Where:** Decision 11, Task 13 (`deleteRevision` "calls the use case and reloads" the list), Task 19.
- **Problem:** Delete is offered on every revision except the published and the only one, so also on the latest. The server then promotes the highest remaining version. The editor keeps showing the deleted revision and a token whose `latestRevisionId` and `savedOn` no longer match: the next save is rejected as stale with cause `editor`. Deleting the revision shown in a revision view leaves a route that 404s. On a copy the delete also requests a forced sync, so a build starts.
- **Evidence:** `DeleteMenuRevision/DeleteMenuRevisionUseCase.ts:67-73`; spec 5.11 triggers ("revision delete on a copy").
- **Fix:** In Task 13: after deleting the latest revision or the viewed one, reload the editor (`getMenu` latest) and refresh the build status; refuse "Delete" on the latest revision while the editor is dirty, with a reason (placeholder). Add both tests.

### I2 — Tree hotkeys cannot work as described
- **Where:** Task 16 (`useTreeHotkeys`), Task 17 (`mod+s`), Decision 10.
- **Problem:** (a) `useHotkeys` fires only the handlers of the highest registered `zIndex`; the tree keys "with the panel zIndex" and `mod+s` on another layer means one of them never fires. (b) The condition "event target inside the panel" is never true in a browser: Tree rows are plain `div`s without `tabIndex`, so after a row click focus is on `body`. The jsdom test dispatches on an inner element and passes anyway. (c) The panel also holds the search input and buttons: with the stated condition `Tab` in the search input indents the selected node and arrow keys collapse nodes while typing. (d) Handlers get the event but nothing prevents the default: `mod+s` opens the browser's save dialog. (e) Nothing disables the keys while a dialog or the drawer is open.
- **Evidence:** `app-admin/src/hooks/useHotkeys.ts:22-33` (one layer, no `preventDefault`), `:85-110`; `admin-ui/src/Tree/Tree.tsx:105-132` and `components/Item.tsx:37-45` (no focus, no key handling).
- **Fix:** One `useHotkeys` layer for the editor (one `zIndex`, tree keys and `mod+s` together), `disabled` while `vm.dialog`, the build details or the revisions drawer is open. Wrap the `Tree` in our own focusable element (`tabIndex={0}`, aria-label from the plan); a row click focuses it; tree keys run only when `document.activeElement` is that element. `mod+s` always calls `preventDefault`. The jsdom test focuses the wrapper and asserts that keys typed in the search input do nothing.

### I3 — `droppable = canHaveChildren` removes the chevron where the design has one
- **Where:** Task 2 (`toTreeNodes`, test "list node not `droppable`"), Decisions 8, 15, 16.
- **Problem:** admin-ui `Tree` renders the collapse trigger only for `droppable` nodes. A list node in `children` placement and an unknown node with children would get no chevron, so their rows cannot be collapsed or expanded by the user. The `Main` artboard shows a collapsed list node ("News", `expanded=false`, Tag "5 generated"); the plan has no such Tag either.
- **Evidence:** `admin-ui/src/Tree/Tree.tsx:101-116` (`isCollapsable = !isLocked && node.droppable`).
- **Fix:** `droppable` = the row has or may have child rows (can have children, or has children, or has generated rows under it); `canDrop` alone refuses drops (the wrapper always uses ours, `useTree.ts:117-143`). Change the Task 2 test accordingly. Add the collapsed list node Tag "<n> generated" (`neutral-muted`) to Decision 16 and `rowFlags`.

### I4 — Drop handling: cancelled moves stay on screen, and the index is not the tree index
- **Where:** Task 16 (`onDrop`, `canDrop`), Task 10 (`moveNodeTo`), Task 2 (`moveNode`, `visibleOrder`).
- **Problem:** (a) After `onDrop` returns, `Tree` applies the dropped order to its own state. When the presenter only opens the move-in-copy dialog, or refuses, `nodes` does not change and the cancelled move stays visible. (b) The index "among `newTree` entries with the same `parentId`" counts in-line generated rows and the show-all row, and under a search filter it counts only the visible siblings, while `moveNode`'s `to.index` is an index in the real sibling array. (c) `canDrop` gets the target parent only, no index; the plan words it as if it had the position. (d) A drop at the same place asks the copy confirmation for a move that moves nothing. (e) `visibleOrder` ignores the filter, so ↑↓ selects hidden rows.
- **Evidence:** `admin-ui/src/Tree/useTree.ts:44-79` (a throw skips `presenter.handleDrop`); `app-aco/src/presentation/folderTree/FolderTree.tsx:207-238` (rejects on a cancelled confirm).
- **Fix:** `moveNodeTo` returns whether the move was applied now; the view's `onDrop` throws when it was not, and after a confirmed move the presenter's tree re-renders. Define the index translation in Task 16: the number of `kind: "node"` siblings before the dropped row. Drag and the move keys are disabled while a search filter is active (state it, with the reason text as a placeholder). `canDrop` calls `canMoveTo` with index 0. A move to the node's current position is a no-op before any dialog. Tests for each.

### I5 — Tombstones in the working tree are extra work the server undoes
- **Where:** Decision 3, Task 2 ("tombstones ignored / skipped" in eight functions), Review Focus 1.
- **Problem:** On an editor save the server drops every tombstone the client sends and adds them back from the previous tree. Carrying them in the working tree buys nothing and creates index bugs: `insertNode` "default: last" puts a new top-level node after the tombstones, and a drop index among visible siblings is not the array index.
- **Evidence:** `navigation-menus/src/api/domain/mergeEditorSyncFields.ts:36-42, 144, 164-168`.
- **Fix:** Strip tombstones when a tree is adopted (load and write results), keep them in a separate `tombstones: EditorNode[]` for 7e's "Deleted in this copy", and send the tree without them. Remove the tombstone clauses from Task 2 and Review Focus 1; keep one Task 11 test: a save of a copy sends no tombstone and the adopted result keeps the list.

### I6 — "Show all (n)" and the generated count use the wrong number
- **Where:** Decision 15, Task 14 (`showAllCount = totalCount ?? nodes.length`, `generatedCount`).
- **Problem:** `nodes` holds every generated node of the list (up to its own limit); `totalCount` is the number of matches before the limit. With limit 10 and 500 matches the row would read "Show all (500)" and show 10, and the header would count 500 generated. The count beside the limit ("12 of 17 matching") belongs to 7c's form preview.
- **Evidence:** `PreviewListNodes/PreviewListNodesUseCase.ts:184-218`; spec 5.12 (list preview endpoint); brief "Tree preview shows the first 5, then Show all (n)".
- **Fix:** Use `nodes.length` for both; drop `totalCount` from the 7b DTO or leave it unused for 7c. Also state the over-limit case: a copy pushed past 20 list nodes by sync sends only the first `MAX_LIST_NODES` (the schema refuses more, `PreviewListNodes/schema.ts:9-11`), one call, the rest show no rows.

### I7 — The "moved" rule of the unsaved-edit list reports the neighbours
- **Where:** Task 3 Step 3 ("moved when its parent or its previous non-tombstone sibling id differs") against its own Step 1.
- **Problem:** Moving one node changes the previous sibling of up to three nodes; adding or deleting a node changes it for the next sibling. The rule yields "Moved after …" items for nodes nobody touched, and the artboard example (one item for "Blog") cannot pass with it.
- **Evidence:** `navigation-menus/src/api/domain/movedNodeIds.ts:57-95` already implements the right rule (parent changed, or outside the longest common subsequence of the siblings), the one the server uses for the sync flags.
- **Fix:** Move `movedNodeIds` to `src/shared` (it needs only a node type and a walk) with a re-export in `api/domain`, and use it in Task 3; list the file in Task 1 and in the Global Constraints diff check. Add the test "moving Blog reports only Blog; deleting a node reports no move".

### I8 — `moveUp` / `moveDown` return trees, the copy confirmation needs a position
- **Where:** Task 2 (`moveUp`, `moveDown` → `EditorNode[] | null`; `indent`, `outdent` → `NodePosition | null`), Task 10 (`moveInCopy` dialog carries `to: NodePosition`).
- **Problem:** `moveSelected("up" | "down")` on a synced node must open the dialog with a target position and apply it on confirm; a tree result gives none. `MoveRefusal` also lists `"readOnly"`, which `canMoveTo` cannot return (it has no such input).
- **Fix:** All four helpers return `NodePosition | null`; every move goes `position → canMoveTo → (dialog) → moveNode`. Remove `"readOnly"` from `MoveRefusal`.

### I9 — Types without an admin registration can be added and chosen, and `setType` skips spec 5.9
- **Where:** Decisions 4 and 20, Task 15 (`typeOptions`, `setType`), Task 18 (`AddNodeDialog`).
- **Problem:** The picker and the "Node type" `Select` list every server type. Until 7c the Website Builder and CMS types have no form, so a node of such a type has `data: {}` that can never be made valid, and switching a group with children to a list type fails with `childrenNotAllowed`. `setType` resets `data` only; spec 5.9 also resets `overrides`, keeps children only where the new type allows them, and says "The admin says what will be lost before the change". A leftover `expandPlacement` is rejected by the validator.
- **Evidence:** spec 5.9 "Changing a node's type" (`docs/.bruno/specs/2026-12-02-navigation-menus-design.md:360`); `MenuTreeValidator/MenuTreeValidator.ts:302-318`.
- **Fix:** Offer only types with an admin registration in the picker and in the `Select` (an existing node of an unregistered type shows its type as the disabled current value). `setType` clears `overrides` and `expandPlacement`, resets `data`, and is refused with a reason when the node has children and the new type cannot hold them. A confirm before the change that names what is lost (wording: designer question). Tests for each.

### I10 — Presenter lifecycle and wiring are not decided
- **Where:** Tasks 9–15 and 17 (`feature.ts`, `abstractions.ts`, "the view passes in `load`").
- **Problem:** Five presenters, one `feature.ts`, no scope: singletons keep the last menu's state between mounts; transient ones (the workflows model) give the view other instances than the ones `MenuEditorPresenter` uses for `building` and the refreshes. `MenuEditorLoadInput` has no `notify`, yet Tasks 11 and 13 call one and `copyUnsavedEdits` needs a clipboard. The language switcher and "Open" navigate to the same route with other params, so the view stays mounted and nothing says it loads again. `nodeTypeConfigs` passed once to `load` goes stale when a later registration flushes. One `abstractions.ts` with five abstractions is against "one abstraction per file".
- **Evidence:** `app-workflows/src/editor/presentation/editor/feature.ts:5` (transient per `useFeature`); `navigation-menus/src/admin/presentation/MenuList/feature.ts` (singleton).
- **Fix:** Decide in a Decision: `MenuEditorPresenter` is transient and owns the build, revisions, generated-rows and node-form presenters, exposed as read-only members (one feature, one resolve); each has its own abstraction file. `load(input)` takes `menuId` and `revision` only and resets all state; the view calls it on every change of either. Add `setNodeTypeConfigs(configs)` and a named `EditorNotifier` interface (`success`, `error`, `info`, `copyText`) passed once by the view.

### I11 — FormModel use does not match the real API
- **Where:** Task 15 (`buildNodeFieldsForm`, tests), Task 17 (`FormView` in jsdom).
- **Problem:** `formModelFactory` is the injected `FormModelFactory`; a pure `buildNodeFieldsForm(fields, values, readOnly): IFormModel` has no factory. The node test needs a registry-backed factory and the plan names none. Client rules (`required`, min / max as zod) contradict Decision 9 (the server validates) and nothing says whether they block Save. The values written back must be what the server's schemas accept.
- **Evidence:** `app-admin/src/features/formModel/FormModelFactory.ts:13-33`; `webhooks/src/admin/presentation/WebhookForm/WebhookFormPresenter.ts:47`; `app-workflows/src/editor/presentation/stepForm/buildAutomationStepForm.test.ts:9-18` with `app-workflows/src/editor/testing/createTestFormModelFactory.ts`; `navigation-menus/src/api/features/NodeFields/NodeFieldRegistry.ts:12-55, 85-97`.
- **Fix:** `buildNodeFieldsForm` returns an `IFormModelConfig`; `NodeFormPresenter` injects `FormModelFactory` and calls `create`. Name the test factory (a local copy of the workflows helper under `src/admin/testing/`). Keep only label, description, renderer, options and `required` as a marker; no client rules; errors come from `setErrors`. Test the written values: number as a number, boolean as a boolean, date as `YYYY-MM-DD`, a cleared field removes its key, unknown extension keys are kept.

### I12 — "Stopped" is kept in memory although the API reports it
- **Where:** Decision 14, Task 12 (`stoppedByUser`, "cleared by a later status with a newer `builtAt`").
- **Problem:** The state is lost on reload and other editors never see it. The status already has `outdated` (not building and the latest request not handled), true after Stop; the plan's DTO carries the field and never reads it.
- **Evidence:** `GetMenuBuildStatus/GetMenuBuildStatusUseCase.ts:77-78`.
- **Fix:** `stopped` = `status.outdated`; drop `stoppedByUser` and its clearing rule. `buildStatusState(status, menuId)`.

### I13 — What a save adopts, and edits made during the request
- **Where:** Task 11 ("adopts `menu`, `token`, the saved tree becomes `loadedTree`").
- **Problem:** "The saved tree" can be read as the tree that was sent. The server changes it: sync flags are cleared by the edit, a deleted synced node becomes a tombstone. Rows would show flags that are gone until a reload. Nothing says what happens to an edit made while the request runs.
- **Evidence:** `mergeEditorSyncFields.ts:54-97`; `UpdateMenu/UpdateMenuUseCase.ts:99-110`.
- **Fix:** Working and loaded trees both become the returned `menu.tree` (selection and open state kept by id); tree commands and the form are disabled while `saving`. Test: a `needsTranslation` node loses its Tag after a title edit and save.

### I14 — The public admin export is not public without `packages/webiny`
- **Where:** Task 8, Decision 4, Review Focus 10.
- **Problem:** The API export became public through `packages/webiny/src/api/navigation-menus.ts` and an `exports` entry in `packages/webiny/package.json`. Task 8 adds only the file inside the package, and Review Focus 10 forbids changes outside it.
- **Evidence:** commit `b55910194c` (`packages/webiny/package.json`, `packages/webiny/src/api/navigation-menus.ts`, both tsconfigs, `dependency-versions/references.json`).
- **Fix:** Either add `packages/webiny/src/admin/navigation-menus.ts` and its `exports` entry to Task 8 and narrow Review Focus 10, or call the file internal until 7c. See "Decisions for the user". Add a test for the admin export's value keys.

### I15 — Design-system mismatches the plan writes as facts
- **Where:** Decisions 8, 14, 15; Task 16.
- **Problem and evidence:**
  - Tag variant `neutral-ghost-muted` does not exist (`admin-ui/src/Tag/Tag.tsx:30-101`); `RowTag.variant` typed as `TagProps["variant"]` will not compile with it.
  - "Shows the row as error": `Tree` items have `active` and `loading` only (`admin-ui/src/Tree/components/Item.tsx:19-30`).
  - "`placeholderRender` as `app-website-builder/.../Navigator/Placeholder.tsx`": that file is inline styles and a colour class, which the Global Constraints forbid; admin-ui has `Tree.Item.Placeholder` (`admin-ui/src/Tree/components/ItemPlaceholder.tsx`).
  - `Tree` takes no `aria-label` (`Tree.tsx:25-43`).
- **Fix:** "Generated" uses an existing variant as a stated placeholder and goes to the designer; the unknown row carries the Tag and text only until the designer supplies an error row; use `Tree.Item.Placeholder`; the aria-label goes on the wrapper of I2.

## Minor

- **M1 — Task 1 against the Global Constraints.** Task 1 edits `api/features/MenuTreeValidator/MenuTreeValidator.ts`; the diff check and Review Focus 10 allow only `domain/constants.ts` and `domain/generateNodeId.ts`. List all touched API files (plus `movedNodeIds.ts` after I7). `MAX_TITLE_LENGTH` has no admin user in the plan: use it for the Title input or leave it in the API.
- **M2 — Menu title code without a user.** Task 17 says the title is not editable in 7b, yet Tasks 3, 9 and 11 build `setTitle`, the "Menu title" edit item and the title part of save. Move them to 7d.
- **M3 — Relative times as presenter strings.** `tagText`, `savedText` and `savedOnRelative` need a formatter the plan does not name and never tick. Presenters return timestamps; views use admin-ui `TimeAgo` as 7a does (`presentation/MenuList/components/MenuModifiedCell.tsx:10-19`).
- **M4 — Revisions rows.** Revisions written by sync carry the task identity; the roadmap says the admin must not show it as an editor (roadmap "Stale errors and sync errors"). Say how the row detects it (identity `type`) or ask. `MenuRevisionItem` has no `locked`, which Task 13 refers to. Say which status the toolbar shows in a revision view.
- **M5 — Open state.** `onChangeOpen` passes the whole list of open nodes (`Tree.tsx:35`), not one id: use `setExpandedIds(ids)`. Selecting a node (first validation issue, new node, search) must open its ancestors.
- **M6 — Publish with nothing to publish.** Clean editor and latest already published: the call is a server no-op (`PublishMenuUseCase.ts:68-70`) and the toast says "Menu published.". Disable with a reason (placeholder).
- **M7 — Stale dialog without edits.** Publish, unpublish, rollback and delete from a clean editor can be stale; "Your changes weren't saved … Your 0 unsaved edits" is wrong. Also "1 unsaved edits". Needs a variant (designer question) and a rule in Decision 7.
- **M8 — Placeholder list is incomplete.** Task 22 omits Decisions 4, 7, 10, 13, 15, 18 and Tasks 18–20. Texts used without the mark: "Move up", "Move down", "Indent", "Outdent", "Revision <version>", "Revision actions", the revision action labels, "Not built", "Any language · original", "You are not allowed to rebuild menus.".
- **M9 — Review Focus items without a test.** Focus 4: `save()`, `publish()` and `mod+s` in each read-only state. Focus 8: language switch through the guard.
- **M10 — Task size.** Task 17 holds the layout, toolbar, build control, switcher, node form panel and leave guard: split the node form panel out. `MenuEditorPresenter.ts` is edited by seven tasks; with I10 the sub-presenters take most of it.
- **M11 — `localStorage`.** Inject `LocalStorage` (`@webiny/app/features/localStorage/abstractions.js`) instead of the global; the test fakes the abstraction.
- **M12 — `titleRequired` default.** `() => true` marks Title required on unregistered link types whose server rule is `false` (`navigation-menus-wb/src/api/nodeTypes/WbPageNodeType.ts:22-24`). Default to not required when there is no registration.
- **M13 — Task 20 files.** `presentation/MenuList/abstractions.ts` is missing (`rebuild`, row `canRebuild` / reason). The list has no toast today: say where `useToast` is called.
- **M14 — Public type name.** `EditorNode` becomes a public name for bridges and projects; decide it now (`NavigationMenuNode` exists in api-core for the same shape).
- **M15 — `canDrop` and the lib defaults.** State that the same-parent no-op and `dragSourceId === dropTargetId` cases are handled (the wrapper returns early only for the second, `useTree.ts:45-48`).
- **M16 — Build counts.** `languages` lists every group menu, never-published copies too; "<live> of <total> live" then counts drafts in the total. Say whether `total` is all menus or the published ones.

## Decisions for the user

1. **Public admin export now or in 7c** (I14): now means `packages/webiny` changes in 7b; later means bridges import the internal path until 7c.
2. **Types without an admin form before 7c** (I9): hidden from "Add node" and the type `Select` (recommended), or listed and unusable.
3. **Reload a clean editor after a build wrote to it:** a copy in a publishing mode is written or published by the build after the editor's own save, so the next save is always rejected. Reloading silently when the editor is not dirty and a build just ended avoids the dialog; spec 5.3 says "the client never has to refetch" to protect unsaved edits, which a clean editor does not have. Cost: one `getMenu` after such a build.

## Designer questions

1. Rejected action with no unsaved edits (publish, unpublish, rollback, delete): title and body; singular "1 unsaved edit".
2. Type change: the text that says what is lost, and its actions.
3. Collapsed list node: Tag "<n> generated" as on "News"; and "Show all (n)" on the fifth generated row (artboard) or as its own row (plan).
4. Unknown-type row: admin-ui `Tree` has no error row. Tag variants `neutral-ghost-muted` and `neutral-outline` are not in admin-ui: which existing ones.
5. Language in sentences: the artboards use "English" and "the German website" beside "Deutsch (de-DE)" in titles; the languages API has one `name` and a `code`.
6. Unpublish and rollback of an original: no confirmation is designed; one click removes or replaces the live menu.
7. Revisions drawer: there is no artboard. Row content, status wording, a revision written by sync, the actions and their order.
8. Tab / Shift+Tab as indent / outdent takes over focus movement inside the tree: how the keyboard user leaves the tree.
9. Drag and keyboard moves while the search filter is on: off with a reason, or allowed.
10. Build status after a reload when the last build was stopped or did not finish: "Stopped · live menu not updated" for both, or a second wording.
11. "<live> of <total> live" when a language was never published.
