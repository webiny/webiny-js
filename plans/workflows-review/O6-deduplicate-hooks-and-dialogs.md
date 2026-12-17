# O6 — Deduplicate the per-app hooks, dialogs and subclasses

Rules: `no-free-standing-helpers`, `one-class-per-file`, `no-backwards-compat`,
`no-console-in-backend`, `presenter-owns-component-state`.

Depends on **O5** (another planner): it moves the publish rule and `ForcePublishMarkers` into
api-workflows. This plan assumes O5 has landed. Where O5 has not, the step names the
`api-headless-cms-workflows` path to use instead. It also references **O2 phase 1**
(`CmsNamespace`).

## 1. Problem

Verified:

**API, "block while in review" hooks.** Eight event handlers repeat one body: bound-workflow
lookup → in-progress reviews of the target → throw. They add up to 497 lines.

| Package                                             | Hook (lines)                                                                                                                                                        |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| api-headless-cms-workflows `src/features/hooks/`    | `BlockDeleteWhileInReview.ts` (58), `BlockDeleteMultipleWhileInReview.ts` (93), `BlockMoveWhileInReview.ts` (60), `BlockRevisionDeleteWhileInReview.ts` (61)        |
| api-website-builder-workflows `src/features/hooks/` | `BlockPageDeleteWhileInReview.ts` (55), `BlockPageTrashWhileInReview.ts` (56), `BlockPageMoveWhileInReview.ts` (55), `BlockPageRevisionDeleteWhileInReview.ts` (59) |

- `BlockDeleteWhileInReview.ts:19-52` and `BlockPageDeleteWhileInReview.ts:22-49` differ only in
  how they get the namespace and target id.
- Delete, trash and revision delete throw `ReviewActiveOnTrashError` with every blocking review.
  Move throws `ReviewTargetLockedError` with the first one (`BlockMoveWhileInReview.ts:47`).
- The update path already has a core guard,
  `api-workflows/src/features/review/ReviewTargetUpdateGuard/`, that both apps call
  (`BlockUpdateWhileInReview.ts`, `BlockPageUpdateWhileInReview.ts`). Folder change has one too
  (`ReviewTargetFolderChangeGuard`).
- The update guard also checks `WorkflowBypassService`. The removal hooks don't. This plan keeps
  that difference (see Risks).

**API, override on forced publish.** `api-headless-cms-workflows/src/features/hooks/OverrideReviewOnForcedPublish.ts`
(67 lines), `OverrideReviewOnForcedRepublish.ts` (69) and
`api-website-builder-workflows/src/features/hooks/OverrideReviewOnForcedPagePublish.ts` (67)
share one 35-line body (`OverrideReviewOnForcedPublish.ts:22-61`). `diff` shows only the event
type, the namespace and target source, and the word "entry"/"page" in the log message differ.

**API, dead extension point.** The finding is right.

- `CmsEntryReviewNamespace` (`api-headless-cms-workflows/src/features/target/CmsEntryReviewNamespace/abstractions.ts:18`)
  is resolved `multiple` by two handlers, `BlockFolderChangeWhileInReview.ts:15` and
  `BlockUpdateWhileInReview.ts:50`. It has two implementations: `CmsModelReviewNamespace` and
  `api-website-builder-workflows/src/features/target/WbPageReviewNamespace.ts:11`.
- The WB implementation answers only for the page model, but the page model is built with
  `lifecycleEvents: false` (`api-website-builder/src/domain/page/page.model.ts:10`).
- `EntryEventPublisher` publishes nothing for such a model
  (`api-headless-cms/src/features/contentEntry/EntryEventPublisher/EntryEventPublisher.ts:18`:
  `!(model.isPrivate && model.settings?.lifecycleEvents === false)`), so the WB answer is never
  read in production.
- It is only asserted in tests: `api-website-builder-workflows/__tests__/registration.test.ts:104,131-136`
  and `__tests__/target/WbPageAccess.test.ts:4`.

**App, dialog presenters.** `app-workflows/src/review/presentation/actionDialog/ReassignDialogPresenter.ts`
(356 lines) and `ReviewActionDialogPresenter.ts` (501) share 7 byte-identical methods: `dismiss`,
`applyLoaded`, `applyLoadFailure`, `startSubmit`, `finishSubmit`, `applyFieldError` and
`applyDialogError`. That is 35 lines in total, each method 3–9 lines of state assignment. The other
methods (`init`, `submit`, `vm`, `applyConflict`, `dispose`, `begin`) differ.

**Verdict: drop.** `no-free-standing-helpers` says "the same two lines in several classes are fine.
Write them in each class." A shared base class or state object would add a file and an inheritance
level to save 35 lines of trivial assignments. Revisit only if O1 (another planner) merges the
reassign action into the review action flow, which would merge the presenters anyway.

**App, editor dialogs.** Six components are one-line wrappers around `EditorConfirmDialog`, each
8 lines. They differ only in `testId` and, for one, `dismissible={false}`:
`ConflictDialog`, `DeleteStepDialog`, `DeleteWorkflowDialog`, `DeletedDialog`,
`DiscardChangesDialog` and `ReloadWorkflowDialog`
(`app-workflows/src/editor/presentation/editor/components/dialogs/`).
`WorkflowEditorDialogs.tsx:19-27` maps kinds to them. Their seven view-model factories are
separate files in `editor/presentation/editor/dialogs/*.ts` (`conflictDialog.ts`,
`deleteStepDialog.ts`, …; 207 lines). `BlockedDeleteDialog.tsx` (49 lines) has its own body and
stays.

**App, empty per-app subclasses.** There are 10, all `class X extends Shared implements Y {}` with
an empty body:

- `app-headless-cms-workflows`: `features/cache/CmsReviewCacheSyncHandler.ts:9`,
  `features/gateway/CmsReviewChangeMessageHandler.ts:7`,
  `features/gateway/CmsReviewNotificationHandler.ts:7`,
  `features/gateway/CmsReviewRowProvider/CmsReviewRowProvider.ts:7` and
  `features/editorReview/CmsEntryReview.ts:9`.
- `app-website-builder-workflows`: the 5 `Wb*` twins.

Their comments say why: "`createImplementation` stores the abstraction on the class, so each app
subclasses it once (R237)." The shared classes already dispatch on namespace:
`ReviewCacheSyncHandler.ts:15` calls `this.writer.canHandle(namespace)`, and `IReviewContentAdapter`
has `canHandle(namespace)` (`review/content/IReviewContentAdapter.ts:15`).

## 2. Approach

1. **API: one core `ReviewTargetRemovalGuard`**, a sibling of `ReviewTargetUpdateGuard`. It has
   one method that takes the namespace, the target ids, an optional revision id and the action,
   and it returns `Result`. Each app hook shrinks to mapping its event payload and throwing the
   failure. The hooks stay, because each implements a different event abstraction of
   CMS or WB, but each drops to about 20 lines.

   Alternative: one generic handler class registered for several events. Rejected, because event
   handler abstractions are typed per event, and the payload mapping is the per-app part.

2. **API: one core `ForcedPublishReviewOverride`** service (after O5 moves `ForcePublishMarkers`
   to core). Its method `override({ namespace, revisionId })` holds the 35-line body, including
   the logging. The three hooks call it.

3. **API: delete `CmsEntryReviewNamespace`.** The two CMS handlers use `CmsNamespace.fromModel(model)`
   from O2 phase 1 directly. Without O2, use `getCmsNamespace(model)`. Delete
   `WbPageReviewNamespace`.

4. **App: one dialog component for the six confirm kinds.** Move `testId` and `dismissible` into
   `WorkflowEditorDialogVm`. `WorkflowEditorDialogs` renders `BlockedDeleteDialog` for
   `blockedDelete` and `EditorConfirmDialog` for everything else. The seven factory files become
   static factories on one class, `WorkflowEditorDialog`.

5. **App: register each shared class once, with `multiple` dependencies.** Today each app gives
   the shared class its own writer or adapter through a per-app token. Instead:
   - app-workflows declares shared tokens `ReviewCacheWriter` and `ReviewContentAdapter`.
   - Each app registers its implementation under them.
   - app-workflows registers `ReviewCacheSyncHandler`, `ReviewChangeMessageHandler`,
     `ReviewNotificationHandler` and `AppReviewRowProvider` once, with
     `[[ReviewCacheWriter, { multiple: true }]]` or `[[ReviewContentAdapter, { multiple: true }]]`.
     Each picks the item whose `canHandle(namespace)` is true.

   This deletes 8 subclass files and the per-app tokens `CmsReviewCacheWriter`,
   `WbReviewPageCacheWriter` and the `*ReviewRowProvider` tokens. The content adapter tokens stay
   as aliases only if other code resolves them by app (check `grep -rl CmsReviewContentAdapter`);
   otherwise they are deleted too.

   `EditorReviewSession` (2 subclasses) is different. The two have identical dependencies
   (`[TargetReviewPresenter]`), and the per-app tokens exist so that CMS and WB each get their own
   singleton. Replace them with one `EditorReviewSession` token registered once in app-workflows.
   Each app's `useCmsEntryReview` or `useWbPageReview` hook becomes the shared hook.

**DECISION NEEDED: shared `EditorReviewSession` singleton.** One instance would serve both the CMS
entry editor and the WB page editor. They are never open together today, but a future split view
would share state. Recommendation: share it, and reset it in `dispose()` (it already disposes on
unmount). The other option is to keep the two 10-line subclasses and accept them.

## 3. Steps

Each phase is one commit.

### Phase 1 — `ReviewTargetRemovalGuard` (≈ 14 files touched, +4 new, −~330 lines)

1. Create `api-workflows/src/features/review/ReviewTargetRemovalGuard/`, copying the shape of
   `ReviewTargetUpdateGuard/`.
   - `abstractions.ts`:
     ```ts
     export interface ReviewTargetRemovalGuardParams {
       model: string; // namespace, e.g. cms.article, wb.page
       targetIds: string[]; // entry ids; one for single delete, trash and move
       targetRevisionId?: string; // only revisions of this id (revision delete)
       action: ReviewActiveOnTrashAction | "move";
     }
     type GuardError =
       | ReviewActiveOnTrashError
       | ReviewTargetLockedError
       | GetBoundWorkflowUseCase.Error
       | ListReviewsByTargetsUseCase.Error;
     export interface IReviewTargetRemovalGuard {
       check(params: ReviewTargetRemovalGuardParams): Promise<Result<void, GuardError>>;
     }
     ```
   - `ReviewTargetRemovalGuard.ts`, which depends on `GetBoundWorkflowUseCase` and
     `ListReviewsByTargetsUseCase`:
     - An unbound namespace or an empty `targetIds` returns `ok`.
     - List the in-progress reviews for `targetIds`, filtered by `targetRevisionId` when it is
       given. Check whether `ListReviewsByTargetsUseCase` takes a revision filter; if not, filter
       in memory. One query, not a loop.
     - Order the result by the order of `targetIds`, as `BlockDeleteMultipleWhileInReview.ts:66-74`
       does.
     - For `"move"`, fail with `ReviewTargetLockedError` built from the first review (fields as at
       `BlockMoveWhileInReview.ts:47-53`). Otherwise fail with `ReviewActiveOnTrashError({ model, action, reviews })`.
       The blocking review shape comes from `Review.toBlockingReview()` (O2 phase 2), or from
       `toBlockingReview` without O2.
   - `index.ts`, then register the guard in `features/review/ReviewLifecycleFeature.ts`, next to
     `ReviewTargetUpdateGuard`.

   The name says "Removal", and move is included because a move takes the target out of its
   folder. Keep the name for symmetry with the update guard. The other option is
   `ReviewTargetInProgressGuard`; pick one and use it in both places.

2. Rewrite the 8 hooks. Each `handle` does three things: map the payload to `params` (namespace
   via `CmsNamespace.fromModel` or `WB_PAGE_NAMESPACE`), call `check`, and
   `if (result.isFail()) { throw result.error; }`.
   - Dependencies become `[ReviewTargetRemovalGuard]`.
   - `BlockDeleteMultipleWhileInReview` keeps its `AccessControl` filter loop (`:41-47`) before
     calling the guard with the filtered ids.
   - `BlockDeleteWhileInReview` passes `action: permanent ? "delete" : "trash"`. Write it as an
     `if`, because the ternary fits on one line but this keeps the payload mapping explicit.
3. Tests: the hook behaviour is covered by the storage tests
   `api-headless-cms-workflows/__tests__/target/*` and
   `api-website-builder-workflows/__tests__/target/WbPageTrashAndDelete.test.ts`,
   `WbPageRevisionDelete.test.ts`. They must pass unchanged. Add one
   `api-workflows/__tests__/review/ReviewTargetRemovalGuard.test.ts` next to the update guard's
   test (find it with `grep -rl ReviewTargetUpdateGuard packages/workflows/__tests__`). Put it
   in that same file if it is a shared guards file. It needs four cases: unbound → ok; no reviews
   → ok; delete → `ReviewActiveOnTrashError` with reviews in target order; move →
   `ReviewTargetLockedError`.

### Phase 2 — `ForcedPublishReviewOverride` (after O5; ≈ 6 files touched, +3 new, −~120 lines)

1. Create `api-workflows/src/features/review/ForcedPublishReviewOverride/{abstractions.ts,ForcedPublishReviewOverride.ts,index.ts}`.
   - Interface: `override(params: { namespace: string; revisionId: string; label: "entry" | "page" }): Promise<void>`.
   - Dependencies: `ForcePublishMarkers` (core path after O5), `CurrentReviewViewer`,
     `OverrideReviewUseCase` and `Logger`.
   - The body is `OverrideReviewOnForcedPublish.ts:25-60`. The `markers.has` check moves inside.
     The log message is `Could not mark the review of a force published ${label} overridden.`
   - Register it in `ReviewLifecycleFeature`.
2. The three hooks call `this.forcedOverride.override({ namespace, revisionId: entry.id, label: "entry" })`
   after their namespace check. Each drops to about 20 lines.
3. Without O5: create the service in `api-headless-cms-workflows/src/features/publishRule/` instead,
   beside `ForcePublishMarkers`. The WB package already imports from there
   (`OverrideReviewOnForcedPagePublish.ts:6`).
4. Tests: no new file. The existing force publish storage tests in both API packages cover it
   (`grep -rl "overridden" packages/api-*-workflows/__tests__`).

### Phase 3 — Delete `CmsEntryReviewNamespace` (≈ 8 files touched, 4 deleted)

1. `BlockFolderChangeWhileInReview.ts` and `BlockUpdateWhileInReview.ts` replace the
   `namespaces` loop with `CmsNamespace.fromModel(model)` (O2) or `getCmsNamespace(model)`, and
   drop the `[CmsEntryReviewNamespace, { multiple: true }]` dependency.
2. Delete:
   - `api-headless-cms-workflows/src/features/target/CmsEntryReviewNamespace/`
     (`abstractions.ts`, `CmsModelReviewNamespace.ts`, `index.ts`) and its registration in
     `features/target/feature.ts`.
   - `api-website-builder-workflows/src/features/target/WbPageReviewNamespace.ts` and its
     registration in `features/target/feature.ts`.
3. Tests:
   - Delete the namespace assertions in `api-headless-cms-workflows/__tests__/registration.test.ts:88`
     and `api-website-builder-workflows/__tests__/registration.test.ts:104,131-136`.
   - Delete the namespace case in `api-headless-cms-workflows/__tests__/target/CmsEntryAccess.test.ts:214`.
   - In `api-website-builder-workflows/__tests__/target/WbPageAccess.test.ts`, delete the import
     and any case that used it.

### Phase 4 — Editor dialogs (after O3; ≈ 6 files touched, 13 deleted)

1. In `editor/presentation/editor/abstractions.ts`, add `testId: string` and `dismissible: boolean`
   to `WorkflowEditorDialogVm`.
2. Create `editor/presentation/editor/WorkflowEditorDialog.ts`, a class with only static
   factories: `conflict(params)`, `deleted(params)`, `deleteStep(params)`,
   `deleteWorkflow(params)`, `discardChanges()`, `reloadWorkflow(params)` and
   `blockedDelete(params)`.
   - Their bodies come from `dialogs/*.ts` unchanged, plus the two new fields. The `testId`
     values are the ones the wrapper components hard-code today, and `dismissible` is `false`
     only for `deleted`.
   - The `*Params` interfaces go in the same file. They are types, not classes, so
     `one-class-per-file` holds.
3. `WorkflowEditorDialogs.tsx`: render `<BlockedDeleteDialog …/>` when
   `dialog.kind === "blockedDelete"`, else
   `<EditorConfirmDialog dialog={dialog} testId={dialog.testId} dismissible={dialog.dismissible} …/>`.
   Delete the `DIALOGS` map.
4. Delete the 6 wrapper components and the 7 `dialogs/*.ts` factories. Merge
   `dialogs/{deleteStepDialog,dialogs,saveDialogs}.test.ts` into `WorkflowEditorDialog.test.ts`.
5. Update the factory callers in `WorkflowEditorPresenter.ts` (imports at `:7-11,93,121`).

### Phase 5 — Per-app subclasses (≈ 16 files touched, ≈ 14 deleted)

1. In app-workflows:
   - Add `review/cache/abstractions.ts` with
     `export const ReviewCacheWriter = createAbstraction<IReviewCacheWriter>("Workflows/ReviewCacheWriter")`.
   - Add `review/content/abstractions.ts` with
     `ReviewContentAdapter = createAbstraction<IReviewContentAdapter>("Workflows/ReviewContentAdapter")`.
2. Make the shared classes injectable with `multiple`:
   - `ReviewCacheSyncHandler(writers: IReviewCacheWriter[])` loops over the writers and calls the
     one whose `canHandle(namespace)` is true. It is in-memory, with no I/O in the loop.
   - `ReviewChangeMessageHandler(activity, adapters: IReviewContentAdapter[])` and
     `ReviewNotificationHandler` pick the adapter by `canHandle`.
   - `AppReviewRowProvider` needs the namespace for each call. Check that its binding methods
     receive a `ref` with `namespace` (`getContentUrl(ref)` does). For
     `getContentTypeLabel(contentTypeId)` and `renderContentTypeIcon(contentTypeId)`, which do not,
     keep the per-app row provider. The CMS and WB lists each render their own rows, so those two
     subclasses stay. **That makes 8 subclasses deleted, not 10, unless the row provider API gains
     a namespace.**
   - Register each with `createImplementation` and `[[Token, { multiple: true }]]` in an
     app-workflows feature that both apps already register. Check which feature both apps already
     register, for example the review mounting feature.
3. In both app packages:
   - Register the writer and adapter under the shared tokens, replacing `CmsReviewCacheWriter` and
     `WbReviewPageCacheWriter`.
   - Delete the 6 handler subclass files.
   - Update the `feature.ts` registrations and `registration` tests.
4. `EditorReviewSession` (if the decision is "share"):
   - Register `EditorReviewSession` once in app-workflows under `EditorReviewSession` (abstraction
     `Workflows/EditorReviewSession`, singleton).
   - Delete `CmsEntryReview.ts`, `WbPageReview.ts`, their `abstractions.ts` tokens and the
     `use*Review` wrapper hooks if they only resolve the token.
   - Callers use `useFeature(EditorReviewSessionFeature)`.

## 4. Tests

- API phases 1–3: the existing storage-backed suites cover the behaviour and must pass unchanged.
  Phase 1 adds one guard test file (4 cases). Phase 3 deletes assertions about the dead token.
- Phase 4: merged factory tests; `WorkflowEditorDialogs.test.tsx` keeps its per-kind render cases,
  which now go through `EditorConfirmDialog`.
- Phase 5: change the existing `ReviewCacheSyncHandler`, `ReviewChangeMessageHandler` and
  `ReviewNotificationHandler` tests (`app-workflows/src/review/{cache,mounting}/*.test.ts`) to
  build each class with two writers or adapters. Add one case: the one matching the namespace is
  used. Update the app packages' registration tests to assert one registration under the shared
  token.

## 5. Risks and out of scope

- **Bypass.** The update guard skips its check while `WorkflowBypassService.isActive()`, and the
  removal hooks never did. Keep that: the new guard does not check the bypass. Adding it would let
  an automation trash content that is in review, which is a product change.
- **Ordering of blocking reviews** in `ReviewActiveOnTrashError` is user-visible (the admin lists
  them). The guard keeps the target order, and phase 1's test asserts it.
- **`ListReviewsByTargetsUseCase` instead of `ListTargetReviewsUseCase`** for single targets: check
  that it applies the same permission filtering (or none) as the single-target use case. If not,
  call `ListTargetReviewsUseCase` when `targetIds.length === 1`.
- **Phase 5 and DI.** A `multiple` dependency resolved in a root singleton only sees root
  registrations (`request-state-is-container-scoped`). These are admin features registered in one
  container, so this does not apply, but check that both apps register into the same container as
  app-workflows.
- **Dropped:** deduplicating `ReassignDialogPresenter` against `ReviewActionDialogPresenter`; the
  rule allows it, see section 1.
- Out of scope: the `RequireApprovedReview*` publish rule hooks (O5), and the review action
  wrappers (O1).

## 6. Verification

```bash
yarn build -p @webiny/api-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-website-builder-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-website-builder-workflows --safe-replace 2>&1 | tail -30

WEBINY_STORAGE=sql yarn test packages/workflows/__tests__/api/review 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows-cms/__tests__/api/target 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows-cms/__tests__/api/registration.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows-wb/__tests__/api/target 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows-wb/__tests__/api/registration.test.ts 2>&1 | tail -50
yarn test packages/workflows/src/admin/editor/presentation/editor 2>&1 | tail -50
yarn test packages/workflows/src/admin/review 2>&1 | tail -50
yarn test packages/workflows-cms 2>&1 | tail -50
yarn test packages/workflows-wb 2>&1 | tail -50
```

Check that the storage runs do not report `N skipped`. These must print nothing:

```bash
cd packages
grep -rln "getBoundWorkflow" api-headless-cms-workflows/src/features/hooks/Block{Delete,DeleteMultiple,Move,RevisionDelete}WhileInReview.ts api-website-builder-workflows/src/features/hooks/BlockPage{Delete,Trash,Move,RevisionDelete}WhileInReview.ts
grep -rl "CmsEntryReviewNamespace\|WbPageReviewNamespace" api-*-workflows
ls app-workflows/src/editor/presentation/editor/dialogs 2>/dev/null
grep -rlE "extends (ReviewCacheSyncHandler|ReviewChangeMessageHandler|ReviewNotificationHandler)" app-headless-cms-workflows/src app-website-builder-workflows/src
```

## Review corrections (apply these; they override the text above)

1. Phase 1 step 3: there is no `ReviewTargetUpdateGuard` unit test to copy; create `api-workflows/__tests__/review/ReviewTargetRemovalGuard.test.ts` with fake use cases.
2. Phase 1: `listByTargets` has no revision filter (`ReviewRepository.ts:280-296`), `listByTarget` does (`:257-266`). When `targetRevisionId` is set call `ListTargetReviewsUseCase`, otherwise `ListReviewsByTargetsUseCase` (the guard depends on 3 use cases). Both go through `listConfirmed`; close that Risk bullet.
3. Phase 3: `CmsNamespace.fromModel(model)` returns an object; use `?.toString()`.
4. Phase 5: confirm `ReviewChangedHandler` and `WebsocketEventHandler` implementations are resolved after both apps' `RegisterFeature` calls, or a `multiple` dependency captured early misses an app (prior art: `ReviewWidgetPresenter.ts:359`, `WorkflowEditorGateway.ts:101`).
5. Line fix: the AccessControl loop is at `BlockDeleteMultipleWhileInReview.ts:42-49`.

## Owner decision (2026-12-14)

Keep the two per-app `EditorReviewSession` subclasses; no shared singleton session.
