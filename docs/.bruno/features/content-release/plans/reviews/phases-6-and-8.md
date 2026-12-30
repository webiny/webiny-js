# Review: phases 6 and 8

Independent review at commit 1c457d5362. **Applied 2026-12-23**; one fix was replaced (phases 6 and 8, finding 4: the handler remembers the save time instead of reading it again). Documents and code were read, nothing was run. Line numbers refer to that commit.

Both plans are sound. Phase 6 has one blocker, a permission hole that phase 2 shares. Phase 8 has one slot that cannot be built as written.

## Blocker

1. **Marking bypasses folder write rights** (phase-6:81, :122; same gap in phase-2:175). Verified.
   - `describe` uses `GetPageById` and `GetRedirectById`, which check only folder **read** (`api-aco/src/features/cms/decorators/GetEntryByIdWithFlpDecorator.ts:38`).
   - Publishing and updating need folder **write** (`PublishEntryWithFlpDecorator.ts:24`, `UpdateEntryWithFlpDecorator.ts:40`).
   - The run is unauthorized and never checks again, so a folder viewer can get content published.
   - **Fix:** also require `canAccessEntryFolder(flp, folderId, "w")`, as `ScheduleEntryFolderGuard.ts` does. Add a "viewer of the folder" test per type.

## Important

2. **The schedule notice has no title** (contracts.md:947, phase-8:246-248). Verified. The hook gets only `{ namespace, targetId }`, and `TargetReleaseState` has no title, but the text needs it and `ReleaseTarget.title` is required.
   - **Fix:** add `title` to the params; `useScheduleDialog` already has `target.title`.
3. **`useTargetRelease` may not re-render** (phase-8:113). Callers verified, effect inferred. Three callers of `useScheduleDialog` are not observers: WB `pages/MenuItem.tsx:8`, `redirects/MenuItem.tsx`, `PageEditorScheduleMenuItem.tsx`. State that arrives after mount never reaches them, so the normal form opens.
   - **Fix:** the hook subscribes by itself. Test it in a component that is not an observer.
4. **False `editedAfterMarking` on redirects after an automatic revert** (phase-6:174, phase-4:303, :343). Inferred. Switching a redirect changes `revisionSavedOn`, and the new time is read back through a DynamoDB loader without a consistency option (`getLatestRevisionByEntryId.ts:30`). A stale time blocks the Draft until the redirect is withdrawn and marked again. Entries and pages are safe, because publishing keeps the time.
   - **Fix:** `apply` and `restore` of the redirect handler return only once the read by id shows the `savedOn` that `UpdateRedirectUseCase` returned.

## Minor

5. **Undo of a trashed page** (phase-4:345, phase-6:252). Storage verified on DynamoDB. Undo reports "restored" if the page was offline before the run. Restoring it from the trash keeps its published record (`DdbRestoreFromBin.ts:82`), so the released content goes live again. **Fix:** add it to "Known limits".
6. **Autosave race** (phase-8:371). Verified. `autoSaving` clears about when the debounced save starts (`PageAutoSave.tsx:53-57`); the 2-second re-read is a guess. **Fix:** also disable marking while `WbPageLoadingRepository` reports `loadingActions.update`, which `UpdatePageUseCaseWithLoading` already sets.
7. **"New Revision" flashes on every draft while the state loads** (phase-8:370). Inferred. **Fix:** hide it while loading, as `PageNewRevisionDecorator.tsx:21` does.
8. **Undo and Delete keys work on a locked canvas** (phase-8:343). Verified. `KeyboardShortcuts` is mounted without a read-only check (`Preview.tsx:123`, `KeyboardShortcuts.tsx:41`). Nothing is saved, but the canvas can drift from the stored page. Workflows has this today. **Fix:** ignore both when `state.isReadOnly`.
9. **Outdated sentence** (phase-8:200): spec section 2 now has the exception for locked revisions. **Fix:** delete the claim.

## Are the four admin extension points needed? Yes

- **`Editor.setReadOnly`:** `PageReadOnlySync.tsx:19` overwrites the flag, so a second lock cannot survive.
- **`EditRedirectDialogContent`:** neither the dialog nor `FormView` can be decorated.
- **`canSave`:** Save is disabled only by `loading`, which also shows an overlay.
- **`useScheduleDialogNotice`:** hiding the action, as workflows does, or throwing from a decorated `ScheduleDialogPresenter.load` would work, but cannot show the dialog state of design change 17.

## Checked and correct

- **API:** private models without CMS events; rejecting before-handlers; unpublish only by live id; permanent redirect deletion; page-delete events for an only revision; all named event handlers, scheduler namespaces and filters; review sync.
- **Restore:** `RestorePublishRun` covers the only approval check on page publish, and the options reach `PublishEntryUseCase`.
- **Publish paths:** the gates cover the editor's base, workflow and force-publish buttons, both revision drawers, row and bulk actions, and all five callers of the schedule dialog. There is no publish shortcut. WB "select all" publishes only loaded rows, so the known limit is CMS only.
- **Two locks:** composing them works in the CMS presenter, the nested field sets and the page editor.

**Not checked:** a confirmation dialog on top of the open redirect dialog; SQL and OpenSearch trash behaviour; how closely the screens match 1a-1e.

## Verdicts

- **phase-6-pages-and-redirects.md:** approve with edits 1 (lines 81 and 122, tests at 94 and 132; the same in phase-2:175), 4 (with a test) and 5.
- **phase-8-admin-content.md:** approve with edits 2 (also contracts.md:947), 3 (with a test), 6, 7, 8 and 9.
