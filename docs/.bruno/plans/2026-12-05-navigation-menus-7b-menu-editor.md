# Navigation Menus 7b — Menu Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

Review 1 applied (2026-12-05): `2026-12-05-navigation-menus-7b-review-1.md` C1–C2, I1–I15, M1–M16; user decisions of 2026-12-05 (public export in 7c, unregistered types listed, quiet reload of a clean editor after a build).

Review 1 scoped check applied (2026-12-05): `2026-12-05-navigation-menus-7b-review-1-check.md` N1–N12; controller ruling on N3 (tree keys on the focus wrapper, `mod+s` on its own listener).

**Goal:** The `Routes.Editor` placeholder becomes the menu editor: a toolbar (back, title, status, language switcher, build status with Rebuild / Stop and per-language details, Revisions, Save, Publish), a drag-and-drop node tree (10 hand-made levels, generated rows of list nodes, flags and build issues, unknown types, search, keyboard moves) beside the form of the selected node (node type, type data form, title, open in new tab, visible, custom fields), the "Add node" type picker, the rejected-action dialog for its three causes, the copy-side confirmations (move a synced node, unpublish or roll back a publishing copy), the type-change confirmation, a revisions drawer (open read-only, publish an older revision, unpublish, delete), the core node type admin registrations (`group`, `external`) on an internal registry contract (public in 7c), and "Rebuild" in the menu list row menu.

**Architecture:** Admin-only plan inside `packages/navigation-menus/src/admin` (plus two shared modules in `src/shared`), on the 7a structure: `features/<UseCase>/{abstractions.ts,<Name>UseCase.ts,<Name>Gateway.ts,feature.ts,index.ts}` calling the existing GraphQL operations through `MainGraphQLClient` and throwing `NavigationMenuGatewayError`; `presentation/MenuEditor/` with mobx presenters and `observer` views. One transient `MenuEditorPresenter` owns four sub-presenters (build status, revisions, generated rows, node form), each with its own abstraction file (Decision 22). Tree logic is pure domain code (`admin/domain/menuTree/*`) that the presenters call, so drag and drop, keyboard moves and node actions share one set of rules. The tree view is `@webiny/admin-ui` `Tree` (`@minoru/react-dnd-treeview`, flat `NodeDto` list, `sort={false}`), as the Website Builder navigator (`app-website-builder/src/BaseEditor/defaultConfig/Toolbar/Navigator/Navigator.tsx:91-126`) uses it, with nesting and the descendant check of the ACO folder tree (`app-aco/src/presentation/folderTree/FolderTree.tsx:196-275`, including its reject-on-cancel drop), wrapped in our own focusable element for the keyboard. The editor follows the workflows editor (`app-workflows/src/editor/presentation/editor/`: `WorkflowEditorPresenter.ts`, VM-first dialogs in `dialogs/*.ts`, `EditorConfirmDialog.tsx`, `useLeaveGuard.ts`, `WorkflowEditorLayout.tsx` with `SplitView` / `LeftPanel` / `RightPanel`). Custom node fields render through the app-admin FormModel: the node form presenter injects `FormModelFactory` and builds an `IFormModelConfig` (as `webhooks/src/admin/presentation/WebhookForm/WebhookFormPresenter.ts:47-141`), the view renders `FormView`.

**Tech Stack:** TypeScript (ESM, `.js` suffixes), `@webiny/feature/admin`, `@webiny/app` (`MainGraphQLClient`, router, `LocalStorage` from `@webiny/app/features/localStorage/abstractions.js`), `@webiny/app-admin` (`AdminLayout`, `SplitView`, `LeftPanel`, `RightPanel`, `SimpleForm*`, `useHotkeys`, `useDialogs`, FormModel `FormModelFactory` / `FormView` from `@webiny/app-admin/features/formModel/index.js`), `@webiny/admin-ui` (`HeaderBar`, `Tree` with `Tree.Item.Placeholder`, `Heading`, `Tag`, `Select`, `Button`, `IconButton`, `Switch`, `Input`, `Dialog`, `Drawer`, `List`, `DropdownMenu`, `Loader`, `Alert`, `Tooltip`, `Text`, `TimeAgo`, `Link`, `Separator`, `Checkbox`, `useToast`), `@webiny/icons`, `@webiny/languages` (optional `ListLanguagesUseCase`), mobx 7 + `mobx-react-lite`, vitest (+ `@testing-library/react`, jsdom).

**Spec:** `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` sections 5.3 (stale guard, revisions, deletes), 5.5 (node types, placement, unknown types), 5.6 (node shape, validation, copy saves), 5.9 (changing a node's type), 5.11 (build, Stop), 5.12 (admin). Roadmap: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` ("Designer answers for plan 7", "Notes from plan 7a into 7b–7e", "Notes from plan 6 into plan 7", "Stale errors and sync errors"). Designer brief: `docs/.bruno/specs/2026-12-03-navigation-menus-ui-implementation-brief.md` (ground rules, "Confirmed backend behaviour", screens 2, 2b, 7–9, and the two corrections). Designer answers: `docs/.bruno/specs/2026-12-05-navigation-menus-7a-design-answers.md` (1, 14). Design canvas `5babmPJRT9PMHdyXvRt82L`: artboards `Main`, `ChooseType`, `States` (sections 7, 8, 9, "Moving a node in a copy"); the extracted texts are quoted in this plan where a task needs them. Template: the 7a plan (`2026-12-05-navigation-menus-7a-admin-foundation-and-menu-list.md`).

Scope boundaries: **7c** list node forms, the list preview widget (with `totalCount`, "12 of 17 matching"), the Website Builder and CMS admin registrations, the inherited-title placeholder of link types ("Uses entry title"), the public admin export (`src/exports/admin/navigation-menus.ts` plus `packages/webiny` entry and `exports`, with the public name of the editor node type). **7d** menu settings drawer (menu title editing), URL override block on nodes, settings page, code-changed banner. **7e** language copies drawer, copy editor tools (progress strip, flagged filter, bulk "Mark as translated", per-node "Mark as translated", restore of deleted nodes from the kept tombstones, "Moved by sync" dismiss, sync mode `Select` and "Sync now" in the toolbar), duplicate, detach, retry, sync-written revisions in the revisions drawer. 7b edits copies like any menu (the server merges the sync fields, spec 5.6), shows their flags read-only and carries the two copy confirmations that guard 7b actions (move, unpublish / rollback).

## Decisions

1. **API: none added** (controller ruling, reversible). Every operation exists (report of 2026-12-05): `getMenu(menuId, revision)` (menu with `tree`, `group`, `record`, `publishedRevisionId`, `token` built from the latest revision), `updateMenu(input: { menuId, token, title?, tree? })`, `publishMenu(revisionId, token)` (an older revision = rollback; returns the revision it published), `unpublishMenu(menuId, token)` (returns the revision it unpublished), `listMenuRevisions(menuId)`, `deleteMenuRevision(revisionId)` (deleting the latest promotes the highest remaining version; on a copy it requests a forced sync), `getMenuBuildStatus(menuId)` (`languages` has one entry per group menu with `menuId` and `language`; `outdated` = not building and the latest request not handled), `rebuildMenu(menuId)`, `stopMenuBuild(menuId)`, `listNodeTypes`, `listNodeFields`, `previewListNodes(input)` (1..`MAX_LIST_NODES` nodes), `getMenuCopies(menuId)` (works from the root or any copy; returns `rootMenuId` and the copies, not the root). `listNodeTypes` does not return `titleRequired`, `linkless` or `allowsChildren` (functions of the node on the API side): the admin registration declares them (Decision 4); the server stays the authority and its validation issues are shown (Decision 9). There is no "new revision from an older revision" operation: an older revision opens read-only (Decision 11). (All tasks)
2. **Shared tree rules** (controller ruling): `MAX_NODE_DEPTH` (10), `MAX_LIST_NODES` (20), `MAX_TOTAL_NODES` (2000), `NODE_ID_PATTERN` and `generateNodeId()` move to `src/shared/menuTree.ts`, and `movedNodeIds` (parent changed, or outside the longest common subsequence of the siblings: the rule the server uses for the sync flags) moves to `src/shared/movedNodeIds.ts` with its own minimal node type and walk; both are layer-neutral (no imports, like `src/shared/menuSlug.ts`). `api/domain/constants.ts`, `api/domain/generateNodeId.ts` and `api/domain/movedNodeIds.ts` re-export them, so nothing in the API changes behaviour. `MAX_TITLE_LENGTH` stays in the API (the admin has no client rules, Decision 9). `generateNodeId` uses `globalThis.crypto.getRandomValues` (browser and Node 20) and keeps the 32 hex character format. (Task 1)
3. **Pure tree domain** (proposed): the editor tree is `EditorNode` (the stored `MenuNode` shape, Task 2; internal name in 7b, 7c picks the public name when the export goes public) held in a mobx observable working copy; every change goes through pure functions in `admin/domain/menuTree/` (flatten to `NodeDto`, insert, remove, move, move positions, `canMoveTo`, depth and height, node path, counts). Drag and drop, keyboard moves and the node actions menu call the same presenter commands, which call these functions. Tombstones (`excludedFromSync`) never enter the working tree: when a tree is adopted (load, write results, quiet reload) `splitTombstones` removes them (with their subtrees, at any depth) into a separate `tombstones: EditorNode[]` kept for 7e's "Deleted in this copy", and saves send the tree without them (the server drops client tombstones and adds them back from the previous tree, `api/domain/mergeEditorSyncFields.ts:36-42, 144, 164-168`). (Tasks 2, 3, 9, 11)
4. **Node type registry** (extends 7a Decision 8, contract change, internal in 7b): `NavigationMenusConfig.NodeType` gains `form?: React.ComponentType<NodeDataFormProps>` (the type's `data` form), `titleRequired?: (node: EditorNode) => boolean` (default `() => true` when registered), `linkless?: boolean` (default `false`: hides "Open in new tab"), `defaultData?: () => Record<string, unknown>` (default `() => ({})`). Children are allowed unless the server type `expands` (spec 5.5) or the type is unknown. A type the server lists but the admin has no registration for (a bridge whose admin lands in 7c; user decision 2026-12-05: nothing is used before the whole feature is in) is listed in "Add node" and the "Node type" `Select` with its label from `listNodeTypes`, a generic icon (`@webiny/icons/category.svg`) and no description; a node of such a type shows, instead of a data form, the note "This node type has no form in the admin yet." (placeholder) and keeps its title, visibility, open-in and custom fields editable; Title is not marked required (no registration, no `titleRequired`; the server issues still show). A type the server does not list is unknown (Decision 8). Core registrations (`group`: icon `folder_open`, description "No link. Holds children: a column, section or subheading.", `linkless: true`, no form; `external`: icon `link`, description "Any URL, optionally in a new tab.", form with a required "URL" input) are rendered by the package's own admin extension. The contract types (`NodeTypeConfig`, `NodeDataFormProps`, `EditorNode`) live in the package and become public in 7c together with the `packages/webiny` changes (user decision 2026-12-05): 7b creates no `src/exports/admin` file. (Tasks 2, 8, 15, 18, 19)
5. **Editing model** (proposed): `MenuEditorPresenter` (Decision 22) loads the menu (`getMenu`, `revision` from the route or `"latest"`), the node types, node fields, copies (`getMenuCopies(menuId)`), the build status (first read, also the root's language for copies, Decision 18) and the languages in one `Promise.all`, then the list previews; it keeps the working tree, `loadedTree` (for "dirty" and the unsaved-edit list), `tombstones`, the token, the selection and the open state. Save sends the working tree (`updateMenu` with the token and `tree`; the menu title is not edited in 7b, 7d); nothing refetches after a write (spec 5.3). **Adoption rule** for every write result: always adopt `token`. A save (`updateMenu`) replaces the working tree: working and loaded trees both become the returned `menu.tree` (tombstones split off; selection and open state kept by id, ids that vanished dropped). Publish, rollback and unpublish results (`publishMenu`, `unpublishMenu`) never replace the working tree: they adopt the token (the status derives from it) and the returned version, and set `loadedTree` from the returned `menu.tree` only when `result.menu.id === result.token.latestRevisionId` (the write touched the latest revision); otherwise (rollback, unpublish of an older published revision) `loadedTree` stays. A dirty editor therefore keeps its unsaved edits through publish, rollback and unpublish; only a save, `load` and the quiet reload replace the working tree. The toolbar status derives from the token and the latest revision's status: `publishedRevisionId` null → "unpublished" when the latest revision's status is `unpublished`, else "draft"; equal to `latestRevisionId` → "published"; different → "changesPending". Tree commands and the node form are disabled while `saving`. **Quiet reload** (user decision 2026-12-05): in the latest view, when the build status polling sees `building` go from true to false and the editor is not dirty, not saving and shows no dialog, the editor calls `getMenu(menuId, "latest")` without the loading overlay and adopts it (selection and open state kept by id), then refreshes the previews; an error of that read changes nothing. The same three conditions are checked again when the read returns, and the result is dropped when any of them fails (an edit, a save or a dialog came meanwhile) or a newer `load` started. When dirty nothing happens (the stale dialog handles it on save). `mod+s` saves (Decision 10). A dirty editor guards route changes (language switch and revision "Open" included) and tab close (`useLeaveGuard` as in workflows). (Tasks 9, 11, 12, 17)
6. **Publish** (controller ruling, designer question): "Publish" publishes the latest revision; when the editor is dirty it saves first and publishes the saved revision, one click (the toolbar has one primary action, brief ground rule). Disabled with a reason: without `canPublish("menu")` ("You are not allowed to publish menus."); while the build runs (`States` section 7 shows it disabled; "A build is running. Publish when it finishes.", placeholder); in a revision view ("Open the latest revision to publish.", placeholder); while duplicating (Decision 17 text); while saving; when the editor is clean and the latest revision is the published one ("Nothing to publish: the latest revision is live.", placeholder; the server call would be a no-op). The publish result follows the adoption rule of Decision 5. Unpublish lives in the revisions drawer on the published revision (the toolbar has no place for it). After publish, unpublish or rollback, a write result with `syncModeChanged` shows the toast of Decision 12. (Tasks 11, 13, 17)
7. **Rejected action** (designer answer 14, brief 8, `States` section 8): `NAVIGATION_MENU_STALE` from save, publish, rollback or unpublish opens one dialog (a revision delete sends no token and cannot be stale). With unsaved edits: title "Your changes weren't saved", description per `error.data.cause`:
   - `sync`: "Sync updated this menu with changes from <source language label>. Reload to get them. Your <n> unsaved edits are listed below so you can redo them." (the artboard's "30 s ago" needs a time the error does not carry for `sync`; dropped, designer question)
   - `editor`: "<savedBy> saved this menu <relative savedOn>. Reload to get their changes. Your <n> unsaved edits are listed below so you can redo them." (`savedBy` missing → "Someone")
   - `publish`: "This menu was published or unpublished after you opened it. Reload to get its current state. Your unsaved edits are listed below so you can redo them."
   With one edit: "Your 1 unsaved edit is listed below so you can redo it." (placeholder). The list shows the unsaved edits (Decision 13), each with the Tag "Unsaved" (`warning-light`). Actions "Copy my edits" (puts the list as text lines on the clipboard, toast "Edits copied.", placeholder) and primary "Reload menu" (reloads and drops the edits). Without unsaved edits (an action from a clean editor; placeholders, designer question): title "This menu changed", description `sync` "Sync updated this menu with changes from <source language label>. Reload to get them, then try again.", `editor` "<savedBy> saved this menu <relative savedOn>. Reload to get their changes, then try again.", `publish` "This menu was published or unpublished after you opened it. Reload to get its current state, then try again."; no list, no "Copy my edits", primary "Reload menu". The dialog cannot be dismissed otherwise, so the edits stay visible until reload (brief: "Keep the editor's unsaved edits visible (list them) until reload"). Relative times are rendered by the view with admin-ui `TimeAgo` (presenters return timestamps, as 7a's `MenuModifiedCell.tsx:10-19`): texts with a time are `TextWithTime` (`before`, `time`, `after`). (Tasks 3, 11, 13, 19)
8. **Unknown type** (brief "Unknown type", correction 1): a node whose `type` is not in `listNodeTypes` shows on its row the Tag "Unknown type" (`destructive-light`) and the text "Hidden on the website with its <n> children" (`n` = all descendants; with 0 children: "Hidden on the website"; designer question for the 0 case); admin-ui `Tree` has no error row, so nothing else marks it until the designer supplies one. It can be moved and deleted, not edited or retyped; it keeps its children (its row stays collapsible when it has any); nothing can be dropped into it. Its form shows a warning `Alert` "This node type is not available. The node is hidden on the website with everything under it. You can move or delete it." (placeholder) and no fields. (Tasks 2, 10, 15, 16, 18)
9. **Validation** (proposed): the client checks only what it needs to stay consistent (ids, depth, list limit via the shared rules); the server validates. Custom fields carry no client rules (label, description, renderer, options and the `required` marker only). `NAVIGATION_MENU_VALIDATION_ERROR` issues map by `nodeId` (or the `nodes.<id>` path prefix) to the node: the row gets the Tag "Fix errors" (`destructive-light`, placeholder), the first such node is selected (its ancestors opened), and the issue path's tail picks the field (`title` → Title, `data.<x>` → the type form's `errors[x]`, `extensions.<fieldId>` → that custom field via `setErrors`, anything else → an `Alert` at the top of the node form). Issues without a node show an `Alert` above the tree with their messages. Editing a node clears its issues. (Tasks 11, 15, 16, 18)
10. **Tree view and moves** (brief screen 2, `Main` artboard): `Tree` with `sort={false}`, `autoExpandOnDragOver={false}`, `insertDroppableFirst={false}`, `canDrag` (hand-made rows only; none when read-only, saving or searching), `canDrop` = `canMoveTo` with index 0 (the lib gives the target parent only; the exact index is checked on drop; refused: onto itself or a descendant, into a generated row, unknown or expanding node, hand-made depth after the move > `MAX_NODE_DEPTH` counting the moved subtree's height; generated children and in-line nodes do not count, brief "Confirmed backend behaviour"), `placeholderRender` = `Tree.Item.Placeholder` (admin-ui). A row is `droppable` (has the collapse chevron) when it has or may have child rows: it can have children, or has children, or has generated rows under it; `canDrop` alone refuses drops. Drop index: the number of `kind: "node"` siblings before the dropped row under its new parent in `newTree` (generated and show-all rows and the moved node not counted). `onDrop` calls `moveNodeTo`, which returns whether the move was applied now; when not (refused, no-op, or waiting for the move-in-copy dialog) `onDrop` throws so the `Tree` drops its own order (`admin-ui/src/Tree/useTree.ts:44-79`); after a confirmed move the presenter's tree re-renders it. The wrapper returns early for `dragSourceId === dropTargetId` (`useTree.ts:45-48`); a drop at the node's current position is a no-op in `moveNodeTo` before any dialog. Drag and the move keys / menu items are off while a search filter is active ("Clear the search to move nodes.", placeholder; designer question). Open state: `onChangeOpen` gives the whole open list (`setExpandedIds(ids)`); selecting a node (first validation issue, new node, search match, keyboard) opens its ancestors. Keyboard (brief: "↑↓ move focus, ←→ collapse/expand, Alt+↑↓ reorder, Tab/Shift+Tab nest"): the `Tree` sits in our own focusable wrapper (`tabIndex={0}`, aria-label "<menu title> nodes"; admin-ui `Tree` takes no aria-label and its rows take no focus); a row click focuses the wrapper; the tree keys are `onKeyDown` handlers of `NodeTreeFocusArea` (they act only while the wrapper has focus and on the selected row, the selection is the focus; no `useHotkeys`, no `activeElement` check), ignored while a dialog, the build details or the revisions drawer is open, and calling `preventDefault` when they act; `mod+s` has its own `keydown` listener on `window` inside `useEditorHotkeys` (always `preventDefault`, ignored while read-only, saving or disabled by the same open-dialog condition, read at event time), so the admin command palette's `useHotkeys` layer (the admin layout keeps a layer registered at `zIndex` 90; `useHotkeys` runs only the highest layer) is not touched and neither fires nor blocks the other. ↑↓ follow the visible rows (filter and collapsed parents respected). The node actions menu offers "Move up", "Move down", "Indent", "Outdent" (placeholders) for the same moves by mouse. Moving a node of a copy that has `sourceNodeId` asks first (`States` "Moving a node in a copy": title "Move a node from <source language label>?", description "<title> came from the <source language label> original. The next sync puts it back where <source language label> has it. Nodes you added in this copy keep their place.", Checkbox "Don't ask again in this menu", actions "Cancel" / "Move anyway"); every move (drag, keys, menu) goes position → `canMoveTo` → (dialog) → `moveNode`; "don't ask again" is kept through the injected `LocalStorage` (`@webiny/app/features/localStorage/abstractions.js`) under `navigationMenus.moveInCopy.<menuId>`. (Tasks 2, 10, 16, 17, 19)
11. **Revisions** (spec 5.12, `Main` toolbar "Revisions"): a `Drawer` "Revisions" lists `listMenuRevisions` ("Revision <version>" (placeholder), status Tag, "<savedBy> · <relative savedOn>" with `TimeAgo`), each with a row menu "Revision actions" (placeholder): "Open" (route `revision=<id>`; the latest opens without `revision`; the editor opens an older one read-only with an info `Alert` "You're viewing revision <version>. Open the latest revision to edit." and the action "Open latest", placeholders; the toolbar status Tag then shows the viewed revision's own status), "Publish" (not on the published revision; on an older one this is a rollback), "Unpublish" (only on the published revision; needs `canUnpublish`), "Delete" (destructive; not on the published revision or the only revision; refused on the latest revision while the editor is dirty with "Save or discard your changes before deleting the latest revision."; `deleteMenuRevision`; confirm "Delete revision <version>?" / "This can't be undone." / "Delete revision"; action labels and texts placeholders). After deleting the latest revision, in any view, the editor calls `load` again with the current route params (a latest view loads the new latest; a revision view resolves the new latest, so a viewed revision that became the latest is editable) and refreshes the build status (a copy's delete starts a sync build); tree commands are off while the delete runs, so no edit can be made in flight; deleting the revision shown in a revision view opens the latest (route without `revision`). Publish and unpublish use the token of the latest revision, the adoption rule of Decision 5 and the stale handling of Decision 7; delete takes only the revision id and cannot be stale. A revision written by sync carries the triggering user as `savedBy` (the task runs as its creator, `background-tasks/src/api/runner/TaskControl.ts:88-95`), so 7b cannot tell it from an editor save and shows `savedBy` as is; the wording and a detection source go to the designer (question 7) and to 7e. (Tasks 5, 13, 20)
12. **Copy mode switch** (brief "Copies and sync", `States` section 9): unpublishing or rolling back a copy whose `record.syncMode` is `publish` or `publishWhenTranslated` confirms first: title "Unpublish <language label>?" (rollback: "Publish revision <version> of <language label>?", placeholder), body "The menu is removed from the <language label> website. This copy uses <mode label>, so it switches to Draft mode: changes from <source language label> will arrive as a draft and wait for you." (rollback: "Rolling back stops automatic publishing: this copy switches to Draft mode and changes from <source language label> arrive as a draft.", placeholder), actions "Cancel" / primary "Unpublish and switch to Draft" (rollback "Publish and switch to Draft", placeholder). A write result with `syncModeChanged: "draft"` shows the toast "Sync mode is now Draft" with "<action> stopped automatic publishing for <language>." (action: "Unpublishing" or "Rolling back to revision <version>"); its "Change mode" action lands in 7e with the copies drawer. Mode labels: `publish` "Publish (with original)", `publishWhenTranslated` "Publish when translated" (brief "Domain recap"). The source language label comes from Decision 18. Unpublish and rollback of an original have no confirmation (none is designed; designer question). (Tasks 13, 19)
13. **Unsaved-edit list** (`States` section 8 items): computed by `describeUnsavedEdits(loaded, working, …)` per node id: added ("Added", item text "<title>"), removed ("Removed"), title changed ("Title: <new title>"), moved ("Moved after <previous sibling title>" or "Moved to the top of <parent title>" / "of the menu"; a node is moved when the shared `movedNodeIds` reports it, so neighbours of a move, an add or a delete are not), data changed ("<type label> changed", e.g. `external` "URL: <url>"), visibility ("Hidden" / "Shown"), open-in ("Opens in a new tab" / "Opens in the same tab"), custom fields ("<field label> changed"). The menu title is not edited in 7b (7d adds its item). One item per node, details joined with "; ". Text placeholders beyond the artboard's three examples go to the designer. (Task 3)
14. **Build status** (`States` section 7, correction 2): `getMenuBuildStatus` in the editor load (Decision 5), after save / publish / rollback / unpublish / revision delete / rebuild / stop, and every 5 s while `building` (stops on unmount and on a new load, in a read-only revision view too). Toolbar variants: building → `Loader` + "Building…" and "Stop" (ghost); `slugConflict` → Tag "Identifier in use" (`destructive-light`); any group language failed → Tag "<failed language labels> failed · <live> of <total> live" (`destructive-light`) + `Link` "Details" + "Rebuild" (tertiary); `outdated` (Stop was used, or the latest request was not handled; survives reloads and shows in every editor) → Tag "Stopped · live menu not updated" (`neutral-muted`) + "Rebuild"; built → Tag "Live · built <relative builtAt>" (`success-light`) + "Rebuild" (ghost); never built → Tag "Not built" (`neutral-muted`, placeholder) + "Rebuild". `total` = group languages that have a `builtAt` or an `error` (never-built drafts are excluded; designer question); `live` = those with `builtAt` and no `error`. The artboard's "3 of 5 languages" progress has no API data (the status has only `building`): shown without the count (designer question). "Details" opens a `Dialog` "Build details" (placeholder) with "Details: status per language": per language label a line "Live · built <relative>" + Tag "Live" (`success-light`) or "Failed: <message> The previous version stays live." + Tag "Failed" (`destructive-light`) or "Not built" + Tag "Not built" (`neutral-muted`), then "Rebuild runs the whole menu: it retries <failed labels> and rebuilds the live languages." and the action "Rebuild menu". Rebuild and Stop need `canEdit("menu")` (without: "You are not allowed to rebuild menus.", placeholder). Polling seeing a build end triggers the quiet reload of Decision 5. The menu list row menu gets "Rebuild" (designer answer 1 position: after Open, before Delete with its separator; `rebuildMenu`; toast "Rebuild started.", placeholder). (Tasks 6, 9, 12, 17, 19, 21)
15. **Generated rows** (brief screen 2, `Main` artboard, spec 5.12): with `canEdit("menu")` the editor calls `previewListNodes({ menuId, nodes })` once with the list nodes (`expands` type) of the working tree, on load, after each adopted save and after a quiet reload; not on every edit. When sync pushed a copy past `MAX_LIST_NODES` list nodes, only the first `MAX_LIST_NODES` in display order are sent (the schema refuses more, `PreviewListNodes/schema.ts:9-11`), one call; the rest show no rows. Generated rows sit under their list node (placement `children`) or after it at its level (`inline`; the list node row then shows the Tag "List · in line", `neutral-muted`). Generated rows are not draggable, have no actions, show muted text and the Tag "Generated" (`neutral-light`, stated placeholder: the artboard's `neutral-ghost-muted` is not an admin-ui variant; designer question); the first 5 show, then a row with the link "Show all (<n>)", `n` = the returned `nodes.length`, that shows all returned rows. `totalCount` (matches before the type's limit) stays in the DTO unused for 7c's form preview. A collapsed list node with generated rows shows the Tag "<n> generated" (`neutral-muted`, `n` = `nodes.length`; `Main` "News"). A preview `queryError` shows the Tag "Query invalid: <reason> <field>" on the list node (reason text: `fieldRemoved` "field <field> removed", `fieldTypeChanged` "field <field> changed type", `operatorNotAllowed` "operator not allowed on <field>"; brief 2c "Query invalid: field Region removed"). Without `canEdit` no generated rows (roadmap 7a). The "Hide generated nodes" toggle hides them. Header description "<hand-made count> nodes · <generated count> generated" (generated count = sum of `nodes.length`; without generated: "<n> nodes"). (Tasks 2, 14, 16)
16. **Flags and issues on rows** (brief 6 row markers, read-only in 7b): from the node — `needsTranslation` "Needs translation" (`warning-light`), `missingTranslation` "Missing translation" (`accent-light`), `movedBySync` "Moved by sync" (`neutral-muted`); from `getMenuBuildStatus.nodeIssues[nodeId]` (only for the latest revision) — `notLive` "Broken", `urlNotBuilt` "URL not built", `generatedUrlNotBuilt` "<count> URLs not built" (placeholder), `queryInvalid` per Decision 15 (`destructive-light` each), `unknownType` is covered by Decision 8. Row title: the node title, or the type label in muted text when empty (placeholder until 7c's inherited title). A hidden node (`hidden: true`) shows the Tag "Hidden" (`neutral-muted`, placeholder). A collapsed node with children shows the Tag "<n>" (`neutral-muted`, all descendants, as the artboard's "24"); a collapsed list node shows "<n> generated" instead (Decision 15). (Tasks 14, 16)
17. **Read-only states** (proposed): no `canEdit("menu")`, an older revision (Decision 11), a duplicating group (`group.duplicating`: info `Alert` "This menu is being duplicated. You can edit it when duplication finishes.", placeholder) → no drag, no node actions, no "Add node", disabled form fields, no Save, `save()` and `mod+s` do nothing; Publish follows Decision 6 (off in the revision view and while duplicating). While `saving` the same commands are off temporarily. (Tasks 9, 10, 11, 15, 16, 17, 18)
18. **Language switcher** (`Main` toolbar): a ghost `Select` with the original and its copies: the copies from `getMenuCopies(menuId)` (called with the current id, root or copy), the original from `group.rootMenuId` with its language from the build status `languages` entry whose `menuId` is `group.rootMenuId` (the copies list does not contain the root). Option text "<language label> · original" / "<language label> · copy" (language-less original: "Any language · original", placeholder), original first, then the copies in their returned order; picking another opens its editor route (the leave guard applies, the editor loads again, Decision 22). The same root language is the "source language label" of the stale `sync` text, the move-in-copy dialog and the mode-switch dialog. Language labels from the optional `ListLanguagesUseCase` (as 7a's `MenuSummaryDataSource`), the code when unknown. A menu without copies shows the switcher only when it has a language, with the single option. (Tasks 7, 9, 17)
19. **Node actions and deletion** (`Main` row actions "Add child node", "Node actions"): the row (selected or hovered) and the form header show "Add child" and the menu "Node actions": "Add child", "Move up", "Move down", "Indent", "Outdent" (placeholders), separator, "Delete" (destructive). Delete of a node with children confirms: "Delete <title>?" / "It has <n> nodes under it. They are deleted too." / "Delete" (placeholders); without children it deletes at once. "Add child" is disabled on nodes that cannot have children, with the reason ("List nodes get their children from their list.", "Unknown types can't be edited.", "The menu is <MAX_NODE_DEPTH> levels deep here."; placeholders). The four move items are disabled with the search reason of Decision 10 while searching. (Tasks 10, 16)
20. **"Add node" dialog** (`ChooseType` artboard, correction 1): `Dialog` (size large, no footer) "Add node", description "Child of <path joined by ' › '>" or "Top level" (placeholder; the artboard's "change position" link is left out, designer question), a search input "Search <n> types", every server type grouped under `Separator`s by the server `group` ("Basic" first, then the others in their `listNodeTypes` order, ungrouped types under "Other apps"; unregistered types included, Decision 4), each item: icon, label, description (registration `description`, else none); clicking adds the node and selects it. List types (`expands`) are disabled when the working tree has `MAX_LIST_NODES` list nodes, with the description "Unavailable: this menu has <n> of 20 list nodes. Remove one to add another." and the info icon "Turned off". "Add node" in the panel header adds at the end of the top level; "Add child" inside the target as its last child. (Tasks 10, 19)
21. **Seed and deployed check** (as 7a Decision 12): the deployed seed gains an editor menu (nested groups 4 levels deep, external links, a hidden node, a copy with a synced node) so the browser check reaches the editor states; unseedable ones (failed build, unknown type, validation issue from another editor) are covered by tests. (Task 22)
22. **Presenter lifecycle and wiring** (controller ruling, review I10): `MenuEditorPresenter` is transient (as `app-workflows/src/editor/presentation/editor/feature.ts:5`) and owns the build status, revisions, generated-rows and node-form presenters, injected as dependencies and exposed as read-only members (`build`, `revisions`, `generated`, `nodeForm`), so the view resolves one instance (`useFeature`) and reads every VM through it; each presenter has its own abstraction file (`presentation/MenuEditor/abstractions.ts`, `BuildStatus/abstractions.ts`, `Revisions/abstractions.ts`, `GeneratedRows/abstractions.ts`, `NodeForm/abstractions.ts`); one `presentation/MenuEditor/feature.ts` registers all five transient. Sub-presenters that need editor state get an `EditorHost` (`attach(host)`, called by `MenuEditorPresenter`'s constructor), never the editor abstraction through DI. `load({ menuId, revision })` takes the route params only, resets all state (VM, dialog, issues, tombstones, sub-presenters, polling, quiet-reload reaction) and discards the result of a load it superseded; the view calls it on every change of either param (language switch and revision "Open" keep the view mounted). `setNodeTypeConfigs(configs)` is called by the view whenever the registrations change (a later registration flushes) and recomputes the node types without a reload. The view passes a named `EditorNotifier` (`success`, `error`, `info`, `copyText`) once through `setNotifier`. `dispose()` stops polling and reactions. (Tasks 9, 12–15, 17)
23. **Changing a node's type** (spec 5.9 "Changing a node's type", review I9): `changeNodeType(id, type)` is refused with a reason when the node has children and the new type cannot hold them (`expands` or unknown): "<type label> nodes can't have children. Move or delete the <n> nodes under it first." (placeholder). Otherwise, when something would be lost (`data` different from the old type's `defaultData()` by deep equality, so a new `external` node with `{ url: "" }` loses nothing; or `overrides` or `expandPlacement` set), a confirm names it first: title "Change to <type label>?", body "Its <old type label> settings are cleared." (placeholders; wording and actions are a designer question), actions "Cancel" / "Change type"; when nothing is lost it changes at once. The change sets `type`, resets `data` to the new type's `defaultData()`, removes `overrides` and `expandPlacement` (a leftover is rejected by `MenuTreeValidator.ts:302-318`), keeps title, visibility, open-in, extensions and children. (Tasks 15, 18, 19)

## Global Constraints

- 7a Global Constraints apply unchanged (`docs/.bruno/plans/2026-12-05-navigation-menus-7a-admin-foundation-and-menu-list.md`, "Global Constraints"), in particular: one abstraction / implementation / feature per file; named interfaces and types only (no inline object types, tests included); no `Impl` / `Abstraction` suffix on exports, files or test classes, non-exported implementation classes `…Impl`; minimal barrels; `Object.hasOwn` for user-keyed maps; admin code follows `packages/webhooks/src/admin` structure; gateways through `MainGraphQLClient` throwing `NavigationMenuGatewayError`; views are `observer` components reading `presenter.vm` and calling presenter methods, presenters hold no React and no browser globals (`LocalStorage` injected, clipboard through `EditorNotifier.copyText`); visuals only from `@webiny/admin-ui` / `app-admin` components and props (no colours, spacing, layout classes, fonts or CSS); muted text only as 7a's `text-neutral-strong` exception; no italic (the artboard's italic inherited titles are 7c, and admin-ui `Text` has no style prop); sentence case; status as a word in a `Tag` (existing admin-ui variants only); disabled actions stay focusable and explain why in a `Tooltip` (7a `DisabledWithReason`); every screen inside `AdminLayout`; desktop only, mouse and keyboard; admin imports `@webiny/app-admin` sub-paths, never the root barrel; relative times only through `TimeAgo` in views.
- `<plan base>` is `HEAD` when Task 1 starts (the ledger records it). No API change: `git diff --stat <plan base> -- packages/navigation-menus/src/api` shows only `domain/constants.ts`, `domain/generateNodeId.ts` and `domain/movedNodeIds.ts` (Task 1 re-exports). No change outside `packages/navigation-menus` (the public admin export and its `packages/webiny` entry are 7c): `git diff --stat <plan base> -- packages ':!packages/navigation-menus'` is empty.
- No storage or network calls in loops: the editor load makes one call per operation (`getMenu`, `listNodeTypes`, `listNodeFields`, `getMenuCopies`, `getMenuBuildStatus`, `listLanguages` once, then `previewListNodes` once for all list nodes); polling is one `getMenuBuildStatus` per 5 s while building; a quiet reload is one `getMenu`; no per-node or per-revision request.
- Wording comes from the design, the brief, the designer answers and the Decisions above; every text marked "placeholder" is collected in Task 23's designer question list. Texts not given anywhere are placeholders too, never invented silently.
- Tests: one file at a time, by path. Node `yarn test:ddb packages/navigation-menus/src/admin/<path>.test.ts 2>&1 | tail -50`, jsdom `yarn test:ddb packages/navigation-menus/src/admin/<path>.test.tsx 2>&1 | tail -50` (docblock `// @vitest-environment jsdom`); never a `.test.ts` and a `.test.tsx` with the same base name; shared code `yarn test:ddb packages/navigation-menus/src/shared/<file>.test.ts`; API regression `yarn test:ddb packages/navigation-menus/__tests__/<file>`. Custom-field tests use the real FormModel through `src/admin/testing/createTestFormModelFactory.ts` (Task 15).
- Type gate per task that touches TypeScript: `yarn build -p @webiny/navigation-menus 2>&1 | tail -30` (covers `src`, colocated admin tests included) and, for Task 1, `yarn check:test:types -p navigation-menus --report cli` (0 errors). Before each commit: `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5`. Conventional Commits, scope `navigation-menus`.

## Review Focus

1. **Tree moves never corrupt the tree**: drop onto itself or a descendant, into a generated row, unknown or expanding node, or past 10 hand-made levels is refused by drag, keyboard and menu alike; in-line generated nodes and generated children do not count toward depth; a move keeps every other node's order; the drop index counts hand-made siblings only; a refused, cancelled or same-place drop leaves the rows as they were; moves are off while searching (Tasks 2, 10, 16).
2. **Save and token chain**: every write sends the latest token and adopts the returned one; a save replaces the working tree; publish, rollback and unpublish never do (a dirty editor keeps its edits) and set `loadedTree` only when the returned revision is the latest; two saves in a row work without a reload; a failed save keeps the edits and the old token; publish after a dirty edit saves first and publishes the saved revision id, not the stale one; a rejected action shows the right cause text (with or without edits) and keeps the edits listed until reload; tombstones are never sent (Tasks 9, 11, 13).
3. **Validation issues land on the node and field** they belong to (title, data, extension, other), the first is selected, editing clears them, issues without a node are shown (Tasks 11, 15, 18).
4. **Read-only is complete**: without `canEdit`, in an older revision, while duplicating and while saving, no path changes the tree or saves (drag, hotkeys, menus, dialogs, `save()`, `publish()`, `mod+s`) (Tasks 10, 11, 16, 17).
5. **Build status** follows the API exactly: per-language failure text, "Live" only with `builtAt`, "Stopped" from `outdated`, `total` without never-built drafts, polling stops when the build ends, on a new load and on unmount, Stop and Rebuild refresh the status, Publish disabled while building, a clean editor reloads quietly when a build ends (Tasks 12, 17).
6. **Copy guards**: moving a node with `sourceNodeId` in a copy asks first (drag, keys and menu) unless "don't ask again" was set for that menu; unpublish / rollback of a publishing-mode copy asks first; `syncModeChanged` shows the toast; the source language comes from the root's build status entry (Tasks 9, 10, 13).
7. **Generated rows** come from one preview call (at most `MAX_LIST_NODES` nodes), only with `canEdit`, never draggable, first 5 then "Show all (n)" with `n` = returned rows, in-line rows at the list node's level, collapsed list nodes keep their chevron (Tasks 2, 14, 16).
8. **Leave guard and reloads**: a dirty editor asks before leaving by route, language switch, revision "Open" or tab close; a clean one does not; every route param change loads the editor again with fresh state (Tasks 9, 17).
9. **Unknown and unregistered types**: unknown types are move / delete only and keep their children; server-known types without an admin registration are listed and stay editable without a data form; a type change follows spec 5.9 (Tasks 8, 15, 18, 19).
10. **Nothing outside `packages/navigation-menus` changes** and the API changes only by the Task 1 re-exports (Global Constraints greps, Task 23).

---

### Task 1: Shared tree rules, node ids and moved nodes

**Files:**
- Create: `packages/navigation-menus/src/shared/menuTree.ts`, `packages/navigation-menus/src/shared/menuTree.test.ts`, `packages/navigation-menus/src/shared/movedNodeIds.ts`, `packages/navigation-menus/src/shared/movedNodeIds.test.ts`
- Modify: `packages/navigation-menus/src/api/domain/constants.ts` (re-export `MAX_NODE_DEPTH`, `MAX_LIST_NODES`, `MAX_TOTAL_NODES`, `NODE_ID_PATTERN` from `~/shared/menuTree.js`), `packages/navigation-menus/src/api/domain/generateNodeId.ts` (re-export), `packages/navigation-menus/src/api/domain/movedNodeIds.ts` (re-export from `~/shared/movedNodeIds.js`). No other API file changes (`MAX_TITLE_LENGTH` and `MenuTreeValidator.ts` stay as they are).

**Interfaces:**
- Produces (`src/shared/menuTree.ts`, no imports):

```ts
export const MAX_NODE_DEPTH = 10;
export const MAX_LIST_NODES = 20;
export const MAX_TOTAL_NODES = 2000;
export const NODE_ID_PATTERN = /^[A-Za-z0-9_-]{6,40}$/;
export const generateNodeId: () => string; // 32 lowercase hex chars from globalThis.crypto.getRandomValues(new Uint8Array(16))
```

- Produces (`src/shared/movedNodeIds.ts`, no imports; the body moves from `api/domain/movedNodeIds.ts` unchanged except its own walk over `children`):

```ts
export interface MovableNode { id: string; excludedFromSync?: boolean; children: MovableNode[]; }
export const movedNodeIds: (tree: MovableNode[], previousTree: MovableNode[]) => Set<string>;
```

`NavigationMenuNode` (api-core) and `EditorNode` (Task 2) are structurally assignable to `MovableNode`.

- [ ] **Step 1: Write the failing tests** `menuTree.test.ts`: `generateNodeId()` matches `/^[0-9a-f]{32}$/` and `NODE_ID_PATTERN`; 1000 calls give 1000 distinct ids; the constants equal 10, 20, 2000. `movedNodeIds.test.ts`: moving one node among five siblings reports only it (fixture A B C D E: A moves down two places to B C A D E, and C moves down one place to A B D C E; a node moved up by one place is not reported, its neighbour is, by the tie rule); swapping two siblings reports one of them; a parent change reports the node; a new node and a deleted node report nothing (and their neighbours nothing); a node that was a tombstone in `previousTree` is ignored.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/src/shared/menuTree.test.ts 2>&1 | tail -20` and `…/src/shared/movedNodeIds.test.ts` — FAIL (modules missing).
- [ ] **Step 3: Implement** both modules; point the three API files at them (same values, same exports).
- [ ] **Step 4: Run** both tests — PASS; then, one at a time, `yarn test:ddb packages/navigation-menus/__tests__/tree/validator.test.ts`, `…/__tests__/copies/mergeEditorSyncFields.test.ts`, `…/__tests__/copies/syncCopyTree.test.ts` (each `2>&1 | tail -20`) — PASS; `yarn check:test:types -p navigation-menus --report cli` — 0 errors; `yarn build -p @webiny/navigation-menus 2>&1 | tail -30` — OK.
- [ ] **Step 5: Commit** — `refactor(navigation-menus): shared tree rules, node ids and moved nodes`

### Task 2: Editor tree domain

**Files:**
- Create (all under `packages/navigation-menus/src/admin/domain/menuTree/`): `EditorNode.ts`, `treeQueries.ts`, `treeEdits.ts`, `movePositions.ts`, `splitTombstones.ts`, `canMoveTo.ts`, `toTreeNodes.ts`, `menuTree.test.ts`

**Interfaces:**
- Produces:

```ts
// EditorNode.ts — the stored node shape (spec 5.6), admin side; internal name in 7b (7c names the public type)
export interface EditorNode {
    id: string;
    type: string;
    title?: string;
    hidden?: boolean;
    openIn?: "self" | "blank";
    data: Record<string, unknown>;
    overrides?: Record<string, unknown>;
    extensions: Record<string, unknown>;
    expandPlacement?: "children" | "inline";
    children: EditorNode[];
    sourceNodeId?: string;
    changedBySync?: boolean;
    sourceTitleBefore?: string;
    sourceTextHash?: string;
    movedBySync?: boolean;
    excludedFromSync?: boolean;
    needsTranslation?: boolean;
    missingTranslation?: boolean;
}
export interface NodeKindResolver {           // what the tree needs to know about a node's type
    isKnown(type: string): boolean;
    expands(type: string): boolean;
}
export interface NodePosition { parentId: string | null; index: number; }   // null = top level

// splitTombstones.ts — used on every adopted tree (Decision 3)
export interface SplitTree { tree: EditorNode[]; tombstones: EditorNode[]; }
export const splitTombstones: (tree: EditorNode[]) => SplitTree;   // removes excludedFromSync nodes with their subtrees at any depth; tombstones in walk order

// treeQueries.ts — trees here never hold tombstones
export const findNode: (tree: EditorNode[], id: string) => EditorNode | null;
export const findPosition: (tree: EditorNode[], id: string) => NodePosition | null;
export const nodePath: (tree: EditorNode[], id: string) => EditorNode[];        // ancestors, top first, without the node
export const depthOf: (tree: EditorNode[], id: string) => number;               // top level = 1
export const subtreeHeight: (node: EditorNode) => number;                       // a leaf = 1
export const countDescendants: (node: EditorNode) => number;
export const countNodes: (tree: EditorNode[]) => number;
export const countListNodes: (tree: EditorNode[], kinds: NodeKindResolver) => number;
export const listNodesInOrder: (tree: EditorNode[], kinds: NodeKindResolver) => EditorNode[];   // display order
export const visibleOrder: (tree: EditorNode[], expanded: ReadonlySet<string>, filterIds: ReadonlySet<string> | null) => string[]; // ids of visible hand-made rows in display order

// treeEdits.ts — pure: return a new tree, never mutate the input
export const insertNode: (tree: EditorNode[], node: EditorNode, parentId: string | null, index?: number) => EditorNode[]; // default: last
export const removeNode: (tree: EditorNode[], id: string) => EditorNode[];
export const moveNode: (tree: EditorNode[], id: string, to: NodePosition) => EditorNode[];   // `to.index` counts siblings without the moved node
export const updateNode: (tree: EditorNode[], id: string, patch: EditorNodePatch) => EditorNode[];
export type EditorNodePatch = Partial<Omit<EditorNode, "id" | "children">>;

// movePositions.ts — target positions for keyboard and menu moves
export const moveUpPosition: (tree: EditorNode[], id: string) => NodePosition | null;    // null at the first place
export const moveDownPosition: (tree: EditorNode[], id: string) => NodePosition | null;  // null at the last place
export const indentPosition: (tree: EditorNode[], id: string) => NodePosition | null;    // last child of the previous sibling; null for a first child
export const outdentPosition: (tree: EditorNode[], id: string) => NodePosition | null;   // right after its parent; null at top level
export const isSamePosition: (tree: EditorNode[], id: string, to: NodePosition) => boolean;

// canMoveTo.ts
export type MoveRefusal = "self" | "descendant" | "notAContainer" | "tooDeep";
export const canMoveTo: (tree: EditorNode[], id: string, to: NodePosition, kinds: NodeKindResolver) => MoveRefusal | null; // null = allowed
export const canHaveChildren: (node: EditorNode, kinds: NodeKindResolver) => boolean; // known and not expanding

// toTreeNodes.ts — flat NodeDto list for admin-ui Tree
export interface EditorTreeRowData { kind: "node" | "generated" | "showAll"; nodeId: string; generatedKey?: string; }
export const toTreeNodes: (input: ToTreeNodesInput) => NodeDto<EditorTreeRowData>[];
export interface ToTreeNodesInput {
    tree: EditorNode[];
    kinds: NodeKindResolver;
    selectedId: string | null;
    generated: Record<string, GeneratedRows>;   // list node id → rows to show (Task 14 decides which)
    showGenerated: boolean;
    filterIds: ReadonlySet<string> | null;      // search result incl. ancestors; null = all
}
export interface GeneratedRows { placement: "children" | "inline"; rows: GeneratedRow[]; showAllCount: number | null; } // showAllCount set → a "Show all (n)" row
export interface GeneratedRow { key: string; title: string; url: string | null; }
```

`NodeDto` comes from `@webiny/admin-ui` (`Tree/domains/NodeDto.ts`: `id`, `label`, `parentId`, `droppable`, `active`, `data`); top-level rows use `parentId` `"0"` (the Tree's `rootId`). Generated row ids: `gen:<listNodeId>:<key>`; the show-all row `all:<listNodeId>`; `inline` rows get the list node's parent and follow the list node. `droppable` (Decision 10) = `canHaveChildren` or the node has children or it has `children`-placement generated rows in `generated` (shown or not); generated and show-all rows are not droppable. `moveUpPosition` / `moveDownPosition` keep the parent and return the index the node takes in the sibling list without itself.

- [ ] **Step 1: Write the failing test** `menuTree.test.ts` over a fixture of 4 levels with an `expands` node (`testList`) and an unknown type with two children:
  - `splitTombstones`: a top-level tombstone and a nested one (with a child) are removed and returned in walk order; the rest keeps its order; the input is unchanged;
  - `insertNode` at the end / at index; `removeNode` of a subtree; the input array is unchanged (`Object.is` on the old root array and deep equality with a clone);
  - `moveNode` into another parent keeps the other siblings' order; `moveNode` within the same parent to index 0;
  - `moveUpPosition` / `moveDownPosition` give the neighbour index and `null` at the edges; `indentPosition` of the first child → `null`, of the third child → last child of the second; `outdentPosition` of a top-level node → `null`, of a nested node → parent's index + 1 in the grandparent; `isSamePosition` true for the node's own position, false for the next index;
  - `canMoveTo`: onto itself → `"self"`; into its own child → `"descendant"`; into the list node or the unknown node → `"notAContainer"`; a 3-level subtree into a node at depth 8 → `"tooDeep"`, at depth 7 → `null` (8 + 3 - 1 = 10);
  - `depthOf`, `subtreeHeight`, `countDescendants`, `countNodes`, `countListNodes` = 1, `listNodesInOrder`, `nodePath`; `visibleOrder` with one collapsed parent (its children absent) and with `filterIds` (non-listed rows absent);
  - `toTreeNodes`: top-level `parentId` `"0"`, the selected node `active`; `droppable`: an `external` leaf true, the list node without rows false, the list node with `children` rows true, the list node with only `inline` rows false, the unknown node with children true; `children` placement rows under the list node, `inline` rows after it with its parent, a show-all row when `showAllCount` is set; `showGenerated: false` → no generated rows; `filterIds` keeps only listed ids.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/src/admin/domain/menuTree/menuTree.test.ts 2>&1 | tail -50` — FAIL.
- [ ] **Step 3: Implement** the seven files (recursive copies on the edited path only; `canMoveTo` computes the hand-made depth of the target position plus `subtreeHeight` of the moved node and compares with `MAX_NODE_DEPTH` from `~/shared/menuTree.js`).
- [ ] **Step 4: Run** the test — PASS; `yarn build -p @webiny/navigation-menus 2>&1 | tail -30` — OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): editor tree domain`

### Task 3: Unsaved-edit list

**Files:**
- Create: `packages/navigation-menus/src/admin/domain/menuTree/describeUnsavedEdits.ts`, `describeUnsavedEdits.test.ts`

**Interfaces:**
- Consumes: `EditorNode`, `findPosition`, `findNode` (Task 2), `movedNodeIds` (Task 1, `~/shared/movedNodeIds.js`).
- Produces:

```ts
export interface UnsavedEdit { nodeId: string; title: string; description: string; }
export interface UnsavedEditsInput {
    loaded: EditorNode[]; working: EditorNode[];      // both without tombstones
    typeLabel: (type: string) => string;
    fieldLabel: (fieldId: string) => string;
}
export const describeUnsavedEdits: (input: UnsavedEditsInput) => UnsavedEdit[];
export const unsavedEditsAsText: (edits: UnsavedEdit[]) => string; // "<title> — <description>" per line
```

Texts per Decision 13: `title` is the node's working title (removed: loaded title; empty: the type label); description parts joined with "; " in this order: "Added" | "Removed" | "Title: <title>" | "Moved after <previous sibling title in working>" / "Moved to the top of <parent title>" / "Moved to the top of the menu" (only for ids in `movedNodeIds(working, loaded)`) | `external` data → "URL: <url>", other types → "<type label> changed" | "Hidden" / "Shown" | "Opens in a new tab" / "Opens in the same tab" | "<field label> changed" per changed extension key. Sync-only field changes (`changedBySync`, `movedBySync`, `needsTranslation`, `missingTranslation`) are not edits. A removed subtree gives one item for its top node. Output order: working-tree display order, then removed nodes in loaded order.

- [ ] **Step 1: Write the failing test**: the three artboard examples give `{ title: "Partnerprogramm", description: "Title: Partnerprogramm für Agenturen" }`, `{ title: "Blog", description: "Moved after Preise" }`, `{ title: "Docs", description: "URL: https://webiny.com/de/docs" }`; moving Blog down by one place among five siblings (fixture Start, Blog, Preise, Docs, Kontakt → Start, Preise, Blog, Docs, Kontakt) reports only Blog; deleting a node reports "Removed" for it and no move for its neighbours; adding a node reports "Added" and no move for its neighbours; a removed subtree gives one item; a node both renamed and hidden gives "Title: X; Hidden"; a moved first child gives "Moved to the top of <parent>"; an unchanged tree → `[]`; a flag-only change → `[]`; `unsavedEditsAsText` joins with "\n".
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/src/admin/domain/menuTree/describeUnsavedEdits.test.ts 2>&1 | tail -50` — FAIL.
- [ ] **Step 3: Implement** (index both trees by id once; moves from `movedNodeIds`).
- [ ] **Step 4: Run** — PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): unsaved edit list for rejected actions`

### Task 4: Menu read and write gateways

**Files (one feature folder each, files as `features/DeleteMenu`: `abstractions.ts`, `<Name>Gateway.ts`, `<Name>UseCase.ts`, `feature.ts`, `index.ts`, `<Name>Gateway.test.ts`):**
- Create: `src/admin/features/GetMenu/`, `src/admin/features/UpdateMenu/`, `src/admin/features/PublishMenu/`, `src/admin/features/UnpublishMenu/`
- Create: `src/admin/domain/MenuDetails.ts` (named DTOs below)

**Interfaces:**
- Produces (`domain/MenuDetails.ts`):

```ts
export interface MenuEditToken { systemStamp: string | null; savedOn: string; latestRevisionId: string; publishedRevisionId: string | null; }
export interface MenuIdentity { id: string; displayName: string; type: string; }
export interface MenuRevisionData {
    id: string; menuId: string; version: number; status: string; locked: boolean;
    title: string; language: string | null; tree: EditorNode[]; savedOn: string; savedBy: MenuIdentity | null;
}
export interface MenuGroupData { groupId: string; rootMenuId: string; slug: string; duplicating: boolean; }
export interface MenuRecordData { menuId: string; groupId: string; source: string | null; syncMode: string | null; }
export interface MenuDetails { menu: MenuRevisionData; group: MenuGroupData; record: MenuRecordData; publishedRevisionId: string | null; token: MenuEditToken; }
export interface MenuWriteResult { menu: MenuRevisionData; token: MenuEditToken; syncModeChanged: string | null; }
```

- Gateways / use cases (each use case passes its gateway result through):
  - `GetMenuUseCase.execute(menuId: string, revision: string): Promise<MenuDetails>` — `getMenu(menuId, revision)`, selecting `menu { id menuId version status locked title language tree savedOn savedBy { id displayName type } } group { groupId rootMenuId slug duplicating } record { menuId groupId source syncMode } publishedRevisionId token { systemStamp savedOn latestRevisionId publishedRevisionId }`.
  - `UpdateMenuUseCase.execute(input: UpdateMenuInput): Promise<MenuWriteResult>`; `UpdateMenuInput { menuId: string; token: MenuEditToken; tree: EditorNode[] }` (the title is 7d) — `updateMenu(input)`, selecting `menu {…as above} token {…} syncModeChanged`.
  - `PublishMenuUseCase.execute(revisionId: string, token: MenuEditToken): Promise<MenuWriteResult>`.
  - `UnpublishMenuUseCase.execute(menuId: string, token: MenuEditToken): Promise<MenuWriteResult>`.
  - Abstraction names `NavigationMenus/<Name>Gateway`, `NavigationMenus/<Name>UseCase`; features `NavigationMenus/<Name>`.

- [ ] **Step 1: Write the failing tests** (as `DeleteMenuGateway.test.ts`: a fake `MainGraphQLClient` in a `Container`): each gateway sends its operation with the exact variables (the token object unchanged; `updateMenu` input has `menuId`, `token`, `tree` and no `title`), returns the mapped data (`savedBy: null` kept), throws `NavigationMenuGatewayError` with the API `code` and `data` on an error envelope (`NAVIGATION_MENU_STALE` with `data.cause`; `NAVIGATION_MENU_VALIDATION_ERROR` with `data.issues`), and with `TRANSPORT_ERROR_CODE` when the client throws.
- [ ] **Step 2: Run** each `yarn test:ddb packages/navigation-menus/src/admin/features/<Name>/<Name>Gateway.test.ts 2>&1 | tail -50` — FAIL.
- [ ] **Step 3: Implement** the four features.
- [ ] **Step 4: Run** the four tests — PASS; `yarn build -p @webiny/navigation-menus 2>&1 | tail -30` — OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu read and write gateways for the editor`

### Task 5: Revision gateways

**Files:** `src/admin/features/ListMenuRevisions/`, `src/admin/features/DeleteMenuRevision/` (as Task 4); `src/admin/domain/MenuRevisionItem.ts`

**Interfaces:**
- Produces: `MenuRevisionItem { id: string; version: number; status: string; savedOn: string; savedBy: MenuIdentity | null }` (no `locked`: the list item has no such field, see `NavigationMenuSchema.ts:177-183`; `ListMenuRevisionsUseCase.execute(menuId: string): Promise<MenuRevisionItem[]>` (`listMenuRevisions`); `DeleteMenuRevisionUseCase.execute(revisionId: string): Promise<boolean>` (`deleteMenuRevision`).

- [ ] **Step 1: Write the failing tests** as Task 4 (variables, mapping of `id`, `version`, `status`, `savedOn`, `savedBy` and a query text that selects no `locked`, the `NAVIGATION_MENU_PUBLISHED_REVISION_DELETE` code passed through, transport error).
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/src/admin/features/<Name>/<Name>Gateway.test.ts` per feature — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): revision gateways for the editor`

### Task 6: Build gateways

**Files:** `src/admin/features/GetMenuBuildStatus/`, `src/admin/features/RebuildMenu/`, `src/admin/features/StopMenuBuild/` (as Task 4); `src/admin/domain/MenuBuildStatus.ts`

**Interfaces:**
- Produces:

```ts
export interface MenuBuildError { message: string; at: string; }
export interface MenuBuildLanguage { menuId: string; language: string | null; builtAt: string | null; error: MenuBuildError | null; }
export interface MenuNodeIssue { code: string; reason?: string; field?: string; count?: number; }
export interface MenuBuildStatus { building: boolean; outdated: boolean; slugConflict: boolean; languages: MenuBuildLanguage[]; nodeIssues: Record<string, MenuNodeIssue[]>; }
```

`GetMenuBuildStatusUseCase.execute(menuId: string): Promise<MenuBuildStatus>` (`getMenuBuildStatus`, without `codeChanges`: 7d); `RebuildMenuUseCase.execute(menuId: string): Promise<boolean>`; `StopMenuBuildUseCase.execute(menuId: string): Promise<boolean>`.

- [ ] **Step 1: Write the failing tests** as Task 4; `languages` keep `menuId` and `language` per entry; `outdated` mapped; `nodeIssues` JSON passed through as a record; an error envelope maps to the gateway error.
- [ ] **Step 2–4:** FAIL → implement → PASS (each test file by path); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): build status, rebuild and stop gateways`

### Task 7: Node type, node field, preview and copies gateways

**Files:** `src/admin/features/ListNodeTypes/`, `src/admin/features/ListNodeFields/`, `src/admin/features/PreviewListNodes/`, `src/admin/features/GetMenuCopies/` (as Task 4); `src/admin/domain/NodeTypeInfo.ts`, `NodeFieldDefinition.ts`, `ListNodePreview.ts`, `MenuCopyItem.ts`

**Interfaces:**
- Produces:

```ts
export interface NodeTypeInfo { type: string; label: string; group: string | null; languageAware: boolean; expands: boolean; }
export interface NodeFieldOption { label: string; value: string; }
export interface NodeFieldDefinition {
    fieldId: string; type: "text" | "longText" | "number" | "boolean" | "select" | "date";
    label: string; description?: string; renderer?: string; translatable: boolean; required: boolean;
    minLength?: number; maxLength?: number; pattern?: string; patternFlags?: string; min?: number; max?: number; options?: NodeFieldOption[];
}
export interface NodeFieldsData { fields: NodeFieldDefinition[]; layout: string[][]; }
export interface ListPreviewNode { key: string; title: string; url: string | null; reason: string | null; }
export interface ListNodeQueryError { code: string; field: string; message: string; }
export interface ListNodePreview { nodeId: string; nodes: ListPreviewNode[]; totalCount: number | null; queryError: ListNodeQueryError | null; } // totalCount unused in 7b (7c)
export interface MenuCopyItem { menuId: string; title: string; language: string | null; status: string; syncMode: string | null; }
export interface MenuCopiesData { rootMenuId: string; copies: MenuCopyItem[]; }
```

`ListNodeTypesUseCase.execute(): Promise<NodeTypeInfo[]>`; `ListNodeFieldsUseCase.execute(): Promise<NodeFieldsData>`; `PreviewListNodesUseCase.execute(menuId: string, nodes: EditorNode[]): Promise<ListNodePreview[]>` (input `{ menuId, nodes }`); `GetMenuCopiesUseCase.execute(menuId: string): Promise<MenuCopiesData>` (only the fields above). The definition's `minLength` … `max` are carried for 7c and not turned into client rules (Decision 9).

- [ ] **Step 1: Write the failing tests** as Task 4; `PreviewListNodes` with an empty `nodes` array does not call the client and returns `[]`; `ListNodeFields` keeps `layout` order; `GetMenuCopies` called with a copy id sends that id.
- [ ] **Step 2–4:** FAIL → implement → PASS (each test file by path); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): node type, field, preview and copies gateways`

### Task 8: Node type registry contract and core registrations

**Files:**
- Modify: `src/admin/config/types.ts`, `src/admin/config/NodeType.tsx`, `src/admin/config/NavigationMenusConfig.test.tsx`, `src/admin/NavigationMenusAdmin.tsx` (render `<CoreNodeTypes />`)
- Create: `src/admin/config/NodeDataFormProps.ts`, `src/admin/nodeTypes/CoreNodeTypes.tsx`, `src/admin/nodeTypes/ExternalNodeForm.tsx`, `src/admin/nodeTypes/ExternalNodeForm.test.tsx`
- No `src/exports/admin` file and no `package.json` change (public in 7c, Decision 4).

**Interfaces:**
- Produces (internal to the package in 7b):

```ts
// NodeDataFormProps.ts
export interface NodeDataFormProps {
    node: EditorNode;
    data: Record<string, unknown>;
    onChange: (data: Record<string, unknown>) => void;
    errors: Record<string, string>;   // data path (e.g. "url") → message, from server issues (Decision 9)
    readOnly: boolean;
}
// types.ts — NodeTypeConfig gains
export interface NodeTypeConfig {
    type: string; icon?: React.ReactElement; description?: string;
    form?: React.ComponentType<NodeDataFormProps>;
    titleRequired?: (node: EditorNode) => boolean;
    linkless?: boolean;
    defaultData?: () => Record<string, unknown>;
}
```

`CoreNodeTypes` renders `<NavigationMenusConfig>` with `NodeType type="group"` (icon `@webiny/icons/folder_open.svg`, description "No link. Holds children: a column, section or subheading.", `linkless`) and `NodeType type="external"` (icon `@webiny/icons/link.svg`, description "Any URL, optionally in a new tab.", `form={ExternalNodeForm}`, `defaultData: () => ({ url: "" })`). `ExternalNodeForm`: admin-ui `Input` label "URL", required, placeholder "https://" (placeholder), value `data.url`, `onChange({ ...data, url })`, `validation` from `errors.url`, disabled when `readOnly`.

- [ ] **Step 1: Write the failing tests**: `NavigationMenusConfig.test.tsx` reads back `form`, `titleRequired`, `linkless`, `defaultData` of a registration and the core registrations (`group` linkless without form, `external` with form and `defaultData()` → `{ url: "" }`); `ExternalNodeForm.test.tsx` (jsdom) renders the value, calls `onChange` with the new URL and the other data keys kept, shows `errors.url`, is disabled when read-only; `__tests__/exports.test.ts` is unchanged and passes.
- [ ] **Step 2–4:** FAIL → implement → PASS (`yarn test:ddb packages/navigation-menus/src/admin/config/NavigationMenusConfig.test.tsx`, `…/src/admin/nodeTypes/ExternalNodeForm.test.tsx`, `yarn test:ddb packages/navigation-menus/__tests__/exports.test.ts`, one at a time); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): node type form registry and core node types`

### Task 9: Editor presenter — load, state and wiring

**Files:**
- Create (under `src/admin/presentation/MenuEditor/`): `abstractions.ts` (`MenuEditorPresenter` abstraction and its VM types), `EditorNotifier.ts`, `EditorHost.ts`, `MenuEditorPresenter.ts`, `feature.ts`, `index.ts`, `editorNodeKinds.ts`, `editorStatus.ts`, `MenuEditorPresenter.load.test.ts`

**Interfaces:**
- Consumes: the use cases of Tasks 4–7, `NavigationMenuPermissions` (7a), optional `ListLanguagesUseCase` (as 7a `MenuListPresenter`), `splitTombstones`, `nodePath` (Task 2).
- Produces (Tasks 10–15 extend the same presenter and VM, each in its own task; Tasks 12–15 add one sub-presenter dependency each and register it in `feature.ts`):

```ts
// EditorNotifier.ts
export interface EditorNotifier {
    success(message: string): void;
    error(message: string): void;
    info(title: string, message: string): void;
    copyText(text: string): Promise<void>;
}
// EditorHost.ts — what sub-presenters may read and call (Decision 22); Task 9 creates it with `vm`,
// Task 10 adds `updateNode(id: string, patch: EditorNodePatch): void`,
// Task 15 adds `changeNodeType(id: string, type: string): string | null` (refusal reason or null)
export interface EditorHost {
    readonly vm: MenuEditorVm;
}
// abstractions.ts
export interface MenuEditorLoadInput { menuId: string; revision: string | null; }
export interface EditorNodeType { type: string; label: string; group: string | null; expands: boolean; icon: React.ReactElement | null; description: string | null; config: NodeTypeConfig | null; }
export type EditorStatus = "draft" | "published" | "unpublished" | "changesPending";
export interface ViewedRevision { id: string; version: number; status: string; }
export interface LanguageSwitchOption { menuId: string; label: string; current: boolean; }
export interface MenuEditorVm {
    loading: boolean; loadError: string | null;
    menuId: string; title: string; language: string | null; languageLabel: string;
    status: EditorStatus;
    latestRevisionId: string | null; publishedRevisionId: string | null;
    isCopy: boolean; sourceLanguageLabel: string | null; syncMode: string | null;
    readOnly: boolean; readOnlyReason: "permission" | "revision" | "duplicating" | null;
    viewingRevision: ViewedRevision | null;
    dirty: boolean; saving: boolean;
    tree: EditorNode[]; selectedId: string | null; expandedIds: string[];
    nodeTypes: EditorNodeType[]; nodeFields: NodeFieldsData;
    languageOptions: LanguageSwitchOption[];
    canEdit: boolean; canPublish: boolean; canUnpublish: boolean; canDelete: boolean;
}
export interface IMenuEditorPresenter extends EditorHost {
    vm: MenuEditorVm;
    setNotifier(notifier: EditorNotifier): void;
    setNodeTypeConfigs(configs: NodeTypeConfig[]): void;
    load(input: MenuEditorLoadInput): Promise<void>;
    select(nodeId: string | null): void;          // opens the node's ancestors
    setExpandedIds(ids: string[]): void;
    dispose(): void;
}
// editorStatus.ts (Decision 5)
export const editorStatus: (token: MenuEditToken, latestStatus: string) => EditorStatus;
// editorNodeKinds.ts
export const createNodeKinds: (nodeTypes: EditorNodeType[]) => NodeKindResolver;
```

Load (Decision 5, 22): resets all state, then one `Promise.all` of `getMenu(menuId, revision ?? "latest")`, `listNodeTypes()`, `listNodeFields()`, `getMenuCopies(menuId)`, `getMenuBuildStatus(menuId)`, `listLanguages()` (when registered); a result that arrives after a newer `load` started is dropped. The tree goes through `splitTombstones` (working and loaded tree, `tombstones` kept on the presenter). `status` = `editorStatus(token, menu.status)` in the latest view; in a revision view (`revision` set and not the token's `latestRevisionId`) the viewed revision's `status` and `viewingRevision` set. `isCopy` = `record.source !== null`; `sourceLanguageLabel` and the original's switcher option from the build status `languages` entry with `menuId === group.rootMenuId` (Decision 18). `nodeTypes` merge server types with the current configs (label from the server; icon, description, form from the config; `config: null` without one; `setNodeTypeConfigs` recomputes them at any time). `readOnly` per Decision 17. `dirty` = working tree differs from loaded (`JSON.stringify` of both is enough). The first top-level node is selected after load. The build status read is kept for Task 12 (`build.start`).

- [ ] **Step 1: Write the failing test** (`MenuEditorPresenter.load.test.ts`, node, fakes for every use case): load fills the VM (title, language label from the languages fake); the six use cases are each called once, `getMenuCopies` with the menu's own id; a copy: `isCopy`, `sourceLanguageLabel` "English (US)" from the root's build status entry, language options "English (US) · original" (root first) / "Deutsch (de-DE) · copy" with `current` on the copy; a language-less root gives "Any language · original"; `editorStatus` for the four cases (published = latest, published ≠ latest, unpublished, draft); a revision view sets `viewingRevision`, the viewed revision's status and read-only; read-only for no `canEdit` and for `group.duplicating`; a tombstone in the loaded tree is not in `vm.tree` and kept apart; `select` sets `selectedId` and adds the node's ancestors to `expandedIds`; `setExpandedIds` replaces the list; `setNodeTypeConfigs` after load adds the icon and config of a type (a server type without config has `config: null`); a second `load` with another `menuId` resets the selection and drops a slower first load's result; a `getMenu` gateway error sets `loadError` to its message and `loading` false.
- [ ] **Step 2–4:** FAIL → implement → PASS (`yarn test:ddb packages/navigation-menus/src/admin/presentation/MenuEditor/MenuEditorPresenter.load.test.ts 2>&1 | tail -50`); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor presenter load and state`

### Task 10: Editor presenter — tree commands

**Files:**
- Modify: `src/admin/presentation/MenuEditor/MenuEditorPresenter.ts`, `abstractions.ts`
- Create: `src/admin/presentation/MenuEditor/moveInCopyStorageKey.ts`, `searchNodes.ts`, `MenuEditorPresenter.tree.test.ts`

**Interfaces:**
- Consumes: `LocalStorage` (`@webiny/app/features/localStorage/abstractions.js`, injected), Task 2 functions.
- Produces (on `IMenuEditorPresenter`):

```ts
openAddNode(parentId: string | null): void;                    // opens the AddNodeDialog state; the dialog closes when a node is added
addNode(type: string, parentId: string | null): void;          // new node: generateNodeId(), title "", data defaultData(), extensions {}, children []; selected, ancestors opened
deleteNode(id: string): void;                                  // with children: opens the confirm dialog (Task 19), then confirmDeleteNode()
confirmDeleteNode(): void; cancelDialog(): void;
moveNodeTo(id: string, to: NodePosition): boolean;             // true = applied now; false = refused, no-op or waiting for the move-in-copy dialog
moveSelected(direction: MoveDirection): void;
selectSibling(direction: "previous" | "next"): void;           // keyboard ↑↓ over visibleOrder (expanded and filter respected)
setSearch(text: string): void;
updateNode(id: string, patch: EditorNodePatch): void;
confirmMoveInCopy(dontAskAgain: boolean): void;
addChildDisabledReason(id: string): string | null;
export type MoveDirection = "up" | "down" | "indent" | "outdent";
// vm gains:
search: string; filterIds: string[] | null;     // matches plus their ancestors
moveDisabledReason: string | null;              // search active: "Clear the search to move nodes." (placeholder)
dialog: EditorDialog | null;                    // union, Tasks 11, 13, 15 add members
listNodeCount: number; listLimitReached: boolean;
// moveInCopyStorageKey.ts
export const moveInCopyStorageKey: (menuId: string) => string;  // "navigationMenus.moveInCopy.<menuId>"
// searchNodes.ts
export const searchNodes: (tree: EditorNode[], text: string, typeLabel: (type: string) => string) => string[] | null; // null for empty text
```

`EditorDialog` starts as `DeleteNodeDialog | MoveInCopyDialog | AddNodeDialog` with `DeleteNodeDialog { kind: "deleteNode"; nodeId: string; title: string; descendants: number }`, `MoveInCopyDialog { kind: "moveInCopy"; nodeId: string; to: NodePosition; title: string; sourceLanguageLabel: string }` and `AddNodeDialog { kind: "addNode"; parentId: string | null; positionText: string }` (`positionText` = "Top level" or "Child of <path joined by ' › '>", Decision 20). `openAddNode` is a no-op when read-only or saving. Every command is a no-op when `readOnly` or `saving`. `moveNodeTo` and `moveSelected` share one flow (Decision 10): search active → refused; position (`moveUpPosition` / `moveDownPosition` / `indentPosition` / `outdentPosition` for `moveSelected`); `isSamePosition` → no-op; `canMoveTo` refusal → refused; a node with `sourceNodeId` in a copy → `moveInCopy` dialog with the position unless `localStorage.get(moveInCopyStorageKey(menuId)) === "1"`; else `moveNode`. `confirmMoveInCopy(true)` stores `"1"` and applies the dialog's position. Indent opens the new parent. `setSearch` matches title, type label and `data.url` (case-insensitive), sets `filterIds` and opens the matches' ancestors. `addNode` with a list type is refused when `listLimitReached`. Adding a child opens the parent. Disabled reasons per Decision 19. `updateNode` clears the node's validation issues (Task 11 state) and nothing else (the server owns the flags, spec 5.6).

- [ ] **Step 1: Write the failing test** (fakes for the use cases and a fake `LocalStorage`): `openAddNode(null)` sets the `addNode` dialog with `positionText` "Top level", `openAddNode(<nested id>)` with "Child of A › B", `addNode` closes it; add at top level and as a child (selected, parent opened, id matches `NODE_ID_PATTERN`, `external` gets `{ url: "" }`); delete a leaf at once, a parent through the dialog (`descendants` counted), `cancelDialog` keeps it; `moveNodeTo` returns false and leaves the tree for a drop into a descendant, past depth 10 and at the node's current position (no dialog opened); returns true and moves for an allowed drop; `moveSelected` up / down / indent / outdent give the positions of Task 2's functions; `moveSelected("down")` on a synced node in a copy opens `moveInCopy` with the target position, `confirmMoveInCopy(false)` applies it, the next move asks again; `moveNodeTo` of a synced node returns false and opens the dialog; `confirmMoveInCopy(true)` writes `"1"` under `navigationMenus.moveInCopy.<menuId>` and the next move applies at once; search "plc": `filterIds` holds the match and its ancestors, `moveDisabledReason` is set, `moveNodeTo` returns false and `moveSelected` changes nothing; `selectSibling` follows `visibleOrder`, skips collapsed children and filtered-out rows; read-only → every command leaves the tree unchanged; while `saving` → `addNode` and `moveNodeTo` change nothing; list limit: with 20 list nodes `listLimitReached` and `addNode("testList", …)` does nothing; `addChildDisabledReason` for a list node, an unknown node, a node at depth 10.
- [ ] **Step 2–4:** FAIL → implement → PASS (`yarn test:ddb packages/navigation-menus/src/admin/presentation/MenuEditor/MenuEditorPresenter.tree.test.ts 2>&1 | tail -50`); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor tree commands`

### Task 11: Editor presenter — save, publish, adoption and rejected actions

**Files:**
- Modify: `MenuEditorPresenter.ts`, `abstractions.ts`
- Create (under `src/admin/presentation/MenuEditor/`): `staleSaveText.ts`, `mapValidationIssues.ts`, `writeAdoption.ts`, `src/admin/domain/TextWithTime.ts`, `MenuEditorPresenter.save.test.ts`

**Interfaces:**
- Produces:

```ts
save(): Promise<boolean>;            // true when saved or nothing to save
publish(): Promise<void>;            // saves first when dirty (Decision 6)
reload(): Promise<void>;             // drops edits, reloads latest, closes the dialog
copyUnsavedEdits(): Promise<void>;   // notifier.copyText(unsavedEditsAsText) + notifier.success("Edits copied.")
// vm gains:
publishDisabledReason: string | null;
nodeIssues: Record<string, NodeValidationIssues>;  // node id → issues
generalIssues: string[];
// dialog gains StaleDialog
export interface StaleDialog { kind: "stale"; cause: StaleCause; text: StaleSaveText; edits: UnsavedEdit[]; }
export type StaleCause = "sync" | "editor" | "publish";

// TextWithTime.ts — views render `before <TimeAgo datetime={time} /> after`
export interface TextWithTime { before: string; time: string | null; after: string; }
// writeAdoption.ts (Decision 5)
export const adoptsWriteMenu: (result: MenuWriteResult) => boolean;   // result.menu.id === result.token.latestRevisionId
// mapValidationIssues.ts
export interface NodeValidationIssues { title: string | null; data: Record<string, string>; extensions: Record<string, string>; other: string[]; }
export interface GatewayValidationIssue { path: string; nodeId?: string; code: string; message: string; }
export interface MappedValidationIssues { byNode: Record<string, NodeValidationIssues>; general: string[]; }
export const mapValidationIssues: (issues: GatewayValidationIssue[]) => MappedValidationIssues;
// staleSaveText.ts (Decision 7)
export interface StaleSaveTextInput { cause: StaleCause; savedBy: string | null; savedOn: string | null; sourceLanguageLabel: string | null; editCount: number; }
export interface StaleSaveText { title: string; description: TextWithTime; }
export const staleSaveText: (input: StaleSaveTextInput) => StaleSaveText;   // editCount 0 → the "This menu changed" variant; 1 → singular
```

Save: no-op returning false when read-only or saving; nothing changed → no call, true; else `updateMenu({ menuId, token, tree })` with the working tree (no tombstones). Success → the save adoption of Decision 5 (the returned tree replaces working and loaded trees; `adoptsWriteMenu` is true for a save), issues clear, `notifier.success("Menu saved.")` (placeholder), then the build status refreshes (Task 12) and the previews refresh (Task 14). `NAVIGATION_MENU_VALIDATION_ERROR` → `mapValidationIssues` (node id from `nodeId`, else from the `nodes.<id>` path prefix; tail `title` / `data.<key>` / `extensions.<fieldId>` / other), select the first node with issues, `notifier.error("Fix the errors before saving.")` (placeholder). `NAVIGATION_MENU_STALE` → `StaleDialog` (`editCount` and `edits` from `describeUnsavedEdits(loaded, working)`; `savedBy` / `savedOn` from `error.data`). Other errors → `notifier.error(message)`; edits and token kept. Publish: no-op when `publishDisabledReason` is set; reasons per Decision 6 (permission, revision view, duplicating, saving, nothing to publish = clean and `publishedRevisionId === latestRevisionId`; the building reason is added in Task 12 with the build presenter); when dirty `save()` first and stop when it fails; `publishMenu(token.latestRevisionId, token)`; success → the publish adoption of Decision 5 (token, version and `loadedTree` adopted, working tree kept), `notifier.success("Menu published.")` (placeholder), `syncModeChanged` per Decision 12 (Task 13 adds the text); stale and other errors as save. `mod+s` binding is in the view (Task 17).

- [ ] **Step 1: Write the failing test**: save sends the token and the tree without the tombstone of a copy fixture, and the adopted result keeps the tombstone list; adopts the returned token (a second save sends the new one); `dirty` false after; working and loaded trees become the returned `menu.tree` with selection and open state kept; a `needsTranslation` node whose title was edited loses the flag (and its Tag input) after save when the fake returns it cleared; no change → no call; read-only (each of permission, revision, duplicating) → `save()` and `publish()` make no call; while saving a second `save()` makes no call; validation error maps a `title` issue, a `data.url` issue, an `extensions.description` issue, a path-only `nodes.<id>.children` issue to `other`, an issue without node to `general`, selects the first node and opens its ancestors; `updateNode` on that node clears its issues; `staleSaveText` for `sync` / `editor` / `publish` with 3 edits equals the Decision 7 texts with labels filled (`editor` `time` = `savedOn`, "Someone" without `savedBy`), with 1 edit the singular sentence, with 0 edits the "This menu changed" title and the "then try again" descriptions; `reload` drops edits and closes the dialog; `copyUnsavedEdits` calls `copyText` with `unsavedEditsAsText` and `success("Edits copied.")`; publish when dirty calls update then publish with the new token's `latestRevisionId`; publish of the latest adopts the token and `loadedTree` (status "published") and keeps the working tree; publish refused without `canPublish` and when clean with the latest published (`publishDisabledReason` texts, no call); a transport error keeps edits and the old token.
- [ ] **Step 2–4:** FAIL → implement → PASS (`yarn test:ddb packages/navigation-menus/src/admin/presentation/MenuEditor/MenuEditorPresenter.save.test.ts 2>&1 | tail -50`); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor save, publish and rejected actions`

### Task 12: Build status presenter and quiet reload

**Files:**
- Create (under `src/admin/presentation/MenuEditor/BuildStatus/`): `abstractions.ts`, `BuildStatusPresenter.ts`, `buildStatusState.ts`, `BuildStatusPresenter.test.ts`
- Create: `src/admin/presentation/MenuEditor/MenuEditorPresenter.reload.test.ts`
- Modify: `MenuEditorPresenter.ts` (dependency `build`, start after load with the load's status, refresh after writes, quiet-reload reaction), `abstractions.ts`, `feature.ts`

**Interfaces:**
- Produces:

```ts
export type BuildStatusKind = "building" | "identifierInUse" | "failed" | "stopped" | "live" | "notBuilt";
export interface BuildLanguageLine { menuId: string; label: string; state: "live" | "failed" | "notBuilt"; builtAt: string | null; errorMessage: string | null; }
export interface BuildStatusVm {
    kind: BuildStatusKind; tag: TextWithTime | null; building: boolean;   // tag null while building
    languages: BuildLanguageLine[]; failedLabels: string[]; liveCount: number; totalCount: number;
    detailsOpen: boolean; nodeIssues: Record<string, MenuNodeIssue[]>;
    canRebuild: boolean; canStop: boolean; rebuildDisabledReason: string | null;
}
export interface BuildStatusStartInput {
    menuId: string; status: MenuBuildStatus;
    languageLabel: (code: string | null) => string;
    canEdit: boolean; latest: boolean;          // latest false (revision view) → nodeIssues empty
}
export interface IBuildStatusPresenter {
    vm: BuildStatusVm;
    start(input: BuildStatusStartInput): void;  // takes the load's status, polls while building
    refresh(): Promise<void>;
    rebuild(): Promise<void>; stop(): Promise<void>;
    openDetails(): void; closeDetails(): void;
    reset(): void;                              // stops polling, clears the VM (called by load)
    dispose(): void;
}
export const buildStatusState: (status: MenuBuildStatus, menuId: string) => BuildStatusKind;
```

Kind priority: `building` > `identifierInUse` (`slugConflict`) > `failed` (any language `error`) > `stopped` (`outdated`) > `live` (this menu's `builtAt`) > `notBuilt`. `tag` per Decision 14 (`{ before: "Live · built ", time: builtAt, after: "" }`, "fr-FR failed · 2 of 3 live", "Stopped · live menu not updated", "Identifier in use", "Not built"). `totalCount` = languages with `builtAt` or `error`; `liveCount` = those with `builtAt` and no `error`. Polling: while `building`, `setTimeout` 5000 ms then `refresh()`; `reset()` / `dispose()` clear it. `rebuild()` / `stop()` call their use case then `refresh()`. Without `canEdit`: `canRebuild` / `canStop` false, `rebuildDisabledReason` "You are not allowed to rebuild menus." (placeholder). `MenuEditorPresenter` gains `building: boolean` on `MenuEditorVm` (mirrors `build.vm.building`, so `EditorHost` consumers such as the revisions rows can read it) and adds the building reason ("A build is running. Publish when it finishes.", placeholder) to `publishDisabledReason`;  it calls `build.start` after load and `build.refresh()` after each successful write, and runs one mobx `reaction` on `build.vm.building`: true → false in the latest view with `!dirty && !saving && dialog === null` → quiet reload (Decision 5: `getMenu(menuId, "latest")`, adoption as a save with selection and open state kept, previews refreshed (Task 14), an error ignored; the three conditions are checked again when the read returns and the result is dropped when any fails or a newer `load` started).

- [ ] **Step 1: Write the failing tests** (fake timers): `BuildStatusPresenter.test.ts`: each kind and its `tag`; `outdated: true` and not building → `stopped`, and still `stopped` after a fresh `start` (no session state); failed languages listed by label with "<live> of <total> live", a never-built copy language not counted in `total`; polling calls the use case again after 5 s while building and stops when not building, after `reset()` and after `dispose()`; `rebuild()` and `stop()` call their use case then refresh; `canRebuild` / `canStop` false and the reason without `canEdit`; `latest: false` → `nodeIssues` empty. `MenuEditorPresenter.reload.test.ts`: a clean editor whose polling sees building → not building calls `getMenu` once more and adopts the new tree with the selection kept; a dirty editor does not call it and keeps its edits; a revision view does not call it; an open dialog blocks it; a failing reload read changes nothing; an edit made while the read is in flight (the read held back by the fake) is kept and the returned tree is dropped (same for a dialog opened or a save started meanwhile, and for a newer `load`). `MenuEditorPresenter.reload.test.ts` also covers the publish refusal while building: `publish()` makes no call and `publishDisabledReason` is "A build is running. Publish when it finishes." (moved here from the save test).
- [ ] **Step 2–4:** FAIL → implement → PASS (each test file by path); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor build status and quiet reload`

### Task 13: Revisions presenter, revision actions and copy mode switch

**Files:**
- Create (under `src/admin/presentation/MenuEditor/Revisions/`): `abstractions.ts`, `RevisionsPresenter.ts`, `RevisionsPresenter.test.ts`
- Create: `src/admin/presentation/MenuEditor/modeSwitchText.ts`, `MenuEditorPresenter.revisions.test.ts`
- Modify: `MenuEditorPresenter.ts` (dependency `revisions`, `publishRevision`, `unpublish`, `confirmModeSwitch`, `deleteRevision`, `syncModeChanged` toast), `abstractions.ts`, `feature.ts`

**Interfaces:**
- Produces:

```ts
export interface RevisionRow {
    id: string; version: number; status: string; statusText: string;
    savedBy: string | null; savedOn: string;             // view: "<savedBy> · <TimeAgo>"
    isLatest: boolean; isViewed: boolean;
    publishVisible: boolean; publishDisabledReason: string | null;
    unpublishVisible: boolean; unpublishDisabledReason: string | null;
    deleteDisabledReason: string | null;
}
export interface RevisionsVm { open: boolean; loading: boolean; rows: RevisionRow[]; error: string | null; }
export interface IRevisionsPresenter {
    vm: RevisionsVm;
    attach(host: EditorHost): void;
    show(): Promise<void>; hide(): void;
    reload(): Promise<void>;                 // no-op when closed
    setError(message: string | null): void;
    reset(): void;
}
// MenuEditorPresenter gains
publishRevision(revisionId: string, version: number): Promise<void>; // an older id = rollback, mode-switch dialog first for publishing copies; the latest id calls publish() (Decision 6), no dialog
unpublish(): Promise<void>;                                        // mode-switch dialog first for publishing copies
confirmModeSwitch(): Promise<void>;
deleteRevision(revisionId: string): Promise<RevisionDeleteOutcome>; // after the view's confirm
export type RevisionDeleteOutcome = "deleted" | "openLatest" | "failed"; // openLatest: the view navigates to the route without `revision`
// dialog gains
export interface ModeSwitchDialog { kind: "modeSwitch"; action: "unpublish" | "rollback"; title: string; body: string; confirmLabel: string; revisionId: string | null; version: number | null; }
```

Rows from `listMenuRevisions(vm.menuId)` and the host VM (`latestRevisionId`, `publishedRevisionId`, `dirty`, permissions, `viewingRevision`): `statusText` "Published" / "Draft" / "Unpublished", from `status` alone (the list item has no `locked`); `savedBy` = `displayName` as is (sync-written revisions are not detectable, Decision 11). Publish: hidden on the published revision; disabled without `canPublish`, while `vm.building` or saving; on the latest revision its disabled reason is the editor's `publishDisabledReason`. Unpublish: only on the published revision; disabled without `canUnpublish`. Delete reasons (placeholders): published revision "The published revision can't be deleted. Unpublish it first."; only revision "This is the only revision. Delete the menu instead."; latest while dirty "Save or discard your changes before deleting the latest revision."; without `canDelete("menu")` "You are not allowed to delete menu revisions.". Mode-switch dialog texts per Decision 12 (`modeSwitchText.ts`); non-publishing copies and roots skip it. `publishRevision` with the latest revision's id is the normal `publish()` of Task 11 (save first when dirty, no rollback dialog, no mode-switch dialog); with an older id it is a rollback. Rollback and unpublish use the latest token, the publish adoption of Decision 5 (`adoptsWriteMenu` decides only whether `loadedTree` is set; the working tree is never replaced), and on `syncModeChanged === "draft"` call `notifier.info("Sync mode is now Draft", "<action> stopped automatic publishing for <language>.")`; stale → the `StaleDialog` of Task 11. `deleteRevision`: refused per the reasons; `saving` is held while it runs; `deleteMenuRevision(id)` (revision id only, no token, no stale case); then the deleted id was the viewed revision → `"openLatest"`; the deleted id was the latest revision (in the latest view or in a revision view) → `load` again with the current route params (a revision view then resolves the new latest) → `"deleted"`; an error → `revisions.setError(message)` → `"failed"`. After any of these the revisions list reloads when open and the build status refreshes.

- [ ] **Step 1: Write the failing tests**: `RevisionsPresenter.test.ts`: rows and texts for published / draft / unpublished revisions (no `locked` input); publish hidden on the published row, unpublish only there; each delete disabled reason, the latest's reason only while the host is dirty; `reload` when closed makes no call. `MenuEditorPresenter.revisions.test.ts`: dirty editor, published revision is the latest, `unpublish()` keeps the working tree and its unsaved edits (`dirty` stays true, `describeUnsavedEdits` still lists them), adopts the token and sets `loadedTree` from the returned tree; the same for a dirty rollback of an older revision; `publishRevision(<latest id>, v)` on a `publish` copy calls `publish()` (no mode-switch dialog, and when dirty `updateMenu` runs first); root unpublish calls `unpublishMenu` without a dialog; unpublish while a newer draft exists (result `menu.id` ≠ token `latestRevisionId`) keeps the working tree and adopts the token (status "draft"); rollback of revision 5 keeps the working tree and the unsaved edits, adopts the token, status "changesPending"; a `publishWhenTranslated` copy opens the mode-switch dialog with the Decision 12 texts, `confirmModeSwitch` unpublishes and calls `notifier.info` with the toast texts when `syncModeChanged` is `"draft"`; rollback of revision 5 on a `publish` copy: dialog, then `publishMenu("<menuId>#0005", token)`; stale on unpublish from a clean editor opens the stale dialog in its no-edits variant; deleting the latest revision in the latest view reloads the editor (`load` with the same route params: `getMenu` called, new tree adopted) and refreshes the build status; deleting the latest revision from a revision view calls `load` with that `revision` param and resolves the new latest (editable when the viewed revision became the latest, token with the new `latestRevisionId`, a following drawer action is accepted); deleting the viewed revision returns `"openLatest"`; deleting the latest while dirty makes no call; a delete error sets the revisions `error` (no stale dialog for a delete).
- [ ] **Step 2–4:** FAIL → implement → PASS (each test file by path); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): revisions and copy mode switch in the editor`

### Task 14: Generated rows and row flags

**Files:**
- Create (under `src/admin/presentation/MenuEditor/GeneratedRows/`): `abstractions.ts`, `GeneratedRowsPresenter.ts`, `GeneratedRowsPresenter.test.ts`
- Create: `src/admin/presentation/MenuEditor/rowFlags.ts`, `rowFlags.test.ts`
- Modify: `MenuEditorPresenter.ts` (dependency `generated`; refresh after load, after an adopted save and after a quiet reload), `abstractions.ts`, `feature.ts`

**Interfaces:**
- Produces:

```ts
export interface GeneratedRowsRefreshInput { menuId: string; tree: EditorNode[]; kinds: NodeKindResolver; enabled: boolean; } // enabled = canEdit
export interface IGeneratedRowsPresenter {
    vm: GeneratedRowsVm;
    refresh(input: GeneratedRowsRefreshInput): Promise<void>;
    showAll(listNodeId: string): void;
    setShowGenerated(show: boolean): void;
    reset(): void;
}
export interface GeneratedRowsVm { rows: Record<string, GeneratedRows>; counts: Record<string, number>; queryErrors: Record<string, ListNodeQueryError>; generatedCount: number; showGenerated: boolean; loading: boolean; }
export const PREVIEW_ROWS = 5;

export interface RowTag { text: string; variant: TagProps["variant"]; }   // TagProps from @webiny/admin-ui; existing variants only
export const rowFlags: (input: RowFlagsInput) => RowTag[];
export interface RowFlagsInput {
    node: EditorNode; known: boolean; expands: boolean;
    issues: MenuNodeIssue[]; queryError: ListNodeQueryError | null; hasValidationIssues: boolean;
    collapsedDescendants: number | null;   // collapsed node with children
    collapsedGenerated: number | null;     // collapsed list node with generated rows
}
```

`refresh` collects the list nodes with `listNodesInOrder` (known `expands` types) and calls `previewListNodes` once with the first `MAX_LIST_NODES` of them (nothing when none or when `enabled` is false; the rest get no rows). Per list node: `placement` = `expandPlacement ?? "children"`, `counts[id]` = `nodes.length`, `rows` = the first `PREVIEW_ROWS` nodes (all after `showAll`), `showAllCount` = `nodes.length` when more exist than shown, else `null`; `generatedCount` = sum of `nodes.length`. `totalCount` is not read (7c). A preview error leaves the rows empty and shows nothing to the user (designer question). `rowFlags` order: validation ("Fix errors"), unknown type, build issues, query error, copy flags, "List · in line", "Hidden", collapsed count ("<n>") or collapsed generated ("<n> generated", `neutral-muted`) — texts and variants per Decisions 8, 9, 14, 15, 16.

- [ ] **Step 1: Write the failing tests**: one preview call for two list nodes, none without list nodes or without `canEdit`; a tree with 22 list nodes sends the first 20 in display order and the last two get no rows; first 5 rows and a show-all count of 12 for 12 returned nodes, with `totalCount` 500 ignored; `showAll` shows all 12; inline placement carried; `setShowGenerated(false)` hides; `generatedCount` = 12 + 3 for two list nodes; `reset` clears; `rowFlags` for each flag, issue and query reason text ("Query invalid: field Region removed"), "12 generated" for a collapsed list node, "24" for a collapsed group, every variant an admin-ui `Tag` variant.
- [ ] **Step 2–4:** FAIL → implement → PASS (each test file by path); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): generated rows and row flags in the editor`

### Task 15: Node form presenter and type change

**Files:**
- Create (under `src/admin/presentation/MenuEditor/NodeForm/`): `abstractions.ts`, `NodeFormPresenter.ts`, `buildNodeFieldsForm.ts`, `nodeFieldValues.ts`, `NodeFormPresenter.test.ts`, `buildNodeFieldsForm.test.ts`
- Create: `src/admin/testing/createTestFormModelFactory.ts` (a local copy of `app-workflows/src/editor/testing/createTestFormModelFactory.ts`, importing app-admin sub-paths), `src/admin/presentation/MenuEditor/MenuEditorPresenter.typeChange.test.ts`
- Modify: `MenuEditorPresenter.ts` (dependency `nodeForm`, `changeNodeType`, `confirmTypeChange`), `abstractions.ts`, `feature.ts`

**Interfaces:**
- Consumes: `FormModelFactory` (`@webiny/app-admin/features/formModel/index.js`, injected), `EditorHost`.
- Produces:

```ts
export interface NodeTypeOption { value: string; label: string; group: string; }   // group label: server group, "Basic", "Other apps"
export interface NodeFormVm {
    node: EditorNode | null; kind: "editable" | "noForm" | "unknown" | "readOnly";
    typeLabel: string; typeIcon: React.ReactElement | null; breadcrumb: string; // ancestor titles joined with " › "
    typeOptions: NodeTypeOption[];     // every server type, grouped (Decision 20 order); the unknown type not listed
    typeChangeRefusal: string | null;
    titleRequired: boolean; showOpenIn: boolean;
    issues: NodeValidationIssues;
    customFieldsForm: IFormModel | null; customFieldsCount: number;
}
export interface INodeFormPresenter {
    vm: NodeFormVm;
    attach(host: EditorHost): void;            // follows the host's selection
    setType(type: string): void;               // host.changeNodeType; a refusal lands in typeChangeRefusal
    setTitle(title: string): void; setData(data: Record<string, unknown>): void;
    setOpenInNewTab(on: boolean): void; setVisible(visible: boolean): void;
    reset(): void; dispose(): void;
}
export type NodeFieldChangeHandler = (fieldId: string, value: unknown) => void;
export const buildNodeFieldsForm: (fields: NodeFieldsData, values: Record<string, unknown>, readOnly: boolean, onChange: NodeFieldChangeHandler) => IFormModelConfig;
// nodeFieldValues.ts — what the server schemas accept (NodeFieldRegistry.ts:12-55, 85-97)
export const writeExtensionValue: (definition: NodeFieldDefinition, value: unknown, extensions: Record<string, unknown>) => Record<string, unknown>;
// MenuEditorPresenter gains (Decision 23)
changeNodeType(id: string, type: string): string | null;
confirmTypeChange(): void;
// dialog gains
export interface ChangeTypeDialog { kind: "changeType"; nodeId: string; type: string; title: string; body: string; }
```

`buildNodeFieldsForm` maps each definition through the FormModel registry: `text` → `registry.text()` renderer `textInput`; `longText` → `registry.text()` renderer `textarea`; `number` → `registry.number()` renderer `numberInput`; `boolean` → `registry.boolean()` renderer `switch`; `select` → `registry.text().options(options)` renderer `select`; `date` → `registry.datetime()` (date-only by default, value `YYYY-MM-DD`, `DateTimeFieldType.ts:26-39, 553`) renderer `dateTimeInput`; a definition `renderer` overrides the renderer name; `.label`, `.description` (as `note`), `required` as a marker only (no client rule, Decision 9; Step 3 picks the builder option that marks without validating, else the label alone); no min / max / pattern rules; layout from `fields.layout`; values from `node.extensions`; read-only disables every field. `afterChange` is a field builder method, so `buildNodeFieldsForm` sets it on each field builder and calls `onChange(fieldId, value)`; the presenter cannot wire it onto a finished config. `NodeFormPresenter` calls `formModelFactory.create(config)` when the selected node changes, passes `buildNodeFieldsForm` an `onChange` handler that calls `host.updateNode(id, { extensions: writeExtensionValue(definition, value, extensions) })` (the definition is looked up by `fieldId`), and puts server issues for `extensions.<fieldId>` into the form with `setErrors`. `writeExtensionValue`: number as a number, boolean as a boolean, date as `YYYY-MM-DD`, an empty value removes the key, other keys (unknown extensions included) kept. `kind`: unknown type → `unknown`; read-only editor or `saving` → `readOnly`; a server-known type with no admin registration (`config === null`) → `noForm`; else `editable` (a registration without `form`, such as `group`, is `editable` with no data form). `titleRequired` = `config.titleRequired?.(node) ?? true` with a registration, `false` without (Decision 4). `showOpenIn` = not `linkless` (no config: shown). `setOpenInNewTab(true)` → `openIn: "blank"`, false → `openIn` removed; `setVisible(false)` → `hidden: true`, true → `hidden` removed. `changeNodeType` per Decision 23 (refusal text, dialog when `data` differs from the old type's `defaultData()` or `overrides` or `expandPlacement` is set, else at once); `confirmTypeChange` applies it.

- [ ] **Step 1: Write the failing tests**: `buildNodeFieldsForm.test.ts` (real factory from `createTestFormModelFactory`): one field per definition with the mapped renderer, layout order, values from extensions, a `required` definition carries no blocking rule (an empty value validates), a `date` definition builds through `registry.datetime()` with a `YYYY-MM-DD` value, read-only disables, changing a field calls the passed `onChange` once with `(fieldId, value)`; `writeExtensionValue` writes `5` for "5" on a number field, `true` on a boolean, `"2026-12-05"` for a date value, removes the key on an empty value, keeps an unknown key. `NodeFormPresenter.test.ts`: selection follows the host; breadcrumb text; type options list every server type grouped "Basic" first then the server order (an unregistered type included); the four `kind`s (`readOnly` also while saving); `titleRequired` true by default with a registration, from the config function, false for an unregistered type; `showOpenIn` false for `group`; open-in and visible patches as above; a field change writes back to `extensions` through the `onChange` handler; an `extensions.description` issue appears as that field's error. `MenuEditorPresenter.typeChange.test.ts`: `external` → `group` with `data.url` set to `https://x.test` opens the dialog and `confirmTypeChange` sets the type, `data` `{}`, removes `overrides` and `expandPlacement`, keeps title and children; a group with children → a list type is refused with the reason and nothing changes; an `external` node whose `data` is still `{ url: "" }` (the default) changes to `group` at once, no dialog.
- [ ] **Step 2–4:** FAIL → implement → PASS (each test file by path); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): node form presenter, custom fields and type change`

### Task 16: Tree panel view

**Files:**
- Create (under `src/admin/presentation/MenuEditor/components/`): `NodeTreePanel.tsx`, `NodeTreeFocusArea.tsx`, `NodeTreeRow.tsx`, `NodeActionsMenu.tsx`, `treeDrop.ts`, `treeDrop.test.ts`, `NodeTreePanel.test.tsx`

**Interfaces:**
- Consumes: `IMenuEditorPresenter` (Tasks 9–11) and its `generated` member, `rowFlags` (Task 14), `toTreeNodes`, `canMoveTo` (Task 2), `DisabledWithReason` (7a).
- Produces:

```ts
// treeDrop.ts — Decision 10
export const dropIndex: (newTree: NodeDto<EditorTreeRowData>[], dragSourceId: string, parentRowId: string) => number; // kind "node" siblings before the dropped row, the dragged node excluded
export const handleTreeDrop: (newTree: NodeDto<EditorTreeRowData>[], options: TreeDropInput, presenter: IMenuEditorPresenter) => void; // throws TreeDropRejected when moveNodeTo returns false
export interface TreeDropInput { dragSourceId: string; dropTargetId: string; }
export class TreeDropRejected extends Error {}
// NodeTreeFocusArea: focusable wrapper (tabIndex 0, aria-label "<menu title> nodes"); Task 17 adds its `onKeyDown` tree keys (Decision 10)
```

Layout per the `Main` artboard: `LeftPanel` (aria-label "Menu nodes") with a header — title "Nodes", description per Decision 15, search input placeholder "Search titles, targets, URLs" (→ `setSearch`; while active the text "Clear the search to move nodes." under it, placeholder), `IconButton` "Hide generated nodes" / "Show generated nodes" (`@webiny/icons/visibility_off.svg` / `visibility.svg`), `Button` secondary "Add node" (`add` icon; disabled read-only) — then validation `general` issues as a `danger` `Alert`, then `NodeTreeFocusArea` holding the `Tree` with `sort={false}`, `autoExpandOnDragOver={false}`, `insertDroppableFirst={false}`, `canDrag` = row kind `node` and not read-only, not saving, not searching, `canDrop` = `canMoveTo(tree, dragSourceId, { parentId: <target>, index: 0 }, kinds) === null`, `onDrop` → `handleTreeDrop`, `onNodeClick` → `select` and focus the wrapper, `onChangeOpen` → `setExpandedIds(nodes.map(id))`, `defaultOpenNodeIds` = `vm.expandedIds`, `placeholderRender` → `Tree.Item.Placeholder` with the lib's depth. A tree without hand-made nodes shows `EmptyState` "No nodes yet" / "Add the first node to build this menu." / action "Add node" (placeholders). Row (`NodeTreeRow`): drag handle for draggable rows, type icon, title (empty → type label as muted text), `Tag`s from `rowFlags`, unknown types `Text size="sm"` "Hidden on the website with its <n> children"; generated rows muted with Tag "Generated" (`neutral-light`); the show-all row a `Link` "Show all (<n>)"; the selected row shows `IconButton` "Add child node" (`add`, xsmall) and `NodeActionsMenu` (`more_horiz`, "Node actions"; items per Decision 19, disabled items with reasons, move items with `moveDisabledReason`). Keyboard handling is Task 17's (`onKeyDown` on `NodeTreeFocusArea`).

- [ ] **Step 1: Write the failing tests**: `treeDrop.test.ts`: `dropIndex` counts only `kind: "node"` siblings (a generated row and a show-all row before the drop place are not counted, the dragged node not counted); `handleTreeDrop` calls `moveNodeTo` with the translated position and throws `TreeDropRejected` when it returns false, returns when true. `NodeTreePanel.test.tsx` (jsdom, presenter with fakes): rows render in tree order with icons and tags; a generated row has no drag handle and the "Generated" tag; "Show all (12)" calls `showAll`; clicking a row selects it and focuses the wrapper (`document.activeElement` is the element with aria-label "<menu title> nodes"); "Add node" calls `openAddNode(null)` (Task 10) and the `addNode` dialog state is set; the actions menu runs "Move down" and "Delete"; read-only hides "Add node", node actions and drag handles; search "plc" keeps the match and its ancestors, hides drag handles, shows the search reason and disables the four move items; the hide-generated toggle hides generated rows; a collapsed list node shows its chevron and "<n> generated"; empty tree shows the empty state.
- [ ] **Step 2–4:** FAIL → implement → PASS (each test file by path); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor tree panel`

### Task 17: Editor layout, toolbar, hotkeys and leave guard

**Files:**
- Create (under `src/admin/presentation/MenuEditor/components/`): `MenuEditorView.tsx`, `EditorToolbar.tsx`, `BuildStatusControl.tsx`, `LanguageSwitcher.tsx`, `TextWithTimeView.tsx`, `useEditorHotkeys.ts`, `useEditorLeaveGuard.ts`, `useEditorNotifier.ts`, `MenuEditorView.test.tsx`; modify `NodeTreeFocusArea.tsx` (Task 16; tree keys `onKeyDown`)

**Interfaces:**
- Consumes: `IMenuEditorPresenter` and its sub-presenters; `NavigationMenusWithConfig` + `useNavigationMenusConfig` (7a config); `Routes` (7a); `useToast`; the tree panel (Task 16) and node form panel (Task 18; until then a placeholder slot in this task's test).
- Produces:

```ts
export interface MenuEditorViewProps { menuId: string; revision: string | null; }
export interface EditorHotkeysInput { presenter: IMenuEditorPresenter; }   // `mod+s` only
export const useEditorHotkeys: (input: EditorHotkeysInput) => void;
export const useEditorNotifier: () => EditorNotifier;    // useToast + navigator.clipboard.writeText
```

`MenuEditorView` wraps its content in `NavigationMenusWithConfig`; resolves the presenter once (`useFeature`, transient); calls `setNotifier(useEditorNotifier())` once, `setNodeTypeConfigs(configs)` whenever the registrations change, `load({ menuId, revision })` on mount and on every change of either prop, `dispose()` on unmount. Loading: `OverlayLoader`; `loadError`: `EmptyState` "This menu couldn't be loaded." with the message and an action "Back to menus" (placeholders). Layout: `HeaderBar` + `SplitView` (`namespace="navigationMenus.editor"`) with `LeftPanel` (span 5, the tree panel) and `RightPanel` (span 7, the node form). Toolbar (`HeaderBar`): start — `IconButton` "Back to menus" (`arrow_back`) to `Routes.List`, `Heading level={5}` title (not editable in 7b; 7d), status `Tag` (7a variants: Draft / Unpublished `neutral-muted`, Published `success-light`, Changes pending `warning-light`; in a revision view the viewed revision's status), `LanguageSwitcher` (ghost `Select`, Decision 18; picking navigates to `Routes.Editor` with that `menuId`); end — `BuildStatusControl` (Decision 14: `TextWithTimeView` Tag or `Loader` + "Building…", "Stop", "Details" link, "Rebuild" with `rebuildDisabledReason`), `Button` ghost "Revisions" (`history`), `Button` secondary "Save" (disabled when not dirty, read-only or saving), `Button` primary "Publish" (`DisabledWithReason` with `publishDisabledReason`). Read-only `Alert`s per Decisions 11 and 17 above the split view ("Open latest" navigates without `revision`). Keys (Decision 10, controller ruling on N3): the tree keys are `onKeyDown` on `NodeTreeFocusArea` (no `useHotkeys`, no `activeElement` check): `ArrowUp` / `ArrowDown` → `selectSibling`, `ArrowLeft` / `ArrowRight` → collapse / expand the selected node through `setExpandedIds`, `Alt+ArrowUp` / `Alt+ArrowDown` → `moveSelected("up" | "down")`, `Tab` / `Shift+Tab` → `moveSelected("indent" | "outdent")`; each calls `preventDefault` when it acts and is ignored while `vm.dialog`, `build.vm.detailsOpen` or `revisions.vm.open` is set. `useEditorHotkeys` registers `mod+s` only, as its own `keydown` listener on `window` (added and removed in an effect that depends on the presenter and reads the VM at event time, so a `disabled` change always applies): always `preventDefault`, then `save()`, ignored while a dialog, the build details or the revisions drawer is open. It does not use `useHotkeys`, so the admin command palette's layer (`zIndex` 90, registered by the admin layout while closed; `useHotkeys` runs only the highest layer) is not touched and `mod+k` keeps working. `useEditorLeaveGuard` (as `app-workflows/.../components/useLeaveGuard.ts`): while `dirty`, route transitions (language switch and revision "Open" included) and `beforeunload` ask "Leave without saving?" / "Your changes to this menu will be lost." / "Leave" / "Stay" (placeholders).

- [ ] **Step 1: Write the failing test** (jsdom, fake use cases, the real presenters): the toolbar shows the title, status Tag, language options, "Live · built …" for a built menu; Save disabled until a change and calls `updateMenu` on click and on `Ctrl+S` (the keydown's `defaultPrevented` is true); `Ctrl+S` in a revision view and without `canEdit` makes no call (the keydown's `defaultPrevented` is still true); the view is rendered inside a parent that registers a higher `useHotkeys` layer (as the command palette does, a `zIndex` above any the editor could use) and `Ctrl+S` still saves while that layer's own key still fires its handler; Publish shows its disabled reason without `canPublish`; "Rebuild" calls `rebuildMenu`; with the tree wrapper focused `ArrowDown` selects the next row, `Alt+ArrowUp` moves the selected node up, `Tab` indents it; the same keys typed in the search input do nothing (selection and tree unchanged); keys do nothing while a dialog is open (tree keys and `Ctrl+S`); changing the `menuId` prop loads again (`getMenu` called with the new id, selection reset); picking the copy in the language switcher while dirty asks "Leave without saving?" and "Stay" keeps the route; while clean it navigates without asking; the leave guard is registered only while dirty; a revision view shows the read-only `Alert` and no Save.
- [ ] **Step 2–4:** FAIL → implement → PASS (`yarn test:ddb packages/navigation-menus/src/admin/presentation/MenuEditor/components/MenuEditorView.test.tsx 2>&1 | tail -50`); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor layout, toolbar and hotkeys`

### Task 18: Node form panel view

**Files:**
- Create (under `src/admin/presentation/MenuEditor/components/`): `NodeFormPanel.tsx`, `NodeFormPanel.test.tsx`; modify `MenuEditorView.tsx` (render it in the `RightPanel`)

**Interfaces:**
- Consumes: `presenter.nodeForm` (Task 15), `NodeActionsMenu` (Task 16), `NodeDataFormProps` (Task 8), `FormView`.

`NodeFormPanel` (`SimpleForm size="lg"`): `SimpleFormHeader` title = node title (or type label), icon, description = breadcrumb, Tag = type label (`neutral-muted`), children "Add child" (tertiary) + `NodeActionsMenu`; `SimpleFormContent`: `other` issues as a `danger` `Alert` on top; per `kind` — `unknown`: the Decision 8 warning `Alert` and no fields; `noForm`: info `Alert` "This node type has no form in the admin yet." (placeholder), then the same `Select` "Node type" (the type stays changeable), then the common fields; `editable` / `readOnly`: `Select` "Node type" (grouped `typeOptions`, description "Provided by <group>" when the group is not "Basic", placeholder wording from the artboard; `typeChangeRefusal` as the field's validation text), the type's `form` component with `NodeDataFormProps` (`errors` = `issues.data`), then the common fields: `Input` "Title" (required marker per `titleRequired`, error from `issues.title`), `Switch` "Open in new tab" / "Off for links inside the site" (when `showOpenIn`), `Switch` "Visible" / "Shown on the website", then, when there are custom fields, `Separator` "Custom fields" with "<n> fields added by your developers" ("1 field added by your developers") and `FormView` of `customFieldsForm`. All inputs disabled for `readOnly`. Footer text "Node <id>" (`Text size="sm"`; the artboard's "Changed by …" has no per-node data, designer question). No node selected: `EmptyState` "Select a node to edit it." (placeholder).

- [ ] **Step 1: Write the failing test** (jsdom, fake use cases): selecting a node shows its form with breadcrumb and type Tag; editing Title marks dirty and updates the tree row; the `external` URL input shows a server `data.url` error after a validation failure; custom fields render from `listNodeFields` with the separator count; a node of an unregistered type shows the "no form" note, Title without the required marker, and its type in the `Select`; changing an `external` node with a URL to `group` shows the type-change dialog state; unknown type shows the warning and no fields; read-only disables every input; no selection shows the empty state.
- [ ] **Step 2–4:** FAIL → implement → PASS (`yarn test:ddb packages/navigation-menus/src/admin/presentation/MenuEditor/components/NodeFormPanel.test.tsx 2>&1 | tail -50`); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor node form panel`

### Task 19: Editor dialogs

**Files:**
- Create (under `src/admin/presentation/MenuEditor/components/`): `AddNodeDialog.tsx`, `StaleSaveDialog.tsx`, `DeleteNodeDialog.tsx`, `MoveInCopyDialog.tsx`, `ModeSwitchDialog.tsx`, `ChangeTypeDialog.tsx`, `BuildDetailsDialog.tsx`, `EditorDialogs.tsx`, `EditorDialogs.test.tsx`; no presenter change (`openAddNode` and the `addNode` dialog member are Task 10's)

All are admin-ui `Dialog`s rendered from `vm.dialog` (and `build.vm.detailsOpen`) by `EditorDialogs`, texts per Decisions 7, 10, 12, 14, 19, 20, 23. `AddNodeDialog`: size large, no footer, description `positionText`, a search `Input` placeholder "Search <n> types" filtering by label, every server type grouped under `Separator`s (labels "Basic", the server groups, "Other apps"), each as a clickable `List.Item` (icon, label, description when registered) calling `addNode`; list types disabled at the limit with the Decision 20 description and an info icon with the tooltip "Turned off". `StaleSaveDialog`: not dismissible, `text.title`, `text.description` through `TextWithTimeView`; with edits the edits as a `List` (title, description, Tag "Unsaved" `warning-light`) and actions "Copy my edits" (`copyUnsavedEdits`) and primary "Reload menu" (`reload`); without edits only "Reload menu". `MoveInCopyDialog`: the `Checkbox` "Don't ask again in this menu" and "Cancel" / "Move anyway". `ModeSwitchDialog`: "Cancel" / primary confirm label. `ChangeTypeDialog`: title, body, "Cancel" / primary "Change type" (`confirmTypeChange`). `DeleteNodeDialog`: "Cancel" / destructive "Delete". `BuildDetailsDialog`: the per-language `List` (times through `TimeAgo`), the explanation and "Rebuild menu".

- [ ] **Step 1: Write the failing test** (jsdom): each dialog renders its texts from a VM state; "Add node" search narrows the list, a click adds the node, list types disabled at 20 with the description, an unregistered type listed without description; the stale dialog with 3 edits lists them, "Copy my edits" calls the notifier's `copyText` with `unsavedEditsAsText`, "Reload menu" calls `reload`, Escape does not close it; the stale dialog with 0 edits shows "This menu changed", no list and no "Copy my edits"; with 1 edit the singular sentence; "Move anyway" with the checkbox calls `confirmMoveInCopy(true)`; "Change type" calls `confirmTypeChange`; build details lists a failed language with its message and "Rebuild menu" calls `rebuild`.
- [ ] **Step 2–4:** FAIL → implement → PASS (`yarn test:ddb packages/navigation-menus/src/admin/presentation/MenuEditor/components/EditorDialogs.test.tsx 2>&1 | tail -50`); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor dialogs`

### Task 20: Revisions drawer

**Files:**
- Create: `src/admin/presentation/MenuEditor/components/RevisionsDrawer.tsx`, `RevisionsDrawer.test.tsx`

`Drawer` "Revisions" (opened by the toolbar button → `revisions.show()`): loading `Loader`; rows as `List.Item`s "Revision <version>" (placeholder) with the status Tag (Published `success-light`, Draft / Unpublished `neutral-muted`), description "<savedBy> · <TimeAgo savedOn>" (no `savedBy`: the time alone), and a `DropdownMenu` (`more_vert`, "Revision actions", placeholder): "Open" (navigates to `Routes.Editor` with `revision`; the latest revision opens without `revision`), "Publish" (→ `publishRevision(id, version)`; for the latest revision the presenter runs the normal `publish()` of Task 13: no rollback dialog, save first when dirty), "Unpublish" (→ `unpublish`), "Delete" (destructive; confirm per Decision 11 → `deleteRevision`; on `"openLatest"` navigates to the route without `revision`), each disabled with its reason when not allowed (labels placeholders). `error` as a `danger` `Alert`.

- [ ] **Step 1: Write the failing test** (jsdom): rows with tags and saved text; the published row offers "Unpublish" and a disabled "Delete" with its reason; the latest row's "Delete" is disabled with the dirty reason while the editor is dirty; "Open" on an older row navigates with `revision` (through the leave guard when dirty); "Delete" confirms then calls the use case; deleting the viewed revision navigates to the route without `revision`; an error shows the `Alert`.
- [ ] **Step 2–4:** FAIL → implement → PASS (`yarn test:ddb packages/navigation-menus/src/admin/presentation/MenuEditor/components/RevisionsDrawer.test.tsx 2>&1 | tail -50`); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu revisions drawer`

### Task 21: Routes, registrations and the list "Rebuild" item

**Files:**
- Modify: `src/admin/routes.ts` (`Editor` params gain `revision: zod.string().optional()`), `src/admin/NavigationMenusRoutes.tsx` (the Editor route renders `MenuEditorView` with `menuId` and `revision ?? null` inside the existing `AdminLayout` and breadcrumb; the placeholder stays only for Settings), `src/admin/NavigationMenusAdmin.tsx` (register the Task 4–7 features and the editor presentation feature), `src/admin/presentation/MenuList/abstractions.ts` (row `canRebuild`, `rebuildDisabledReason`; `rebuild(menuId): Promise<MenuRebuildResult>`; `MenuRebuildResult { error: string | null }`), `src/admin/presentation/MenuList/MenuListPresenter.ts`, `src/admin/presentation/MenuList/components/MenuRowActions.tsx`, `src/admin/routes.test.ts`, `src/admin/presentation/MenuList/components/MenuListView.test.tsx`, `src/admin/presentation/MenuList/MenuListPresenter.test.ts`

Row menu order (designer answer 1): Open; Rebuild (`refresh` icon; disabled without `canEdit("menu")` with "You are not allowed to rebuild menus." (placeholder) and for a duplicating row with 7a's duplicating reason); separator; Delete. `MenuListPresenter.rebuild` calls `RebuildMenuUseCase`, refreshes the list after it (build state) and returns the error message or `null`; `MenuRowActions` calls `useToast` and shows "Rebuild started." (placeholder) or the error (the list has no toast today; the presenter holds no React).

- [ ] **Step 1: Write the failing tests**: `routes.test.ts` accepts `revision`; the list view's row menu shows Open, Rebuild, Delete in that order and "Rebuild" calls the use case and shows "Rebuild started."; the presenter refreshes after a rebuild and returns the error message of a failing one; disabled reason without `canEdit` and for a duplicating row.
- [ ] **Step 2–4:** FAIL → implement → PASS (each test file by path); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor route and list rebuild action`

### Task 22: Deployed seed and browser check

**Files:**
- Modify: `packages/navigation-menus/__tests__/deployed/seedMenuListStates.ts`, `packages/navigation-menus/__tests__/deployed/README.md`

The seed adds `<prefix> Editor tree` (published, `en`): "Products & services" › "Automation" › "Featured" › "PLC Series 1500" (external `/products/plc-1500`), a hidden external node, a group with 3 children (collapsed count), and an `en` → `de` copy of it (a synced node with `sourceNodeId` for the move confirmation). Node ids follow `NODE_ID_PATTERN` (6–40 characters). README: the editor states it reaches; unseedable ones (failed build, unknown type, stale save by another editor: open the editor in two tabs and save in both — a manual step the README describes).

- [ ] **Step 1:** Extend the seed; run it against dev (`WEBINY_API_URL`, `WEBINY_API_KEY` from the user; never committed).
- [ ] **Step 2:** `yarn format:fix > /dev/null 2>&1`, `yarn lint:fix 2>&1 | tail -5`, `yarn build 2>&1 | tail -30`, `yarn webiny deploy api --env dev`, `yarn webiny deploy admin --env dev` (navigation menus exception).
- [ ] **Step 3:** Browser check (agent-browser, admin login from the user), screenshots looked at by the controller: open the seeded menu from the list; toolbar (title, status, language switcher with the copy, build Tag, Rebuild, Revisions, Save, Publish); tree (4 levels, expand / collapse, collapsed count, hidden tag); select a node, edit its title (row updates, Save enables), Save, reload shows it; add a group and an external link through "Add node"; drag a node into another group and reorder; a refused drop (into the list or past depth) snaps back; keyboard (click a row first) ↑↓, Alt+↑↓, Tab / Shift+Tab, typing in the search does not move nodes, `Ctrl+S` saves without the browser dialog; change an `external` node to `group` (confirm); delete a node with children (confirm); external link with `javascript:alert(1)` → Save shows the URL error on the field; Publish (status Published, build "Building…" then "Live · built …", the clean editor reloads quietly); Revisions drawer: open an older revision (read-only), publish it (rollback; the editor keeps its tree), delete a draft revision; the copy: switch language, move the synced node (confirm, "Don't ask again"), unpublish (mode-switch dialog if the copy is in a publishing mode, toast); stale save: two tabs, save in both, the second shows "Your changes weren't saved" with the edit list, "Reload menu"; the list row menu "Rebuild". Compare with the rendered `Main`, `ChooseType` and `States` artboards; record deviations as designer questions or fixes.
- [ ] **Step 4: Commit** — `test(navigation-menus): deployed seed for the menu editor`; fixes with their task's message style.

### Task 23: Roadmap, spec and designer questions

**Files:**
- Modify: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` (Status line for 7b; "Notes from plan 7b into 7c–7e": the `NodeType` contract of Decision 4 for the bridges and its publication in 7c (`src/exports/admin/navigation-menus.ts`, `packages/webiny` admin entry and `exports`, both tsconfigs, `dependency-versions/references.json`, as commit `b55910194c` did for the API, plus an export test of the value keys), the public name for `EditorNode` (7c decides; `NavigationMenuNode` exists in api-core for the same shape), `NodeDataFormProps`, `totalCount` for 7c's form preview, the generated-rows refresh points, menu title editing (`setTitle`, the "Menu title" unsaved-edit item, `title` in the save input) for 7d, what 7e must add to the copy editor (the kept `tombstones` for "Deleted in this copy", a source for sync-written revisions), the revision view, the quiet reload), `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` 5.12 (one line: older revisions open read-only; no branch-from-revision operation)

- [ ] **Step 1:** Write the notes and the designer question list:
  - Every "placeholder" text of this plan: Decisions 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 23 and Tasks 8, 11, 12, 13, 15, 16, 17, 18, 19, 20, 21; named among them: "Move up", "Move down", "Indent", "Outdent", "Revision <version>", "Revision actions", the revision action labels and delete reasons (dirty latest included), "Not built", "Any language · original", "You are not allowed to rebuild menus.", "Clear the search to move nodes.", "Nothing to publish: the latest revision is live.", "Open the latest revision to publish.", "This node type has no form in the admin yet.", the type-change refusal, title and body, the "Generated" Tag variant (`neutral-light`), the singular "1 unsaved edit" sentence, the "This menu changed" variant.
  - The review's designer questions: (1) rejected action with no unsaved edits (publish, unpublish, rollback, delete): title and body; singular "1 unsaved edit"; (2) type change: the text that says what is lost, and its actions; (3) collapsed list node: Tag "<n> generated" as on "News"; and "Show all (n)" on the fifth generated row (artboard) or as its own row (plan); (4) unknown-type row: admin-ui `Tree` has no error row; Tag variants `neutral-ghost-muted` and `neutral-outline` are not in admin-ui: which existing ones; (5) language in sentences: the artboards use "English" and "the German website" beside "Deutsch (de-DE)" in titles; the languages API has one `name` and a `code`; (6) unpublish and rollback of an original: no confirmation is designed; one click removes or replaces the live menu; (7) revisions drawer: there is no artboard; row content, status wording, a revision written by sync (not detectable from `savedBy`), the actions and their order; (8) Tab / Shift+Tab as indent / outdent takes over focus movement inside the tree: how the keyboard user leaves the tree; (9) drag and keyboard moves while the search filter is on: off with a reason (plan), or allowed; (10) build status after a reload when the last build was stopped or did not finish: "Stopped · live menu not updated" for both (plan, from `outdated`), or a second wording; (11) "<live> of <total> live" when a language was never published (plan: excluded from `total`).
  - Also: the build progress count, the "change position" link, the per-node "Changed by" footer, the empty tree state, the preview error state, the Publish-saves-first ruling, the no-time `sync` cause, the 0-children unknown-type text.
- [ ] **Step 2:** Check the Global Constraints greps (`git diff --stat <plan base> -- packages/navigation-menus/src/api` only the three Task 1 files; `git diff --stat <plan base> -- packages ':!packages/navigation-menus'` empty).
- [ ] **Step 3: Commit** — `docs: navigation menus roadmap and spec after plan 7b`
