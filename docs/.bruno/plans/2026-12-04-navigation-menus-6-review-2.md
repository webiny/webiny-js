# Navigation menus plan 6 — review 2 (Fable 5.2, 2026-12-04)

Plan at `73d6168f97`. Counts: Critical 0, Important 8, Minor 10. Verdict: ready after fixes. No accepted Decision is unworkable; the controller rulings (accepted compare-and-write window; `systemWatchIds` behaviour) stand. "l.N" = plan line; `NM/` = `packages/navigation-menus/`. Not applied yet (user paused after the review).

## Important

**I1. Tombstones kept inside their parent make the validator reject saves and syncs (Tasks 10, 12).** `childrenNotAllowed` is raised in every mode when a node that expands or disallows children has children (`NM/src/api/features/MenuTreeValidator/MenuTreeValidator.ts:228-235`). Editor side: Task 10 appends a tombstone to its previous parent (l.273) before validation (l.261); a copy editor turning a node with source-linked children into a list type (allowed, spec l.354) gets every save rejected on a node they cannot see. Sync side: Task 12 keeps tombstones in their parent (l.335); if the source turns that parent into a list, every system write fails and the copy never syncs again. A tombstone whose source node is gone is never dropped. Fix: tombstones always live at the end of the root level (matched by `sourceNodeId`, position carries nothing) in `mergeEditorSyncFields` and `syncCopyTree`; `syncCopyTree` drops a tombstone whose source node is gone; the validator checks only shape and unique id on `excludedFromSync` nodes (add to Task 10 Files). Tests: type change to `testList` on a node with a linked child saves; a sync after the source turned the parent into a list writes; a tombstone of a removed source node disappears.

**I2. Linked copy nodes whose source sits under a tombstoned subtree have no rule (Task 12, l.335).** "Ungroup" case: children moved out, group deleted; only the group gets a tombstone (l.273); the next sync skips the source group "with its subtree" and could drop the children (translations included) forever. Fix: "a linked copy node whose source node lies inside a tombstoned subtree stays where it is in the copy (content still synced, position kept, no `movedBySync`)"; Task 12 test; same rule in `diffSourceChanges` (no `moved`/`removed`).

**I3. A detached menu's tombstones come back to life in its new copies (Tasks 6, 12, 20, 21).** Detach leaves the tree; sync fields go on the next editor save (l.539); the published revision keeps them. Clone reads the root's published revision (l.233) and `cloneMenuTree` keeps every node with "no other sync field" (l.193), so a node deleted in the detached menu is live in the new copy. Fix: pure `domain/sourceTree.ts` that drops `excludedFromSync` nodes with their subtree and strips sync fields; apply to the source tree in Tasks 6, 8, 9, 12, 13, 15, 20 and before hashing a source. Tests: Task 6 (source tombstone not cloned), Task 27 (detach `fr`, clone into `it`: deleted node absent).

**I4. None of the ~12 new GraphQL operations is run through GraphQL.** Tasks 8, 9, 17–21, 24 change `NavigationMenuSchema.ts` and `__tests__/graphql/menuQueries.ts` but test via the container (l.222, 246, 446, 462, 481, 510, 535, 584); existing operations are covered in `NM/__tests__/graphql/menus.test.ts:127-447`. Fix: `NM/__tests__/graphql/copies.test.ts`; each of those tasks adds one happy-path call per operation and one error shape and runs the file.

**I5. A pass already running can publish a copy with a stale mode or membership (Tasks 14, 15, 17, 21).** The step decides from records read at pass start (`NM/src/api/features/BuildGroupTask/BuildGroupTask.ts:322-345`), then works copy by copy (l.398); before a publish it re-reads only the owner. An editor unpublishing a `publish` copy during a root-publish pass (mode `draft` first, l.449) can see it synced and republished; detach and delete have the same window. Fix: before `SystemPublishMenu`, read that copy's settings record by id (one get, only for copies about to publish); skip when no longer a publishing-mode copy of this group. Test: decorator switches the mode between the step's read and the publish.

**I6. `MenuRevisionTrees` is a storage call inside the copy loop (Task 15, l.416-417).** `findByTreeHash(menuId, hash)` runs once per distinct `lastSyncedSourceHash`, each reading every root revision (`NM/src/api/features/DeleteMenuRevision/DeleteMenuRevisionRepository.ts:22-45`). Fix: `findByTreeHashes(menuId: string, hashes: string[]): Promise<Result<Map<string, NavigationMenuNode[]>, …>>`, called once before the loop for the copies that will sync; skipped when none syncs or no hash is set.

**I7. Tasks 10 and 14 too big; 18 and 22 bundle unrelated work.** Split Task 10 into 10a `mergeEditorSyncFields` (pure), 10b validator limits and tombstone checks, 10c use-case wiring and trigger. Split Task 14 into 14a `runPass` on `GroupMembers` with an empty step (existing build tests green), 14b state, adopt and publish. Task 18: move `OnMenuRevisionDeleted` to its own task. Task 22: split same-language builds from error-map and orphan-state cleanup.

**I8. A failed `TriggerGroupBuild` after the request's writes is unspecified (Tasks 8, 10, 17, 21; l.233, 274, 449, 539).** Returning the error cannot be retried (second clone → `NAVIGATION_MENU_LANGUAGE_TAKEN`, second detach → `NAVIGATION_MENU_NOT_A_COPY`). The trigger stores the request before starting the task (`NM/src/api/features/TriggerGroupBuild/TriggerGroupBuild.ts:70-95`) and `adoptRequestedAt` stays set. Fix (Global Constraints): "once the request's own records are written, a trigger failure is logged, as in `NM/src/api/features/BuildTriggers/OnMenuPublished.ts:39-44`, and the operation succeeds; `syncMenuCopy` and `retryMenuGroupDuplicate`, whose whole effect is the trigger, return it". Tests: clone and detach with `NoopTaskService.nextFailure` succeed.

## Minor

- **M1.** Task 2 misses `save` callers `NM/__tests__/build/watchTrigger.test.ts:51-53,64-66` (in the run list, not in Files, l.86).
- **M2.** The owner update after each copy is unconditional (l.398): write it only when the copy had a write, a `syncErrors` entry to set/clear, or a `syncHandledAt` to record.
- **M3.** `SystemPublishMenu(latest.id)` (l.398) must use the revision the write returned; the `publishWhenTranslated` flag count comes from the written tree; a failure in steps (1)–(3) ends that copy's turn without a publish (Task 16 relies on it).
- **M4.** Task 16 crash healing (l.435): "after step (3)" is the owner `syncHandledAt` write (spec l.362) → failing `GroupOwnerRepository.update`; the step-(2) decorator fails only patches carrying `pendingStamp`.
- **M5.** Task 21 "detaching twice with the same slug (retry) succeeds" (l.542) contradicts "copy only": reword to "a detach whose record update failed (decorator) succeeds when repeated"; say what a retry with a different slug does to the existing group `menuId` (updates its slug).
- **M6.** `MenuLanguageMapper.execute` rejects on a throwing type (l.169); return `Result<MappedNodeData, NavigationMenuPersistenceError>`, catching inside the per-type task (`forEachWithConcurrency` tasks must not throw, `packages/utils/src/forEachWithConcurrency.ts:1`); move `MappedNodeData` to `domain/MappedNodeData.ts` (pure functions of Tasks 6, 12, 13, 20 import it).
- **M7.** Task 25 (l.608): "slices of 10, `isCloseToTimeout()` after each slice" (`forEachWithConcurrency` has no batch boundary); test "menu exists, record missing"; end with `TriggerGroupBuild({ groupKeys: [newGroupId], touchedMenuIds: <new copy ids> })`; re-read the group before each slice so a root delete stops the task early.
- **M8.** Decision 3 "no such revision → no 'was' text" (l.19) untested: Task 15 test deleting the old root revision, then syncing.
- **M9.** `doneMenuIds` is mutated in place and reused for `continue` inputs (`BuildGroupTask.ts:62-63,133,196-202`): "remove `publishedMenuIds` in place, not by reassigning".
- **M10.** Task 28 roadmap notes: task-written revisions carry the task identity's `savedBy` (`NM/src/api/features/Transformers/NavigationMenuTransformer/NavigationMenuTransformer.ts:30-34`) — admin must not show it as the last editor; `wbPage.mapToLanguage` reads a list query (`packages/navigation-menus-wb/src/api/features/ListPageTranslations/ListPageTranslationsRepository.ts:37-65`) — on OpenSearch a build triggered by the translation's publish can miss it, so `missingTranslation`/`publishWhenTranslated` wait for the next build.

## Verified without finding

Crash after each of steps (1), (2), (3) for sync and adopt heals as planned; a `NAVIGATION_MENU_CHANGED` copy then `continue` reruns cleanly; owner re-reads and heartbeats fit `OWNER_STALE_AFTER_MS`; empty `lastSyncedSourceHash` gives a no-op first sync; `createCopy` test helper copies have no `source`; harness supports the planned decorators, `beforeIteration` and per-handler identity; Decision 4 premise holds (`TranslatePageUseCase.ts:55-66`); translation events reach the group through the root page id; cited line ranges match.

## Not verified

Identity under which CMS writes run inside the build task; OpenSearch list lag in tests (decorators make cases independent); `savedOn` string equality between `GetLatestEntriesByIds` and `GetLatestRevisionByEntryId`; `allowsChildren` of real node types; no tests run.

## Scoped check (2026-12-04)

All review 2 fixes applied; renumbering clean. No Critical; Important 1, Minor 9. All applied to the plan.

- **Important 1.** Detach retry no longer relies on `groups.create` overwriting (SQL plain insert, `SqlCreateEntry.ts:43`): `groups.get` → `create` when missing, else `updateSlug` when the slug differs. Verified: `MenuGroupRepository.updateSlug` exists and has no lock check (the lock is in `ChangeMenuSlugUseCase.ts:41-75`) (Task 25).
- **Minor 1.** Task 19 crash-healing cases ordered by step (1), (2), (3), each with its decorator.
- **Minor 2.** "Ungroup" nodes are placed by the copy-only rule; `movedBySync` only when their copy parent is gone or cannot take children (Task 14).
- **Minor 3.** The re-read before a system publish re-checks group membership and the publish rule for the re-read mode (Task 17).
- **Minor 4.** `findByTreeHashes` takes `state.lastSyncedSourceHash`, else `record.clonedSourceHash` (Task 18).
- **Minor 5.** GraphQL tests: one happy path per operation, at least one error shape per task (Global Constraints).
- **Minor 6.** Sync fields listed next to `toSourceTree` (Task 4).
- **Minor 7.** `MenuLanguageMapper` takes a flat list from `flattenNodes` (Task 5).
- **Minor 8.** Task 15 consumes Task 14's `CopyTreeChange`; Review Focus 1 names Task 12.
- **Minor 9.** Task 1 modifies `domain/MenuEditToken.ts`; Task 32 publishes the detached `fr` before reading it.
