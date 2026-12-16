# Navigation menus plan 6 — review 1 (Fable 5.2, 2026-12-04)

Plan at `fddf25991b`. Counts: Critical 1, Important 9, Minor 11. Verdict: ready after fixes. No accepted decision is unworkable. "l.N" = plan line at review time; paths under `packages/`.

## Critical

**C1. A sync write silently overwrites an editor save made during the pass (Tasks 11, 14, 15).** The step reads every copy's latest tree once (l.384) and writes copies one after another; `WriteMenuBySystemInput` is `{ menuId, tree?, systemStamp }` (l.282) and its repository re-reads the latest revision and merges the given tree over it (`navigation-menus/src/api/features/UpdateMenu/UpdateMenuRepository.ts:40-74`). A translator's save between the bulk read and that copy's write passes the stale guard and is replaced by a tree from the older snapshot. Fix: `WriteMenuBySystemInput` gains `base: MenuWriteBase { revisionId: string; savedOn: string }`, required with `tree`; the repository compares it with the latest it reads and returns a "changed" failure without writing; `SyncGroupCopies` leaves that copy unhandled (no hash, no `syncHandledAt`, no `syncErrors`) and returns `continue` after the other copies. Task 15 test (decorator saves as an editor between read and write: the editor's tree survives, the next iteration syncs on top) and a Review Focus item.

## Important

**I1. Sync decisions use settings records from the list index.** The pass merges `listByGroup` with the direct read of touched menus and keeps the listed copy (`BuildGroupTask/BuildGroupTask.ts:322-340`); Task 14 hands those `records` to the step (l.366); `GroupMembers` does the same union (l.199). On OpenSearch a listed record can carry the old `syncMode`, `adoptRequestedAt` or `groupId`: an unpublish that switched to `draft` is republished; a switch to `publish` is not adopted; the old group rebuilds a just-detached copy under the old slug. Fix: `GroupMembersRepository` takes only ids from `listByGroup` ∪ touched ids, then one `getMany(ids)` filtered by `groupId`; `runPass` uses it for `records` and `menuIds` (Task 14 Files); detach names the menu in the old group's trigger. `yarn test:os` cases in Tasks 16 and 20 with a hiding decorator returning the pre-write record.

**I2. Unpublish/rollback must switch the mode before the publish state changes (Task 16, l.421).** Use cases write, then publish the build event (`UnpublishMenu/UnpublishMenuUseCase.ts:55-61`, `PublishMenu/PublishMenuUseCase.ts:70-78`); a crash or fast task between the two writes republishes the copy. Fix: "the record is set to `draft` first, then the unpublish / rollback publish, then the event"; test with a failing unpublish repository (mode already `draft`).

**I3. A system publish without a new stamp is reported as "another editor", naming the editor themself.** Publish keeps `savedOn`/`savedBy` (`api-headless-cms/src/features/contentEntry/entryDataFactories/CreatePublishEntryDataFactory/CreatePublishEntryDataFactory.ts:60,65`); only `publishedRevisionId` changes, which the guard maps to cause `editor` (`StaleMenuGuard/StaleMenuGuard.ts:8-17`); Task 1 adds `savedBy`/`savedOn` of the latest revision (l.60-66). `publishWhenTranslated` hits it every time. Fix in Task 1: cause `"sync" | "editor" | "publish"`: stamp differs → `sync`; `savedOn` or `latestRevisionId` differs → `editor` with who/when; only `publishedRevisionId` differs → `publish`, no who/when. Task 14 test; Task 27 note for the designer (brief section 8 has two wordings).

**I4. Editor-mode limits block every save of a copy that sync pushed over them.** `maxDepth`/`maxListNodes` are checked on the whole tree of every editor save, tombstones included (`MenuTreeValidator/MenuTreeValidator.ts:116-124,136-147`); spec 5.5 allows sync to push a copy over the list limit; brief: "Never block saving". Fix: add `MenuTreeValidator.ts` to Task 10; in editor mode both limits are reported only when the save makes them worse than `previousTree`; tombstones not counted. Tests: a copy at 23 list nodes saves a title; adding a 24th fails.

**I5. "Moved" = "index among siblings changed" (l.263) clears markers on untouched nodes.** Inserting/deleting one node (or appending a tombstone) shifts later siblings, which lose `changedBySync`/`movedBySync`. Fix: moved = parent id changed, or outside the longest common subsequence of ids present under that parent in both trees (new nodes and tombstones ignored). Tests: inserting a node above a flagged sibling and deleting a sibling keep the flags.

**I6. A failed duplicate can be invisible, and its slug stays taken (Tasks 22–24).** The menu list is built from menus only (`ListMenus/ListMenusUseCase.ts:33-80`). If the task trigger fails after `groups.create` (l.575) or the task dies before the root exists, there is a `duplicating` group with no menu: no row, no Retry, slug blocked. A root delete while the task runs removes the group, the task still creates copies, and its final `groups.update` would recreate the record (`GroupOwners/GroupOwnerRepository.ts:157-171`). Fix: (a) `DuplicateMenuGroupUseCase` creates the new root menu and its settings record itself (id = new group id), then triggers; the task creates only copies; `rootTitle` leaves its input. (b) A trigger failure returns the error and leaves the visible `duplicating` root for Retry. (c) `MenuGroupRepository.update` returns `NavigationMenuNotFoundError` for a missing record; the task ends `done` when the new group is gone. Tests for each.

**I7. Task 23's last assertion contradicts spec 5.3 and Task 15.** l.560 "publishing the new root and building syncs and publishes the new copy"; duplicated copies have no adopt request and an empty hash; spec 5.3: nothing is published until the new root is published and changes; Task 15: a no-change sync writes only `lastSyncedSourceHash` (l.404). Fix: "publishing the unchanged new root publishes no copy; after a root change and publish the `publish` copy syncs and goes live".

**I8. Flag rule for nodes a sync adds is ambiguous (Task 12, l.320).** Reads as always `needsTranslation`; a titleless `languageAware` node with an equivalent target needs no translation (clone rule, l.183). Fix: "a new source node is built by the clone rule of Task 6 (same flags, `missingTranslation` on a `null` mapping) and gets `changedBySync`"; test with a titleless `testPage`.

**I9. Decision 2 is tested for one operation only.** Only Task 8 has a permission case (l.225). Fix: add `__tests__/useCases/permissions.test.ts` to the Files of Tasks 9, 16, 17, 18, 19, 20, 24 with one "not authorized" case per operation, plus "switch to `publish` without publish permission" (Task 16); Task 11 keeps "an identity without any permission is not stopped in `WriteMenuBySystem` / `SystemPublishMenu`". Review Focus 8 = the matrix of l.18.

## Minor

- **M1.** `doneMenuIds` survives a `continue` (`BuildGroupTask.ts:133,441-443`): a copy built in iteration 1 and published by the sync step in iteration 2 is not rebuilt. `SyncGroupCopiesOutput` gains `publishedMenuIds`; `runPass` removes them from `doneMenuIds`.
- **M2.** The sync step writes no heartbeat (l.384); the owner is stale after 5 minutes (`domain/constants.ts:18`). Write `heartbeatAt` after each copy, in the same owner update as `syncErrors`/`syncHandledAt`.
- **M3.** `holdsPatch` checks key presence (`TriggerGroupBuild/TriggerGroupBuild.ts:32-42`); for the sync maps a racer can put back an older time. Task 3: for `syncRequestedAt`/`syncSuggestedAt` the stored value must be ≥ the patch value; test with an earlier value under the same id.
- **M4.** Task 13: a non-null mapping replaces `data` and sets `changedBySync` only when the mapped data differs; otherwise a dead node's marker returns after every "Mark as reviewed" and a new revision is written each build. Test.
- **M5.** `isPublishPending` (l.133): menu stamp is `null` when absent (`Transformers/NavigationMenuTransformer/NavigationMenuTransformer.ts:28`), state stamps `undefined`/cleared. Case "latest without a stamp is never pending"; the sync state transformer returns `undefined` for cleared stamps.
- **M6.** Task 10: `sourceTitleBefore` is dropped whenever the saved node has no `needsTranslation`; a node whose previous version is a tombstone is taken whole from the previous tree (content, no children), whatever the client sent.
- **M7.** Split Task 15 into "sync and forced sync (with `MenuRevisionTrees`)" and "re-map and crash healing". Task 23 names its helper (`__tests__/helpers/runDuplicateGroupTask.ts`, like `runRebuildAllTask.ts`; `runBuildTask` is bound to the build task, `src/testing/runBuildTask.ts:27-34`) and states copies are created with `forEachWithConcurrency` (limit 5), timeout checked between batches.
- **M8.** GraphQL types not existing and not marked new: `NavigationMenuRecordResponse` (only `NavigationMenuRecord`, `graphql/NavigationMenuSchema.ts:96-101`), `NavigationMenuCopyInput`, the `…CopyPreview…`, `…Copies…`, `…SourceChanges…`, `…SlugCheck…`, `…DuplicateStatus…` responses and items, `NavigationMenuGroupPatch` (Task 22). Mark "new" with fields in each task.
- **M9.** Decisions section still says "Recommend … Alternative": rewrite as decided. Task 14 Consumes lacks Tasks 8 and 10. Task 15 "Adopt, sync or re-map that changed the tree → one write" → "adopt pending, or a changed tree → one write".
- **M10.** Sync maps, `syncErrors` and `buildErrors` keep entries of deleted/detached copies: clear a menu's `syncErrors`/`buildErrors` when its deletion is handled and when it is no longer a member. System mode still enforces `dataSchema`, children, placement and node fields (`MenuTreeValidator.ts:195-253`), so an untouched copy-only node can block a sync: the `syncErrors` message names node id and code; test.
- **M11.** `MenuRevisionTrees` reads and parses every root revision (`DeleteMenuRevision/DeleteMenuRevisionRepository.ts:31-41`): keep one read, hash newest first, stop at the first match. The build overwrites `systemWatchIds` with published + generated ids on the next pass (`BuildGroupTask.ts:471-478`), so a system-written draft's ids last one pass while spec 5.3 says "every revision the task wrote": state which is intended.

## Review Focus — add

8. Permission matrix of Decision 2 (I9). 9. An editor save during a sync pass is never overwritten (C1). 10. Publish-only system change gives cause `publish` (I3). 11. OpenSearch: mode switch, unpublish and detach right before a build use directly read records (I1). 12. A failed duplicate is always visible and retryable (I6).

## Verified without finding

Write order and healing match spec 5.9/5.11; system publish triggers nothing (`BuildTriggers/OnMenuPublished.ts:15-17`); `UpdateMenuRepository` never writes `systemStamp`; validator mode `"system"` and `NavigationMenuStorageInput.systemStamp` exist; `mapToLanguage`/`languageAware` on the contract and all seven types; `convertFrom` not needed; builder skips tombstones; cited line ranges match; `ListPageTranslationsUseCase` behaviour fits; task order consistent; no new storage keys or formats.

## Not verified

`TranslatePageUseCase.ts:61-65` (Decision 4 premise) not opened; OpenSearch list results return indexed documents (I1) — assumption, confirm with the hiding-decorator test on `yarn test:os`; identity of revisions written inside a background task; timing estimates.

## Scoped check (2026-12-04)

All 21 findings of review 1 applied; renumbering clean. No Critical; Important 3, Minor 9. All applied to the plan.

- **I-1.** C1 compare and write are two storage calls (CMS update is an unconditional put, `api-headless-cms-ddb/src/operations/entry/DdbUpdateEntry.ts:74-144`). Ruling: window accepted, same exposure as two editors saving at once; stated in Review Focus 9, Task 11 and Task 28.
- **I-2.** Duplicate request writes in the order of `CreateMenuUseCase` (menu, group, record; `CreateMenuUseCase.ts:83-104`); Review Focus 12 says "visible once the root is written" (Task 24).
- **I-3.** Test callers of `SyncStateRepository.save` (`rebuildAll.test.ts:200,225`, `buildRecords.test.ts:219-222`) switch to `update` and run in Task 2.
- **M-1.** A copy whose system write fails as changed is not published in that pass (Task 15).
- **M-2.** `DuplicateGroupTask/types.ts` is created in Task 24, not Task 25.
- **M-3.** The `deletedMenuIds` filter of `BuildGroupTask.ts:340` stays (Task 14).
- **M-4.** `namesMenus` (`TriggerGroupBuild.ts:68`) also covers the new maps (Task 3).
- **M-5.** Task 1 names the error constructor, runs `errors.test.ts` and `publishMenu.test.ts`, and flips `updateMenu.test.ts:147` to `publish`.
- **M-6.** The validator still descends when an unreported depth issue is skipped (Task 10).
- **M-7.** Task 14 test wording: a copy built in an earlier iteration and then published by the step is rebuilt.
- **M-8.** Sync-added nodes: `createNodeId()` gives `id`; `sourceNodeId` is always the source id (Task 12).
- **M-9.** The same-language build error carries `at` (Task 22).
- **Task 5 helper.** `testPageTranslations` shape, a `mapToLanguage` recorder, reset, and per-test registration of `testPage`.
