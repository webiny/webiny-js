# Final fix wave, plan 18

Paths are relative to packages/navigation-menus/. Reviewed and corrected against the code on 2026-12-22. Line numbers are as of `433d9577fa`.

## Commit 1: `fix(navigation-menus): large menu groups fit their watch record`
- `src/api/models/NavigationMenuWatchModel.ts`: replace the list field `values` with `valuesJson`, compressed text (`fields.text().compress()`), holding the JSON of the list. No `.list()`, no `.defaultValue([])`. Nothing filters on this field. Why: DynamoDB items are limited to 400 KB; a large group's list reaches it at about 12,000 ids uncompressed, and then the group never builds again.
  - The field needs a new name. Dev can hold watch records written as plain arrays (deleting a menu keeps its emptied records), and the compressed text transform returns a stored array unchanged, so parsing it would fail every build that touches the record. Under a new name the old data reads as absent and is overwritten by the next write. No compatibility code.
- `src/api/domain/NavigationMenuWatch.ts`: `NavigationMenuWatchValues` gets `valuesJson?: string | null` instead of `values`. The domain type keeps `values: string[]`.
- Transformer: write `valuesJson: JSON.stringify(values)`, read with `MenuStoredJson.parse(..., "valuesJson", [])`.
- `src/api/features/BuildGroupTask/BuildGroupTask.ts`, where `run` handles `pass.status === "failed"`: log `pass.error` with the group key at error level, in the `{ error, groupKey }` shape used at :276. The logger is already injected. Today nothing says why a build does not finish.
- No new test: `__tests__/records/watchRecords.test.ts:40-45` already proves the round trip.

## Commit 2: `refactor(navigation-menus): remove what the watch records and target titles made unused`
- `src/api/features/SyncGroupCopies/SyncGroupCopies.ts:201-203`: `statesById.set` is never read again. Delete that write only. Keep the map, and leave `SyncCopyInBuild` and its output alone.
- `src/admin/presentation/MenuEditor/NodeForm/NodeFormPresenter.ts` ~83-87, 398-402, 642-651, 741: delete `SelectedTypeKey`, its reaction, `dropTargetTitle` and `sameSelectedTypeKey`. A loaded title counts only when type and data match, and `applyTypeChange` always resets data and `targetTitle`, so an old title cannot come back. The `reaction` and `compareStructural` imports stay in use.
  - `NodeFormPresenter.test.ts:859-869`: drop the type-change half, keep the reset half and retitle the test.
- One repository for listing a menu's stored revisions, newest first: `ListStoredMenuRevisionsRepository`, method `execute(menuId)`, in `src/api/features/ListStoredMenuRevisions/`, laid out like `ListLatestMenus`. It replaces `MenuRevisionTreesRepository` and `DeleteMenuRevisionRepository.listRevisions`. The existing `ListMenuRevisionsRepository` returns a small record and stays separate. Update:
  - `NavigationMenusFeature.ts:20,139`
  - `SyncGroupCopies.ts:5,42,151,251`
  - `DeleteMenuRevisionUseCase` (new dependency)
  - `DeleteMenuRevisionRepository` and its abstraction: drop `listRevisions` and the transformer dependency if unused
  - `__tests__/build/copySync.test.ts:41,193-205,306`
- `src/api/features/UnpublishMenu/UnpublishMenuUseCase.ts:51`: the comment is true only for the latest revision. Say so.
- `src/api/contracts/NodeType/types.ts:95`, doc of `resolve`: it also receives hidden nodes, for their title only, and must return `live: false` for bad node data instead of throwing, because a throw fails the whole menu's build. This is about bad data only; storage failures still throw on purpose.
- `src/api/domain/MenuSourceChanges.ts:58` and `:95`: a node without its own title is listed as "Untitled" in "What changed since the last sync". Use `title?.trim() || targetTitle` in both places (`??` would let an empty title through).
  - Cover it by editing `node-n` in the existing case at `MenuSourceChanges.test.ts:102`.

## Commit 3: `test(navigation-menus): drop repeated tests`
- `__tests__/models/transformers.test.ts:127-135`: the `not.toHaveProperty("tree")` and `parentId`/`children` assertions repeat `flatNodes.test.ts`. Delete; keep lines 126 and 136; drop the import at 25.
- Same file `:369-410`: keep only the record without `resolvedNodes` and retitle; the round trip repeats `buildRecords.test.ts`.
- `__tests__/build/menuBuilder.test.ts:160-168` "removes a hidden node with its children" repeats the case at 128. Delete it, add `link("link-1", "/a")` to the case at 128 and expect `["link-1"]` at 148.
- `__tests__/build/buildGroupTask.test.ts:432,443`: drop the two added watch assertions and retitle; `:546-564` in the same file covers removal.
- `__tests__/records/watchRecords.test.ts:15,34`: drop the `ListEntriesRepository` spy and its imports, and retitle; `watchTrigger.test.ts` "reads by key only" covers the read path.
