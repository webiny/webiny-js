# Plan 20: fixes from the branch code check

Source: four read-only reviews of the whole branch at `5f68a74fe3` on 2026-12-23 (loops and reads, API duplication, menu editor, rest of the admin and bridges). Corrected after a review against the code. `NM` = `packages/navigation-menus/src`. Line numbers are as of that commit.

Rules for every task: read `ai-context/code-style` first; tests to a minimum (extend existing cases, one test per behaviour, only for bug fixes); no helpers that wrap use case, repository or logger calls; comments never cite plans; behaviour stays the same unless the item says otherwise. One commit per task.

## Task 1: `fix(navigation-menus): batch watch record reads and skip a needless update`

- `NM/api/features/WatchRecords/WatchRecordRepository.ts:117-223`: `addGroup` and `removeGroup` read every id on its own inside a loop. Take the ids in chunks of `WRITE_CONCURRENCY` (5): one `getLatestEntriesByIdsRepository` read per chunk, then that chunk's writes in parallel. No larger chunks: the read must stay close to the write, because two groups can share a record and a lost write is repaired only by that group's next build. As today, remember the first failure and still process the other ids. The two methods differ only in how they change the group keys; share the loop in one private method.
- `NM/api/features/BuildGroupTask/BuildGroupTask.ts:626`: `settleWatches` calls `groupWatches.add` with ids that were added before the build. Call it only with generated ids that are not in `treeWatchIds`, and not at all when there are none. `settle` still gets the full `watchIds`; it repairs lost ids.
- Test: add a read count to "adds and removes groups by id" in `watchRecords.test.ts`.

## Task 2: `fix(navigation-menus): API bugs from the code check`

- `BuildFingerprint.ts:157`: `nodesByType` skips tombstoned nodes (`excludedFromSync`) with their whole subtree, as `MenuBuilder` and `MenuWatchIds` do. Today a model used only by a removed node marks the menu as outdated until someone rebuilds it. Built copies with tombstones show as outdated once.
- `JSON.parse` without a field name in the build (`NavigationMenuBuildTransformer.ts:21,23`), owner, request and sync state transformers: use `MenuStoredJson.parse`. `SettingsStorageValue` stays as it is: throwing there would block reading, saving and every build, and no path in the app writes a bad value.
- Log the error with the group key before each `continue` that follows a failed read or write: `RebuildAllTask.ts` (no logger today; its `failed` and `continue` results share a branch, log only `failed`), `DuplicateGroupTask.ts:56,67,83,88,96,130,191`, and the silent ones in `BuildGroupTask.run`.
- Dates: `Date.parse` accepts 2026-02-31.
  - `NodeFieldRegistry.ts:97`: keep both patterns, replace `Date.parse` with `UrlTemplateDate.from(value) !== undefined`.
  - `packages/navigation-menus-cms/src/api/domain/EntryListQueryChecker.ts:67`: keep the check and add `DateOnlyCondition.isDay(value.slice(0, 10))`.
- `GetMenuBuildStatusBySystemUseCase.ts:38`: read the members through `GroupMembersRepository`, as the other group use cases do, because the list lags on OpenSearch.
- Tests: one assertion each in the existing fingerprint, node field and list query tests. None for logging, the parser change or the member read.

## Task 3: `refactor(navigation-menus): one place for repeated API rules`

- `MenuGroupRepository.updateSlug` (`:248`) equals `update({ slug })`: add `slug` to the patch, delete the method. Tests that use it: `detach.test.ts:141` (count `update` calls whose patch has `slug`), `duplicateMenuGroup.test.ts:63`, `rebuildAll.test.ts:62`, `buildGroupTask.test.ts:883`, `createMenu.test.ts:111`.
- `ListMenuRevisionsRepository` and `ListStoredMenuRevisionsRepository` do the same read: keep the stored one. The use case returns NotFound for no revisions and picks the five `MenuRevisionRecord` fields explicitly, so stored nodes cannot reach GraphQL.
- The translatable field ids filter exists five times: `NodeFieldRegistry.translatableIds()`.
- The pending sync and last synced hash rules in `SyncGroupCopies.ts:116-126` and `GetMenuCopiesUseCase.ts:161-173` (identical today), and the last synced hash in `GetMenuSourceChangesUseCase.ts:101`: one domain class.
- `BuildFingerprint.diff`: its only production caller is `GetMenuBuildStatusBySystemUseCase.ts:123`, which has the menu. Use `diffStored` there and delete `diff`. The editor then stops reporting contributions added since the build, as the settings page does; the expectations at `fingerprint.test.ts:113-162` change.
- The sync mode list exists four times in the API (type, two schemas, transformer): one const array, the type derived from it. API only.
- Page bridge: `WbNavigationPagesError.from` for the five repeated casts; one root page rule instead of three (`NavigationPageMapper.ts:10`, `WbPageWatchIds.ts:20`, `NavigationPageView.ts:56`), where an empty string counts as no root.
- `NavigationWebsiteSchema.ts:41,119`: `Sha256Hash.fromText(...).prefix(16)` (same hash) and `FlatNodes.flatten`. `CmsModelFingerprint` keeps its own hash: the bridge cannot import `Sha256Hash`.

## Task 4: `refactor(navigation-menus): remove unused API code`

- `getMenuGroupDuplicateStatus` (query, use case, feature).
- `convertFrom` (contract and both implementations).
- `origin` as an input of `PublishMenuUseCase` (`schema.ts`, `NavigationMenuSchema.ts:617-628`, `publishMenu.test.ts:330`); the event keeps `origin`.
- The fallback in `ListMenuRevisionsUseCase.ts:35-50`: `systemSavedOn` and `systemWrites` are always written together.
- `MenuTree.find` (three copies tests use it as a helper: `MenuTree.flatten(tree).find(...)`), `BuildFingerprint.Change`, the branch at `EditorSyncFieldsMerger.ts:131-133`.
- Tests that only proved these go too. `listMenus` stays: it is the only plain list query for API consumers.

## Task 5: `fix(navigation-menus): admin bugs from the code check`

In this order:

- `EditorTreeEdits.updateNode` (`:72`): copy only the path to the node; use a flag per level, as `editChildren`.
- `MenuEditorPresenter.isDirty` (`:1494`) compares JSON strings, so a title typed and cleared again, or overrides set in another order, keep Save on. Make it a computed getter with a structural compare in `EditorTree`: every `EditorNode` field except `targetTitle`, skipping nodes with equal references. Defaults: title `""`, hidden `false`, open-in `"self"`, placement `"children"`, an absent flag `false`, absent overrides `{}`. Do not reuse `UnsavedEdits.describe`: it ignores type and placement, so real edits would leave Save off.
- `QuietReload`: remember an owed reload when `run` is skipped or its answer is dropped, run it when `canReloadQuietly()` becomes true, and forget it on a save, a load or an adopted reload.
- `CopyEditorPresenter.readCopies` (`:601`): when a sync mode change, a sync or a restore started after the read, drop the answer and read again.
- The build end also reloads the open Revisions drawer. `revisions.reload()` does nothing when it is closed; set its `loading` only when there are no rows yet.
- `DeleteMenuPresenter.closeDeleteDialog` (`:156`) and `LanguageCopiesPresenter.closeCreate` (`:268`): ignore a close while the write runs, as `DetachCopyPresenter.close` does.
- `NodeActionsMenu.tsx:56`: a refused clipboard shows an error toast with its own text.
- Tests: one case each in the existing presenter tests. None for the clipboard.

## Task 6: `perf(navigation-menus): fewer reads in the editor`

- Publish with unsaved edits: the save inside it starts a status read that the publish drops, and shows a second toast. Skip both when publishing; keep the preview read. If the publish then fails, show the "saved" toast.
- `CreateMenuCopyGateway`: select only `menu.menuId`; change the result type through gateway, repository and use case.
- Left as they are: the double build end after Stop (the running task can still finish a write, so both reads are needed) and the copies read while the drawer is open (the drawer does not read after Stop or the fallback read).

## Task 7: `refactor(navigation-menus): share the list form logic and labels`

- `CmsEntryListFormPresenter.ts:199-291` and `WbPageListFormPresenter.ts:161-263`: about 150 lines that know nothing of CMS or pages. New `ListFormState` in `NM/admin/presentation/ListQuery`, exported for the bridges. It owns query, data, errors, `onChange`, the kept rows report, the limit and the row methods; the presenters expose it as `form` and keep loading, sort and folder logic. No hooks beyond the existing `ListQueryState` options and the "loaded" callback. Keep the MobX exclusions marked "Not actions". The CMS `update` still loads before `follow`.
- `CmsEntryListWhere.tsx` and `WbPageListWhere.tsx` share one component with the props `form`, `fields`, errors, `loading`, `readOnly` and an optional `note`. The page bridge keeps its label and `data-node-field` wrapper outside.
- One `LanguageLabel` domain class for "Any language", the name, else the code (`MenuEditorPresenter`, `LanguageCopiesPresenter`, `MenuSummaryDataSource`, `NavigationSettingsPresenter`).
- One selection for the edit token and one for the save warnings with its mapper. Check first how many gateways repeat them.
- `config/types.ts`: `NodeTypeProps` extends `NodeTypeConfig`; `SettingsFieldProps` extends `Omit<SettingsFieldConfig, "key">`.
- `MenuSettingsPresenter.ts:493` uses the shared duplicate reason; this changes two visible texts to the ones the rest of the admin shows. Repeated reason texts move to `SHARED_REASONS`; "Mark as reviewed" is declared once.

## Task 8: `refactor(navigation-menus): remove unused admin code`

Check every usage, bridges included, before deleting; a field that only tests read goes with its assertion.

- Only the view model field goes, the internal value is used: `MenuEditorVm.fixErrorIds`, `incompleteIds`; `BuildStatusVm.failedLabels`, `liveCount`, `totalCount`; `BuildLanguageLine.errorMessage`; `NodeTreeVm.canMove`.
- Unused altogether: `focusErrorRequest`, `EditorTreeRowData.generatedKey`, `MoveInCopyDialogState.title`, `EditorNotifier.info`, `NodeTypeInfo.languageAware` with its gateway selection.
- `CmsEntryListFormVm`: `modelId`, `sortFields`, `foldersLoading`. `CmsEntryFormVm` and `WbPageFormVm`: `search`, `options`, `picked`. `WbPageListFormVm`: `folders`, `folderId`, `foldersLoading`, `foldersError`.
- `NewMenuViewModel`: `identifierEdited`, `identifierState`, `languageOptions`. `DetachCopyVm` and `DuplicateMenuVm`: `identifierState`, `error`. `CreateCopyVm`: `languageOptions`, `languageError`, `error`, `preflightLoading`. `UrlTemplateInputVm`: `readOnly`, `previewUrl`, `previewMessage`.
- `NavigationMenusAdmin.tsx:98-99`: remove the two registrations that `MenuListView` repeats in its own container.

## Task 9: `perf(navigation-menus): run each CMS list query once per build`

Approved by the user on 2026-12-23. The build runs menu by menu, and unedited language copies hold the same CMS list queries, which have no language filter. Ten languages with five list nodes run 50 queries instead of 5.

- `NavigationNodeTypeContext` gets one method: `once<T>(key: string, read: () => Promise<T>): Promise<T>`, required. It runs `read` once per key for all menus of one build. Keys are shared by all node types, so each key starts with its node type; say so in the comment. No new public type.
- New internal class `NM/api/domain/SharedReads.ts` implements it:
  - store the promise before awaiting anything, so a second caller joins a running read;
  - on a rejection forget the key, with `promise.catch(...)`, only if the map still holds this promise; no `.finally`, which would create a second, unhandled rejection;
  - return the original promise; a synchronous throw in `read` becomes a rejection.
- `NodeSettings.context(language, reads)` forwards `once`. `MenuBuilderInput` gets `reads: SharedReads`.
- `BuildGroupTask.buildMenus` creates one instance per call, `PreviewListNodesUseCase` one per request. Never a DI singleton: a second pass or iteration has to read fresh data. The group is watched before the build, so an entry changed during a pass requests another one.
- `CmsEntryListNodeType.expand` wraps `listPublishedCmsEntries` in `context.once`. Key: `cmsEntryList:` plus `fast-json-stable-stringify` (already a dependency) of the model id and the parsed `where`, `sort` and `limit`. `throw result.error` happens inside `read`, otherwise a failed result would be kept.
- Only the use case's output is shared. Titles, URLs and generated nodes are still made per menu. Page lists (`WbPageListNodeType`) filter by language and do not use it.
- Test contexts need `once: (_key, read) => read()`: `cmsEntryNodeType.test.ts:133`, `cmsModelNodeType.test.ts:107`, `cmsEntryListNodeType.test.ts:101,329,373`, `wbPageNodeType.test.ts:40`, `wbPageListNodeType.test.ts:77`, `registry.test.ts:155,164,170`, `menuBuilder.test.ts:81,454,456`.
- Tests: extend one case in `cmsEntryListNodeType.test.ts`, which already counts list reads: two `expand` calls with one `SharedReads` and two languages give one read and different URLs. One domain test for `SharedReads`: shared while running, forgotten after a rejection.

## Task 10: `fix(navigation-menus): drop older answers in the menu editor`

From the review of Tasks 5 and 6. Runs after Task 8. Paths under `NM/admin/presentation`.

- `MenuEditor/QuietReload.ts:48-68` compares only `tree` and `token` before it adopts an answer, but the reload also replaces `record` and `group`. A sync mode or identifier changed during the read jumps back. Capture `host.record` and `host.group` too; if one changed, drop the answer and owe the reload.
- `CopyEditorPresenter.readCopies` (`:611`): add a sequence number and drop older answers, as `readOriginal` does. Compare `host.vm.syncMode` before and after the read and read again when it differs: an unpublish or the copies drawer can change it without a write mark.
- `Revisions/RevisionsPresenter.ts:94-106`: a failed background read leaves its error above fresh rows. Keep the read error apart from the delete error and clear it on a successful read. `show()` sets `loading`, so a reopened drawer does not show old rows as current.
- `LanguageCopiesPresenter.test.ts:1021`: remove the `closeCreate()` line, which does nothing now.
- Check in the browser that a focused custom field keeps its focus and text when a quiet reload runs (`NodeFormPresenter.ts:720-729` compares `extensions` by reference).
- Tests: one case each for the first two items in the existing presenter tests.

## Not in this plan

- The repeated page and language reads per syncing copy (`ListPageTranslationsUseCase`, `WbPageListNodeType.mapToLanguage`): `mapToLanguage` has no context, and the cost is small.
- Splitting `MenuEditorPresenter` (2,117 lines), a shared cache class for five admin repositories, text classes for the build and translation cells.
- `/** */` comments: `ai-context/code-style/comments.md` forbids them, the three packages have about 585 in the API alone.
- A sync write between the token check and the write of a save (`UpdateMenuUseCase.ts:148`): needs its own investigation.

## Order

API first: 1, 2, 3, 4, 9. Then the admin: 5, 6, 7, 8, 10. One task after another; several share files.

## Close out

Per task: the touched test files, `yarn check:test:types -p <package> --report cli`, the commit checks, one scoped review. At the end: ddb for the three packages, os and sql for `records`, `build`, `copies`, `graphql`, a full build, deploy `api` and `admin` to dev, a browser check of delete, create copy, publish, stop, sync and both list forms.

## Status (2026-12-23, paused by the user)

- Done and reviewed: Tasks 1-4 (`f7ddf2dbe7`, `f2eef6781e`, `45bcea8a82`, `78958c70b6`), 9 (`58d1a00a36`, `c1b042e905`), 5-6 (`ba4316ad7a`, `8b8cacdfe5`; the review's findings are Task 10).
- Done, not reviewed: Tasks 7-8 (`1d7e24cbb7`, `147288379f`). Look at: `ListFormState` against the two old presenters, and the lost coverage (folders after dispose in both bridges, the check-failure test of `NewMenuPresenter`). `NewMenuPresenter` keeps its own "Any language" constant.
- Open: Task 10, the close out. Dev runs `5f68a74fe3`, before this plan.
