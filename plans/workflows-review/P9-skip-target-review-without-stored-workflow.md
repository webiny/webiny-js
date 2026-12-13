# P9 — Skip the first `getTargetReview` when the loaded CMS revision has no stored review

Rules: `presenter-owns-component-state`, `admin-use-cases-return-result`, `no-backwards-compat`.

Order: after O2 (it edits `TargetReviewPresenter.ts` for `RevisionId`) and O6 (`EditorReviewSession`
becomes shared). Land P8 first, since both touch the entry editor's review path. O1 keeps
`getTargetReview` per app, so this plan doesn't conflict with it.

## 1. Problem

The finding holds, with one correction: unbound models already skip `getTargetReview`.

- On opening an entry, `CmsEntryFormPresenterReviewDecorator.loadRevision` awaits
  `original.loadRevision` (`getEntry`) and then `session.presenter.init`
  (`app-headless-cms-workflows/src/presentation/CmsEntryFormPresenterReviewDecorator.ts:77-108`).
- `TargetReviewPresenter.refresh` awaits `GetBoundWorkflowUseCase`, which is the app's
  `listWorkflows`, cached per app for the session (`review/repository/ReviewRepository.ts:63-67`).
  Only after that does it call `getTargetReview`
  (`app-workflows/src/review/presentation/targetReview/TargetReviewPresenter.ts:139-162`).
- On a model with no workflow, the chain stops at the cached list (`noWorkflow`). Only the first
  open in a session pays `listWorkflows`.
- On a bound model every open pays `getEntry` → `getTargetReview` in sequence, even for a revision
  that was never reviewed. Most revisions are never reviewed.
- The entry already carries the review summary. `CmsReviewGetEntryFieldSelection` adds
  `meta.system.workflow` to `getEntry` (`presentation/CmsReviewGetEntryFieldSelection.ts:5-7`).
  `ReviewSaver` writes it on every review save (`api-workflows/src/features/review/ReviewSaver/ReviewSaver.ts:111-123`).
  It is `null` for no review or a cancelled one (`app-workflows/src/review/domain/toSystemWorkflow.ts:22-29`).
- The entries list already trusts this value for display (`Components/CmsEntriesList/toListPublishRow.ts:10`,
  `presentation/CmsReviewTableRowMapperDecorator.ts:12`).
- WB: `PageReviewBar` starts the same chain once the page is in the editor
  (`app-website-builder-workflows/src/Components/PageEditor/PageReviewBar.tsx:44-57`). The editor
  document type declares no `system` (`pageEditorDocument.ts:8-14`), so WB has nothing to read
  yet.

## 2. Approach

When the loaded CMS revision has `meta.system.workflow === null`, the first load of the review bar
skips `getTargetReview` and shows "none". It still resolves the bound workflow (cached), so
`noWorkflow` against `none` stays exact.

`undefined` means "not selected" (for example, an entry returned by a create or update mutation):
the presenter fetches as today. Any later `refresh` (a live signal, an action, a publish) fetches
as today too.

Main trade-off, staleness. The API does not trust `system.workflow` for enforcement: the update
input can set it (`api-headless-cms-workflows/src/features/hooks/RequireApprovedReviewOnPublish.ts:9`),
and a failed sync leaves it behind (`ReviewSaver.ts:133-135` returns `ReviewTargetSyncError`).
When it is wrong, the bar shows "none" for a revision that has a review, until a live signal or a
reload:

- Request review is refused by the API.
- Save is refused by `BlockUpdateWhileInReview`.
- Publish is refused by the publish rule.

No enforcement depends on it. The entries list already shows the same value.

Alternative: start `getTargetReview` in parallel with `getEntry`. It cuts latency for reviewed
revisions too, but either sends `getTargetReview` for unbound models (against "models without
workflows pay nothing"), or needs the workflow list before `loadRevision` and a second token path
in an already token-heavy presenter. Rejected.

## 3. Steps

1. `app-workflows/src/review/presentation/targetReview/abstractions.ts`: add to
   `TargetReviewInitParams`:

   ```ts
   /*
    * The review summary stored on the loaded revision: `null` says it has no review, so the first
    * load skips the review lookup. `undefined` when the caller doesn't know.
    */
   storedWorkflow?: SystemWorkflowValue | null;
   ```

   Import `SystemWorkflowValue` from `~/review/domain/types.js`.

2. `TargetReviewPresenter.ts`:
   - Add `private skipReviewLookup = false;` and list it in the `makeAutoObservable` map as `false`.
   - In `begin`, set it to `params.storedWorkflow === null`. In `dispose`, set it to `false`.
   - In `refresh`, in the bound-workflow branch, read it into a local, reset the field, and when
     it was `true` leave `review` as `null` without calling `getTargetReviewUseCase`.
   - The rest of `refresh` is unchanged. `ReviewChangedEvent` with `review: null` matches the
     cache; P12 makes that write a no-op.
3. `app-headless-cms-workflows/src/presentation/getCmsEntryReviewInitParams.ts`: set
   `storedWorkflow` from the entry. Read `const meta: ICmsEntryMetaWithReview = entry.meta;`
   (`~/types.js`) and pass `meta.system?.workflow`. The value stays `undefined` when the field
   wasn't selected.
4. Nothing changes in `CmsEntryFormPresenterReviewDecorator.ts`: all three `init` call sites go
   through `getCmsEntryReviewInitParams`. After a save, the mutation's entry carries no
   `system.workflow`, so those paths keep fetching.

## 4. Tests

- `app-workflows/src/review/presentation/targetReview/TargetReviewPresenter.test.ts`: add two
  cases.
  - `storedWorkflow: null` on a bound namespace: `getTargetReview` is not called and the status is
    `none`. A following `refresh()` does call it.
  - `storedWorkflow` omitted: unchanged behaviour. Reuse an existing case's fixtures by adding the
    assertion to it.
- `app-headless-cms-workflows/src/presentation/CmsEntryFormPresenterReviewDecorator.test.ts`: in
  "initialises the shared presenter with the revision that was loaded" (`:125`), give the stub entry
  `meta.system.workflow: null` and assert that `init` received `storedWorkflow: null`.

## 5. Risks and out of scope

- Staleness as described in §2. Display only; the API enforces.
- Requires the CMS `getEntry` gateway to select `meta.system.workflow`. Confirm in the decorator
  test stub that the form's `vm.entry` holds `null` (not `undefined`) for a never-reviewed
  revision. If the selection isn't applied to the form's load, this plan changes nothing and is
  safe.
- Out of scope:
  - WB. It needs `system.workflow` on the page editor document first. Follow-up: select it in the
    page load and pass it from `PageReviewBar`.
  - Parallel loading for reviewed revisions.

## 6. Verification

```bash
yarn build -p @webiny/app-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn test packages/app-workflows/src/review/presentation/targetReview/TargetReviewPresenter.test.ts 2>&1 | tail -50
yarn test packages/app-headless-cms-workflows/src/presentation/CmsEntryFormPresenterReviewDecorator.test.ts 2>&1 | tail -50
```

Manual: open a never-reviewed entry of a bound model with the network tab open. You should see
`getEntry` and no `getCmsEntryTargetReview`.

## Review corrections (apply these; they override the text above)

1. Blocking fix: a never-reviewed revision has no `system` (`entryDataFactories/system.ts:12-13` copies it only from the original), so GraphQL returns `meta.system: null` and `meta.system?.workflow` is `undefined`. Step 3 rule becomes: if `meta.system === undefined` (not selected), leave `storedWorkflow` unset; otherwise set `storedWorkflow = meta.system?.workflow ?? null`. Write it with `if` statements. §4: add a decorator test with `meta: { system: null }` expecting `storedWorkflow: null`. Replace §5's first bullet with this rule.
2. Step 2: add `"skipReviewLookup"` to the `makeAutoObservable` type-parameter union (`TargetReviewPresenter.ts:50-65`), not only the map. Read and reset the flag at the top of `refresh`, before the first `await`, so a superseded or queued refresh can't consume it later.
3. Order: independent of O2, O6 and P8. If O2 lands first, keep its `RevisionId` change in `refresh`.
