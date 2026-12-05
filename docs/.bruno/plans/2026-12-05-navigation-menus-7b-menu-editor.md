# Navigation Menus 7b — Menu Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The `Routes.Editor` placeholder becomes the menu editor: a toolbar (back, title, status, language switcher, build status with Rebuild / Stop and per-language details, Revisions, Save, Publish), a drag-and-drop node tree (10 hand-made levels, generated rows of list nodes, flags and build issues, unknown types, search, keyboard moves) beside the form of the selected node (node type, type data form, title, open in new tab, visible, custom fields), the "Add node" type picker, the rejected-save dialog for its three causes, the copy-side confirmations (move a synced node, unpublish or roll back a publishing copy), a revisions drawer (open read-only, publish an older revision, unpublish, delete), the core node type admin registrations (`group`, `external`) with the public admin export, and "Rebuild" in the menu list row menu.

**Architecture:** Admin-only plan inside `packages/navigation-menus/src/admin` (plus one shared module in `src/shared`), on the 7a structure: `features/<UseCase>/{abstractions.ts,<Name>UseCase.ts,<Name>Gateway.ts,feature.ts,index.ts}` calling the existing GraphQL operations through `MainGraphQLClient` and throwing `NavigationMenuGatewayError`; `presentation/MenuEditor/` with mobx presenters and `observer` views. Tree logic is pure domain code (`admin/domain/menuTree/*`) that the presenters call, so drag and drop, keyboard moves and node actions share one set of rules. The tree view is `@webiny/admin-ui` `Tree` (`@minoru/react-dnd-treeview`, flat `NodeDto` list, `sort={false}`), as the Website Builder navigator (`app-website-builder/src/BaseEditor/defaultConfig/Toolbar/Navigator/Navigator.tsx:91-126`) uses it, with nesting and the descendant check of the ACO folder tree (`app-aco/src/presentation/folderTree/FolderTree.tsx:196-275`). The editor follows the workflows editor (`app-workflows/src/editor/presentation/editor/`: `WorkflowEditorPresenter.ts`, VM-first dialogs in `dialogs/*.ts`, `EditorConfirmDialog.tsx`, `useLeaveGuard.ts`, `WorkflowEditorLayout.tsx` with `SplitView` / `LeftPanel` / `RightPanel`). Custom node fields render through the app-admin FormModel (`formModelFactory` + `FormView`), as `webhooks/src/admin/presentation/WebhookForm/WebhookFormPresenter.ts:60-141` builds fields dynamically.

**Tech Stack:** TypeScript (ESM, `.js` suffixes), `@webiny/feature/admin`, `@webiny/app` (`MainGraphQLClient`, router), `@webiny/app-admin` (`AdminLayout`, `SplitView`, `LeftPanel`, `RightPanel`, `SimpleForm*`, `useHotkeys`, `useDialogs`, FormModel `formModelFactory` / `FormView`), `@webiny/admin-ui` (`HeaderBar`, `Tree`, `Heading`, `Tag`, `Select`, `Button`, `IconButton`, `Switch`, `Input`, `Dialog`, `Drawer`, `List`, `DropdownMenu`, `Loader`, `Alert`, `Tooltip`, `Text`, `Link`, `Separator`, `Checkbox`, `useToast`), `@webiny/icons`, `@webiny/languages` (optional `ListLanguagesUseCase`), mobx 7 + `mobx-react-lite`, vitest (+ `@testing-library/react`, jsdom).

**Spec:** `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` sections 5.3 (stale guard, revisions, deletes), 5.5 (node types, placement, unknown types), 5.6 (node shape, validation, copy saves), 5.11 (build, Stop), 5.12 (admin). Roadmap: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` ("Designer answers for plan 7", "Notes from plan 7a into 7b–7e", "Notes from plan 6 into plan 7"). Designer brief: `docs/.bruno/specs/2026-12-03-navigation-menus-ui-implementation-brief.md` (ground rules, "Confirmed backend behaviour", screens 2, 2b, 7–9, and the two corrections). Designer answers: `docs/.bruno/specs/2026-12-05-navigation-menus-7a-design-answers.md` (1, 14). Design canvas `5babmPJRT9PMHdyXvRt82L`: artboards `Main`, `ChooseType`, `States` (sections 7, 8, 9, "Moving a node in a copy"); the extracted texts are quoted in this plan where a task needs them. Template: the 7a plan (`2026-12-05-navigation-menus-7a-admin-foundation-and-menu-list.md`).

Scope boundaries: **7c** list node forms, the list preview widget, the Website Builder and CMS admin registrations, the inherited-title placeholder of link types ("Uses entry title"). **7d** menu settings drawer, URL override block on nodes, settings page, code-changed banner. **7e** language copies drawer, copy editor tools (progress strip, flagged filter, bulk "Mark as translated", per-node "Mark as translated", restore of deleted nodes, "Moved by sync" dismiss, sync mode `Select` and "Sync now" in the toolbar), duplicate, detach, retry. 7b edits copies like any menu (the server merges the sync fields, spec 5.6), shows their flags read-only and carries the two copy confirmations that guard 7b actions (move, unpublish / rollback).

## Decisions

1. **API: none added** (controller ruling, reversible). Every operation exists (report of 2026-12-05): `getMenu(menuId, revision)` (menu with `tree`, `group`, `record`, `publishedRevisionId`, `token` built from the latest revision), `updateMenu(input: { menuId, token, title?, tree? })`, `publishMenu(revisionId, token)` (an older revision = rollback), `unpublishMenu(menuId, token)`, `listMenuRevisions(menuId)`, `deleteMenuRevision(revisionId)`, `getMenuBuildStatus(menuId)`, `rebuildMenu(menuId)`, `stopMenuBuild(menuId)`, `listNodeTypes`, `listNodeFields`, `previewListNodes(input)`, `getMenuCopies(menuId)`. `listNodeTypes` does not return `titleRequired`, `linkless` or `allowsChildren` (functions of the node on the API side): the admin registration declares them (Decision 4); the server stays the authority and its validation issues are shown (Decision 9). There is no "new revision from an older revision" operation: an older revision opens read-only (Decision 11). (All tasks)
2. **Shared tree rules** (controller ruling): `MAX_NODE_DEPTH` (10), `MAX_LIST_NODES` (20), `MAX_TOTAL_NODES` (2000), `NODE_ID_PATTERN`, `MAX_TITLE_LENGTH` (200) and `generateNodeId()` move to `src/shared/menuTree.ts` (layer-neutral, no imports, like `src/shared/menuSlug.ts`); `api/domain/constants.ts` and `api/domain/generateNodeId.ts` re-export them, so nothing in the API changes behaviour. `generateNodeId` uses `globalThis.crypto.getRandomValues` (browser and Node 20) and keeps the 32 hex character format. (Task 1)
3. **Pure tree domain** (proposed): the editor tree is `EditorNode` (the stored `MenuNode` shape, Task 2) held in a mobx observable working copy; every change goes through pure functions in `admin/domain/menuTree/` (flatten to `NodeDto`, insert, remove, move, indent, outdent, `canMoveTo`, depth and height, node path, counts). Drag and drop, keyboard moves and the node actions menu call the same presenter commands, which call these functions. Tombstones (`excludedFromSync`) are kept in the working tree, never shown, never a drop target, and sent back unchanged on save (spec 5.6: the server takes them whole from the previous tree). (Tasks 2, 3, 10)
4. **Node type registry** (extends 7a Decision 8, contract change): `NavigationMenusConfig.NodeType` gains `form?: React.ComponentType<NodeDataFormProps>` (the type's `data` form), `titleRequired?: (node: EditorNode) => boolean` (default `() => true`), `linkless?: boolean` (default `false`: hides "Open in new tab"), `defaultData?: () => Record<string, unknown>` (default `() => ({})`). Children are allowed unless the server type `expands` (spec 5.5) or the type is unknown. A type the server lists but the admin has no registration for (a bridge whose admin lands in 7c) shows its label from `listNodeTypes`, a generic icon (`@webiny/icons/category.svg`) and, instead of a data form, the note "This node type has no form in the admin yet." (designer question; its title, visibility, open-in and custom fields stay editable). A type the server does not list is unknown (Decision 8). Core registrations (`group`: icon `folder_open`, description "No link. Holds children: a column, section or subheading.", `linkless: true`, no form; `external`: icon `link`, description "Any URL, optionally in a new tab.", form with a required "URL" input) are rendered by the package's own admin extension. The public export `src/exports/admin/navigation-menus.ts` exposes `NavigationMenusConfig` and the types `NodeDataFormProps`, `EditorNode`. (Tasks 2, 8)
5. **Editing model** (proposed): one presenter (`MenuEditorPresenter`) loads the menu (`getMenu`, `revision` from the route or `"latest"`), the node types, node fields, copies (for the language switcher), build status and the list previews in parallel, keeps the working tree and title, `loadedTree` (for "dirty" and the unsaved-edit list), the token and the selection. Save sends the whole working tree (`updateMenu` with the token) and adopts the returned menu and token; nothing refetches after a write (spec 5.3). `mod+s` saves. A dirty editor guards route changes and tab close (`useLeaveGuard` as in workflows). (Tasks 9, 11, 17)
6. **Publish** (controller ruling, designer question): "Publish" publishes the latest revision; when the editor is dirty it saves first and publishes the saved revision, one click (the toolbar has one primary action, brief ground rule). Disabled without `canPublish("menu")` ("You are not allowed to publish menus.") and while the build runs (`States` section 7 shows it disabled; tooltip placeholder "A build is running. Publish when it finishes.", designer question). Unpublish lives in the revisions drawer on the published revision (the toolbar has no place for it). After publish, unpublish or rollback, a write result with `syncModeChanged` shows the toast of Decision 12. (Tasks 11, 13)
7. **Rejected save** (designer answer 14, brief 8, `States` section 8): `NAVIGATION_MENU_STALE` from save or publish opens one dialog "Your changes weren't saved" with the description per `error.data.cause`:
   - `sync`: "Sync updated this menu with changes from <source language label>. Reload to get them. Your <n> unsaved edits are listed below so you can redo them." (the artboard's "30 s ago" needs a time the error does not carry for `sync`; dropped, designer question)
   - `editor`: "<savedBy> saved this menu <relative savedOn>. Reload to get their changes. Your <n> unsaved edits are listed below so you can redo them." (`savedBy` missing → "Someone")
   - `publish`: "This menu was published or unpublished after you opened it. Reload to get its current state. Your unsaved edits are listed below so you can redo them."
   The list shows the unsaved edits (Decision 13), each with the Tag "Unsaved" (`warning-light`). Actions "Copy my edits" (puts the list as text lines on the clipboard, toast "Edits copied.", placeholder) and primary "Reload menu" (reloads and drops the edits). The dialog cannot be dismissed otherwise, so the edits stay visible until reload (brief: "Keep the editor's unsaved edits visible (list them) until reload"). (Tasks 3, 11, 18)
8. **Unknown type** (brief "Unknown type", correction 1): a node whose `type` is not in `listNodeTypes` shows the row as error, Tag "Unknown type" (`destructive-light`) and the text "Hidden on the website with its <n> children" (`n` = all descendants; with 0 children: "Hidden on the website"; designer question for the 0 case). It can be moved and deleted, not edited or retyped; it keeps its children; nothing can be dropped into it. Its form shows a warning `Alert` "This node type is not available. The node is hidden on the website with everything under it. You can move or delete it." (placeholder) and no fields. (Tasks 2, 10, 15)
9. **Validation** (proposed): the client checks only what it needs to stay consistent (ids, depth, list limit via the shared rules); the server validates. `NAVIGATION_MENU_VALIDATION_ERROR` issues map by `nodeId` (or the `nodes.<id>` path prefix) to the node: the row gets the Tag "Fix errors" (`destructive-light`, placeholder), the first such node is selected, and the issue path's tail picks the field (`title` → Title, `data.<x>` → the type form's `errors[x]`, `extensions.<fieldId>` → that custom field, anything else → an `Alert` at the top of the node form). Issues without a node show an `Alert` above the tree with their messages. Editing a node clears its issues. (Tasks 11, 15, 16, 17)
10. **Tree view and moves** (brief screen 2, `Main` artboard): `Tree` with `sort={false}`, `autoExpandOnDragOver={false}`, `insertDroppableFirst={false}`, `canDrag` (hand-made rows only; read-only editor → none), `canDrop` = `canMoveTo` (not onto itself or a descendant, not into a generated row, tombstone, unknown or expanding node, hand-made depth after the move ≤ `MAX_NODE_DEPTH`, counting the moved subtree's height; generated children and in-line nodes do not count, brief "Confirmed backend behaviour"), `placeholderRender` as the navigator's drop line. Keyboard (brief: "↑↓ move focus, ←→ collapse/expand, Alt+↑↓ reorder, Tab/Shift+Tab nest"): `useHotkeys` while focus is inside the tree panel, acting on the selected row (the selection is the focus: admin-ui `Tree` has no keyboard support and no row focus); the node actions menu offers "Move up", "Move down", "Indent", "Outdent" for the same moves by mouse. Moving a node of a copy that has `sourceNodeId` asks first (`States` "Moving a node in a copy": title "Move a node from <source language label>?", description "<title> came from the <source language label> original. The next sync puts it back where <source language label> has it. Nodes you added in this copy keep their place.", Checkbox "Don't ask again in this menu", actions "Cancel" / "Move anyway"); "don't ask again" is kept in `localStorage` under `navigationMenus.moveInCopy.<menuId>`. (Tasks 2, 10, 16, 18)
11. **Revisions** (spec 5.12, `Main` toolbar "Revisions"): a `Drawer` "Revisions" lists `listMenuRevisions` (version, status Tag, "<savedBy> · <relative savedOn>"), each with a row menu: "Open" (route `revision=<id>`; the editor opens it read-only with an info `Alert` "You're viewing revision <version>. Open the latest revision to edit." and the action "Open latest", placeholders), "Publish" (not on the published revision; on an older one this is a rollback), "Unpublish" (only on the published revision; needs `canUnpublish`), "Delete" (destructive; not on the published revision or the only revision; `deleteMenuRevision`; confirm "Delete revision <version>?" / "This can't be undone." / "Delete revision", placeholders). Publish / unpublish / delete use the token of the latest revision and the stale handling of Decision 7. (Tasks 13, 19)
12. **Copy mode switch** (brief "Copies and sync", `States` section 9): unpublishing or rolling back a copy whose `record.syncMode` is `publish` or `publishWhenTranslated` confirms first: title "Unpublish <language label>?" (rollback: "Publish revision <version> of <language label>?", placeholder), body "The menu is removed from the <language label> website. This copy uses <mode label>, so it switches to Draft mode: changes from <source language label> will arrive as a draft and wait for you." (rollback: "Rolling back stops automatic publishing: this copy switches to Draft mode and changes from <source language label> arrive as a draft.", placeholder), actions "Cancel" / primary "Unpublish and switch to Draft" (rollback "Publish and switch to Draft", placeholder). A write result with `syncModeChanged: "draft"` shows the toast "Sync mode is now Draft" with "<action> stopped automatic publishing for <language>." (action: "Unpublishing" or "Rolling back to revision <version>"); its "Change mode" action lands in 7e with the copies drawer. Mode labels: `publish` "Publish (with original)", `publishWhenTranslated` "Publish when translated" (brief "Domain recap"). (Tasks 12, 13)
13. **Unsaved-edit list** (`States` section 8 items): computed by `describeUnsavedEdits(loaded, working, titleOf)` per node id: added ("Added", item text "<title>"), removed ("Removed"), title changed ("Title: <new title>"), moved ("Moved after <previous sibling title>" or "Moved to the top of <parent title>" / "of the menu"), data changed ("<type label> changed", e.g. `external` "URL: <url>"), visibility ("Hidden" / "Shown"), open-in ("Opens in a new tab" / "Opens in the same tab"), custom fields ("<field label> changed"); plus the menu title ("Menu title: <title>"). One item per node, details joined with "; ". Text placeholders beyond the artboard's three examples go to the designer. (Task 3)
14. **Build status** (`States` section 7, correction 2): `getMenuBuildStatus` on load, after save / publish / rebuild / stop, and every 5 s while `building` (stops on unmount, in a read-only revision view too). Toolbar variants: building → `Loader` + "Building…" and "Stop" (ghost); `slugConflict` → Tag "Identifier in use" (`destructive-light`); this menu's language failed or any group language failed → Tag "<failed language labels> failed · <live> of <total> live" (`destructive-light`) + `Link` "Details" + "Rebuild" (tertiary); stopped by the user in this session → Tag "Stopped · live menu not updated" (`neutral-muted`) + "Rebuild"; built → Tag "Live · built <relative builtAt>" (`success-light`) + "Rebuild" (ghost); never built → Tag "Not built" (`neutral-muted`) + "Rebuild". The artboard's "3 of 5 languages" progress has no API data (the status has only `building`): shown without the count (designer question). "Details" opens a `Dialog` "Build details" (placeholder) with "Details: status per language": per language label a line "Live · built <relative>" + Tag "Live" (`success-light`) or "Failed: <message> The previous version stays live." + Tag "Failed" (`destructive-light`) or "Not built" + Tag "Not built" (`neutral-muted`), then "Rebuild runs the whole menu: it retries <failed labels> and rebuilds the live languages." and the action "Rebuild menu". Rebuild and Stop need `canEdit("menu")`. The menu list row menu gets "Rebuild" (designer answer 1 position: after Open, before Delete with its separator; `rebuildMenu`; toast "Rebuild started.", placeholder). (Tasks 6, 12, 18, 20)
15. **Generated rows** (brief screen 2, `Main` artboard, spec 5.12): with `canEdit("menu")` the editor calls `previewListNodes({ menuId, nodes })` once with every list node (`expands` type) of the working tree (≤ `MAX_LIST_NODES`, one call), on load and after each save; not on every edit. Generated rows sit under their list node (placement `children`) or after it at its level (`inline`; the list node row then shows the Tag "List · in line", `neutral-muted`). Generated rows are not draggable, have no actions, show muted text and the Tag "Generated" (`neutral-ghost-muted`); the first 5 show, then a row with the link "Show all (<totalCount ?? count>)" that shows all returned rows. A preview `queryError` shows the Tag "Query invalid: <reason> <field>" on the list node (reason text: `fieldRemoved` "field <field> removed", `fieldTypeChanged` "field <field> changed type", `operatorNotAllowed` "operator not allowed on <field>"; brief 2c "Query invalid: field Region removed"). Without `canEdit` no generated rows (roadmap 7a). The "Hide generated nodes" toggle hides them. Header description "<hand-made count> nodes · <generated count> generated" (without generated: "<n> nodes"). (Tasks 14, 16)
16. **Flags and issues on rows** (brief 6 row markers, read-only in 7b): from the node — `needsTranslation` "Needs translation" (`warning-light`), `missingTranslation` "Missing translation" (`accent-light`), `movedBySync` "Moved by sync" (`neutral-muted`); from `getMenuBuildStatus.nodeIssues[nodeId]` (only for the latest revision) — `notLive` "Broken", `urlNotBuilt` "URL not built", `generatedUrlNotBuilt` "<count> URLs not built" (placeholder), `queryInvalid` per Decision 15 (`destructive-light` each), `unknownType` is covered by Decision 8. Row title: the node title, or the type label in muted text when empty (placeholder until 7c's inherited title). A hidden node (`hidden: true`) shows the Tag "Hidden" (`neutral-muted`, placeholder). A collapsed node with children shows the Tag "<n>" (`neutral-muted`, all descendants, as the artboard's "24"). (Tasks 14, 16)
17. **Read-only states** (proposed): no `canEdit("menu")`, an older revision (Decision 11), a duplicating group (`group.duplicating`: info `Alert` "This menu is being duplicated. You can edit it when duplication finishes.", placeholder) → no drag, no node actions, no "Add node", disabled form fields, no Save; Publish still follows its own rule except in the revision view and while duplicating. (Tasks 9, 15, 16, 17)
18. **Language switcher** (`Main` toolbar): a ghost `Select` with the original and its copies from `getMenuCopies(rootMenuId)` (root: its own id; copy: `record.source`), option text "<language label> · original" / "<language label> · copy" (language-less original: "Any language · original"); picking another opens its editor route (the leave guard applies). Language labels from the optional `ListLanguagesUseCase` (as 7a's `MenuSummaryDataSource`), the code when unknown. A menu without copies shows the switcher only when it has a language, with the single option. (Tasks 7, 17)
19. **Node actions and deletion** (`Main` row actions "Add child node", "Node actions"): the row (selected or hovered) and the form header show "Add child" and the menu "Node actions": "Add child", "Move up", "Move down", "Indent", "Outdent", separator, "Delete" (destructive). Delete of a node with children confirms: "Delete <title>?" / "It has <n> nodes under it. They are deleted too." / "Delete" (placeholders); without children it deletes at once. "Add child" is disabled on nodes that cannot have children, with the reason ("List nodes get their children from their list.", "Unknown types can't be edited.", "The menu is <MAX_NODE_DEPTH> levels deep here."; placeholders). (Tasks 10, 16)
20. **"Add node" dialog** (`ChooseType` artboard, correction 1): `Dialog` (size large, no footer) "Add node", description "Child of <path joined by ' › '>" or "Top level" (placeholder; the artboard's "change position" link is left out, designer question), a search input "Search <n> types", types grouped under `Separator`s by the server `group` ("Basic" first, then the others in their `listNodeTypes` order, ungrouped types under "Other apps"), each item: icon, label, description (registration `description`, else none); clicking adds the node and selects it. List types (`expands`) are disabled when the working tree has `MAX_LIST_NODES` list nodes, with the description "Unavailable: this menu has <n> of 20 list nodes. Remove one to add another." and the info icon "Turned off". "Add node" in the panel header adds at the end of the top level; "Add child" inside the target as its last child. (Tasks 10, 18)
21. **Seed and deployed check** (as 7a Decision 12): the deployed seed gains an editor menu (nested groups 4 levels deep, external links, a hidden node, a copy with a synced node) so the browser check reaches the editor states; unseedable ones (failed build, unknown type, validation issue from another editor) are covered by tests. (Task 21)

## Global Constraints

- 7a Global Constraints apply unchanged (`docs/.bruno/plans/2026-12-05-navigation-menus-7a-admin-foundation-and-menu-list.md`, "Global Constraints"), in particular: one abstraction / implementation / feature per file; named interfaces and types only (no inline object types, tests included); no `Impl` / `Abstraction` suffix on exports, files or test classes, non-exported implementation classes `…Impl`; minimal barrels; `Object.hasOwn` for user-keyed maps; admin code follows `packages/webhooks/src/admin` structure; gateways through `MainGraphQLClient` throwing `NavigationMenuGatewayError`; views are `observer` components reading `presenter.vm` and calling presenter methods, presenters hold no React; visuals only from `@webiny/admin-ui` / `app-admin` components and props (no colours, spacing, layout classes, fonts or CSS); muted text only as 7a's `text-neutral-strong` exception; no italic (the artboard's italic inherited titles are 7c, and admin-ui `Text` has no style prop); sentence case; status as a word in a `Tag`; disabled actions stay focusable and explain why in a `Tooltip` (7a `DisabledWithReason`); every screen inside `AdminLayout`; desktop only, mouse and keyboard; admin imports `@webiny/app-admin` sub-paths, never the root barrel.
- `<plan base>` is `HEAD` when Task 1 starts (the ledger records it). No API change: `git diff --stat <plan base> -- packages/navigation-menus/src/api` shows only `domain/constants.ts` and `domain/generateNodeId.ts` (Task 1 re-exports). No change in `packages/app-admin`, `packages/admin-ui`, `api-core`, the bridges or `sdk`: `git diff --stat <plan base> -- packages/app-admin packages/admin-ui packages/api-core packages/navigation-menus-wb packages/navigation-menus-cms packages/sdk` is empty.
- No storage or network calls in loops: the editor load makes one call per operation (`getMenu`, `listNodeTypes`, `listNodeFields`, `getMenuCopies`, `getMenuBuildStatus`, `previewListNodes` once for all list nodes, `listLanguages` once); polling is one `getMenuBuildStatus` per 5 s while building; no per-node or per-revision request.
- Wording comes from the design, the brief, the designer answers and the Decisions above; every text marked "placeholder" is collected in Task 22's designer question list. Texts not given anywhere are placeholders too, never invented silently.
- Tests: one file at a time, by path. Node `yarn test:ddb packages/navigation-menus/src/admin/<path>.test.ts 2>&1 | tail -50`, jsdom `yarn test:ddb packages/navigation-menus/src/admin/<path>.test.tsx 2>&1 | tail -50` (docblock `// @vitest-environment jsdom`); never a `.test.ts` and a `.test.tsx` with the same base name; shared code `yarn test:ddb packages/navigation-menus/src/shared/<file>.test.ts`; API regression `yarn test:ddb packages/navigation-menus/__tests__/<file>`.
- Type gate per task that touches TypeScript: `yarn build -p @webiny/navigation-menus 2>&1 | tail -30` (covers `src`, colocated admin tests included) and, for Task 1, `yarn check:test:types -p navigation-menus --report cli` (0 errors). Before each commit: `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5`. Conventional Commits, scope `navigation-menus`.

## Review Focus

1. **Tree moves never corrupt the tree**: drop onto itself or a descendant, into a generated row, tombstone, unknown or expanding node, or past 10 hand-made levels is refused by drag, keyboard and menu alike; in-line generated nodes and generated children do not count toward depth; a move keeps every other node's order; tombstones stay at their place and are sent back (Tasks 2, 10).
2. **Save and token chain**: every write sends the latest token and adopts the returned one; two saves in a row work without a reload; a failed save keeps the edits and the old token; publish after a dirty edit saves first and publishes the saved revision id, not the stale one; a rejected save shows the right cause text and keeps the edits listed until reload (Tasks 9, 11).
3. **Validation issues land on the node and field** they belong to (title, data, extension, other), the first is selected, editing clears them, issues without a node are shown (Tasks 11, 15).
4. **Read-only is complete**: without `canEdit`, in an older revision and while duplicating, no path changes the tree or saves (drag, hotkeys, menus, dialogs, `mod+s`) (Tasks 10, 11, 16, 17).
5. **Build status** follows the API exactly: per-language failure text, "Live" only with `builtAt`, polling stops when the build ends and on unmount, Stop and Rebuild refresh the status, Publish disabled while building (Tasks 12, 17).
6. **Copy guards**: moving a node with `sourceNodeId` in a copy asks first unless "don't ask again" was set for that menu; unpublish / rollback of a publishing-mode copy asks first; `syncModeChanged` shows the toast (Tasks 10, 12, 13).
7. **Generated rows** come from one preview call, only with `canEdit`, never draggable, first 5 then "Show all (n)", in-line rows at the list node's level (Tasks 14, 16).
8. **Leave guard**: a dirty editor asks before leaving by route, language switch or tab close; a clean one does not (Task 17).
9. **Unknown and unregistered types**: unknown types are move / delete only and keep their children; server-known types without an admin registration stay editable without a data form (Tasks 8, 15).
10. **Nothing outside `packages/navigation-menus` changes** and the API changes only by the Task 1 re-exports (Global Constraints greps, Task 22).

---

### Task 1: Shared tree rules and node ids

**Files:**
- Create: `packages/navigation-menus/src/shared/menuTree.ts`, `packages/navigation-menus/src/shared/menuTree.test.ts`
- Modify: `packages/navigation-menus/src/api/domain/constants.ts` (re-export `MAX_NODE_DEPTH`, `MAX_LIST_NODES`, `MAX_TOTAL_NODES`, `NODE_ID_PATTERN` from `~/shared/menuTree.js`), `packages/navigation-menus/src/api/domain/generateNodeId.ts` (re-export), `packages/navigation-menus/src/api/features/MenuTreeValidator/MenuTreeValidator.ts:18` (use the shared `MAX_TITLE_LENGTH`)

**Interfaces:**
- Produces (`src/shared/menuTree.ts`, no imports):

```ts
export const MAX_NODE_DEPTH = 10;
export const MAX_LIST_NODES = 20;
export const MAX_TOTAL_NODES = 2000;
export const MAX_TITLE_LENGTH = 200;
export const NODE_ID_PATTERN = /^[A-Za-z0-9_-]{6,40}$/;
export const generateNodeId: () => string; // 32 lowercase hex chars from globalThis.crypto.getRandomValues(new Uint8Array(16))
```

- [ ] **Step 1: Write the failing test** `menuTree.test.ts`: `generateNodeId()` matches `/^[0-9a-f]{32}$/` and `NODE_ID_PATTERN`; 1000 calls give 1000 distinct ids; the constants equal 10, 20, 2000, 200.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/src/shared/menuTree.test.ts 2>&1 | tail -20` — FAIL (module missing).
- [ ] **Step 3: Implement** `menuTree.ts`; point the two API files and `MenuTreeValidator.ts` at it (same values, same exports).
- [ ] **Step 4: Run** the test — PASS; then `yarn test:ddb packages/navigation-menus/__tests__/tree/validator.test.ts 2>&1 | tail -20` — PASS; `yarn check:test:types -p navigation-menus --report cli` — 0 errors; `yarn build -p @webiny/navigation-menus 2>&1 | tail -30` — OK.
- [ ] **Step 5: Commit** — `refactor(navigation-menus): shared tree rules and node ids`

### Task 2: Editor tree domain

**Files:**
- Create: `packages/navigation-menus/src/admin/domain/menuTree/EditorNode.ts`, `treeQueries.ts`, `treeEdits.ts`, `canMoveTo.ts`, `toTreeNodes.ts`, `menuTree.test.ts` (all under `src/admin/domain/menuTree/`)

**Interfaces:**
- Produces:

```ts
// EditorNode.ts — the stored node shape (spec 5.6), admin side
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

// treeQueries.ts
export const findNode: (tree: EditorNode[], id: string) => EditorNode | null;
export const findPosition: (tree: EditorNode[], id: string) => NodePosition | null;
export const nodePath: (tree: EditorNode[], id: string) => EditorNode[];        // ancestors, top first, without the node
export const depthOf: (tree: EditorNode[], id: string) => number;               // top level = 1
export const subtreeHeight: (node: EditorNode) => number;                       // a leaf = 1; tombstones ignored
export const countDescendants: (node: EditorNode) => number;                    // tombstones not counted
export const countNodes: (tree: EditorNode[]) => number;                        // hand-made, tombstones not counted
export const countListNodes: (tree: EditorNode[], kinds: NodeKindResolver) => number;
export const visibleOrder: (tree: EditorNode[], expanded: ReadonlySet<string>) => string[]; // ids in display order, tombstones skipped

// treeEdits.ts — pure: return a new tree, never mutate the input
export const insertNode: (tree: EditorNode[], node: EditorNode, parentId: string | null, index?: number) => EditorNode[]; // default: last
export const removeNode: (tree: EditorNode[], id: string) => EditorNode[];
export const moveNode: (tree: EditorNode[], id: string, to: NodePosition) => EditorNode[];   // `to.index` counts siblings without the moved node
export const moveUp: (tree: EditorNode[], id: string) => EditorNode[] | null;   // skips tombstone siblings; null at the first place
export const moveDown: (tree: EditorNode[], id: string) => EditorNode[] | null;
export const indent: (tree: EditorNode[], id: string) => NodePosition | null;   // last child of the previous non-tombstone sibling
export const outdent: (tree: EditorNode[], id: string) => NodePosition | null;  // right after its parent
export const updateNode: (tree: EditorNode[], id: string, patch: Partial<Omit<EditorNode, "id" | "children">>) => EditorNode[];

// canMoveTo.ts
export type MoveRefusal = "self" | "descendant" | "notAContainer" | "tooDeep" | "readOnly";
export const canMoveTo: (tree: EditorNode[], id: string, to: NodePosition, kinds: NodeKindResolver) => MoveRefusal | null; // null = allowed
export const canHaveChildren: (node: EditorNode, kinds: NodeKindResolver) => boolean; // known, not expanding, not a tombstone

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

`NodeDto` comes from `@webiny/admin-ui` (`Tree/domains/NodeDto.ts`: `id`, `label`, `parentId`, `droppable`, `active`, `data`); top-level rows use `parentId` `"0"` (the Tree's `rootId`). Generated row ids: `gen:<listNodeId>:<key>`; the show-all row `all:<listNodeId>`; `inline` rows get the list node's parent and follow the list node; `droppable` = `canHaveChildren`.

- [ ] **Step 1: Write the failing test** `menuTree.test.ts` over a fixture of 4 levels with a tombstone at the end of the top level, an `expands` node (`testList`) and an unknown type:
  - `insertNode` at the end / at index; `removeNode` of a subtree; the input array is unchanged (`Object.is` on the old root array and deep equality with a clone);
  - `moveNode` into another parent keeps the other siblings' order; `moveUp` / `moveDown` skip a tombstone sibling and return `null` at the edges; `indent` of the first child → `null`; `outdent` of a top-level node → `null`; `outdent` places the node right after its parent;
  - `canMoveTo`: onto itself → `"self"`; into its own child → `"descendant"`; into the list node, the unknown node or the tombstone → `"notAContainer"`; a 3-level subtree into a node at depth 8 → `"tooDeep"`, at depth 7 → `null` (8 + 3 - 1 = 10);
  - `depthOf`, `subtreeHeight`, `countDescendants`, `countNodes` (tombstone not counted), `countListNodes` = 1, `nodePath`, `visibleOrder` with one collapsed parent;
  - `toTreeNodes`: top-level `parentId` `"0"`, tombstone absent, the selected node `active`, list node not `droppable`; `children` placement rows under the list node, `inline` rows after it with its parent, a show-all row when `showAllCount` is set; `showGenerated: false` → no generated rows; `filterIds` keeps only listed ids.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/src/admin/domain/menuTree/menuTree.test.ts 2>&1 | tail -50` — FAIL.
- [ ] **Step 3: Implement** the five files (recursive copies on the edited path only; `canMoveTo` computes the hand-made depth of the target position plus `subtreeHeight` of the moved node and compares with `MAX_NODE_DEPTH` from `~/shared/menuTree.js`).
- [ ] **Step 4: Run** the test — PASS; `yarn build -p @webiny/navigation-menus 2>&1 | tail -30` — OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): editor tree domain`

### Task 3: Unsaved-edit list

**Files:**
- Create: `packages/navigation-menus/src/admin/domain/menuTree/describeUnsavedEdits.ts`, `describeUnsavedEdits.test.ts`

**Interfaces:**
- Consumes: `EditorNode`, `findPosition` (Task 2).
- Produces:

```ts
export interface UnsavedEdit { nodeId: string | null; title: string; description: string; } // nodeId null = menu title
export interface UnsavedEditsInput {
    loadedTitle: string; workingTitle: string;
    loaded: EditorNode[]; working: EditorNode[];
    typeLabel: (type: string) => string;
    fieldLabel: (fieldId: string) => string;
}
export const describeUnsavedEdits: (input: UnsavedEditsInput) => UnsavedEdit[];
export const unsavedEditsAsText: (edits: UnsavedEdit[]) => string; // "<title> — <description>" per line
```

Texts per Decision 13: `title` is the node's working title (removed: loaded title; empty: the type label); description parts joined with "; " in this order: "Added" | "Removed" | "Title: <title>" | "Moved after <sibling title>" / "Moved to the top of <parent title>" / "Moved to the top of the menu" | `external` data → "URL: <url>", other types → "<type label> changed" | "Hidden" / "Shown" | "Opens in a new tab" / "Opens in the same tab" | "<field label> changed" per changed extension key. The menu title edit: `{ nodeId: null, title: "Menu title", description: "<title>" }` first. Tombstones and sync-only field changes (`changedBySync`, `movedBySync`, `needsTranslation`) are not edits. Output order: menu title, then working-tree display order, then removed nodes in loaded order.

- [ ] **Step 1: Write the failing test**: the three artboard examples give `{ title: "Partnerprogramm", description: "Title: Partnerprogramm für Agenturen" }`, `{ title: "Blog", description: "Moved after Preise" }`, `{ title: "Docs", description: "URL: https://webiny.com/de/docs" }`; an added node, a removed subtree (one item for its top node), a node both renamed and hidden ("Title: X; Hidden"), a moved first child ("Moved to the top of <parent>"), an unchanged tree → `[]`, a flag-only change → `[]`, menu title first; `unsavedEditsAsText` joins with "\n".
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/src/admin/domain/menuTree/describeUnsavedEdits.test.ts 2>&1 | tail -50` — FAIL.
- [ ] **Step 3: Implement** (index both trees by id once; a node is "moved" when its parent or its previous non-tombstone sibling id differs).
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): unsaved edit list for the rejected save`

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
  - `UpdateMenuUseCase.execute(input: UpdateMenuInput): Promise<MenuWriteResult>`; `UpdateMenuInput { menuId: string; token: MenuEditToken; title?: string; tree?: EditorNode[] }` — `updateMenu(input)`, selecting `menu {…as above} token {…} syncModeChanged`.
  - `PublishMenuUseCase.execute(revisionId: string, token: MenuEditToken): Promise<MenuWriteResult>`.
  - `UnpublishMenuUseCase.execute(menuId: string, token: MenuEditToken): Promise<MenuWriteResult>`.
  - Abstraction names `NavigationMenus/<Name>Gateway`, `NavigationMenus/<Name>UseCase`; features `NavigationMenus/<Name>`.

- [ ] **Step 1: Write the failing tests** (as `DeleteMenuGateway.test.ts`: a fake `MainGraphQLClient` in a `Container`): each gateway sends its operation with the exact variables (the token object unchanged), returns the mapped data (`savedBy: null` kept), throws `NavigationMenuGatewayError` with the API `code` and `data` on an error envelope (`NAVIGATION_MENU_STALE` with `data.cause`; `NAVIGATION_MENU_VALIDATION_ERROR` with `data.issues`), and with `TRANSPORT_ERROR_CODE` when the client throws.
- [ ] **Step 2: Run** each `yarn test:ddb packages/navigation-menus/src/admin/features/<Name>/<Name>Gateway.test.ts 2>&1 | tail -50` — FAIL.
- [ ] **Step 3: Implement** the four features.
- [ ] **Step 4: Run** the four tests — PASS; `yarn build -p @webiny/navigation-menus 2>&1 | tail -30` — OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu read and write gateways for the editor`

### Task 5: Revision gateways

**Files:** `src/admin/features/ListMenuRevisions/`, `src/admin/features/DeleteMenuRevision/` (as Task 4); `src/admin/domain/MenuRevisionItem.ts`

**Interfaces:**
- Produces: `MenuRevisionItem { id: string; version: number; status: string; savedOn: string; savedBy: MenuIdentity | null }`; `ListMenuRevisionsUseCase.execute(menuId: string): Promise<MenuRevisionItem[]>` (`listMenuRevisions`); `DeleteMenuRevisionUseCase.execute(revisionId: string): Promise<boolean>` (`deleteMenuRevision`).

- [ ] **Step 1: Write the failing tests** as Task 4 (variables, mapping, `NAVIGATION_MENU_PUBLISHED_REVISION_DELETE` code passed through, transport error).
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; build OK.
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

- [ ] **Step 1: Write the failing tests** as Task 4; `nodeIssues` JSON passed through as a record; an error envelope maps to the gateway error.
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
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
export interface ListNodePreview { nodeId: string; nodes: ListPreviewNode[]; totalCount: number | null; queryError: ListNodeQueryError | null; }
export interface MenuCopyItem { menuId: string; title: string; language: string | null; status: string; syncMode: string | null; }
export interface MenuCopiesData { rootMenuId: string; copies: MenuCopyItem[]; }
```

`ListNodeTypesUseCase.execute(): Promise<NodeTypeInfo[]>`; `ListNodeFieldsUseCase.execute(): Promise<NodeFieldsData>`; `PreviewListNodesUseCase.execute(menuId: string, nodes: EditorNode[]): Promise<ListNodePreview[]>` (input `{ menuId, nodes }`); `GetMenuCopiesUseCase.execute(menuId: string): Promise<MenuCopiesData>` (only the fields above).

- [ ] **Step 1: Write the failing tests** as Task 4; `PreviewListNodes` with an empty `nodes` array does not call the client and returns `[]`; `ListNodeFields` keeps `layout` order.
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): node type, field, preview and copies gateways`

### Task 8: Node type registry contract, core registrations and public export

**Files:**
- Modify: `src/admin/config/types.ts`, `src/admin/config/NodeType.tsx`, `src/admin/config/NavigationMenusConfig.test.tsx`
- Create: `src/admin/config/NodeDataFormProps.ts`, `src/admin/nodeTypes/CoreNodeTypes.tsx`, `src/admin/nodeTypes/ExternalNodeForm.tsx`, `src/admin/nodeTypes/ExternalNodeForm.test.tsx`, `src/exports/admin/navigation-menus.ts`
- Modify: `src/admin/NavigationMenusAdmin.tsx` (render `<CoreNodeTypes />`), `package.json` `exports` (add `"./exports/admin/navigation-menus.js"` only if the package lists explicit export paths; otherwise its `"./*"` covers it)

**Interfaces:**
- Produces:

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
// exports/admin/navigation-menus.ts
export { NavigationMenusConfig } from "~/admin/config/NavigationMenusConfig.js";
export type { NodeDataFormProps } from "~/admin/config/NodeDataFormProps.js";
export type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
```

`CoreNodeTypes` renders `<NavigationMenusConfig>` with `NodeType type="group"` (icon `@webiny/icons/folder_open.svg`, description "No link. Holds children: a column, section or subheading.", `linkless`) and `NodeType type="external"` (icon `@webiny/icons/link.svg`, description "Any URL, optionally in a new tab.", `form={ExternalNodeForm}`, `defaultData: () => ({ url: "" })`). `ExternalNodeForm`: admin-ui `Input` label "URL", required, placeholder "https://" (placeholder), value `data.url`, `onChange({ ...data, url })`, `validation` from `errors.url`, disabled when `readOnly`.

- [ ] **Step 1: Write the failing tests**: `NavigationMenusConfig.test.tsx` reads back `form`, `titleRequired`, `linkless`, `defaultData` of a registration and the core registrations (`group` linkless without form, `external` with form); `ExternalNodeForm.test.tsx` (jsdom) renders the value, calls `onChange` with the new URL and the other data keys kept, shows `errors.url`, is disabled when read-only; `__tests__/exports.test.ts` is unchanged and passes.
- [ ] **Step 2–4:** FAIL → implement → PASS (`yarn test:ddb packages/navigation-menus/src/admin/config/NavigationMenusConfig.test.tsx`, `…/nodeTypes/ExternalNodeForm.test.tsx`, `yarn test:ddb packages/navigation-menus/__tests__/exports.test.ts`); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): node type form registry and core node types`

### Task 9: Editor presenter — load and state

**Files:**
- Create: `src/admin/presentation/MenuEditor/abstractions.ts`, `MenuEditorPresenter.ts`, `feature.ts`, `index.ts`, `editorNodeKinds.ts`, `MenuEditorPresenter.load.test.ts`

**Interfaces:**
- Consumes: the use cases of Tasks 4–7, `NavigationMenuPermissions` (7a), optional `ListLanguagesUseCase` (as 7a `MenuListPresenter`), `useNavigationMenusConfig` data passed in by the view (`NodeTypeConfig[]`).
- Produces (later tasks extend the same presenter and VM; each extension in its own task):

```ts
export interface MenuEditorLoadInput { menuId: string; revision: string | null; nodeTypeConfigs: NodeTypeConfig[]; }
export interface EditorNodeType { type: string; label: string; group: string | null; expands: boolean; icon: React.ReactElement | null; description: string | null; config: NodeTypeConfig | null; }
export interface MenuEditorVm {
    loading: boolean; loadError: string | null;
    menuId: string; title: string; language: string | null; languageLabel: string;
    status: "draft" | "published" | "unpublished" | "changesPending";
    isCopy: boolean; sourceLanguageLabel: string | null; syncMode: string | null;
    readOnly: boolean; readOnlyReason: "permission" | "revision" | "duplicating" | null;
    viewingRevision: { id: string; version: number } | null;
    dirty: boolean; saving: boolean;
    tree: EditorNode[]; selectedId: string | null;
    nodeTypes: EditorNodeType[]; nodeFields: NodeFieldsData;
    languageOptions: LanguageSwitchOption[];
    canEdit: boolean; canPublish: boolean; canUnpublish: boolean; canDelete: boolean;
}
export interface LanguageSwitchOption { menuId: string; label: string; current: boolean; }
export interface IMenuEditorPresenter {
    vm: MenuEditorVm;
    load(input: MenuEditorLoadInput): Promise<void>;
    select(nodeId: string | null): void;
    setTitle(title: string): void;
    dispose(): void;
}
```

`editorNodeKinds.ts`: `createNodeKinds(nodeTypes: EditorNodeType[]): NodeKindResolver`. Load: `getMenu(menuId, revision ?? "latest")`, `listNodeTypes`, `listNodeFields`, `getMenuCopies(record.source ?? menuId)` (after `getMenu`), `listLanguages` once — the independent ones with `Promise.all`; build status and previews are started by Tasks 12 and 14. `status`: `changesPending` when published and the latest revision is not the published one; `unpublished`; `published`; else `draft`. `readOnly` per Decision 17 (a `revision` that is not the token's `latestRevisionId` is a revision view). `dirty` = working title or tree differs from loaded (structural compare, `JSON.stringify` of both trees is enough). The first top-level node is selected after load.

- [ ] **Step 1: Write the failing test** (`MenuEditorPresenter.load.test.ts`, node, fakes for every use case): load fills the VM (title, language label from the languages fake, `isCopy` and `sourceLanguageLabel` for a copy, status for each of the four cases, node types merged with configs (label from the server, icon / description / form from config; a server type without config has `config: null`), language options "English (US) · original" / "Deutsch (de-DE) · copy" with `current`); read-only for no `canEdit`, for a revision id other than the latest, for `group.duplicating`; `setTitle` makes `dirty` true and back to false when restored; `select` sets `selectedId`; a `getMenu` gateway error sets `loadError` to its message and `loading` false; the use cases are each called once.
- [ ] **Step 2–4:** FAIL → implement → PASS (`yarn test:ddb packages/navigation-menus/src/admin/presentation/MenuEditor/MenuEditorPresenter.load.test.ts`); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor presenter load and state`

### Task 10: Editor presenter — tree commands

**Files:**
- Modify: `src/admin/presentation/MenuEditor/MenuEditorPresenter.ts`, `abstractions.ts`
- Create: `src/admin/presentation/MenuEditor/moveInCopyPreference.ts`, `MenuEditorPresenter.tree.test.ts`

**Interfaces:**
- Produces (on `IMenuEditorPresenter`):

```ts
addNode(type: string, parentId: string | null): void;          // new node: generateNodeId(), title "", data defaultData(), extensions {}, children []; selected
deleteNode(id: string): void;                                  // with children: opens the confirm dialog (Task 18), then confirmDeleteNode()
confirmDeleteNode(): void; cancelDialog(): void;
moveNodeTo(id: string, to: NodePosition): void;                // drag and drop entry point
moveSelected(direction: "up" | "down" | "indent" | "outdent"): void;
selectSibling(direction: "previous" | "next"): void;           // keyboard ↑↓ over visibleOrder
setExpanded(id: string, expanded: boolean): void;
updateNode(id: string, patch: Partial<Omit<EditorNode, "id" | "children">>): void;
confirmMoveInCopy(dontAskAgain: boolean): void;
// vm gains:
expandedIds: string[];
dialog: EditorDialog | null;   // union, Task 11/12/13 add members
listNodeCount: number; listLimitReached: boolean;
addChildDisabledReason(id: string): string | null;
```

`EditorDialog` starts as `{ kind: "deleteNode"; nodeId: string; title: string; descendants: number } | { kind: "moveInCopy"; nodeId: string; to: NodePosition; title: string; sourceLanguageLabel: string }`. Every command is a no-op when `readOnly`, and refuses moves `canMoveTo` refuses. A move of a node with `sourceNodeId` in a copy opens `moveInCopy` unless `moveInCopyPreference.get(menuId)` is true; `confirmMoveInCopy(true)` stores it (`localStorage` key `navigationMenus.moveInCopy.<menuId>`, value `"1"`; reads tolerate a missing `localStorage`). `addNode` with a list type is refused when `listLimitReached`. Adding a child expands the parent. Disabled reasons per Decision 19. Editing a node through `updateNode` clears its validation issues (Task 11 state) and, when `title` or a translatable field changes, nothing else (the server owns the flags, spec 5.6).

- [ ] **Step 1: Write the failing test**: add at top level and as a child (selected, parent expanded, id matches `NODE_ID_PATTERN`, `external` gets `{ url: "" }`); delete a leaf at once, a parent through the dialog (`descendants` counted), `cancelDialog` keeps it; `moveNodeTo` refused into a descendant and past depth 10; `moveSelected` up / down / indent / outdent change positions as Task 2's functions do; `selectSibling` follows `visibleOrder` and skips collapsed children; read-only → every command leaves the tree unchanged; copy move asks, `confirmMoveInCopy(true)` moves and the next move does not ask (fake `localStorage`); list limit: with 20 list nodes `listLimitReached` and `addNode("testList", …)` does nothing; `addChildDisabledReason` for a list node, an unknown node, a node at depth 10.
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor tree commands`

### Task 11: Editor presenter — save, publish and rejected saves

**Files:**
- Modify: `MenuEditorPresenter.ts`, `abstractions.ts`
- Create: `src/admin/presentation/MenuEditor/staleSaveText.ts`, `mapValidationIssues.ts`, `MenuEditorPresenter.save.test.ts`

**Interfaces:**
- Produces:

```ts
save(): Promise<boolean>;            // true when saved or nothing to save
publish(): Promise<void>;            // saves first when dirty (Decision 6)
reload(): Promise<void>;             // drops edits, reloads latest
copyUnsavedEdits(): Promise<void>;   // clipboard + toast via the view callback
// vm gains:
publishDisabledReason: string | null;
nodeIssues: Record<string, NodeValidationIssues>;  // node id → issues
generalIssues: string[];
// dialog gains
{ kind: "stale"; title: "Your changes weren't saved"; description: string; edits: UnsavedEdit[] }

export interface NodeValidationIssues { title: string | null; data: Record<string, string>; extensions: Record<string, string>; other: string[]; }
export const mapValidationIssues: (issues: GatewayValidationIssue[]) => MappedValidationIssues;
export interface GatewayValidationIssue { path: string; nodeId?: string; code: string; message: string; }
export interface MappedValidationIssues { byNode: Record<string, NodeValidationIssues>; general: string[]; }
export const staleSaveDescription: (input: StaleSaveTextInput) => string;
export interface StaleSaveTextInput { cause: "sync" | "editor" | "publish"; savedBy: string | null; savedOnRelative: string | null; sourceLanguageLabel: string | null; editCount: number; }
```

Save: `updateMenu({ menuId, token, title?, tree? })` with only the changed parts (at least one; nothing changed → no call); success adopts `menu`, `token`, the saved tree becomes `loadedTree`, issues clear, a toast "Menu saved." (placeholder, through a `notify` callback the view passes in `load`), then Tasks 12 and 14 refresh build status and previews. `NAVIGATION_MENU_VALIDATION_ERROR` → `mapValidationIssues` (node id from `nodeId`, else from the `nodes.<id>` path prefix; tail `title` / `data.<key>` / `extensions.<fieldId>` / other), select the first node with issues, toast "Fix the errors before saving." (placeholder). `NAVIGATION_MENU_STALE` → stale dialog (Decision 7 texts; `editor` relative time from `savedOn`, "a moment ago" placeholder under one minute; `editCount` from `describeUnsavedEdits`). Other errors → toast with the error message; edits and token kept. Publish: `publishDisabledReason` per Decision 6 (permission, building — the building state comes from Task 12, read-only revision view); `publishMenu(token.latestRevisionId, token)` after the save; success adopts menu and token, toast "Menu published." (placeholder); stale and other errors as save. `mod+s` binding is in the view (Task 17).

- [ ] **Step 1: Write the failing test**: save sends the token and only the changed tree / title, adopts the returned token (a second save sends the new one), `dirty` false after; no change → no call; validation error maps a `title` issue, a `data.url` issue, an `extensions.description` issue, a path-only `nodes.<id>.children` issue to `other`, an issue without node to `general`, selects the first node; `updateNode` on that node clears its issues; stale `sync` / `editor` / `publish` descriptions equal the Decision 7 texts with labels filled; `reload` drops edits and closes the dialog; publish when dirty calls update then publish with the new token's `latestRevisionId`; publish refused without `canPublish` and while building (`publishDisabledReason` texts); a transport error keeps edits and the old token.
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor save, publish and rejected saves`

### Task 12: Build status presenter

**Files:**
- Create: `src/admin/presentation/MenuEditor/buildStatusState.ts`, `BuildStatusPresenter.ts`, `BuildStatusPresenter.test.ts`; modify `feature.ts`, `abstractions.ts`

**Interfaces:**
- Produces:

```ts
export type BuildStatusKind = "building" | "identifierInUse" | "failed" | "stopped" | "live" | "notBuilt";
export interface BuildLanguageLine { menuId: string; label: string; state: "live" | "failed" | "notBuilt"; builtAt: string | null; errorMessage: string | null; }
export interface BuildStatusVm {
    kind: BuildStatusKind; tagText: string; building: boolean;
    languages: BuildLanguageLine[]; failedLabels: string[]; liveCount: number; totalCount: number;
    detailsOpen: boolean; nodeIssues: Record<string, MenuNodeIssue[]>;
    canRebuild: boolean; canStop: boolean;
}
export interface IBuildStatusPresenter {
    vm: BuildStatusVm;
    start(menuId: string, languageLabel: (code: string | null) => string, canEdit: boolean): Promise<void>; // first read + polling
    refresh(): Promise<void>;
    rebuild(): Promise<void>; stop(): Promise<void>;
    openDetails(): void; closeDetails(): void;
    dispose(): void;
}
export const buildStatusState: (status: MenuBuildStatus, menuId: string, stoppedByUser: boolean) => BuildStatusKind;
```

Kind priority: `building` > `identifierInUse` > `failed` (any language error) > `stopped` (set by `stop()` in this session, cleared by `rebuild()` and by a later status with a newer `builtAt`) > `live` (this menu's `builtAt`) > `notBuilt`. `tagText` per Decision 14 ("Live · built <relative>", "fr-FR failed · 2 of 3 live", "Stopped · live menu not updated", "Identifier in use", "Not built"; building shows no Tag). Polling: while `building`, `setTimeout` 5000 ms then `refresh()`; `dispose()` clears it. `rebuild()` / `stop()` call their use case then `refresh()`. `MenuEditorPresenter` reads `building` for `publishDisabledReason` and starts / refreshes this presenter after load and after writes (wire in this task).

- [ ] **Step 1: Write the failing test** (fake timers): each kind and its `tagText`; failed languages listed by label with "<live> of <total> live"; polling calls the use case again after 5 s while building and stops when not building and after `dispose()`; `stop()` → kind `stopped` until `rebuild()`; `rebuild()` and `stop()` refresh; `canRebuild` / `canStop` false without `canEdit`.
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor build status`

### Task 13: Revisions presenter and copy mode switch

**Files:**
- Create: `src/admin/presentation/MenuEditor/RevisionsPresenter.ts`, `RevisionsPresenter.test.ts`, `modeSwitchText.ts`; modify `MenuEditorPresenter.ts` (unpublish / rollback entry points, `syncModeChanged` toast), `abstractions.ts`, `feature.ts`

**Interfaces:**
- Produces:

```ts
export interface RevisionRow { id: string; version: number; status: string; statusText: string; savedText: string; canOpen: boolean; canPublish: boolean; canUnpublish: boolean; canDelete: boolean; deleteDisabledReason: string | null; }
export interface RevisionsVm { open: boolean; loading: boolean; rows: RevisionRow[]; error: string | null; }
export interface IRevisionsPresenter {
    vm: RevisionsVm;
    show(menuId: string): Promise<void>; hide(): void;
    deleteRevision(id: string): Promise<void>;   // after the view's confirm
}
// MenuEditorPresenter gains
publishRevision(revisionId: string, version: number): Promise<void>; // rollback; mode-switch dialog first for publishing copies
unpublish(): Promise<void>;                                        // mode-switch dialog first for publishing copies
confirmModeSwitch(): Promise<void>;
// dialog gains
{ kind: "modeSwitch"; action: "unpublish" | "rollback"; title: string; body: string; confirmLabel: string; revisionId: string | null; version: number | null }
```

Row texts: `statusText` "Published" / "Draft" / "Unpublished" (`locked` drafts show "Draft"), `savedText` "<displayName> · <relative savedOn>" (no `savedBy`: "<relative>"). `canDelete` false for the published revision ("The published revision can't be deleted. Unpublish it first.") and for the only revision ("This is the only revision. Delete the menu instead."), both placeholders; deleting needs `canDelete("menu")`. A delete error shows in `error`. Mode-switch dialog texts per Decision 12 (`modeSwitchText.ts`); non-publishing copies and roots skip it. Unpublish / publish revision use the latest token, adopt the write result, and on `syncModeChanged === "draft"` call the toast callback with "Sync mode is now Draft" / "<action> stopped automatic publishing for <language>.". After any of these the revisions list reloads when open and the build status refreshes.

- [ ] **Step 1: Write the failing test**: rows and texts for published / draft / unpublished revisions; delete disabled reasons; `deleteRevision` calls the use case and reloads; root unpublish calls `unpublishMenu` without a dialog; a `publishWhenTranslated` copy opens the mode-switch dialog with the Decision 12 texts, `confirmModeSwitch` unpublishes and shows the toast when `syncModeChanged` is `"draft"`; rollback of revision 5 on a `publish` copy: dialog, then `publishMenu("<menuId>#0005", token)`; stale on unpublish opens the stale dialog.
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): revisions and copy mode switch in the editor`

### Task 14: Generated rows and row flags

**Files:**
- Create: `src/admin/presentation/MenuEditor/GeneratedRowsPresenter.ts`, `GeneratedRowsPresenter.test.ts`, `rowFlags.ts`, `rowFlags.test.ts`; modify `MenuEditorPresenter.ts` (start after load, refresh after save), `feature.ts`

**Interfaces:**
- Produces:

```ts
export interface IGeneratedRowsPresenter {
    vm: GeneratedRowsVm;
    refresh(menuId: string, tree: EditorNode[], kinds: NodeKindResolver, enabled: boolean): Promise<void>; // enabled = canEdit
    showAll(listNodeId: string): void;
    setShowGenerated(show: boolean): void;
}
export interface GeneratedRowsVm { rows: Record<string, GeneratedRows>; queryErrors: Record<string, ListNodeQueryError>; generatedCount: number; showGenerated: boolean; loading: boolean; }
export const PREVIEW_ROWS = 5;

export interface RowTag { text: string; variant: TagProps["variant"]; }   // TagProps from @webiny/admin-ui
export const rowFlags: (input: RowFlagsInput) => RowTag[];
export interface RowFlagsInput { node: EditorNode; known: boolean; expands: boolean; issues: MenuNodeIssue[]; queryError: ListNodeQueryError | null; hasValidationIssues: boolean; collapsedDescendants: number | null; }
```

`refresh` collects the list nodes (known `expands` types, not tombstones) and calls `previewListNodes` once (nothing when none or when `enabled` is false). Per list node: `placement` = `expandPlacement ?? "children"`, `rows` = the first `PREVIEW_ROWS` nodes (all after `showAll`), `showAllCount` = `totalCount ?? nodes.length` when more exist than shown, else `null`; `generatedCount` sums the shown preview nodes' counts (`totalCount ?? nodes.length` per list node). A preview error leaves the rows empty and logs nothing to the user (placeholder: no message; designer question). `rowFlags` order: validation ("Fix errors"), unknown type, build issues, query error, copy flags, "List · in line", "Hidden", collapsed count — texts and variants per Decisions 8, 9, 14, 15, 16.

- [ ] **Step 1: Write the failing tests**: one preview call for two list nodes, none without list nodes or without `canEdit`; first 5 rows and a show-all count of 12 from `totalCount`; `showAll` shows all; inline placement carried; `setShowGenerated(false)` hides; `generatedCount`; `rowFlags` for each flag, issue and query reason text ("Query invalid: field Region removed").
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): generated rows and row flags in the editor`

### Task 15: Node form presenter

**Files:**
- Create: `src/admin/presentation/MenuEditor/NodeFormPresenter.ts`, `NodeFormPresenter.test.ts`, `buildNodeFieldsForm.ts`; modify `feature.ts`, `abstractions.ts`

**Interfaces:**
- Produces:

```ts
export interface NodeFormVm {
    node: EditorNode | null; kind: "editable" | "noForm" | "unknown" | "readOnly";
    typeLabel: string; typeIcon: React.ReactElement | null; breadcrumb: string; // ancestor titles joined with " › "
    typeOptions: SelectOptionDto[];    // grouped by server group (Decision 20 order), unknown type not listed
    titleRequired: boolean; showOpenIn: boolean;
    issues: NodeValidationIssues;
    customFieldsForm: IFormModel | null; customFieldsCount: number;
}
export interface INodeFormPresenter {
    vm: NodeFormVm;
    bind(editor: IMenuEditorPresenter): void;   // follows the editor's selection
    setType(type: string): void;               // data reset to the new type's defaultData(); title kept
    setTitle(title: string): void; setData(data: Record<string, unknown>): void;
    setOpenInNewTab(on: boolean): void; setVisible(visible: boolean): void;
}
export const buildNodeFieldsForm: (fields: NodeFieldsData, values: Record<string, unknown>, readOnly: boolean) => IFormModel;
```

`buildNodeFieldsForm` maps each definition through the FormModel registry (`formModelFactory.create({ fields: registry => … })`): `text` → `registry.text()` renderer `textInput`; `longText` → `registry.text()` renderer `textarea`; `number` → `registry.number()` renderer `numberInput`; `boolean` → `registry.boolean()` renderer `switch`; `select` → `registry.text().options(options)` renderer `select`; `date` → `registry.dateTime()` renderer `dateTimeInput`; a definition `renderer` overrides the renderer name; `.label`, `.description` (as `note`), `.required("<label> is required.")` (placeholder), `minLength` / `maxLength` / `pattern` / `min` / `max` as zod `.schema(...)`; layout from `fields.layout` (`setLayout`); values from `node.extensions`; `afterChange` writes the field back through `editor.updateNode(id, { extensions: { ...extensions, [fieldId]: value } })`. Server issues for `extensions.<fieldId>` go to the form with `setErrors`. Rebuilt when the selected node changes. `kind`: unknown type → `unknown`; read-only editor → `readOnly`; a server-known type with no admin registration (`config === null`) → `noForm`; else `editable` (a registration without `form`, such as `group`, is `editable` with no data form). `showOpenIn` = not `linkless` (unknown and no config: shown). `setOpenInNewTab(true)` → `openIn: "blank"`, false → `openIn` removed; `setVisible(false)` → `hidden: true`, true → `hidden` removed.

- [ ] **Step 1: Write the failing test**: selection follows the editor; breadcrumb text; type options grouped "Basic" first then the server order; `setType` resets data to `defaultData()`; the four `kind`s; `titleRequired` from config (default true); `showOpenIn` false for `group`; open-in and visible patches as above; `buildNodeFieldsForm` creates one field per definition with the mapped renderer, layout order, required rule, values from extensions, and writes a change back to `extensions`; `extensions.description` issue appears as that field's error.
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): node form presenter with custom fields`

### Task 16: Tree panel view

**Files:**
- Create: `src/admin/presentation/MenuEditor/components/NodeTreePanel.tsx`, `NodeTreeRow.tsx`, `NodeActionsMenu.tsx`, `useTreeHotkeys.ts`, `NodeTreePanel.test.tsx`

**Interfaces:**
- Consumes: `IMenuEditorPresenter` (Tasks 9–11), `IGeneratedRowsPresenter`, `rowFlags` (Task 14), `toTreeNodes`, `canMoveTo` (Task 2), `DisabledWithReason` (7a).

Layout per the `Main` artboard: `LeftPanel` (aria-label "Menu nodes") with a header — title "Nodes", description per Decision 15, search input placeholder "Search titles, targets, URLs" (filters by title, type label and `data.url`, keeping ancestors; muted ancestors are not styled), `IconButton` "Hide generated nodes" / "Show generated nodes" (`@webiny/icons/visibility_off.svg` / `visibility.svg`), `Button` secondary "Add node" (`add` icon; disabled read-only) — then validation `general` issues as a `danger` `Alert`, then `Tree` (aria-label "<menu title> nodes") with `sort={false}`, `autoExpandOnDragOver={false}`, `insertDroppableFirst={false}`, `canDrag` = row kind `node` and not read-only, `canDrop` = `canMoveTo(...) === null` for the computed position (`dropTargetId` → parent, index from `newTree` as the navigator does), `onDrop` → `presenter.moveNodeTo` (the Tree's own state is not the source of truth: the presenter's tree re-renders it), `onNodeClick` → `select`, `onChangeOpen` → `setExpanded`, `defaultOpenNodeIds` = `vm.expandedIds`, `placeholderRender` as `app-website-builder/.../Navigator/Placeholder.tsx`. A tree without hand-made nodes shows `EmptyState` "No nodes yet" / "Add the first node to build this menu." / action "Add node" (placeholders). Row (`NodeTreeRow`): drag handle for draggable rows, type icon, title (empty → type label as muted text), `Tag`s from `rowFlags`, unknown types `Text size="sm"` "Hidden on the website with its <n> children"; generated rows muted with Tag "Generated"; the show-all row a `Link` "Show all (<n>)"; the selected row shows `IconButton` "Add child node" (`add`, xsmall) and `NodeActionsMenu` (`more_horiz`, "Node actions"; items per Decision 19, disabled items with reasons). Keyboard (`useTreeHotkeys`, `useHotkeys` with the panel `zIndex`, only when the event target is inside the panel element): `up` / `down` → `selectSibling`, `left` / `right` → collapse / expand the selected node, `alt+up` / `alt+down` → `moveSelected("up" | "down")`, `tab` / `shift+tab` → `moveSelected("indent" | "outdent")` (prevent default only when the move ran).

- [ ] **Step 1: Write the failing test** (jsdom, presenter with fakes): rows render in tree order with icons and tags; a generated row has no drag handle and the "Generated" tag; "Show all (12)" calls `showAll`; clicking a row selects it; "Add node" opens the type dialog state; the actions menu runs "Move down" and "Delete"; read-only hides "Add node" actions and drag handles; search "plc" keeps the match and its ancestors; the hide-generated toggle hides generated rows; `ArrowDown` inside the panel selects the next row, `Alt+ArrowUp` moves the selected node up, keys outside the panel do nothing; empty tree shows the empty state.
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor tree panel`

### Task 17: Editor layout, toolbar and node form view

**Files:**
- Create: `src/admin/presentation/MenuEditor/components/MenuEditorView.tsx`, `EditorToolbar.tsx`, `BuildStatusControl.tsx`, `LanguageSwitcher.tsx`, `NodeFormPanel.tsx`, `useEditorLeaveGuard.ts`, `MenuEditorView.test.tsx`

**Interfaces:**
- Consumes: all presenters; `NavigationMenusWithConfig` + `useNavigationMenusConfig` (7a config); `Routes` (7a); `useToast`.

`MenuEditorView({ menuId, revision })` wraps its content in `NavigationMenusWithConfig` and loads the presenter with the configs once they are available. Loading: `OverlayLoader`; `loadError`: `EmptyState` "This menu couldn't be loaded." with the message and an action "Back to menus" (placeholders). Layout: `HeaderBar` + `SplitView` (`namespace="navigationMenus.editor"`) with `LeftPanel` (span 5, the tree panel) and `RightPanel` (span 7, the node form). Toolbar (`HeaderBar`): start — `IconButton` "Back to menus" (`arrow_back`) to `Routes.List`, `Heading level={5}` title, status `Tag` (7a variants: Draft / Unpublished `neutral-muted`, Published `success-light`, Changes pending `warning-light`), `LanguageSwitcher` (ghost `Select`, Decision 18); end — `BuildStatusControl` (Decision 14: Tag or `Loader` + "Building…", "Stop", "Details" link, "Rebuild"), `Button` ghost "Revisions" (`history`), `Button` secondary "Save" (disabled when not dirty, read-only or saving), `Button` primary "Publish" (`DisabledWithReason` with `publishDisabledReason`). The menu title is not editable in 7b (it belongs to the 7d menu settings drawer; `setTitle` stays for 7d). Read-only `Alert`s per Decisions 11 and 17 above the split view. Node form (`NodeFormPanel`, `SimpleForm size="lg"`): `SimpleFormHeader` title = node title (or type label), icon, description = breadcrumb, Tag = type label (`neutral-muted`), children "Add child" (tertiary) + `NodeActionsMenu`; `SimpleFormContent`: per `kind` — `unknown`: the Decision 8 warning `Alert`; `noForm`: info `Alert` "This node type has no form in the admin yet." then the common fields; `editable` / `readOnly`: `Select` "Node type" (grouped options, description "Provided by <group>" when the group is not "Basic", placeholder wording from the artboard), the type's `form` component with `NodeDataFormProps`, `Input` "Title" (required per `titleRequired`, error from issues), `Switch` "Open in new tab" / "Off for links inside the site" (when `showOpenIn`), `Switch` "Visible" / "Shown on the website", then, when there are custom fields, `Separator` "Custom fields" with "<n> fields added by your developers" ("1 field added by your developers") and `FormView` of `customFieldsForm`; `other` issues as a `danger` `Alert` on top. Footer text "Node <id>" (`Text size="sm"`; the artboard's "Changed by …" has no per-node data, designer question). No node selected: `EmptyState` "Select a node to edit it." (placeholder). Hotkey `mod+s` → `save()`. `useEditorLeaveGuard` (as `app-workflows/.../components/useLeaveGuard.ts`): while `dirty`, route transitions and `beforeunload` ask "Leave without saving?" / "Your changes to this menu will be lost." / "Leave" / "Stay" (placeholders).

- [ ] **Step 1: Write the failing test** (jsdom, fake use cases): the toolbar shows the title, status Tag, language options, "Live · built …" for a built menu; Save disabled until a change and calls `updateMenu` on click and on `Ctrl+S`; Publish shows its disabled reason without `canPublish`; "Rebuild" calls `rebuildMenu`; selecting a node shows its form with breadcrumb and type Tag; editing Title marks dirty and updates the tree row; the `external` URL input shows a server `data.url` error after a validation failure; custom fields render from `listNodeFields` with the separator count; unknown type shows the warning and no fields; a revision view shows the read-only `Alert` and no Save; the leave guard is registered only while dirty.
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor layout, toolbar and node form`

### Task 18: Editor dialogs

**Files:**
- Create: `src/admin/presentation/MenuEditor/components/AddNodeDialog.tsx`, `StaleSaveDialog.tsx`, `DeleteNodeDialog.tsx`, `MoveInCopyDialog.tsx`, `ModeSwitchDialog.tsx`, `BuildDetailsDialog.tsx`, `EditorDialogs.tsx`, `EditorDialogs.test.tsx`; modify `MenuEditorPresenter.ts` (`openAddNode(parentId: string | null)`, dialog member `{ kind: "addNode"; parentId: string | null; positionText: string }`)

All are admin-ui `Dialog`s rendered from `vm.dialog` (and the build presenter's `detailsOpen`) by `EditorDialogs`, texts per Decisions 7, 10, 12, 14, 19, 20. `AddNodeDialog`: size large, no footer, description `positionText`, a search `Input` placeholder "Search <n> types" filtering by label, the types grouped under `Separator`s (labels "Basic", the server groups, "Other apps"), each as a clickable `List.Item` (icon, label, description) calling `addNode`; list types disabled at the limit with the Decision 20 description and an info icon with the tooltip "Turned off". `StaleSaveDialog`: not dismissible, the description, the edits as a `List` (title, description, Tag "Unsaved" `warning-light`), actions "Copy my edits" (`copyUnsavedEdits`) and primary "Reload menu" (`reload`). `MoveInCopyDialog`: the `Checkbox` "Don't ask again in this menu" and "Cancel" / "Move anyway". `ModeSwitchDialog`: "Cancel" / primary confirm label. `DeleteNodeDialog`: "Cancel" / destructive "Delete". `BuildDetailsDialog`: the per-language `List`, the explanation and "Rebuild menu".

- [ ] **Step 1: Write the failing test** (jsdom): each dialog renders its texts from a VM state; "Add node" search narrows the list, a click adds the node, list types disabled at 20 with the description; the stale dialog lists the edits, "Copy my edits" writes `unsavedEditsAsText` to a fake clipboard, "Reload menu" calls `reload`, Escape does not close it; "Move anyway" with the checkbox calls `confirmMoveInCopy(true)`; build details lists a failed language with its message and "Rebuild menu" calls `rebuild`.
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor dialogs`

### Task 19: Revisions drawer

**Files:**
- Create: `src/admin/presentation/MenuEditor/components/RevisionsDrawer.tsx`, `RevisionsDrawer.test.tsx`

`Drawer` "Revisions" (opened by the toolbar button): loading `Loader`; rows as `List.Item`s "Revision <version>" with the status Tag (Published `success-light`, Draft / Unpublished `neutral-muted`), description `savedText`, and a `DropdownMenu` (`more_vert`, "Revision actions"): "Open" (navigates to `Routes.Editor` with `revision`; the latest revision opens without `revision`), "Publish" (→ `publishRevision`; for the latest revision it is the normal publish), "Unpublish" (→ `unpublish`), "Delete" (destructive; confirm per Decision 11 → `deleteRevision`), each disabled with its reason when not allowed. `error` as a `danger` `Alert`.

- [ ] **Step 1: Write the failing test** (jsdom): rows with tags and saved text; the published row offers "Unpublish" and a disabled "Delete" with its reason; "Open" on an older row navigates with `revision`; "Delete" confirms then calls the use case; an error shows the `Alert`.
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu revisions drawer`

### Task 20: Routes, registrations and the list "Rebuild" item

**Files:**
- Modify: `src/admin/routes.ts` (`Editor` params gain `revision: zod.string().optional()`), `src/admin/NavigationMenusRoutes.tsx` (the Editor route renders `MenuEditorView` with `menuId` and `revision` inside the existing `AdminLayout` and breadcrumb; the placeholder stays only for Settings), `src/admin/NavigationMenusAdmin.tsx` (register the Task 4–7 features and the editor presenters' features), `src/admin/presentation/MenuList/components/MenuRowActions.tsx`, `src/admin/presentation/MenuList/MenuListPresenter.ts` (`rebuild(menuId)`), `src/admin/routes.test.ts`, `src/admin/presentation/MenuList/components/MenuListView.test.tsx`, `src/admin/presentation/MenuList/MenuListPresenter.test.ts`

Row menu order (designer answer 1): Open; Rebuild (`refresh` icon; disabled without `canEdit("menu")` with "You are not allowed to rebuild menus." and for a duplicating row); separator; Delete. `rebuild` calls `RebuildMenuUseCase` and reports "Rebuild started." or the error message through the list's toast; the list refreshes after it (build state).

- [ ] **Step 1: Write the failing tests**: `routes.test.ts` accepts `revision`; the list view's row menu shows Open, Rebuild, Delete in that order and "Rebuild" calls the use case; the presenter refreshes after a rebuild; disabled reason without `canEdit`.
- [ ] **Step 2–4:** FAIL → implement → PASS (each test file by path); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor route and list rebuild action`

### Task 21: Deployed seed and browser check

**Files:**
- Modify: `packages/navigation-menus/__tests__/deployed/seedMenuListStates.ts`, `packages/navigation-menus/__tests__/deployed/README.md`

The seed adds `<prefix> Editor tree` (published, `en`): "Products & services" › "Automation" › "Featured" › "PLC Series 1500" (external `/products/plc-1500`), a hidden external node, a group with 3 children (collapsed count), and an `en` → `de` copy of it (a synced node with `sourceNodeId` for the move confirmation). Node ids follow `NODE_ID_PATTERN` (6–40 characters). README: the editor states it reaches; unseedable ones (failed build, unknown type, stale save by another editor: open the editor in two tabs and save in both — a manual step the README describes).

- [ ] **Step 1:** Extend the seed; run it against dev (`WEBINY_API_URL`, `WEBINY_API_KEY` from the user; never committed).
- [ ] **Step 2:** `yarn format:fix > /dev/null 2>&1`, `yarn lint:fix 2>&1 | tail -5`, `yarn build 2>&1 | tail -30`, `yarn webiny deploy api --env dev`, `yarn webiny deploy admin --env dev` (navigation menus exception).
- [ ] **Step 3:** Browser check (agent-browser, admin login from the user), screenshots looked at by the controller: open the seeded menu from the list; toolbar (title, status, language switcher with the copy, build Tag, Rebuild, Revisions, Save, Publish); tree (4 levels, expand / collapse, collapsed count, hidden tag); select a node, edit its title (row updates, Save enables), Save, reload shows it; add a group and an external link through "Add node"; drag a node into another group and reorder; keyboard ↑↓, Alt+↑↓, Tab / Shift+Tab; delete a node with children (confirm); external link with `javascript:alert(1)` → Save shows the URL error on the field; Publish (status Published, build "Building…" then "Live · built …"); Revisions drawer: open an older revision (read-only), publish it (rollback), delete a draft revision; the copy: move the synced node (confirm, "Don't ask again"), unpublish (mode-switch dialog if the copy is in a publishing mode, toast); stale save: two tabs, save in both, the second shows "Your changes weren't saved" with the edit list, "Reload menu"; the list row menu "Rebuild". Compare with the rendered `Main`, `ChooseType` and `States` artboards; record deviations as designer questions or fixes.
- [ ] **Step 4: Commit** — `test(navigation-menus): deployed seed for the menu editor`; fixes with their task's message style.

### Task 22: Roadmap, spec and designer questions

**Files:**
- Modify: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` (Status line for 7b; "Notes from plan 7b into 7c–7e": the `NodeType` contract of Decision 4 for the bridges, `NodeDataFormProps`, the generated-rows refresh points, what 7e must add to the copy editor, the revision view), `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` 5.12 (one line: older revisions open read-only; no branch-from-revision operation)

- [ ] **Step 1:** Write the notes and the designer question list: every "placeholder" text of this plan (Decisions 6, 8, 9, 11, 12, 14, 16, 17, 19, 20 and Tasks 8, 11, 13, 14, 16, 17), the build progress count, the "change position" link, the per-node "Changed by" footer, the empty tree state, the preview error state, the Publish-saves-first ruling, the no-time `sync` cause.
- [ ] **Step 2:** Check the Global Constraints greps (`git diff --stat <plan base> -- packages/navigation-menus/src/api` only Task 1 files; the other packages empty).
- [ ] **Step 3: Commit** — `docs: navigation menus roadmap and spec after plan 7b`
