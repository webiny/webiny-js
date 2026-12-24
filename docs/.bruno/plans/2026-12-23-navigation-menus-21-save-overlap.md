# Navigation menus 21: a save must not overwrite a write that landed meanwhile

## Problem

`UpdateMenuUseCase` and `RestoreMenuNodesUseCase` compare the edit token with the stored menu (`StaleMenuGuard`), then validate, then write. A sync or another editor that writes between the check and the write is overwritten, and both writes report success. After a lost sync the sync state still says "synced" (`lastSyncedSourceHash`), so the change comes back only when the source changes again or someone runs "Sync now".

`UpdateMenuRepository` refuses a write when the latest revision differs from `input.base` (revision id and `savedOn`), but that check has two holes:

- `UpdateMenuUseCase` and `RestoreMenuNodesUseCase` do not pass `base`. Sync and detach do.
- On DynamoDB and DynamoDB + OpenSearch the latest-revision read goes through a DataLoader that lives as long as the request and is cleared only by the request's own writes. The use case has filled it already, so the repository compares the menu with its own cached copy and never sees a write of another Lambda. SQL reads the row each time.

## Task 1: compare with a fresh read, report the conflict as stale

All files under `packages/navigation-menus/src/api`.

`features/UpdateMenu/UpdateMenuRepository.ts`

- With `input.base`: one `GetEntriesByIdsRepository` call for two ids, `base.revisionId` and the same entry at version + 1. This read has its own loader, which nothing has filled in these flows, and a new revision always gets the latest version + 1. One `//` comment says why it does not read the latest revision.
- Fail with `NavigationMenuChangedError` when the next revision exists, the base revision is missing or its `savedOn` differs. Otherwise the base revision just read is the `latest` for the rest of the method, so a menu published meanwhile gets a new revision.
- Without `input.base` (adopt): the latest-revision read as today.

`domain/errors.ts`

- `NavigationMenuChangedError` carries `latest: { latestRevisionId, savedOn, systemStamp, savedBy } | null`: the next revision when it exists, else the base revision, `null` when neither does. The message no longer says "system write"; the comment above the class goes.

`features/UpdateMenu/UpdateMenuUseCase.ts`, `features/RestoreMenuNodes/RestoreMenuNodesUseCase.ts`

- Pass `base: { revisionId: current.latestRevisionId, savedOn: current.savedOn }`, `current` being the token the guard checked.
- On `NavigationMenuChangedError`: `new NavigationMenuStaleError("editor")` when `latest` is `null`; else `guard.check` with `current` overlaid by `latest` against the editor's token, and its error. Inline in both use cases. The cause is `sync` or `editor`; publishing keeps `savedOn`, so it is no conflict here.

`features/UpdateMenu/abstractions/UpdateMenuRepository.ts`: delete the comment on `base`.

No admin or GraphQL change. A save costs one more batched read of two items.

## Tests

One test per use case, in `__tests__/useCases/updateMenu.test.ts` and `__tests__/copies/forcedSync.test.ts`:

- A single-shot `MenuTreeValidator` decorator runs a `WriteMenuBySystemUseCase` write in a second container (`useHandler().handle()`), as in "keeps a group another task added after the batch read" in `watchRecords.test.ts`. A write in the same container would clear the cache and hide the bug.
- Expected: `NavigationMenus/Menu/Stale` with cause `sync`, and the system's tree when read through the second container.
- Both must fail before the change.

## Not in this plan

- The gap between the repository's last read and its write: CMS storage has no conditional writes.
- DynamoDB reads are eventually consistent: a read shortly after another write can still return the older record. The token check has the same limit. A consistent read needs an option in CMS storage.
- A sync that writes between the check and the publish in `PublishMenuUseCase`: nothing is lost, the published revision may hold changes the editor has not seen.

## Close out

The touched test files on ddb, sql and os, one after another; type check; commit checks; a review of the diff; full build; deploy `api` to dev; a short check on dev that a normal save and a stale save still behave.

## Status (done)

- Built in `adb8c34fd1` and `0af8a0c5f9`, reviewed. Both overlap tests failed before the change.
- Green: the touched test files on ddb, sql and OpenSearch, `__tests__/graphql` on ddb, types, full build.
- `api` deployed to dev. Checked in the browser: a save, a save with an outdated token (dialog), two saves in a row. The overlap itself is covered by the tests only.
