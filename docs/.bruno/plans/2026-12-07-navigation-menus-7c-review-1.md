# Navigation Menus 7c — plan review 1

Plan: `docs/.bruno/plans/2026-12-07-navigation-menus-7c-list-node-forms.md`. Reviewed against the code on `bruno/feat/headless-cms/tree-structure-field` @ `1f14984c6f` (read only, no tests or builds run).

**Verdict: not ready.** The API surface the plan names exists: `describeNodeType`, `previewListNodes` with `issues` and `path`, `websiteBuilder.listPages` (`search`, `entryId_in`, `properties`), `aco.listFolders(where: { type }, limit)`, CMS manage `searchContentEntries` / `getLatestContentEntries` (a bare entry id is accepted), `CmsGraphQLClient`, every admin-ui component and all four Decision 12 icons. Three points make the list forms wrong as written: the builder hides exactly the conditions that became invalid, the invalid-state function sits where its inputs are not available, and the builder's row state has no owner. Eleven more are likely bugs or rework, mostly in the where ⇄ conditions mapping and in task interfaces. All fixes are plan text; no API change is needed.

Paths below are under `packages/` unless they start with `docs/` or `/`.

## Critical

### C1 — A filter with a removed field or a disallowed operator is "not representable"
- **Where:** Decision 8 (`whereToConditions`: "unknown fields, unknown operators" → `{ representable: false }`), Decision 10 (row errors), Tasks 4, 6, 10, 12.
- **Problem:** The two headline invalid cases are a removed field and an operator that is no longer allowed. `describe` no longer lists that field or operator, so the reader returns `representable: false`. The CMS form then opens Raw with "This filter is too complex for conditions", and the page list shows read-only JSON. Decision 10's "a field id that matches one row's field marks that row" can never run, and artboard `PageListStates` B (the row stays, error on its operator) cannot be built.
- **Evidence:** `navigation-menus-cms/src/api/domain/cmsListFields.ts:98-106` (fields come from the current model); `checkEntryListQuery.ts:87-110` (`fieldRemoved`, `operatorNotAllowed`); `/private/tmp/claude-501/s/009503955829/scratchpad/7c-artboards.md:120`.
- **Fix:** Representable means structure only. A key whose field or operator is unknown becomes a row flagged `unknown` (field id shown as text, operator parsed with the fixed operator list of `navigation-menus-cms/src/api/domain/parseWhereKey.ts:2-16`), kept as written until the editor changes or removes it. Add tests: removed field row, removed operator row, both survive a change to another row.

### C2 — `queryInvalidState` is in the wrong place and reads the wrong signals
- **Where:** Decision 10, Task 6 (`queryInvalidState({ issue, placement, itemNoun, fields, maxLimit })` called from `NodeFormPresenter`).
- **Problem:**
  - (a) The core presenter has no `fields`, `maxLimit` or rows. They come from `describeNodeType` with a type-specific input (`{ modelId }` for CMS), which only the bridge form knows. It also has no build issues: its host exposes validation issues only, and Task 6 lists neither `EditorHost.ts` nor `MenuEditorPresenter.ts`.
  - (b) CMS reports a sort problem under the field id, never `"sort"`. The plan would mark the conditions block, or a row on the same field, instead of Sort.
  - (c) Build issues belong to the published build. "Data unchanged since load" is true again right after a save (`replaceTree` sets `loadedTree`) and after a reload of a fixed, unpublished draft. The alert and "Fix the field marked below" return on a valid rule, against the artboard note "Saving a fixed rule clears the field error".
- **Evidence:** `navigation-menus/src/admin/presentation/MenuEditor/NodeForm/NodeFormPresenter.ts:60, 326-329`; `EditorHost.ts:6-14`; `abstractions.ts:157`; `navigation-menus-cms/src/api/domain/checkEntryListQuery.ts:139-164`; `nodeTypes/CmsEntryListNodeType.ts:171-173`; `navigation-menus/src/api/features/GetMenuBuildStatus/GetMenuBuildStatusUseCase.ts:98-121`; `MenuEditorPresenter.ts:1139-1153`; `7c-artboards.md:130`.
- **Fix:** Split by who knows what.
  - Field errors come from the selected node's preview `issues`. They carry exact paths (`nodes.<id>.data.where.AND.1.region`, `data.sort.0`, `data.limit`; `navigation-menus/src/api/features/PreviewListNodes/PreviewListNodesUseCase.ts:77-90, 168-172`, `MenuTreeValidator.ts:220-227, 266-277`). Map their `data.*` tails with the existing `mapValidationIssues` rule and merge them into `NodeDataFormProps.errors` under the save issues. This also makes the widget's "Fix the marked fields" true and gives Raw mode live errors.
  - The core keeps only the Tag and the Alert (placement, `itemNoun`). Show them while the build has `queryInvalid` and the current preview still reports a data issue or `queryError`. Without a preview (no `canEdit`), show them only when `latestRevisionId === publishedRevisionId` and the data equals the loaded data.
  - Limit and order wording that needs `maxLimit` or labels is built in the bridge form.
  - Trade-off: field errors appear about 600 ms after an edit instead of only on save.

### C3 — The builder's row state has no owner, and the data form is not keyed by node
- **Where:** Decision 8 ("an incomplete condition stays in the rows but is left out of `where`"), Tasks 4, 10, 12 ("and a presenter if needed").
- **Problem:** Rows that are not in `where` cannot be derived from `data`, so the form holds them. The plan never says where, nor when they are read from `data.where` again (node change, model change, adopted save, quiet reload, type reset). If derived on every render, "Add condition" adds a row that vanishes at once. If held locally, the state survives a selection change: `DataForm` renders `<Form>` without a key, so two nodes of one type share one instance. Node A's rows, Raw text, mode, search text and picked label show on node B, and B's next change writes A's filter.
- **Evidence:** `navigation-menus/src/admin/presentation/MenuEditor/components/NodeFormPanel.tsx:113-127`.
- **Fix:** In Task 3, `DataForm` renders `<Form key={node.id} … />`, with a panel test (two nodes of one type, local state does not carry over). In Decision 8, state the rule: the form owns `rows`; it reads them from `data.where` on mount and whenever `data.where` differs from the value it last wrote; otherwise its own rows win. Task 10 and 12 tests: an incomplete row survives an edit of another row; an adopted save with the same `where` keeps incomplete rows; a model change drops them.

## Important

### I1 — The reader refuses the spec's own format; `any` and folder-only do not round-trip
- **Where:** Decision 8 (`conditionsToWhere`, `whereToConditions`), Decision 11 (`wbPageList`), Review Focus 1.
- **Problem:**
  - (a) "Mixed keys in one object" is not representable, yet `{ "category": "energy", "price_gte": 10 }` is the example in spec 5.7 and the brief. A filter typed in Raw in the natural form cannot be opened in Conditions.
  - (b) `any` with one condition is written as `{ key: value }` and reads back as `all`. The Review Focus 1 identity table fails, and the match `Select` flips after a save.
  - (c) "No conditions → `undefined`" comes before the `extra` rule, so a folder with no conditions loses the folder.
  - (d) The page list has no Raw mode, so a non-representable stored filter is read-only for good. Spec 5.12 asks for "a raw mode for complex ones" per query form.
- **Evidence:** `docs/.bruno/specs/2026-12-02-navigation-menus-design.md:279, 490`; `docs/.bruno/specs/2026-12-03-navigation-menus-ui-implementation-brief.md:47`; `navigation-menus-wb/src/api/domain/pageListQuerySchema.ts:15-42` (nested `AND` / `OR` are valid stored data).
- **Fix:** The reader accepts a flat object with several field keys, and `AND` entries with several keys, as `all`; the writer normalises on the next change. `any` always writes `{ OR: [...] }`. Zero conditions with `extra` writes `extra` alone. For the page list, add a "Clear filter" action beside the read-only JSON (placeholder), or give it Raw too (see "Decisions for the user").

### I2 — Stored values the inputs cannot show are treated as empty and dropped
- **Where:** Decision 8 (Values, "incomplete … left out of `where`"), Decision 11 (`ModelSelect`, Folder).
- **Problem:** `ConditionValue` includes `null`, and the API allows it for `eq` / `not`, but there is no input for it. A stored `{ category: null }` shows as incomplete and is removed by the next edit of any row. The same happens to `""`, to a `folderId` that is not in the options (`"root"` is never listed by `aco.listFolders`; a deleted folder), to a choice value whose option was removed, and to a `modelId` missing from `describe("cmsModel")` (blank `Select`).
- **Evidence:** `navigation-menus-cms/src/api/domain/checkEntryListQuery.ts:30-34`; `entryListQuerySchema.ts:17-18`; `app-aco/src/features/folders/listFolders/ListFoldersGqlGateway.ts:63`; `shared-aco/src/constants.ts:1`.
- **Fix:** "Incomplete" is a row the editor has not filled, tracked by the row, not by its value. A stored value the input cannot show stays as written and shows as an extra option ("<value> (not available)", placeholder). `null`: either operators "is empty" / "is not empty" for `eq` / `not` (never `folderId`), or not representable. Decide which. Tests: `null`, `false`, `0`, root folder, unknown model survive an edit of another row.

### I3 — Error keys: the row index is not the `AND` index
- **Where:** Decision 8 (Errors), Task 4 (`conditionErrors(errors, count)`), Review Focus 2.
- **Problem:**
  - (a) Incomplete rows are left out of `where`, so `where.AND.1.x` is not row 2 when an incomplete row comes first. With one complete and one incomplete row the key is `where.<key>` and "the only row" is ambiguous. `count` cannot resolve either.
  - (b) The page list folder joins as an `AND` entry; the example puts it first, which shifts every row by one. Its own error belongs on Folder.
  - (c) A strict-schema unknown key is reported at the object path, `where.AND.<i>`. That is exactly row `i`, yet the plan sends it to the block. (zod 4 `unrecognized_keys` path: assumption, not run.)
- **Evidence:** `navigation-menus/src/api/features/MenuTreeValidator/MenuTreeValidator.ts:266-277`; `navigation-menus-wb/src/api/domain/pageListQuerySchema.ts:39`.
- **Fix:** `conditionErrors(errors, rows, layout)` maps through the written entries (complete rows in order; `extra` appended last, named in the layout). `where.AND.<i>` and `where.OR.<i>` go to row `i`, `where` with one row to that row, the folder entry to Folder. Tests for each.

### I4 — Interfaces do not line up across tasks
- **Where:** Tasks 4, 9–12.
- **Problem:**
  - `whereToConditions(where, fields)` has no `extractFolder` parameter, but its result depends on it.
  - `QueryField` lacks `sortable`, which "Sort by" needs (`navigation-menus-cms/src/api/domain/cmsListFields.ts:35-39`), and nothing names the describe result type (`{ fields, maxLimit }`, `{ models }`), returned as `unknown`.
  - Values must be typed for the server: `MultiAutoComplete` returns `string[]` (`admin-ui/src/MultiAutoComplete/primitives/MultiAutoCompletePrimitive.tsx:70, 118`), number `Input` a string, the boolean `Select` a string; the checker wants numbers and booleans (`checkEntryListQuery.ts:17-28`).
  - Tasks 10 and 12, the two largest forms, have no Interfaces section.
  - No task says how a form reaches a use case or where a debounce lives.
- **Fix:** Add the parameter; add `sortable`; name `ListQueryDescription` and `ModelListDescription` with a parse function each (a wrong shape fails closed). State the conversions with a test table. Give Tasks 10 and 12 an Interfaces section. Decide once: every form with async state gets a transient presenter resolved with `useFeature` (one per file); the component only renders.

### I5 — "Cached for the editor's lifetime" has no scope that gives it
- **Where:** Decision 6, Decision 7 ("once per type"), Task 2 (registered in `NavigationMenusAdmin.tsx`).
- **Problem:** Use cases registered there are transient: every `useFeature` resolve is a new instance, so the cache is per form mount. As a singleton in the root container the cache lives for the whole session, and a field added to a model in another screen never reaches the builder. Task 2 names no cache for folder options at all.
- **Evidence:** `navigation-menus/src/admin/features/ListNodeTypes/feature.ts:8-11`; `app/src/shared/di/useFeature.ts:5-9`; `navigation-menus/src/admin/presentation/MenuEditor/components/MenuEditorView.tsx:137-141`.
- **Fix:** Register the gateways in the root. Register the two use cases as singletons in the editor's child container (the `useMemo` of `MenuEditorView`), which is the one scope that equals an editor visit. Test: two resolves in one child container share one gateway call; a new child container calls again.

### I6 — Preview triggers miss the title; the tree contradicts the preview
- **Where:** Decision 9, Task 5.
- **Problem:**
  - (a) The preview validates in editor mode. A list in `children` placement without a title gets `titleRequired` and is not expanded. Typing the title is not a trigger, so the widget keeps saying "Fix the marked fields" until Refresh.
  - (b) The placement control flips the row Tag "List · in line" at once, while the generated rows stay under the old placement and the old query until the next save. Tree and widget, side by side, disagree.
- **Evidence:** `navigation-menus/src/api/features/PreviewListNodes/PreviewListNodesUseCase.ts:77, 170`; `MenuTreeValidator.ts:279-287`; `navigation-menus/src/admin/presentation/MenuEditor/GeneratedRows/GeneratedRowsPresenter.ts:96-100`; `rowFlags.ts:115-116`.
- **Fix:** The trigger key is `data`, `expandPlacement` and whether the title is empty. After an adopted answer the list preview hands the entry to `generated` for that node (new `IGeneratedRowsPresenter.adopt(nodeId, placement, preview)`), so the tree follows with no extra call. Trade-off: one more method on the generated rows presenter.

### I7 — In a copy, sync replaces `data` and `expandPlacement`
- **Where:** Decisions 4, 8, 11; scope boundaries.
- **Problem:** Sync copies `data` and `expandPlacement` from the original. 7c lets a copy's editor build a whole query or switch placement on a node from the original, and the next sync discards it without a word. 7b warns before a move for the same reason.
- **Evidence:** `docs/.bruno/specs/2026-12-02-navigation-menus-design.md:353`; `navigation-menus/src/api/domain/syncLinkedCopyNode.ts:102`.
- **Fix:** For `vm.isCopy` and a node with `sourceNodeId`, the node form shows an info `Alert` above the data form and the placement control (placeholder: "From <language>. The next sync replaces these fields with the original's."). Add a test and a designer question. Read-only instead is a user decision.

### I8 — `menu` in the form contract has no consumer
- **Where:** Decision 3 (`menu: NodeFormMenu`), Decision 13 (public type).
- **Problem:** No form in Decision 11 reads `menu.menuId` or `menu.language`. The preview is core, and the page picker neither filters nor sorts by language (`listPages` cannot filter by it: `api-website-builder/src/graphql/pages/pages.typeDefs.ts:71-100`). A public prop with no user is contract surface to keep stable.
- **Fix:** Drop `menu` and `NodeFormMenu` from 7c. Adding a prop later is not breaking, and 7d can add it with its first consumer. Keep `onTargetTitle`, and state its rule: called on mount and on every pick, `null` when nothing is picked or the read fails.

### I9 — Task 1 is not specified enough
- **Where:** Decision 2, Task 1.
- **Problem:** The moved code is about 240 lines (`MenuEditorPresenter.ts:788-887, 928-957, 974-1067`). It reads and writes private state: `saving`, `dialog`, `token`, `record`, `menu`, `group`, `tree`, `loadSequence`, `adoptPublish`, `showWriteError`, `replaceTree`, `load`. Each needs a host member that is a MobX action, plus an annotation, so "under 1,150" may not be reachable and invites contortions. The host interfaces are left to the implementer, and each must be its own file.
- **Fix:** List the members of `QuietReloadHost` and `RevisionWritesHost` in the plan, one file each. Make the line count a reported number, not a gate. Keep "the six test files pass unchanged" as the gate.

### I10 — Bridge dependency steps cannot run as written
- **Where:** Decision 15, Global Constraints, Tasks 8, 11.
- **Problem:**
  - `yarn adio` checks dependencies; it adds none.
  - The list lacks `react-dom`, which the admin precedents carry for `@testing-library/react` (`webhooks/package.json:40`, `languages/package.json:31`).
  - No order is given.
  - The bridges hold API and admin code in one package, and nothing forbids `src/admin` importing `~/api/...` (limits, operator list), which would pull `@webiny/api-headless-cms` into the admin bundle.
- **Fix:** State the chain: edit `package.json` by hand (versions as in `navigation-menus/package.json:23-45`), `yarn > /dev/null 2>&1`, `node scripts/generateTsConfigsInPackages.js`, `yarn adio`, `yarn webiny sync-dependencies` (writes `references.json`, `cli-core/src/features/DepsSync/paths.ts:4`), build. Add a Global Constraint and a Task 14 grep: no import of `~/api` or `@webiny/api-*` under either bridge's `src/admin`. Import `CmsGraphQLClient` from `@webiny/app-headless-cms/features/graphQLClient/index.js`, not from a barrel.

### I11 — Task 13's invalid-query check cannot be produced as written
- **Where:** Task 13 Step 2 ("edit a seeded list to a removed field through Raw and publish").
- **Problem:** A save with an unknown field is rejected (`validate` runs on changed nodes: `MenuTreeValidator.ts:210-227`, `checkEntryListQuery.ts:87-99`), so no build ever sees it. A page list can become invalid only through a code change.
- **Fix:** The seed creates a throwaway model with one extra field, saves and publishes a list that filters on it, then removes the field from the model (the model event rebuilds). Check the CMS invalid state on that. The page list states are covered by component tests with fixtures; say so.

## Minor

- **M1 — admin-ui facts to state exactly.**
  - `RadioGroup` has `orientation="horizontal"`, no `inline` (`admin-ui/src/RadioGroup/primitives/RadioGroupPrimitive.tsx:11-27`).
  - `ProgressBar` exists (`value`, `max`, `getValueLabel`, `valuePosition`; no variant, no leading text): drop "if present".
  - `Select` has no width prop.
  - `SegmentedControl` takes a visible `label` or `aria-labelledby`, no `aria-label`.
  - `AutoComplete` options are `label` / `value` / `item` only; a description needs `optionRenderer` (`admin-ui/src/Command/domain/CommandOptionDto.ts:1-7`).
  - `DatePicker` types are `date` (`YYYY-MM-DD`) and `dateTimeLocal` (emits `toISOString()`, `DateTimePicker.tsx:71-82`).
  - All four Decision 12 icons exist: drop "check each exists". Name `visibility.svg`, `refresh.svg`, `close.svg`.
- **M2 — `ListPreview/feature.ts`.** Sub-presenters have no feature file; they register in `MenuEditor/feature.ts:12-18`.
- **M3 — Task 7.** The generator resets and writes `exports` and the hash (`scripts/cli/src/features/GenerateWebinyPkgCommand/GenerateWebinyPkg.ts:37-57, 143-147`): no hand edit of `packages/webiny/package.json`.
- **M4 — Key parsing.** Mirror the server: exact field id first, then the suffix list (`parseWhereKey.ts:23-37`).
- **M5 — Folder special case in the core builder.** The bridge can pass the folder field as `valueType: "choice"` with folder `options` and a per-field `note`; drop `folderOptions` / `folderNote`, so the core does not know `folderId`.
- **M6 — Picker status and title.** "Published" from `WbPage.live` and `CmsContentEntry.published`, not the latest `status`. The placeholder title is the published title where there is one. "This page no longer exists." is wrong for a page the editor cannot read (`ListPagesUseCase.ts:22-25`): word it for both, and define the failed-read state.
- **M7 — Limit and caps.** Say what an empty or non-integer Limit writes (remove the key: the server default applies). Take the note's maximum from `maxLimit` for both lists. Cap rows at 50 and text at 200 (`entryListQuerySchema.ts:8-12`).
- **M8 — Dates.** `eq` compares a full timestamp, so "on" / "not on" mislead. Date-only range values with "on or before" depend on storage comparison (not verified). The roadmap's parked date normalisation is not picked up: say it stays parked.
- **M9 — Preview details.** A new `cmsEntryList` shows raw zod text ("expected string, received undefined") in the widget: give it a neutral "Complete the form to see a preview." (placeholder). On selection of an unedited node reuse the `generated` entry instead of a call. Say whether rows show `url` or `path`.
- **M10 — Task size.** Split Task 11 (wiring, registrations and model form; then entry search and entry form), as Tasks 8 and 9 do for pages.
- **M11 — Review Focus gaps.** Stale describe and folder answers in Task 12; typed values (I4); values kept (I2).
- **M12 — Title description.** Do not derive a noun from `titleFallbackTag`; one `titleDescription(node)` returns the text for both cases.
- **M13 — Public `DescribeNodeTypeUseCase`.** A form component cannot resolve a bare abstraction without the container. Export a hook, or leave it out until a custom list type needs it (minimal barrel rule).
- **M14 — Small.** The `any` + `extra` branch has no caller. Use `MAX_LIST_NODES` for "of 20". Task 14 should note the 5.9 deviation (`modelId` not kept on type change) in the spec. The core hosting the ACO folder query is acceptable; keep it internal.

## Decisions for the user

1. **Source of field errors in the invalid state** (C2): preview issues with exact paths (recommended), or the build's `field` only.
2. **Page list with a filter the builder cannot show** (I1): "Clear filter" beside read-only JSON, or a Raw mode as CMS has.
3. **Data and placement of a node from the original, in a copy** (I7): editable with a note (recommended), or read-only.
4. **`null` conditions** (I2): "is empty" / "is not empty" operators now, or Raw only.

## Designer questions

1. A condition row whose field or operator is no longer available: how the row looks.
2. Editing a node from the original in a copy: the note's wording.
3. Root folder ("Home") as a folder choice; a folder that no longer exists.
4. Date "is" / "is not" with a time, and the range wording.
5. Preview states: not ready (new node), no rows, failed.
6. Page picker: pages in another language than the menu.
7. "is empty" / "is not empty" operators.
