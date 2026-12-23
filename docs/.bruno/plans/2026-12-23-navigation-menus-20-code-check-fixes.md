# Plan 20: fixes from the branch code check

Source: four read-only reviews of the whole branch at `5f68a74fe3` on 2026-12-23 (loops and reads, API duplication, menu editor, rest of the admin and bridges). `NM` = `packages/navigation-menus/src`. Line numbers are as of that commit.

Rules for every task: read `ai-context/code-style` first; tests to a minimum (extend existing cases, one test per behaviour, only for bug fixes); no helpers that wrap use case, repository or logger calls; comments never cite plans; behaviour stays the same unless the item says otherwise. One commit per task.

## Task 1: `fix(navigation-menus): batch watch record reads and skip a needless update`

- `NM/api/features/WatchRecords/WatchRecordRepository.ts:117-223`: `addGroup` and `removeGroup` read every id on its own inside a loop. Take the ids in chunks of 25: one `getLatestEntriesByIdsRepository` read per chunk, then the writes of that chunk with `WRITE_CONCURRENCY`. Do not read all ids at once: the read must stay close to the write, because two groups can share a record. The two methods differ only in how they change the group keys; share the loop in one private method.
- `NM/api/features/BuildGroupTask/BuildGroupTask.ts:626`: `settleWatches` calls `groupWatches.add` with ids that were added before the build. Call it only with generated ids that are not in `treeWatchIds`, and not at all when there are none.
- Test: `watchRecords.test.ts` already covers adding, removing and lost writes. Add only a read count to the existing "adds and removes groups by id".

## Task 2: `fix(navigation-menus): API bugs from the code check`

- `BuildFingerprint.ts:157`: `nodesByType` skips tombstoned nodes (`excludedFromSync`) and their subtrees, as `MenuBuilder` and `MenuWatchIds` do. Today a model used only by a removed node marks the menu as outdated for good.
- `SettingsStorageValue.ts:11`: a stored settings string that is not valid JSON becomes `{}`, and the next save overwrites the settings. Throw through `MenuStoredJson.parse`; an absent value stays `{}`. The build, owner, request and sync state transformers use the same parser instead of a bare `JSON.parse`.
- `RebuildAllTask.ts` (no logger today) and `DuplicateGroupTask.ts:56,67,83,88,96,130,191`: log the error with the group key before each `continue` that follows a failed read or write.
- `NodeFieldRegistry.ts:91` and `packages/navigation-menus-cms/src/api/domain/EntryListQueryChecker.ts:67`: `Date.parse` accepts 2026-02-31. Use the check that `UrlTemplateDate` already has.
- `GetMenuBuildStatusBySystemUseCase.ts:38`: read the members through `GroupMembersRepository`, as the other group use cases do, because the list lags on OpenSearch.
- Tests: one assertion each in the existing fingerprint, settings, node field and list query tests. None for logging or the member read.

## Task 3: `refactor(navigation-menus): one place for repeated API rules`

- `MenuGroupRepository.updateSlug` (`:248`) equals `update({ slug })`: add `slug` to the patch, delete the method.
- `ListMenuRevisionsRepository` and `ListStoredMenuRevisionsRepository` do the same read: keep the stored one, map and return NotFound in the use case. Stored nodes must still not reach GraphQL.
- The translatable field ids filter exists five times: `NodeFieldRegistry.translatableIds()`.
- The pending sync and last synced hash rules in `SyncGroupCopies.ts:116-126`, `GetMenuCopiesUseCase.ts:161-173` and `GetMenuSourceChangesUseCase.ts:101`: one domain class.
- `BuildFingerprint.diff` and `diffStored`: they answer differently for contributions added since the build. Keep `diffStored`; first check every caller of `diff` has the menu it needs, otherwise stop and report.
- The sync mode list exists four times: one const array, the type derived from it.
- Page bridge: `WbNavigationPagesError.from` for the five repeated casts; one root page rule instead of three (`NavigationPageMapper.ts:10`, `WbPageWatchIds.ts:20`, `NavigationPageView.ts:56`), where an empty string counts as no root.
- `NavigationWebsiteSchema.ts:41,119` and `CmsModelFingerprint.ts:58`: use `FlatNodes.flatten` and `Sha256Hash` where the result is the same.

## Task 4: `refactor(navigation-menus): remove unused API code`

- `getMenuGroupDuplicateStatus` (query, use case, feature), `convertFrom` (contract and both implementations), `origin: "system"` as an input of `PublishMenuUseCase` (the event keeps `origin`), the old fallback in `ListMenuRevisionsUseCase.ts:35-50`, `MenuTree.find`, `BuildFingerprint.Change`, the branch at `EditorSyncFieldsMerger.ts:131-133`. Check each for usages in all packages before deleting. Tests that only proved them go too.
- `listMenus` stays: it is the only plain list query for API consumers.

## Task 5: `fix(navigation-menus): admin bugs from the code check`

- `DeleteMenuPresenter.ts:156`: ignore a close while deleting, as `DetachCopyPresenter.close` does. The host hears of a finished delete even when another dialog opened meanwhile, unless the view is gone.
- `LanguageCopiesPresenter.ts:268`: the same for "Create language copy", and the list hears of the new copy when the drawer closed meanwhile.
- `MenuEditorPresenter.ts:1494`: `isDirty` compares JSON strings, so a title typed and cleared again, or overrides set in another order, keep Save on. Compare structurally with the defaults of `UnsavedEdits`, skipping nodes with equal references, and make it a computed value.
- `EditorTreeEdits.updateNode` (`:72`): copy only the path to the node; use a flag per level.
- `QuietReload`: a reload skipped because a dialog was open or a restore was running is repeated when that ends, if the editor is still clean.
- `CopyEditorPresenter.readCopies` (`:601`): drop an answer that is older than a sync mode change or a sync.
- The build end also reloads the open Revisions drawer.
- `NodeActionsMenu.tsx:56`: a refused clipboard shows the same error as `copyUnsavedEdits`.
- Tests: one case each in the existing presenter tests; `DeleteMenuPresenter.test.ts:207` changes with the behaviour. None for the clipboard.

## Task 6: `perf(navigation-menus): fewer reads in the editor`

- `BuildStatusPresenter`: Stop during a build counts two build ends, a failed publish, rebuild, sync or restore counts one. Count a stop once, and take the building mark back without counting an end.
- Publish with unsaved edits: the save inside it starts a status read and a preview read that the publish drops, and shows a second toast. Skip those follow-ups when publishing.
- `readCopies` after a build is skipped while the copies drawer is open; the drawer reads and forwards the same answer.
- `CreateMenuCopyGateway`: select only `menu.menuId`.

## Task 7: `refactor(navigation-menus): share the list form logic and labels`

- `CmsEntryListFormPresenter.ts:199-291` and `WbPageListFormPresenter.ts:161-263`: about 150 lines that know nothing of CMS or pages. New `ListFormState` in `NM/admin/presentation/ListQuery`, exported for the bridges; loading, sort and folder logic stays in the presenters. `CmsEntryListWhere.tsx` and `WbPageListWhere.tsx` share one component.
- One `LanguageLabel` domain class for "Any language", the name, else the code (`MenuEditorPresenter`, `LanguageCopiesPresenter`, `MenuSummaryDataSource`, `NavigationSettingsPresenter`).
- One selection for the edit token and one for the save warnings with its mapper (six and two copies in the gateways).
- `config/types.ts`: `NodeTypeProps` extends `NodeTypeConfig`, `SettingsFieldProps` extends the settings config.
- `MenuSettingsPresenter.ts:493` uses the shared duplicate reason instead of its own text. Repeated reason texts move to `SHARED_REASONS`; "Mark as reviewed" is declared once.

## Task 8: `refactor(navigation-menus): remove unused admin code`

- View model fields no view reads, after a check of every usage: `fixErrorIds`, `incompleteIds`, `focusErrorRequest`, `failedLabels`, `liveCount`, `totalCount` (build status only), `BuildLanguageLine.errorMessage`, `generatedKey`, `NodeTreeVm.canMove`, `MoveInCopyDialogState.title`, `EditorNotifier.info`, `NodeTypeInfo.languageAware`, and the list, entry, page, new menu, detach, duplicate, create copy and URL template fields named in the review. `CreateCopyVm.preflightLoading` is shown in the dialog instead of removed.
- `NavigationMenusAdmin.tsx:98-99`: remove the two registrations that `MenuListView` repeats in its own container.

## Task 9: `perf(navigation-menus): run each CMS list query once per build`

Approved by the user on 2026-12-23. The build runs menu by menu, and unedited language copies hold the same CMS list queries, which have no language filter. Ten languages with five list nodes run 50 queries instead of 5.

- New contract `NavigationNodeReads` in `NM/api/contracts/NodeType`: `once<T>(key: string, read: () => Promise<T>): Promise<T>`. The first call for a key runs `read`; later calls, also while the first still runs, get the same promise. A rejected read is forgotten, so the next menu tries again.
- `NavigationNodeTypeContext` gets `reads: NavigationNodeReads`. `NodeSettings.context` takes it as a second argument.
- `BuildGroupTask.buildMenus` creates one instance per call and passes it through `MenuBuilder` as a new input. It must not live longer: a second pass or iteration has to read fresh data. `PreviewListNodesUseCase` creates one per request.
- `CmsEntryListNodeType.expand` wraps `listPublishedCmsEntries` in `context.reads.once`. The key holds the node type, the model id, `where`, `sort` and `limit`, as JSON with sorted object keys (use the stable JSON the hashes use). A failed result throws inside the read, so it is not kept.
- Titles, URL templates and language values stay per menu: only the entries are shared, and nothing may change them in place.
- Page lists (`WbPageListNodeType`) filter by language, so they do not use it.
- Why the shared result is safe: the group is watched before the build, so an entry changed during the pass requests another pass.
- Test: extend an existing `CmsEntryListNodeType` test: two menus with the same query and one `reads` run one query and still get URLs in their own language. One domain test for `once` (shared, forgotten after a rejection).
- Update the node type docs in `ai-context/core-features-reference.md` if they describe the context.

## Not in this plan

- The repeated page and language reads per syncing copy (`ListPageTranslationsUseCase`, `WbPageListNodeType.mapToLanguage`): `mapToLanguage` has no context, and the cost is small.
- Splitting `MenuEditorPresenter` (2,117 lines), a shared cache class for five admin repositories, text classes for the build and translation cells.
- `/** */` comments: `ai-context/code-style/comments.md` forbids them, the three packages have about 585 in the API alone.
- A sync write between the token check and the write of a save (`UpdateMenuUseCase.ts:148`): needs its own investigation.

## Close out

Per task: the touched test files, `yarn check:test:types -p <package> --report cli`, the commit checks, one scoped review. At the end: ddb for the three packages, os and sql for `records`, `build`, `copies`, `graphql`, a full build, deploy `api` and `admin` to dev, a browser check of delete, create copy, publish, stop, sync and both list forms.
