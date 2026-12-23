# Navigation menus 21: a save must not overwrite a write that landed meanwhile

## Problem

`UpdateMenuUseCase` and `RestoreMenuNodesUseCase` compare the edit token with the stored menu (`StaleMenuGuard`), then validate, then write. A sync or another editor that writes between the check and the write is overwritten, and both writes report success. After a lost sync the sync state still says "synced" (`lastSyncedSourceHash`), so the change comes back only when the source changes again or someone runs "Sync now".

Reproduced on DynamoDB: a system write during `settingsRecords.get` of a save succeeded, the save succeeded, and the synced node was gone.

`UpdateMenuRepository` already refuses a write when the latest revision differs from `input.base` (revision id and `savedOn`). Sync and detach pass `base`; these two use cases do not.

## Task 1: pass `base`, report the conflict as stale

Files, all under `packages/navigation-menus/src/api/features`:

- `UpdateMenu/UpdateMenuUseCase.ts` and `RestoreMenuNodes/RestoreMenuNodesUseCase.ts`
  - Pass `base: { revisionId: current.latestRevisionId, savedOn: current.savedOn }` to the repository, where `current` is the token the guard checked.
  - When the repository fails with `NavigationMenuChangedError`, read the menu again with `getMenu` and run `guard.check` with the fresh token against the editor's token. Return the resulting `NavigationMenuStaleError`, so the cause (`sync`, `editor`, `publish`) and "saved by" are right and the admin shows its existing dialog. When the second read fails, return its error. When the guard finds no difference, return the original `NavigationMenuChangedError`.
  - The second read happens only after a conflict. Keep the code inline in both use cases: no helper around the repository or the guard.
- `UpdateMenu/abstractions/UpdateMenuRepository.ts`: the comment on `base` says "System writes only"; correct it. Use `//`, not `/** */`, for the changed comment.
- `domain/errors.ts`: the message of `NavigationMenuChangedError` says "while the system write was prepared"; change it to "while the write was prepared". Update any test that asserts the old text.

No admin change, no GraphQL change, no extra read in a save without a conflict.

## Tests

Extend existing files, one test per use case:

- `__tests__/useCases/updateMenu.test.ts`: a `WriteMenuBySystemUseCase` write lands during the save, after the guard. The save fails with `NavigationMenus/Menu/Stale`, cause `sync`; the stored tree is the system's.
- The existing test file of `RestoreMenuNodesUseCase`: the same for a restore.

Trigger the overlapping write from a `MenuTreeValidator` or `MenuSettingsRecordRepository` decorator (pattern: `HookedWatchRecordRepository` in `__tests__/records/watchRecords.test.ts`). In restore the settings record is read before the guard, so the hook must sit in the validator there. Run both tests before the change and see them fail.

## Not in this plan

- The gap between the repository's last read and its write: CMS storage has no conditional writes.
- A sync that writes between the check and the publish in `PublishMenuUseCase`: nothing is lost, the published revision may hold changes the editor has not seen.

## Close out

The touched test files on ddb, sql and os, one after another; type check; commit checks; a review of the diff; full build; deploy `api` to dev; a short check on dev that a normal save and a stale save still behave.
