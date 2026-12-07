# Navigation Menus 7c — List Node Forms and Bridge Admins Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The five app node types get admin forms: `wbPage` and `wbPageList` from `@webiny/navigation-menus-wb`, `cmsEntry`, `cmsModel` and `cmsEntryList` from `@webiny/navigation-menus-cms`. Each bridge registers them from its own admin extension. List nodes get a placement control ("As children" / "In line"), a condition builder, order and limit fields, a live preview beside the form ("12 of 17 matching") and the invalid-query states. Link types get the inherited title ("Uses page title"). The package gets its public admin export.

**Architecture:** Shared pieces live in the core admin (`packages/navigation-menus/src/admin`): the widened form contract, the placement and inherited-title controls in the node form, a `describeNodeType` feature, a folder-options feature, the condition builder (pure where ⇄ conditions mapping plus a view), the list preview sub-presenter and widget, and the invalid-query presentation. Bridges add `src/admin/` with an `Admin.Extension`, their registrations, their record pickers (own gateways through `MainGraphQLClient`; the CMS entry search through `CmsGraphQLClient`) and their data forms, which compose the core pieces. Before 7c adds to it, `MenuEditorPresenter` sheds the quiet reload and the revision writes into collaborators (roadmap "Code size").

**Tech Stack:** TypeScript (ESM, `.js` suffixes), `@webiny/feature/admin`, `@webiny/app` (`MainGraphQLClient`), `@webiny/app-headless-cms` (`CmsGraphQLClient`, CMS bridge only), `@webiny/app-admin`, `@webiny/admin-ui` (`Select`, `RadioGroup`, `SegmentedControl`, `Input`, `Textarea`, `AutoComplete`, `MultiSelect`, `DatePicker`, `Widget`, `List`, `Alert`, `Tag`, `ProgressBar` if present, else `Text`), mobx / mobx-react-lite, vitest + @testing-library/react (jsdom).

**Spec:** `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` 5.5 (placement, titles, describe, validate, query flags), 5.7 (the five app types, their data, operators, folders, sort, limit), 5.12 (list preview, condition builder plus raw mode). Roadmap: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` ("Notes from plan 7b into 7c–7e", "Notes from plan 7a into 7b–7e", "Notes from plan 4/5"). Brief: `docs/.bruno/specs/2026-12-03-navigation-menus-ui-implementation-brief.md` (2c "List node form", "Confirmed backend behaviour" Limits and Queries). Design: canvas artboards `NodeList` (CMS entry list), `PageList` and `PageListStates` (page list and its invalid states), `Main` (entry form, inherited title); extracted to `/private/tmp/claude-501/s/009503955829/scratchpad/7c-artboards.md` and `7b-artboards.md` (re-extract from the canvas when the scratchpad is gone). Research notes with file:line facts: `7c-api-facts.md`, `7c-admin-facts.md` in the same folder.

Scope boundaries: **7d** URL override block on nodes (`overrides`, "Overridden on this node", "Use inherited"), menu settings drawer, settings page, code-changed banner, CMS "configure a URL template" prompt. **7e** copies drawer and copy editor tools. Not in 7c: reference and multi-value CMS filters (spec 5.7, later work), a `notLive` preview flag (Decision 9), keeping `modelId` on a `cmsModel` ⇄ `cmsEntryList` type change (Decision 14).

## Decisions

1. **API: none added** (proposed). Every operation exists: `describeNodeType(type, input)`, `previewListNodes(input: { menuId, language, nodes })` (with `issues`), `listNodeTypes`, `websiteBuilder.listPages`, `aco.listFolders`, CMS manage `searchContentEntries` / `getLatestContentEntries`. `git diff --stat <plan base> -- packages/navigation-menus/src/api packages/navigation-menus-wb/src/api packages/navigation-menus-cms/src/api` is empty at the end.
2. **Presenter split first** (roadmap "Code size", proposed): `MenuEditorPresenter.ts` (1,453 lines) moves the quiet reload into `QuietReload` and the revision writes (`publishRevision`, `unpublish`, `confirmModeSwitch`, `deleteRevision`, `writeRevision`) into `RevisionWrites`, plain classes in `presentation/MenuEditor/` that take an `EditorHost`-style interface; public presenter methods keep their names and signatures and delegate. No behaviour change; the existing presenter tests pass unchanged. Target: under 1,150 lines. (Task 1)
3. **Form contract widened** (contract change, proposed). `NodeDataFormProps` gains `menu: NodeFormMenu` (`{ menuId: string; language: string | null }`, the edited menu) and `onTargetTitle: (title: string | null) => void` (the picked target's title, for the inherited-title placeholder; not stored). `NodeTypeConfig` gains `placementLabel?: string` (the placement control's label, "Show pages" / "Show entries"; only for `expands` types), `titleDescription?: (node: EditorNode) => string | undefined` (Title field description), `titleFallbackTag?: string` ("Uses page title" / "Uses entry title" / "Uses model name"; link types), `itemNoun?: string` ("pages" / "entries"; list types, Decision 10). Existing props unchanged. (Task 3)
4. **Placement** (spec 5.5, `NodeList` / `PageList`): the node form shows a `RadioGroup` (inline) for every `expands` type, label `config.placementLabel ?? "Show items"` (placeholder), options "As children" / "Under this node, which is a link or label itself." and "In line" / "In place of this node, next to its siblings." (the artboards differ per type; one core wording, designer question). It writes `expandPlacement` through a new `NodeFormPresenter.setExpandPlacement(placement)` (`"children"` is stored as absent, so a new node and a reset node compare equal). Field order for `expands` types: Node type, Title, the placement control, then the data form (the artboards put Model beside Node type and Title before placement; one data form per type cannot split around core fields, so Model moves below placement: designer note). Other types keep the 7b order. The read-only kinds disable it. (Task 3)
5. **Inherited title** (`Main` row 4): for a registration with `titleFallbackTag`, the Title label gets the Tag (`neutral-muted`) while the title is empty, the Title placeholder is the last `onTargetTitle` value of the selected node, and the description is "Empty, so it shows the <noun>'s title. Type to use a different one in this menu." with `<noun>` from the tag ("page" / "entry"; model: "Empty, so it shows the model's name. …"; placeholders). The value is kept per node id in `NodeFormPresenter` (not persisted, cleared on a type change). For `expands` types, `titleDescription` gives "Shown only when pages appear as children." / "Shown only when entries appear as children." (artboards). (Task 3)
6. **`describeNodeType` in the admin** (proposed): core feature `DescribeNodeType` (use case + gateway, `data: JSON` returned as `unknown`, errors as `NavigationMenuGatewayError` with the API `code`), cached per `type` + JSON input for the editor's lifetime (one call per model, not per render). Public (Decision 13), so custom node types can use it. (Task 2)
7. **Folders** (spec 5.7 "exact folder, no subfolders", artboards): core feature `ListFolderOptions(type)` calls `aco.listFolders(where: { type }, limit: 10000)` once per `type` (`"wb:page"`, `"cms:<modelId>"`) and returns `{ id, label }[]` with `label` the path of titles joined by " / " ("Products / Controllers"), sorted by label; no app-aco dependency. A failed read gives an empty list and the error text under the field. (Task 2)
8. **Condition builder** (spec 5.12, brief 2c, `NodeList` rows): a core component `ConditionBuilder` plus pure `domain/listQuery/` functions.
   - Model: `QueryCondition { fieldId: string; operator: string; value: ConditionValue }`, `ConditionMatch = "all" | "any"`, driven by `QueryField { id, label, valueType: "text"|"number"|"boolean"|"date"|"choice", operators: string[], options?: { label, value }[] }` (the `describe` field shape).
   - `conditionsToWhere(match, conditions, extra?)`: no conditions → `undefined`; one condition and no `extra` → `{ <key>: value }`; otherwise `{ AND: [...] }` (`all`) or `{ OR: [...] }` (`any`), one object per condition; `extra` (the page list folder, Decision 11) joins as one more `AND` entry and turns an `any` list into `{ AND: [extra, { OR: [...] }] }`. Key: `eq` → `<fieldId>`, else `<fieldId>_<operator>`.
   - `whereToConditions(where, fields)`: the inverse for exactly these shapes; anything else (deeper nesting, mixed keys in one object, unknown fields, unknown operators) returns `{ representable: false }`. A non-representable `where` keeps the stored value untouched: the CMS form switches to Raw with the note "This filter is too complex for conditions. Edit it as raw JSON." and the page list form shows that note with the raw JSON read-only (placeholders; the page list has no Raw mode in the design).
   - Operator parsing uses the field's operator list, longest suffix first (`not_startsWith` before `startsWith`).
   - Rows: Field `Select` (fields with operators only), Operator `Select` (the field's operators), Value by type and operator, remove `IconButton` "Remove condition"; "Add condition" (ghost, small, add icon) plus the note "Only fields the API can filter by are listed." (CMS). A new row starts with the first field and its first operator and an empty value; changing the field resets operator and value.
   - Operator labels (placeholders except "is", "is not", "is any of", "starts with", "contains", "after", "before" from the artboards): `eq` "is", `not` "is not", `in` "is any of", `not_in` "is none of", `contains` "contains", `not_contains` "does not contain", `startsWith` "starts with", `not_startsWith` "does not start with"; number `lt` "less than", `lte` "at most", `gt` "more than", `gte` "at least", `between` "between", `not_between` "not between"; date `lt` "before", `lte` "on or before", `gt` "after", `gte` "on or after", `eq` "on", `not` "not on".
   - Values: text → `Input`; number → `Input type="number"` (empty → condition incomplete); boolean → `Select` "Yes" / "No"; choice → `Select` of `options`; `in` / `not_in` → `MultiSelect` for choice, comma-free `MultiAutoComplete` with free entry for text and number; `between` / `not_between` → two number inputs; date range operators → `DatePicker` date-only (`YYYY-MM-DD`); date `eq` / `not` → `DatePicker` with time, sent as full ISO datetime (spec 5.7); `folderId` → `Select` from `ListFolderOptions` with the note "This folder only. Entries in its subfolders are not included." An incomplete condition (empty value) stays in the rows but is left out of `where` and shows "Add a value or remove this condition." (artboard text for dates: "Add a date or remove this condition.").
   - Errors: a server error key `where.<key>`, `where.AND.<i>.<key>` or `where.OR.<i>.<key>` lands on row `i` (or the only row) under its Value; `where`, `where.AND.<i>` and other `where.*` keys land as the block error under the rows.
   (Task 4)
9. **List preview** (spec 5.12, `NodeList` Preview widget): sub-presenter `ListPreviewPresenter` (exposed as `MenuEditorPresenter.listPreview`) for the selected node when its type `expands`, with `canEdit("menu")` only (the API needs it): one `previewListNodes({ menuId, nodes: [node without children] })` 600 ms after the node's `data` or `expandPlacement` last changed, on selection, and on "Refresh preview"; a newer request drops older answers. Widget (`Widget`, title "Preview", description "<shown> of <totalCount> matching · read only", or "<n> matching · read only" when `totalCount` is null; icon "show"; action `IconButton` "Refresh preview"): rows `title` + URL (or "URL could not be built" Tag `destructive-light` and, for `noUrl`, the description "No URL" / `unsafeUrl` "Unsafe URL", placeholders), first 5, then the link "Show all (n)" which shows all returned rows. States (placeholders, designer question: no artboard): loading `Loader`; no rows "Nothing matches yet."; per-node `issues` → `Alert` (warning) "Fix the marked fields to see a preview." plus the issue messages; `queryError` → its message; request failure → "The preview could not load." with Refresh. Not a `notLive` flag (spec: a non-eligible model already returns a `data.modelId` issue in preview). The gateway adds `issues { path code message }` and `path` to its selection; `ListNodePreview` gains them; the tree's `GeneratedRowsPresenter` ignores them. Layout: for `expands` types `NodeFormPanel` renders the form and the widget side by side (`flex-wrap`, form `3 1 520px`, widget `2 1 300px`, artboard). (Task 5)
10. **Invalid query states** (`PageList`, `PageListStates`; spec 5.5 query flags): when the latest build's `nodeIssues[nodeId]` has `queryInvalid` (or the tree's preview has a `queryError`) and the node's `data` is unchanged since load: the form header gets the Tag "Query invalid" (`destructive-light`; the artboard's "Rule invalid" for pages vs "Query invalid" for CMS is a designer question, one core word), the form top gets `Alert` danger "This rule is no longer valid" with the placement text (children: "The last build skipped it, so the live menu shows none of its items. The whole node is hidden on the website until you fix the field marked below."; inline: "The last build skipped it, so its items are missing from the live menu. The nodes around it are not affected. Fix the field marked below."; "pages" / "entries" from the type, `titleDescription`-style registration prop `itemNoun` — Decision 3 adds it: `itemNoun?: string`), and the area named by `field` gets its error: `where` or a field id → the conditions block "One of these conditions is no longer allowed. Check each condition." (a field id that matches one row's field marks that row instead: "<label> <operator label> is no longer allowed."), `sort` → "This order is no longer available. Pick another order.", `limit` → "Use <maxLimit> or less. The maximum changed after this rule was saved." Editing the node's `data` clears the alert and the errors (the tree tag stays until the next build, artboard note). These errors reach the form through `NodeDataFormProps.errors` with the reserved keys `where`, `sort.0`, `limit`, merged under the save issues. (Task 6)
11. **Form layouts** (artboards; one data form per type, so the design's "Node type | Model" pairing stays as 7b left it):
    - `wbPage`: "Page" `AutoComplete` (required) searching `websiteBuilder.listPages(search, limit: 10)` 300 ms after typing; option title = page title, description = "<path> · <language>" (language omitted when none); stores `entryId` and `rootEntryId = properties.sourcePage ?? entryId` (never the revision id); a picked page is read back once with `listPages(where: { entryId_in: [entryId] })` for its label, status Tag ("Published" `success-light` / "Draft" `neutral-muted`) and `onTargetTitle(title)`; a page that no longer exists shows "This page no longer exists." (placeholder). Latest revisions are listed (drafts included; a draft target is simply not live until published).
    - `wbPageList`: "Folder" `Select` ("All folders" first, then `ListFolderOptions("wb:page")`, note "Only pages directly in this folder. Pages in its subfolders are not included."), stored as the `extra` `{ folderId }` entry of Decision 8; conditions block with label "Conditions" and description "Pages matching all of these" (`all` only, no Raw); "Order" `SegmentedControl` "Newest first" / "Oldest first" (`publishedOn_DESC` / `publishedOn_ASC`, description "By first published date"); "Limit" `Input type="number"` (note "Default 10, up to 100"). Fields from `describeNodeType("wbPageList")` minus `folderId` and `publishedOn`. `defaultData` `{ sort: ["publishedOn_DESC"], limit: 10 }`.
    - `cmsModel`: "Model" `Select` (required) from `describeNodeType("cmsModel").models`; `onTargetTitle(model name)`.
    - `cmsEntry`: "Model" `Select` (required, as above; changing it clears `entryId`), "Entry" `AutoComplete` (required) through `searchContentEntries(modelIds: [modelId], query, limit: 10)` on the CMS manage endpoint; option title = entry title, description = status; stores `entryId` (the bare id, `#` part removed); a picked entry is read back with `getLatestContentEntries(entries: [{ modelId, id: entryId }])` for its label and `onTargetTitle(title)`; the artboard's reference card (thumbnail, created, source) is a designer follow-up (admin-ui has no such card).
    - `cmsEntryList`: "Model" `Select` (required; changing it resets `where` and `sort` to the defaults); then, once a model is set and described, the Filter section (`Separator` "Filter"): "Entries matching [all|any] of these conditions" (`Select` width small) and `SegmentedControl` "Filter mode" Conditions / Raw; Conditions → `ConditionBuilder` with the model's fields (`folderId` included, label "Folder", folder values from `ListFolderOptions("cms:<modelId>")`); Raw → `Textarea` "Raw filter (JSON)", rows 6, the `where` as pretty JSON, parsed on blur ("This is not valid JSON." placeholder; an empty text clears `where`), server errors shown as "<key>: <message>" lines; then `Separator` "Order and size": "Sort by" `Select` (sortable fields), "Order" `Select` ("Newest first" / "Oldest first" for date fields, "Ascending" / "Descending" otherwise, placeholders), "Limit" (as above, max from `maxLimit`). `describe` failing with `NavigationMenusCms/Model/NotFound` shows "This model can't be used in menus." under Model. `defaultData` `{ sort: ["firstPublishedOn_DESC"], limit: 10 }` (no `modelId`: the schema needs one, so a new node shows the Model error on save until picked).
    (Tasks 9–12)
12. **Registrations** (spec 5.5 / 5.7; `ChooseType` descriptions): titles follow the API (`titleRequired` false for `wbPage`, `cmsEntry`, `cmsModel`; `node => node.expandPlacement !== "inline"` for the lists); `linkless` false for all five (generated nodes inherit "Open in new tab"). Icons from `@webiny/icons` (closest available; designer icon names `file`, `dynamic`, `cms`, `object`): `wbPage` `description.svg`, `wbPageList` / `cmsEntryList` `dynamic_feed.svg`, `cmsEntry` `article.svg`, `cmsModel` `table_chart.svg` (check each exists, else `category.svg`; designer question). Descriptions: `wbPage` "Pick one page. Uses the page title unless you type one."; `cmsEntry` "Pick a model, then one entry."; `cmsModel` "Links to the model's landing page."; `wbPageList` "Pages by rule: a folder, conditions, order and limit." (placeholder); `cmsEntryList` "Entries of a model by query: conditions, order and limit." (placeholder). (Tasks 8, 11)
13. **Public admin export** (roadmap 7b note, user decision 2026-12-05): `src/exports/admin/navigation-menus.ts` exports `NavigationMenusConfig` (value), `DescribeNodeTypeUseCase` (value, the abstraction) and the types `NodeTypeConfig`, `NodeDataFormProps`, `NodeFormMenu` and `NavigationMenuNode` (the public name of `EditorNode`: the same shape the API exports under that name). `packages/webiny/package.json` gets `"./admin/navigation-menus": "./admin/navigation-menus.js"`; `packages/webiny/src` is regenerated with `yarn webiny-scripts generate-webiny-package` (never hand-written) and `yarn webiny-scripts validate-webiny-package` passes. Bridges import core internals by deep path (`@webiny/navigation-menus/admin/...`), like their API side. (Task 7)
14. **Type change**: unchanged from 7b (data reset to the new type's `defaultData()`, confirm when something is lost). `cmsModel` ⇄ `cmsEntryList` does not keep `modelId` (the API's `convertFrom` has no caller; later work).
15. **Bridge admin wiring** (precedent `packages/navigation-menus/src/NavigationMenus.tsx`, `packages/webhooks/src/Webhooks.tsx`): each bridge's root component adds `<Admin.Extension src={import.meta.dirname + "/admin/Extension.js"} />` inside its `FeatureFlag.CanUseNavigationMenus`; `src/admin/Extension.tsx` exports the bridge admin component, which renders `<RegisterFeature>`s for its own features and `<NavigationMenusConfig>` with its `NodeType`s. Dependencies added with `yarn adio` (admin-ui, app, app-admin, icons, mobx, mobx-react-lite; CMS also app-headless-cms; devDependency @testing-library/react), tsconfigs regenerated, `yarn webiny sync-dependencies`, `references.json` regenerated. (Tasks 8, 11)
16. **List node usage under the tree** (`NodeList` left panel, brief 2c): below the tree, an info `Alert` (subtle, small) "Generated nodes can't be dragged or edited. Edit their list node to change them." when the tree has a list node, and the usage line "List nodes" / "<n> of 20 in this menu" (`ProgressBar` if admin-ui has one, else `Text`; designer note). (Task 6)
17. **Seed and deployed check** (as 7b Decision 21): the deployed seed adds to the editor menu one `wbPageList` (children placement, a path condition) and, when `describeNodeType("cmsModel")` lists a model on dev, one `cmsEntryList` (inline) and one `cmsEntry` of that model; a missing model is reported and skipped. (Task 13)

## Global Constraints

- 7a and 7b Global Constraints apply unchanged (`docs/.bruno/plans/2026-12-05-navigation-menus-7a-admin-foundation-and-menu-list.md`, `docs/.bruno/plans/2026-12-05-navigation-menus-7b-menu-editor.md`): one abstraction / implementation / feature per file; named interfaces only (no inline object types, tests included); no `Impl` / `Abstraction` suffix on exports or files; minimal barrels; gateways through `MainGraphQLClient` (CMS entry search through `CmsGraphQLClient`) throwing `NavigationMenuGatewayError`; views are `observer`s reading presenter VMs; admin-ui components and props only, no custom colours or visuals (layout-only `flex` / `grid` / `gap` utility classes as in 7b).
- `<plan base>` is `HEAD` when Task 1 starts. No API change (Decision 1). Outside the three menu packages only: `packages/webiny` (`package.json` export entry and regenerated `src/admin/navigation-menus.ts`), `packages/dependency-versions/references.json`, `yarn.lock`, generated tsconfigs: `git diff --stat <plan base> -- packages ':!packages/navigation-menus' ':!packages/navigation-menus-wb' ':!packages/navigation-menus-cms'` lists nothing else.
- No storage or network calls in loops: one `describeNodeType` per type + input (cached), one `listFolders` per folder type, one search per debounced keystroke, one read-back per picked record, one `previewListNodes` per debounced change of the selected list node.
- Wording from the artboards, the brief, the spec and the Decisions; every text marked "placeholder" goes to Task 14's designer question list.
- Tests one file at a time, by path. Core admin: `yarn test:ddb packages/navigation-menus/src/admin/<path>.test.ts(x) 2>&1 | tail -50` (jsdom docblock for `.tsx`); bridges: `yarn test:ddb packages/navigation-menus-wb/src/admin/<path>.test.tsx`, same for `-cms`. Never a `.test.ts` and `.test.tsx` with one base name.
- Type gate per task: `yarn build -p @webiny/<package> 2>&1 | tail -30` for every touched package. Before each commit: `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5`; after dependency changes also `node scripts/generateTsConfigsInPackages.js`, `yarn adio`, `yarn webiny sync-dependencies`. Conventional Commits, scopes `navigation-menus`, `navigation-menus-wb`, `navigation-menus-cms`.

## Review Focus

1. **Round trip of queries**: a `where` the builder writes reads back to the same rows (all / any, one and many conditions, the page list folder entry, `in` arrays, `between` pairs, date and datetime values); a stored `where` the builder cannot show is never rewritten until the editor changes it in Raw (Task 4 tests: `conditionsToWhere` ∘ `whereToConditions` identity table; non-representable input left untouched by the form).
2. **Error keys land on the right row and field**: `where.AND.1.price_gte` on row 2, `where.price_gte` on the only row, `sort.0` on Sort / Order, `limit` on Limit, `modelId` on Model, `entryId` on Page / Entry, unknown keys in the block or the Alert (Tasks 4, 10, 12 tests).
3. **Stale answers never win**: a preview, a search or a describe answer that returns after the node, model or query changed is dropped (Tasks 5, 9, 11 tests with deferred promises).
4. **Ids are stored as the API expects**: `wbPage.entryId` is the page id and `rootEntryId` is `sourcePage ?? entryId`; `cmsEntry.entryId` never contains `#` (Tasks 9, 11 tests with revision ids `abc#0002`).
5. **Read-only is complete**: without `canEdit`, in a revision view, while saving or duplicating, every new control (placement, pickers, condition rows, Raw, order, limit, refresh) is disabled and no preview request is made without `canEdit` (Tasks 3, 5, 10, 12 tests).

---

### Task 1: Split the editor presenter

**Files:**
- Create: `src/admin/presentation/MenuEditor/QuietReload.ts`, `src/admin/presentation/MenuEditor/RevisionWrites.ts`
- Modify: `src/admin/presentation/MenuEditor/MenuEditorPresenter.ts`
- Test: existing `MenuEditorPresenter.*.test.ts` (unchanged)

**Interfaces:**
- Produces: `class QuietReload` (`constructor(host: QuietReloadHost, …use cases)`, `run(): Promise<void>`), `class RevisionWrites` (`publishRevision`, `unpublish`, `confirmModeSwitch`, `deleteRevision`, `writeRevision` with the current signatures). `QuietReloadHost` / `RevisionWritesHost` interfaces name exactly the presenter state and methods each needs. The presenter's public API does not change.

- [ ] **Step 1:** Run the six `MenuEditorPresenter.*.test.ts` files one at a time; all pass (baseline).
- [ ] **Step 2:** Move the code (Decision 2); the presenter delegates.
- [ ] **Step 3:** Run the same six files; all pass. `wc -l MenuEditorPresenter.ts` under 1,150. Build OK.
- [ ] **Step 4: Commit** — `refactor(navigation-menus): quiet reload and revision writes leave the editor presenter`

### Task 2: Describe, folder options and preview issues

**Files:**
- Create: `src/admin/features/DescribeNodeType/{abstractions.ts,DescribeNodeTypeUseCase.ts,DescribeNodeTypeGateway.ts,feature.ts,index.ts}`, `src/admin/features/ListFolderOptions/{…same five}`, tests `DescribeNodeTypeUseCase.test.ts`, `ListFolderOptionsUseCase.test.ts`, `src/admin/domain/folderPaths.ts` + `folderPaths.test.ts`
- Modify: `src/admin/features/PreviewListNodes/PreviewListNodesGateway.ts` (+ its test), `src/admin/domain/ListNodePreview.ts`, `src/admin/NavigationMenusAdmin.tsx` (register both features)

**Interfaces:**
- Produces: `DescribeNodeTypeUseCase.execute(type: string, input?: Record<string, unknown>): Promise<unknown>` (cached per `type` + `JSON.stringify(input ?? null)`; a rejected call is not cached); `ListFolderOptionsUseCase.execute(type: string): Promise<FolderOption[]>` with `FolderOption { id: string; label: string }`; `folderPaths(folders: FolderDto[]): FolderOption[]` (`FolderDto { id; title; parentId: string | null }`; a missing parent ends the path); `ListNodePreview` gains `issues: ListNodePreviewIssue[]` (`{ path; code; message }`) and each node `path: string | null`.

- [ ] **Step 1: Failing tests:** describe caches (two calls, one gateway call; different input → two calls; a failure is retried); folder paths ("Products / Controllers", sorted, orphan parent); the preview gateway maps `issues` and `path`.
- [ ] **Step 2–4:** FAIL → implement → PASS, one file at a time; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): describe node types and folder options in the admin`

### Task 3: Form contract, placement and inherited title

**Files:**
- Modify: `src/admin/config/NodeDataFormProps.ts`, `src/admin/config/types.ts`, `src/admin/config/NodeType.tsx`, `src/admin/presentation/MenuEditor/NodeForm/{abstractions.ts,NodeFormPresenter.ts}`, `src/admin/presentation/MenuEditor/components/NodeFormPanel.tsx`, tests `NodeFormPresenter.test.ts`, `NodeFormPanel.test.tsx`, `src/admin/config/NavigationMenusConfig.test.tsx`

**Interfaces:**
- Produces: `NodeDataFormProps` + `menu: NodeFormMenu`, `onTargetTitle(title: string | null): void`; `NodeFormMenu { menuId: string; language: string | null }`; `NodeTypeConfig` + `placementLabel?`, `titleDescription?(node)`, `titleFallbackTag?`, `itemNoun?` (Decision 10); `NodeFormVm` + `placement: { label: string; value: "children" | "inline" } | null`, `titleTag: string | null`, `titlePlaceholder: string`, `titleDescription: string | undefined`; `INodeFormPresenter.setExpandPlacement(value: "children" | "inline"): void`, `setTargetTitle(nodeId: string, title: string | null): void`.

- [ ] **Step 1: Failing tests:** presenter — placement shown only for `expands` types, `"children"` stored as absent, `inline` stored, read-only kinds refuse; target title kept per node, cleared on type change, title tag only while the title is empty; panel — the RadioGroup renders with the registration label and changes `expandPlacement`; the Title shows the tag, placeholder and description; the form receives `menu` and its `onTargetTitle` reaches the presenter.
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): placement and inherited title in the node form`

### Task 4: Condition builder

**Files:**
- Create: `src/admin/domain/listQuery/{QueryCondition.ts,conditionsToWhere.ts,whereToConditions.ts,parseConditionKey.ts,operatorLabels.ts,conditionErrors.ts}` with `.test.ts` each (no `.test.tsx` twin names), `src/admin/presentation/ListQuery/{ConditionBuilder.tsx,ConditionValueInput.tsx}` + `ConditionBuilder.test.tsx`

**Interfaces:**
- Produces (Decision 8): `QueryField`, `QueryCondition`, `ConditionMatch`, `ConditionValue = string | number | boolean | null | Array<string | number>`; `conditionsToWhere(match, conditions, extra?): Record<string, unknown> | undefined`; `whereToConditions(where, fields): { representable: true; match; conditions; extra: Record<string, unknown> | null } | { representable: false }` (`extra` = the one `{ folderId }` entry when `extractFolder` is set); `operatorLabel(valueType, operator): string`; `conditionErrors(errors, count): { rows: Record<number, string>; block: string | null }`; `ConditionBuilder` props `{ fields: QueryField[]; match: ConditionMatch; conditions: QueryCondition[]; onChange(conditions: QueryCondition[]): void; errors: Record<string, string>; readOnly: boolean; folderOptions?: FolderOption[]; folderNote?: string; note?: string }`.

- [ ] **Step 1: Failing tests:** round-trip table (Review Focus 1); non-representable shapes; incomplete conditions left out; key parsing longest suffix; operator labels; error mapping (Review Focus 2); component — add, change field resets operator and value, remove, value input per type and operator (incl. `in`, `between`, dates, folder), read-only disables everything.
- [ ] **Step 2–4:** FAIL → implement → PASS, one file at a time; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): condition builder for list node queries`

### Task 5: List preview

**Files:**
- Create: `src/admin/presentation/MenuEditor/ListPreview/{abstractions.ts,ListPreviewPresenter.ts,feature.ts}` + `ListPreviewPresenter.test.ts`, `src/admin/presentation/MenuEditor/components/ListPreviewWidget.tsx` + `ListPreviewWidget.test.tsx`
- Modify: `MenuEditorPresenter.ts` (owns `listPreview`, feeds selection / node changes), `components/NodeFormPanel.tsx` (side-by-side layout), `presentation/MenuEditor/feature.ts`

**Interfaces:**
- Produces: `IListPreviewPresenter` with `vm: ListPreviewVm { visible: boolean; loading: boolean; rows: ListPreviewRow[]; shown: number; total: number | null; showAll: boolean; issues: string[]; queryError: string | null; failed: boolean }`, `refresh(): void`, `toggleShowAll(): void`, `setNode(input: ListPreviewInput | null): void` (`{ menuId; node: EditorNode; canEdit: boolean }`); `ListPreviewRow { key; title; url: string | null; reason: "noUrl" | "unsafeUrl" | null }`.

- [ ] **Step 1: Failing tests (fake timers):** one request 600 ms after the last change; selection change requests at once; refresh; stale answers dropped (Review Focus 3); no request without `canEdit` or for a non-`expands` node; widget texts per state (Decision 9), first 5 rows then "Show all (n)".
- [ ] **Step 2–4:** FAIL → implement → PASS; existing `NodeFormPanel.test.tsx` and `MenuEditorPresenter.*.test.ts` still pass; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): live preview beside the list node form`

### Task 6: Invalid query states and list usage

**Files:**
- Create: `src/admin/presentation/MenuEditor/NodeForm/queryInvalidState.ts` + `queryInvalidState.test.ts`
- Modify: `NodeForm/NodeFormPresenter.ts` (vm `queryInvalid: QueryInvalidVm | null`, merged `errors`), `components/NodeFormPanel.tsx` (header Tag, top Alert), `components/NodeTreePanel.tsx` (Decision 16), tests

**Interfaces:**
- Produces: `queryInvalidState(input: { issue: MenuNodeIssue | null; placement: "children" | "inline"; itemNoun: string; fields: QueryField[]; maxLimit: number }): QueryInvalidVm | null` with `QueryInvalidVm { alertTitle: string; alertText: string; errors: Record<string, string> }` (keys `where`, `where.<rowKey>`, `sort.0`, `limit`).

- [ ] **Step 1: Failing tests:** texts per placement and field (Decision 10); a field id matching a row; cleared when the node's `data` changed since load; save issues win over these errors for the same key; the tree panel shows the info alert and "<n> of 20 in this menu" only when a list node exists (Decision 16).
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus): invalid query states and list node usage`

### Task 7: Public admin export

**Files:**
- Create: `packages/navigation-menus/src/exports/admin/navigation-menus.ts`, `packages/navigation-menus/__tests__/adminExports.test.ts`
- Modify: `packages/webiny/package.json` (exports entry); regenerated `packages/webiny/src/admin/navigation-menus.ts` (+ `exportGenerationHash`)

**Interfaces:**
- Produces: the export list of Decision 13; `NavigationMenuNode` is `export type { EditorNode as NavigationMenuNode }`.

- [ ] **Step 1: Failing test:** `Object.keys(publicAdmin).sort()` equals `["DescribeNodeTypeUseCase", "NavigationMenusConfig"]` (jsdom docblock and svg mocks if an import needs them).
- [ ] **Step 2–4:** FAIL → implement → PASS; `yarn webiny-scripts generate-webiny-package`, `npx oxfmt packages/webiny`, `yarn webiny-scripts validate-webiny-package` exits 0; build `@webiny/navigation-menus` and `webiny`.
- [ ] **Step 5: Commit** — `feat(navigation-menus): public admin export`

### Task 8: Website Builder bridge admin wiring

**Files:**
- Create: `packages/navigation-menus-wb/src/admin/{Extension.tsx,NavigationMenusWbAdmin.tsx}`, `src/admin/NavigationMenusWbAdmin.test.tsx`
- Modify: `packages/navigation-menus-wb/src/NavigationMenusWb.tsx`, `package.json` (deps, Decision 15), tsconfigs (generated), `packages/dependency-versions/references.json` (generated)

**Interfaces:**
- Produces: `NavigationMenusWbAdmin` rendering `NavigationMenusConfig.NodeType` for `wbPage` and `wbPageList` with Decision 12's props and Decision 3's `placementLabel: "Show pages"`, `titleDescription`, `titleFallbackTag: "Uses page title"`, `itemNoun: "pages"`; forms are stubs returning `null` until Tasks 9–10.

- [ ] **Step 1: Failing test:** registration read back with `useNavigationMenusConfig()` (types, titleRequired per placement, defaultData).
- [ ] **Step 2–4:** FAIL → implement → PASS; dependency chain (Global Constraints); build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus-wb): admin extension with node type registrations`

### Task 9: Website page form

**Files:**
- Create: `packages/navigation-menus-wb/src/admin/features/SearchPages/{abstractions.ts,SearchPagesUseCase.ts,SearchPagesGateway.ts,feature.ts,index.ts}`, `…/features/GetPagesByEntryIds/{…}`, `src/admin/domain/WbPageOption.ts`, `src/admin/WbPageForm.tsx` (+ a presenter if the form needs state beyond the props: `src/admin/presentation/WbPageFormPresenter.ts`), tests for each

**Interfaces:**
- Produces: `SearchPagesUseCase.execute(search: string): Promise<WbPageOption[]>`; `GetPagesByEntryIdsUseCase.execute(entryIds: string[]): Promise<WbPageOption[]>`; `WbPageOption { entryId; rootEntryId; title; path; language: string | null; published: boolean }` (`rootEntryId = properties.sourcePage ?? entryId`).

- [ ] **Step 1: Failing tests:** gateways map `listPages` (revision id `abc#0002` → `entryId` from `entryId`, never `id`); form searches after 300 ms, drops stale answers, writes `{ entryId, rootEntryId }`, reads the picked page back once and reports `onTargetTitle`, shows `errors.entryId`, the missing-page text, read-only.
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus-wb): website page form`

### Task 10: Page list form

**Files:**
- Create: `packages/navigation-menus-wb/src/admin/WbPageListForm.tsx` + `WbPageListForm.test.tsx` (and a presenter if needed)

- [ ] **Step 1: Failing tests:** fields from `describeNodeType("wbPageList")` without `folderId` / `publishedOn`; Folder select with "All folders" writes and clears the `extra` entry; conditions `all` only; Order writes `sort`; Limit writes a number and shows `errors.limit`; a non-representable `where` shows the note and is left untouched; read-only.
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus-wb): page list form`

### Task 11: CMS bridge admin wiring, model and entry forms

**Files:**
- Create: `packages/navigation-menus-cms/src/admin/{Extension.tsx,NavigationMenusCmsAdmin.tsx}`, `src/admin/features/SearchEntries/{…}`, `src/admin/features/GetEntriesByIds/{…}`, `src/admin/domain/CmsEntryOption.ts`, `src/admin/ModelSelect.tsx`, `src/admin/CmsModelForm.tsx`, `src/admin/CmsEntryForm.tsx`, tests
- Modify: `packages/navigation-menus-cms/src/NavigationMenusCms.tsx`, `package.json` (deps incl. `@webiny/app-headless-cms`), tsconfigs and `references.json` (generated)

**Interfaces:**
- Produces: `ModelSelect` props `{ value: string; onChange(modelId: string): void; error?: string; readOnly: boolean }` (models from `describeNodeType("cmsModel")`); `SearchEntriesUseCase.execute(modelId: string, query: string): Promise<CmsEntryOption[]>`; `GetEntriesByIdsUseCase.execute(modelId: string, entryIds: string[]): Promise<CmsEntryOption[]>`; `CmsEntryOption { entryId; title; published: boolean }` (`entryId` without `#`).

- [ ] **Step 1: Failing tests:** registrations (Decision 12, `placementLabel: "Show entries"`, `titleFallbackTag` "Uses entry title" / "Uses model name", `itemNoun: "entries"`); model select lists `describe` models and shows `errors.modelId`; entry form clears `entryId` on a model change, searches, stores the bare id from `abc#0002`, reads back, reports the title; read-only.
- [ ] **Step 2–4:** FAIL → implement → PASS; dependency chain; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus-cms): admin extension, model and entry forms`

### Task 12: CMS entry list form

**Files:**
- Create: `packages/navigation-menus-cms/src/admin/CmsEntryListForm.tsx` + `CmsEntryListForm.test.tsx` (and a presenter if needed)

- [ ] **Step 1: Failing tests:** model change resets `where` and `sort`; fields from `describeNodeType("cmsEntryList", { modelId })` (cached per model; the not-found code shows its text); all / any; Conditions ⇄ Raw (valid JSON written on blur, invalid JSON shows the error and keeps the old `where`, non-representable `where` opens Raw); folder condition with folder options of `cms:<modelId>`; Sort by / Order write `sort` (`<field>_ASC|_DESC`); Limit; server errors on rows and Raw; read-only.
- [ ] **Step 2–4:** FAIL → implement → PASS; build OK.
- [ ] **Step 5: Commit** — `feat(navigation-menus-cms): entry list form`

### Task 13: Deployed seed and browser check

**Files:**
- Modify: `packages/navigation-menus/__tests__/deployed/seedMenuListStates.ts` and its README (Decision 17)

- [ ] **Step 1:** Extend the seed; run it against dev (`WEBINY_API_URL`, `WEBINY_API_KEY` from the user, `--prefix seed7c`).
- [ ] **Step 2:** `yarn build`, deploy API and Admin to dev, then check in the browser at 1440 × 1040 and compare with the artboards: every form (pick a page, a model, an entry), placement, conditions incl. folder, Raw, order, limit, the preview with its count and "Show all", an invalid query (edit a seeded list to a removed field through Raw and publish), read-only revision view. Screenshots to the scratchpad; look at each one.
- [ ] **Step 3: Commit** — `test(navigation-menus): seed list nodes for the deployed check`

### Task 14: Roadmap, spec and designer questions

**Files:**
- Modify: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` (7c status, "Notes from plan 7c into 7d–7e", designer question list from every placeholder), `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` 5.12 only if a Decision changed what it says

- [ ] **Step 1:** Write the notes: the widened form contract (for custom node types), `describeNodeType` and the condition builder for 7d / custom types, what 7d needs for overrides, the designer questions (placement wording per type, "Rule" vs "Query", preview states, the reference card, icons, multi-value input, operator labels, Sort order wording for non-date fields, page picker drafts).
- [ ] **Step 2:** Global Constraints greps pass.
- [ ] **Step 3: Commit** — `docs: navigation menus roadmap records plan 7c`
