# Navigation Menus 7c — check of review 1 revision

Plan: `docs/.bruno/plans/2026-12-07-navigation-menus-7c-list-node-forms.md` at `15b033255d`. Review: `2026-12-07-navigation-menus-7c-review-1.md`. Read only, no tests or builds run. The four user decisions of 2026-12-07 are taken as given.

**Verdict: ready with fixes.** 36 of 38 review findings are applied, 2 partly (M6, M9). User decisions 1–3 are applied; decision 4 is not applied exactly (N1). The revision adds 11 new problems: none blocking, 5 should fix (N1–N5), 6 minor (N6–N11). All are plan text; none needs an API change.

Paths are under `packages/` unless they start with `docs/` or `node_modules/`.

## Review findings

| Id | State | Note |
|---|---|---|
| C1 | Applied | Structure-only `representable`, `unavailable` rows, server key parsing, tests in Tasks 4, 13. |
| C2 | Applied | Split core / preview / bridge (Decisions 9, 10; Task 6). Two gaps in the preview source: N2, N4. |
| C3 | Applied | `<Form key={node.id}>`, `ListQueryState` rule, tests in Tasks 3, 4, 10, 13. Its `fields` have no update path: N5. |
| I1 | Applied | Flat multi-key and multi-key `AND` read as `all`, `any` always `OR`, `extra` alone, Raw on the page list. |
| I2 | Applied | `filled` flag, "(not available)" options, kept values. The `null` operators go too far: N1. |
| I3 | Applied | `conditionErrors(errors, layout)` through `WhereLayout`. One path left out: N9. |
| I4 | Applied | `extractFolder`, `sortable`, parse functions, conversion table, Interfaces for Tasks 10 and 13, Decision 18. |
| I5 | Applied | Gateway in the root, use cases `.inSingletonScope()` in the child container. Checked against the container: a child singleton is cached in the child, and a root transient resolved through the child gets the child's dependencies (`node_modules/@webiny/di/dist/index.js:197-204`). |
| I6 | Applied | Trigger key with title emptiness; `adopt`. The presenter cannot reach `generated`: N2. |
| I7 | Applied | Decision 19, `copyNote`, Task 3 test, Task 14 check, designer question. `MenuEditorVm.sourceLanguageLabel` exists (`navigation-menus/src/admin/presentation/MenuEditor/abstractions.ts:133`). |
| I8 | Applied | No `menu`, no `NodeFormMenu`; `onTargetTitle` rule stated. |
| I9 | Applied | Host members listed, line count reported, six files as the gate. Two type details: N7. |
| I10 | Applied | Chain, `react-dom`, grep constraint, `CmsGraphQLClient` path (`app-headless-cms/src/features/graphQLClient/index.ts:1`). |
| I11 | Applied | Throwaway model in the seed; page list states by fixtures. |
| M1 | Applied | All seven admin-ui facts. |
| M2 | Applied | No `ListPreview/feature.ts`. |
| M3 | Applied | Generator only. |
| M4 | Applied | Exact id first, then the suffix list. |
| M5 | Applied | Folder as a choice field with a `note`. It removes what decision 4 needs: N1. |
| M6 | Partly | Status sources and the two failure texts are in. `live` / `published` are objects, and the read-back has no published page title: N6. |
| M7 | Applied | Limit removal, `maxLimit`, 50 rows, 200 characters (WB cap is 200 too: `navigation-menus-wb/src/api/domain/PageListMaxValueLength.ts:2`). |
| M8 | Applied | "is exactly", Task 14 check, normalisation parked. |
| M9 | Partly | `url` rows and the reuse are in. The "not ready" rule never matches a new list in children placement: N4. The reuse has no reader: N2. |
| M10 | Applied | Tasks 11 and 12. |
| M11 | Applied | Review Focus 3, 6, 7. Task numbers: N11. |
| M12 | Applied | `titleDescription(node)` only. |
| M13 | Applied | No public use case or hook. |
| M14 | Applied | `any` + `extra` unsupported, `MAX_LIST_NODES`, spec note in Task 15, folder query internal. |

## User decisions

| # | Decision | State |
|---|---|---|
| 1 | Field errors from the selected node's preview `issues` | Applied (Decisions 9, 10; Task 6). Gaps: N2, N4. |
| 2 | Raw mode on the page list | Applied (Decisions 8, 11; Tasks 10, 14, 15). |
| 3 | Nodes from the original stay editable in a copy, with a note | Applied (Decision 19; Tasks 3, 14, 15). |
| 4 | CMS builder gets "is empty" / "is not empty", not for `folderId` | Not exact: N1. |

## New findings

### Should fix

**N1 — "is empty" / "is not empty" reach the page list and the folder field**
- **Where:** Decision 8 (Rows: "plus 'is empty' / 'is not empty' when the field has `eq` / `not`; never for the folder field"; Model: "The core does not know `folderId`"), Task 4, Task 14 Step 2.
- **Problem:** The rule lives in the core builder, so both lists get it. The page list has `eq` on `path` and `title`, so it offers "is empty" and writes `path: null`, which the page list schema rejects; it has no `_not` key at all. The core cannot apply "never for the folder field": `QueryField` has no property for it, and the CMS folder field has `eq`.
- **Evidence:** `navigation-menus-wb/src/api/domain/pageListQuerySchema.ts:13, 16-22` (values are non-empty strings; five keys); `navigation-menus-wb/src/api/nodeTypes/WbPageListNodeType.ts:50-63`; `navigation-menus-cms/src/api/domain/cmsListFields.ts:41-47`; `navigation-menus-cms/src/api/domain/checkEntryListQuery.ts:31-34`.
- **Fix:** Add `QueryField.emptyOperators?: boolean` (default false). The CMS presenter sets it on every described field except its folder field; the WB presenter never sets it. The core offers "is empty" only with the flag and `eq`, "is not empty" only with the flag and `not`. Tests: no empty operators in the page list form or on the CMS folder row. Trade-off: one more field property the bridge must set.

**N2 — The list preview cannot reach the editor's generated rows**
- **Where:** Decision 9 ("Tree follows", "the `generated` entry for that node is reused"), Task 5 Interfaces.
- **Problem:**
  - Sub-presenters are transient, so a `GeneratedRowsPresenter` injected into `ListPreviewPresenter` is a second instance that no view reads. `IListPreviewPresenter` has no `attach`, `ListPreviewInput` carries no reference, and `EditorHost` has no `generated`. `adopt` would land nowhere.
  - The reuse has no reader: `IGeneratedRowsPresenter` exposes `vm` only, and its rows have no `reason`, `totalCount` or `issues`. With decision 1 the reused entry is the only source of field errors and of the Decision 10 signal for a node nobody edited, which is the `PageListStates` case.
- **Evidence:** `navigation-menus/src/admin/presentation/MenuEditor/feature.ts:13-17`; `MenuEditorPresenter.ts:195`; `GeneratedRows/abstractions.ts:29-39`; `GeneratedRows/GeneratedRowsPresenter.ts:22, 43-58`; `EditorHost.ts:6-14`.
- **Fix:** In Task 5: `EditorHost` gains `readonly generated: IGeneratedRowsPresenter`; `IListPreviewPresenter` gains `attach(host: EditorHost): void`, called in the editor constructor like `nodeForm.attach`; `IGeneratedRowsPresenter` gains `previewOf(nodeId: string): ListNodePreview | null` beside `adopt`. State that a reused entry carries `issues` and `totalCount`, and that the reuse is skipped while `generated.vm.loading`. Tests: selecting an unedited invalid node shows its field errors without a request; `adopt` reaches the instance the editor exposes.

**N3 — Task 5 cannot keep the existing tests passing as written**
- **Where:** Task 5 Files and Step 2–4 ("existing `NodeFormPanel.test.tsx` … and `MenuEditorPresenter.*.test.ts` still pass").
- **Problem:** `ListPreviewPresenter` becomes a constructor dependency of the editor presenter. Nine test setups register the sub-presenters by hand, so every one fails to resolve until it registers the new one (assumption: a missing non-optional dependency throws, as the `optional` marker at `MenuEditorPresenter.ts:1451` implies). None is in the file list.
- **Evidence:** `MenuEditorPresenter.load.test.ts:260-269`, `.tree.test.ts:241-249`, `.typeChange.test.ts:184-188`, `.reload.test.ts:192-201`, `.revisions.test.ts:308-316`, `.save.test.ts:301-310`; `components/EditorDialogs.test.tsx:244-248`, `NodeTreePanel.test.tsx:223-227`, `NodeFormPanel.test.tsx:255-259`.
- **Fix:** List the nine files under Task 5 "Modify", one `container.register(ListPreviewPresenter)` line each, and reword the step to "pass with that one line added". Task 1's "unchanged" gate stays as it is.

**N4 — The title issue breaks "not ready" and leaves "Fix the marked fields" with no mark**
- **Where:** Decision 9 (States; "Field errors from the preview"), Decision 11 (`cmsEntryList`: "shows the Model error on save until picked"), Task 5 test, Task 6 `previewFieldErrors`.
- **Problem:**
  - A new list node is in children placement with an empty title, so every preview carries `titleRequired`. That issue names no absent `data` key, so the "Complete the form to see a preview." state never shows for a new `cmsEntryList`.
  - Only `data.*` tails are merged. A new `wbPageList` (valid default data, no title) shows "Fix the marked fields to see a preview." with nothing marked: the title maps to a field, so it is not in `generalIssues` either.
  - The merged `data.modelId` issue puts raw zod text on Model about 600 ms after the node is added, against Decision 11.
- **Evidence:** `navigation-menus/src/api/features/MenuTreeValidator/MenuTreeValidator.ts:266-287`; `navigation-menus/src/api/features/PreviewListNodes/PreviewListNodesUseCase.ts:168-172`; `navigation-menus/src/admin/presentation/MenuEditor/mapValidationIssues.ts:83-86`.
- **Fix:** "Not ready" is: every issue is `titleRequired` or names an absent `data` key. In that state no preview issue is merged into the form's `errors`, and the widget text names what is missing ("Add a title and complete the form to see a preview.", placeholder). Outside it, the preview's title issue goes to `vm.issues.title` under the save issue. Task 5 fixtures: new `cmsEntryList` and new `wbPageList`, both without a title.

**N5 — `ListQueryState` takes `fields` once, but they arrive later and change**
- **Where:** Task 4 (`ListQueryStateOptions { fields; … }`, no setter), Tasks 10 and 13 (`vm.query: ListQueryState`, never null; `loading`).
- **Problem:** The form presenter exists before `describe` answers, and the CMS fields change with the model and again when the folder options arrive. `unavailable` is computed when the rows are read. Built before the answer, every stored row reads as `unavailable: "field"`, and a failed `describe` (empty fields, fails closed) marks every row "… is no longer allowed.".
- **Fix:** Add `ListQueryState.setFields(fields: QueryField[]): void`: it recomputes `unavailable` for the current rows and keeps unfilled rows. The state starts with no fields and marks nothing; the bridge presenter calls `setFields` after each describe or folder answer and never after a failed one (the describe error text shows instead). Tests in Task 4 (rows read before the fields, then `setFields`) and Tasks 10, 13 (failed describe marks no row).

### Minor

**N6 — `live` and `published` are object fields; the page read-back has no published title**
- **Where:** Decision 11 (`wbPage`, `cmsEntry`), Tasks 9, 12.
- **Problem:** `WbPage.live` is `WbPageLive { version }` and `CmsContentEntry.published` is `CmsPublishedContentEntry`, both nullable. A bare `live` or `published` in the selection fails at runtime, and a fake client test cannot see it. "The published title where the read-back has one" works for entries (`published.title`), not for pages.
- **Evidence:** `api-website-builder/src/graphql/pages/pages.typeDefs.ts:7-9, 44`; `api-headless-cms/src/graphql/schema/contentEntries.ts:386-392, 399`.
- **Fix:** State the selections (`live { version }`, `published { entryId title }`) and `live: page.live !== null`. For pages, `onTargetTitle` takes the latest title; say so, or add `where: { entryId_in, published: true }` as a second read in `GetPagesByEntryIdsUseCase` (`pages.typeDefs.ts:73-74`).

**N7 — Task 1 host types**
- `QuietReloadHost.viewingRevision` is `boolean`, while the field is `ViewedRevision | null` and `RevisionWrites` needs its `id` (`MenuEditorPresenter.ts:160, 851`). One class cannot implement both. Use `ViewedRevision | null` in both hosts.
- "The presenter implements both hosts" makes about fifteen private members public on the class (`lastLoadInput`, `loadSequence`, `token`, `tree`, `saving`, `dialog`, `adoptPublish`, …; `MenuEditorPresenter.ts:150-174`). Say so; `IMenuEditorPresenter` stays unchanged.

**N8 — Files missing from task lists**
- Task 5: `presentation/MenuEditor/abstractions.ts` (`IMenuEditorPresenter.listPreview`, read by `NodeFormPanel`) and `EditorHost.ts` (N2). Task 6 then adds only `nodeBuildIssues` and `isNodeDataUnchanged`.
- Task 4: `presentation/ListQuery/ListFormInput.ts`. Task 10 says it "lives in the core" but creates WB files only.

**N9 — Row model details left open**
- How a row holds "is empty": say `QueryRow.operator` is `"empty"` / `"not_empty"`, written as `eq` / `not` with `null` and read back the same way, or the round-trip table is ambiguous against "`null` … are values".
- When `filled` changes: say it follows `toConditionValue(...) !== undefined`, and that an empty text input gives `undefined`. A cleared text value would otherwise write `""`, which the page list rejects (`pageListQuerySchema.ts:13`).
- Page list with a stored `{ OR: [...] }`: with `matchFixed: "all"` it must count as not representable (Raw), not show as rows.
- `setMode("conditions")` while the `where` is not representable: disable the Conditions option, or the next row change replaces the filter.
- A folder with no conditions is written flat, so its error key is `where.folderId` and falls to `block`. Send `where.<key>` to `extra` when the key belongs to `extra`.

**N10 — Invalid-state wording and signal**
- "Use <maxLimit> or less. The maximum changed after this rule was saved." shows for a freshly typed limit too. Use that sentence only while `limit` equals the value passed to `init`; otherwise "Use <maxLimit> or less." (placeholder).
- `QueryInvalidInput.preview` is null "without a preview". Say that a loading preview keeps its last signal, or the Alert drops out for 600 ms after every edit.

**N11 — Cross-references and naming**
- Review Focus 3 lists Tasks 5, 9, 12, 13; the stale describe / folder test of the page list is in Task 10.
- Review Focus 5 lists Tasks 3, 5, 10, 13; the pickers are Tasks 9, 12.
- Review Focus 6 lists Tasks 4, 10, 13; the unknown model is Task 11.
- `ReadWhere` and `RawWhereResult` are written as unions of inline object types; name the members (Global Constraints, named interfaces).

## Checked and right

Child container and `useFeature` (`navigation-menus/src/admin/presentation/MenuEditor/components/MenuEditorView.tsx:134-151`, `app/src/shared/di/useFeature.ts:5-9`): a bridge presenter registered in the root and resolved inside the form gets the editor-scoped use cases. Preview `issues` in the schema (`navigation-menus/src/api/graphql/NavigationNodeTypesSchema.ts:90-96`), with no previous tree so every node is validated (`MenuTreeValidator.ts:210-218`). `mapValidationIssues.ts:67`. Describe shapes with `sortable` and `maxLimit` (`WbPageListNodeType.ts:47-81`, `CmsEntryListNodeType.ts:95`, `CmsModelNodeType.ts:127-130`). `WHERE_OPERATORS` and the key rule (`navigation-menus-cms/src/api/domain/parseWhereKey.ts:2-37`). `EditorNodePatch` covers `expandPlacement` (`navigation-menus/src/admin/domain/menuTree/treeEdits.ts:4`). `MenuNodeIssue` and `nodeIssues` (`navigation-menus/src/admin/domain/MenuBuildStatus.ts:13-26`). `MAX_LIST_NODES` (`navigation-menus/src/shared/menuTree.ts:2`). Task 1 line ranges (`MenuEditorPresenter.ts:788-887, 928-963, 974-1067`). Folder types `wb:page` and `cms:<modelId>`. admin-ui: `Widget` (`headerActions`), `Alert` `danger` / `subtle` / `sm`, Tag variants, `allowFreeInput`, `optionRenderer`. `yarn test:ddb`, `webiny-scripts`. Task numbers in Decisions and Global Constraints match the 15 tasks except N11. No rule of the Global Constraints is broken by a new name or path: nothing outside the three menu packages beyond the generated files, admin-ui components only, one feature per file, no calls in loops.
