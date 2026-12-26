# P12 — Don't rewrite list caches when the review summary didn't change

Rules: `domain-is-objects-not-helpers`, `value-objects-for-derived-values`, `no-backwards-compat`,
`one-class-per-file`.

Order: after O6. O6 step 5 registers the CMS and WB cache writers under one shared
`ReviewCacheWriter` token. This plan changes only their `write` bodies, so whichever lands second
rebases. It is independent of P9, but P9 relies on it to make its `review: null` event free.

## 1. Problem

The finding holds. Its fix moves from the presenter to the writers.

- `TargetReviewPresenter.refresh` publishes `ReviewChangedEvent` after every load, including
  `noWorkflow` (`app-workflows/src/review/presentation/targetReview/TargetReviewPresenter.ts:166-187`).
- `ReviewCacheSyncHandler` turns it into a `SystemWorkflowValue` and calls the app writer
  (`review/cache/ReviewCacheSyncHandler.ts:14-21`). Both writers write unconditionally:
  - CMS `CmsReviewCacheWriter.write` (`app-headless-cms-workflows/src/features/cache/CmsReviewCacheWriter.ts:17-35`).
  - WB `WbReviewPageCacheWriter.write`, for both the page list cache and the full-page cache
    (`app-website-builder-workflows/src/features/cache/WbReviewPageCacheWriter.ts`, `write`).
- `ListCache.updateItems` always assigns a new array (`app-admin/src/features/listCache/ListCache.ts:73-77`),
  so every observer of that list or page re-renders, even when every item comes back unchanged.
  This happens on every editor open, every live refresh and every action, for bound and unbound
  models alike.

Skipping the publish when there is no workflow (the suggested fix) would lose a real write. When
a workflow is unbound after a review, the cached row still shows "In review", and this `null`
write is what clears it. The right check is "did the value change", and only the writer can
answer it.

## 2. Approach

Each writer reads the cached revision first. It returns without calling `updateItems` when the
revision isn't cached, or when its stored summary equals the new one.

The comparison is a rule about the review summary, so it goes on a value object.
`review/domain/toSystemWorkflow.ts` (a domain helper today) becomes `review/domain/SystemWorkflow.ts`
with two static methods:

- `SystemWorkflow.fromReview(review)`: today's body.
- `SystemWorkflow.equals(a, b)`: compares the five fields. `null` equals only `null`, and
  `undefined` (not selected) never equals.

The summary stays a plain `SystemWorkflowValue` in the caches. Wrapping it in an instance would
change the cache types of two apps for no gain.

Alternative: compare inside `ListCache.updateItems` (skip the assignment when no item changed
identity). It is broader and touches every admin list. Rejected for this plan; a separate
app-admin change could do it.

## 3. Steps

1. `git mv packages/app-workflows/src/review/domain/toSystemWorkflow.ts packages/app-workflows/src/review/domain/SystemWorkflow.ts`.
   - Make it `export class SystemWorkflow` with a private constructor,
     `static fromReview(review: Review | null): SystemWorkflowValue | null` (today's body; the
     `deriveReviewState` arrow becomes a `private static`), and
     `static equals(a: SystemWorkflowValue | null | undefined, b: SystemWorkflowValue | null): boolean`.
   - Keep the comment. Rename the test file to `SystemWorkflow.test.ts`.
2. Replace `toSystemWorkflow(` with `SystemWorkflow.fromReview(`:
   - `review/cache/ReviewCacheSyncHandler.ts`
   - `review/trash/ActiveReviewGuard/ActiveReviewGuard.ts`
   - the tests that import it: `review/cache/ReviewCacheSyncHandler.test.ts`,
     `review/overriddenState.test.ts`, `app-headless-cms-workflows/src/features/cache/CmsReviewCacheWriter.test.ts`,
     `app-headless-cms-workflows/src/index.lists.test.tsx`,
     `app-website-builder-workflows/src/pageListGlue.wiring.test.tsx`.
3. `CmsReviewCacheWriter.write`: before `updateItems`, read
   `const cached = cache.getItem(entry => entry.id === ref.targetRevisionId);`.
   - If there is none, return.
   - Read its meta as `ICmsEntryMetaWithReview`. If
     `SystemWorkflow.equals(meta.system?.workflow, workflow)`, return.
   - Otherwise update as today.
4. `WbReviewPageCacheWriter.write`: apply the same check to each of the two caches separately, and
   call that cache's `updateItems` only when its copy differs.

## 4. Tests

- `app-workflows/src/review/domain/SystemWorkflow.test.ts` (renamed): keep the existing cases and
  add one `equals` case. It is true for two equal values and for `null`/`null`; it is false for
  `undefined`/`null` and when one field differs.
- `app-headless-cms-workflows/src/features/cache/CmsReviewCacheWriter.test.ts`: add one case. A
  write with the same summary leaves `cache.getItems()` as the same array reference.
- `app-website-builder-workflows/src/features/cache/WbReviewPageCacheWriter.test.ts`: the same case
  for the list cache.

## 5. Risks and out of scope

- A cache that holds the revision without `system.workflow` selected (`undefined`) is still
  written, as today (`equals` is false). `ReviewPreservingEntriesCache` depends on this.
- Out of scope:
  - `ListCache.updateItems` assigning a new array even when nothing changed (app-admin, every list).
  - The bulk cancel loop, which is P13.

## 6. Verification

```bash
yarn build -p @webiny/app-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-website-builder-workflows --safe-replace 2>&1 | tail -30
yarn test packages/app-workflows/src/review/domain/SystemWorkflow.test.ts 2>&1 | tail -50
yarn test packages/app-workflows/src/review/cache/ReviewCacheSyncHandler.test.ts 2>&1 | tail -50
yarn test packages/app-headless-cms-workflows/src/features/cache/CmsReviewCacheWriter.test.ts 2>&1 | tail -50
yarn test packages/app-website-builder-workflows/src/features/cache/WbReviewPageCacheWriter.test.ts 2>&1 | tail -50
grep -rn "toSystemWorkflow" packages/app-*/src   # expect no output
```

## Review corrections (apply these; they override the text above)

1. Step 2: `ActiveReviewGuard.ts` does not import `toSystemWorkflow`; callers are `ReviewCacheSyncHandler.ts` plus the listed tests. Delete that bullet.
2. Order: independent; whichever of O6 and P12 lands second rebases.
