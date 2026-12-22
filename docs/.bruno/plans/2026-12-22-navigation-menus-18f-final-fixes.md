# Final fix wave, plan 18

Paths are relative to packages/navigation-menus/.

## Commit 1: `fix(navigation-menus): large menu groups fit their watch record`
- `src/api/models/NavigationMenuWatchModel.ts`: `values` becomes compressed text (`fields.text().compress()`), holding the JSON of the list. Transformer: write `JSON.stringify(values)`, read with `MenuStoredJson.parse(..., "values", [])`. Nothing filters on this field. Why: DynamoDB items are limited to 400 KB; a large group's list reaches it at about 12,000 ids uncompressed, and then the group never builds again.
- `src/api/features/BuildGroupTask/BuildGroupTask.ts`, where `run` handles `pass.status === "failed"`: log `pass.error` with the group key at error level. Today nothing says why a build does not finish.
- One assertion: extend an existing case in `__tests__/records/watchRecords.test.ts` only if the round trip is not already proven there. No size test.

## Commit 2: `refactor(navigation-menus): remove what the watch records and target titles made unused`
- `src/api/features/SyncGroupCopies/SyncGroupCopies.ts` ~201-203: `statesById.set` is never read again. Delete, with anything that becomes unused.
- `src/admin/presentation/MenuEditor/NodeForm/NodeFormPresenter.ts` ~83-87, 398-402, 642-651, 741: `SelectedTypeKey`, its reaction, `dropTargetTitle`, `sameSelectedTypeKey`. A loaded title now counts only when type and data match, so nothing needs to drop it. Delete, plus the type-change half of the test at `NodeFormPresenter.test.ts` ~859. First make sure `applyTypeChange` always resets data, so A to B to A cannot bring an old title back; if it can, stop and report.
- `MenuRevisionTreesRepository.listRevisions` does the same as `DeleteMenuRevisionRepository.listRevisions` plus a sort, and its name no longer fits. Keep one repository for listing a menu's stored revisions, newest first, with a fitting name (one abstraction, implementation and feature per file); both users share it.
- `src/api/features/UnpublishMenu/UnpublishMenuUseCase.ts` ~51: the comment is true only for the latest revision. Say so.
- `src/api/contracts/NodeType/types.ts`, doc of `resolve`: it also receives hidden nodes, for their title only, and must return `live: false` for bad data instead of throwing, because a throw fails the whole menu's build.
- `src/api/domain/MenuSourceChanges.ts` ~60: a source node without its own title is listed as "Untitled" in "What changed since the last sync". Fall back to its `targetTitle`.

## Commit 3: `test(navigation-menus): drop repeated tests`
- `__tests__/models/transformers.test.ts` ~127-135: the `not.toHaveProperty("tree")` and `parentId`/`children` assertions repeat `flatNodes.test.ts`. Delete.
- Same file ~369: keep only the record without `resolvedNodes`; the round trip repeats `buildRecords.test.ts`.
- `__tests__/build/menuBuilder.test.ts` ~160 "removes a hidden node with its children" now says the same as ~128. Merge: keep one, with the visible sibling.
- `__tests__/build/buildGroupTask.test.ts` ~428: drop the two added watch assertions; removal is proven in `watchRecords.test.ts`.
- `__tests__/records/watchRecords.test.ts`, first case: drop the `ListEntriesRepository` spy; `watchTrigger.test.ts` "reads by key only" covers the read path.
