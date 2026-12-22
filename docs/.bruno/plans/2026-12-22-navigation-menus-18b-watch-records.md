# Navigation menus plan 18b: watch records

Read `2026-12-22-navigation-menus-18-overview.md` first: its Global Constraints apply. Spec sections 1 and 2. `TriggerGroupBuild` does not change.

### Task 3: Watch record model and repository

**Files:**
- Create: `src/api/models/NavigationMenuWatchModel.ts`, `src/api/domain/NavigationMenuWatch.ts`, `src/api/domain/WatchRecordId.ts`
- Create: `src/api/features/WatchRecords/{abstractions,WatchRecordRepository,feature}.ts`
- Create: `src/api/features/Transformers/NavigationMenuWatchTransformer/` (same files as its neighbours)
- Modify: `src/api/domain/constants.ts`, `src/api/features/Transformers/feature.ts`, `src/api/NavigationMenusFeature.ts`
- Test: `__tests__/records/watchRecords.test.ts`

**Interfaces:**
- Produces:

```ts
export const NAVIGATION_MENU_WATCH_MODEL_ID = "navMenuWatch";

/** `w-` plus 32 hex characters of SHA-256 of `watch\n<watchId>` or `group\n<groupKey>`. */
class WatchRecordId { static forWatchId(watchId: string): WatchRecordId; static forGroup(groupKey: string): WatchRecordId; toString(): string }

interface IWatchRecordRepository {
    /** Unique group keys that watch any of the ids. One batched get by ids. */
    listGroupKeys(watchIds: string[]): Promise<Result<string[], NavigationMenuPersistenceError>>;
    /** The given watch ids whose record names the group. One batched get by ids. */
    listNaming(groupKey: string, watchIds: string[]): Promise<Result<string[], NavigationMenuPersistenceError>>;
    /** Empty for a group without a record. */
    getWatchedIds(groupKey: string): Promise<Result<string[], NavigationMenuPersistenceError>>;
    saveWatchedIds(groupKey: string, watchIds: string[]): Promise<Result<void, NavigationMenuPersistenceError>>;
    /** Reads each record right before writing it; creates missing records. */
    addGroup(groupKey: string, watchIds: string[]): Promise<Result<void, NavigationMenuPersistenceError>>;
    /** Reads each record right before writing it; keeps a record left empty. */
    removeGroup(groupKey: string, watchIds: string[]): Promise<Result<void, NavigationMenuPersistenceError>>;
}
```

The model is private with tags `["$publishing:false", "$hidden:true"]` like `NavigationMenuGroupRequestModel`. Fields: `key` text required, `values` text list. A watch-id record holds group keys; a group record holds watch ids.

- [ ] **Step 1: Write the failing tests** (`watchRecords.test.ts`):

```ts
it("finds the groups of any of the ids, each once", async () => {
    await records.addGroup("group-a", ["wbPage:1", "wbPages:any"]);
    await records.addGroup("group-b", ["wbPages:any"]);
    expect((await records.listGroupKeys(["wbPage:1", "wbPages:any", "wbPage:none"])).value!.sort()).toEqual(["group-a", "group-b"]);
});
it("removes one group and keeps the others", async () => {
    // both groups added to "wbPage:1"
    await records.removeGroup("group-a", ["wbPage:1"]);
    expect((await records.listGroupKeys(["wbPage:1"])).value).toEqual(["group-b"]);
});
it("keeps a group's watched ids apart from a watch id of the same text", async () => {
    await records.saveWatchedIds("same", ["wbPage:1"]);
    expect((await records.listGroupKeys(["same"])).value).toEqual([]);
    expect((await records.getWatchedIds("same")).value).toEqual(["wbPage:1"]);
});
it("reads by id and never lists", async () => { /* spy on ListEntriesRepository.execute: 0 calls over every method */ });
it("makes no storage call for an empty list", async () => { /* listGroupKeys([]), addGroup("g", []) */ });
```

- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/records/watchRecords.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement**, following `GroupRequestRepository` for get and full save, and `SyncStateRepository.getMany` for batched gets. `addGroup` skips the write when the record already names the group. Writes run under `forEachWithConcurrency` (5) and return the first failure.
- [ ] **Step 4: Run** the file on `ddb`, `os`, `sql`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(navigation-menus): watch records by target`

### Task 4: `GroupWatches`: keep a group's records right

**Files:**
- Create: `src/api/features/GroupWatches/{abstractions,GroupWatches,feature}.ts`
- Modify: `src/api/NavigationMenusFeature.ts`
- Test: `__tests__/build/groupWatches.test.ts`

**Interfaces:**
- Consumes: `WatchRecordRepository` (Task 3), `GroupOwnerRepository.update(groupKey, patch, ownerToken)`, which returns no value when the token is not the owner's.
- Produces:

```ts
/** "released": another task owns the group; nothing more was written. */
type GroupWatchesOutcome = "done" | "released";
interface GroupWatchesInput { groupKey: string; ownerToken: string; watchIds: string[] }
interface IGroupWatches {
    /** Watches the ids on top of what the group watches already. */
    add(input: GroupWatchesInput): Promise<Result<GroupWatchesOutcome, NavigationMenuPersistenceError>>;
    /** `watchIds` is the whole set. Repairs lost adds; with `remove`, stops watching every other id. */
    settle(input: GroupWatchesInput & { remove: boolean }): Promise<Result<GroupWatchesOutcome, NavigationMenuPersistenceError>>;
}
```

Write order (the reason nothing can leak):
- `add`: owner heartbeat → `watchedIds` = old ∪ new, only when it grows → `addGroup` for ids whose record does not name the group.
- `settle` with `remove`: owner heartbeat → `removeGroup` for watched ids not in the set. Then, with or without `remove`: owner heartbeat → `listNaming` over all watched ids → `addGroup` for ids of the set that are not named. Last, only with `remove`: owner heartbeat → `saveWatchedIds` = the set ∪ ids still named.
- In both, when there is something to add after `listNaming`: owner heartbeat before `addGroup`. When there is nothing to add or save, the extra heartbeats are skipped.

The heartbeat (`owners.update(groupKey, { heartbeatAt }, ownerToken)`) checks ownership. On DynamoDB it also clears the per-request cache that batched and single by-id reads share; without it `addGroup` would re-read the values `listNaming` just cached.

- [ ] **Step 1: Write the failing tests**. Use the real repositories; decorate `WatchRecordRepository` to interfere.
  - `"adds ids once and records them first"`: calls in order `saveWatchedIds`, `addGroup`; a second identical `add` writes no watch record.
  - `"stops watching ids that left the set"`: watched `["a","b"]`, `settle(["b"], remove: true)` → `listGroupKeys(["a"])` is `[]`, `getWatchedIds` is `["b"]`.
  - `"keeps another group on a shared id"`: groups 1 and 2 on `"a"`; group 1 settles with `[]` → `listGroupKeys(["a"])` is `["group-2"]`.
  - `"only repairs without remove"`: watched `["a","b"]`, `"b"` lost from its record, `settle(["b"], remove: false)` → `"a"` and `"b"` both named, `getWatchedIds` still `["a","b"]`.
  - `"remembers an id whose removal was lost"`: `removeGroup` does nothing once → `getWatchedIds` still lists the id; the next `settle` removes it.
  - `"keeps a group another task added after the batch read"`: after `listNaming`, write a second group into the record → after `add` both groups are named.
  - `"writes nothing with a wrong owner token"`: `add` and `settle` return `"released"`, no watch record written. The same when the token is taken away between `addGroup` and the final `saveWatchedIds`.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/groupWatches.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** in the order above.
- [ ] **Step 4: Run** on `ddb`, `os`, `sql`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(navigation-menus): keep watch records of a menu group`

### Task 5: The build task maintains the records

**Files:**
- Modify: `src/api/features/BuildGroupTask/BuildGroupTask.ts` (`runPass`, `buildMenus`, `removeGroup`)
- Modify: `src/api/domain/NavigationMenuBuild.ts`, `src/api/models/NavigationMenuBuildModel.ts`, `src/api/features/Transformers/NavigationMenuBuildTransformer/NavigationMenuBuildTransformer.ts`
- Test: `__tests__/build/buildGroupTask.test.ts`, `__tests__/models/transformers.test.ts`, `__tests__/records/buildRecords.test.ts` (its build fixture gets a non-empty `generatedWatchIds`, which also proves the round trip)

**Interfaces:**
- Consumes: `GroupWatches.add`, `GroupWatches.settle` (Task 4).
- Produces: `NavigationMenuBuild.generatedWatchIds: string[]` (model field: text list, default `[]`).

Steps of one pass, all through `GroupWatches`; `"released"` ends the pass as `released`, a failure as `failed`:

1. Before `syncGroupCopies`: `add` the `MenuWatchIds.collect` ids of the published trees and of the latest trees of the group's copies (records with `source`; `ListLatestMenusRepository`).
2. After `syncGroupCopies`: `add` the ids of `sync.published` and `sync.latest` that were not in step 1. Skip the call when there are none.
3. `buildMenus` saves `generatedWatchIds: output.generatedWatchIds` with each build.
4. After `cleanUp` finished: whole set = ids of step 2's trees ∪ `generatedWatchIds` of the builds read by `builds.getMany(keys)`. `add` it, then `settle` it with `remove` = no entry of a fresh `owners.get(groupKey)` `buildErrors` belongs to a menu this pass builds (`BuildKeyWinners` winners). Losers' and other menus' entries do not count.
5. Slug conflict: `settle` with step 2's set and `remove: false`, then `removeDeletedMenus` as today.
6. `removeGroup`: `settle` with `watchIds: []` and `remove: true`, before it returns `finished`.

A node type of an extension can throw in `watchIds`. Points 1, 2 and 4 collect the ids of each tree on its own: a tree that throws is logged, adds no ids, and makes `remove` false for the pass. `buildMenus` keeps calling `MenuWatchIds.collect` inside its per-menu `try`, so that menu alone gets a build error, as today.

Test setup: `createCopy` writes a settings record without `source`. For a language copy also call `settingsRecords.update(copy.menuId, { source: root.menuId, syncMode: "manual" })`; `manual` keeps copy sync from rewriting its tree. Register `TestListNodeType` for generated ids.

- [ ] **Step 1: Write the failing tests** in `buildGroupTask.test.ts`; `groupsOf(id)` reads `WatchRecordRepository.listGroupKeys([id])`:
  - `"watches the targets of published trees, copies' latest trees and generated nodes"`
  - `"does not watch a node that exists only in a root's draft"`
  - `"stops watching a target after a build without it"`
  - `"keeps watching the live menu's targets when its new build fails"`: build tree A (`testLink:1`), publish tree B whose node type throws, run → `groupsOf("testLink:1")` still names the group; after a good build it does not.
  - `"an old error of an unpublished menu does not keep old targets watched"`
  - `"watches before it resolves"`: in `hooks.onResolve`, `groupsOf("testHook:<id>")` already names the group.
  - `"a target that changes during the build gets a second pass"`: in `hooks.onResolve` once, `NavigationMenuWatchTrigger.execute(["testHook:<id>"])` → `testHook` resolves twice in one run. (Until Task 6 switches the trigger, use `TriggerGroupBuild.execute({ groupKeys })` here; Task 6 changes it.)
  - `"a run continued after a timeout keeps the generated ids of menus built before"`
  - `"a node type whose watchIds throws fails only its menu and removes nothing"`: two menus in the group, the other one is built.
  - `"a slug conflict adds and never removes"`
  - `"a deleted group watches nothing"`: `groupsOf` is `[]`, `getWatchedIds` is `[]`.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/buildGroupTask.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the six points. Leave `systemWatchIds` writes in place; Task 6 removes them.
- [ ] **Step 4: Run** the changed files, `copySync.test.ts`, `rebuildAll.test.ts` and `languageCopies.test.ts` (all in `packages/navigation-menus/__tests__/build/`) on `ddb`, `os`, `sql`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(navigation-menus): builds keep the watch records of their group`

### Task 6: Events use the watch records; the old fields go

**Files:**
- Modify: `src/api/features/WatchTrigger/NavigationMenuWatchTrigger.ts`
- Modify (remove `editorWatchIds`): `CreateMenu`, `UpdateMenu`, `RestoreMenuNodes`, `DeleteMenuRevision`, `DuplicateMenuGroup`, `CreateMenuCopy` use cases, `DuplicateGroupTask`, `MenuSettingsRecords/*`, `NavigationMenuSettingsTransformer`, `NavigationMenuSettingsRecord.ts`, `NavigationMenuSettingsModel.ts`
- Modify (remove `systemWatchIds`): `SyncCopyInBuild`, `BuildGroupTask`, `SyncStates/*`, `NavigationMenuSyncStateTransformer`, `SyncStatePatchMerger.ts`, `NavigationMenuSyncState.ts`, `NavigationMenuSyncStateModel.ts`
- Test: `__tests__/build/watchTrigger.test.ts`. Run as well (real builds, no change expected): `packages/navigation-menus-cms/__tests__/build/cmsNodes.test.ts`, `packages/navigation-menus-wb/__tests__/build/{websiteBuilderNodes,languageCopies}.test.ts`

**Interfaces:**
- Consumes: `WatchRecordRepository.listGroupKeys` (Task 3).
- Produces: `NavigationMenuWatchTrigger.execute(watchIds: string[]): Promise<void>`, unchanged; never rejects.

- [ ] **Step 1: Rewrite the tests** in `watchTrigger.test.ts`. Menus are published and built with `runBuildTask` instead of only created:
  - `"triggers each group that watches one of the ids, once"`
  - `"triggers nothing for an id no menu watches"`, and asserts one `GetLatestEntriesByIdsRepository.execute` call and no other storage call
  - `"triggers nothing for a menu that was never published"`
  - `"makes no storage call for an empty list"`
  - `"never rejects when storage fails"`, with `listGroupKeys` rejecting and with it returning a failed `Result`
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/watchTrigger.test.ts`. Expected: FAIL.
- [ ] **Step 3: Switch the trigger** to `listGroupKeys` → `TriggerGroupBuild.execute({ groupKeys })`. Dependencies: `WatchRecordRepository`, `TriggerGroupBuild`, `Logger`. Change Task 5's second-pass test to the trigger.
- [ ] **Step 4: Remove the old fields** and both `listByWatchIds` methods, `cleanUp`'s "nothing to watch" block, and `SyncStateRepository.updateMany` (its only caller). In tests delete assertions on the fields; where one proved behaviour ("stores the published tree's watch ids…", "deletes the build of an unpublished menu…"), assert the watch record instead. A build then creates no sync state for a root any more; only copies with a `source` get one. Tests of state removal seed theirs with `syncStates.update`; do not add a write to the task for them.
- [ ] **Step 5: Check** `rg "editorWatchIds|systemWatchIds|listByWatchIds|updateMany" packages/navigation-menus packages/navigation-menus-cms packages/navigation-menus-wb --glob '!**/dist/**'`. Expected: no result.
- [ ] **Step 6: Run** every test file `git diff --name-only` lists on `ddb`, `os`, `sql`, and the three build tests of the cms and wb packages. Expected: PASS.
- [ ] **Step 7: Commit** `perf(navigation-menus): events find their menus by key`
