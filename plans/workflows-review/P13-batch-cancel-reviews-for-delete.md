# P13 — One cancel-for-delete request for all blocked targets

Rules: `use-cases-go-through-repositories`, `admin-use-cases-return-result`,
`error-codes-are-app-entity-error`, `no-backwards-compat`; owner rule "no storage or network calls
inside loops".

Order: after O1 (it rewrites `ReviewGateway` / `IReviewAppGateway` params and keeps
`cancelForDelete` per app) and O6 (phase 1 builds the removal guard on `ListReviewsByTargetsUseCase`).
Low priority: last, or together with P11.

**DECISION NEEDED: do it, or drop.** Recommendation: do it. It is the only network call in a loop
in the review admin, and the API part reuses `ListReviewsByTargetsUseCase`. Main trade-off: an
API signature change in two apps for a path users reach only after confirming a dialog.

## 1. Problem

The finding holds. The API does not support batching today.

- After the user confirms the "active review" warning,
  `ActiveReviewGuard.cancelTargets` sends one `CancelReviewsForDeleteUseCase` per distinct target,
  in sequence (`app-workflows/src/review/trash/ActiveReviewGuard/ActiveReviewGuard.ts:113-134`).
  `confirmBlocking` uses it for bulk deletes and trashes (`:186-203`), via `runBulk` (`:137-184`), so N blocked items cost N
  sequential mutations before the retry.
- Both mutations take one target:
  - `cancelCmsEntryReviewsForDelete(modelId, entryId, revisionId, action)`
    (`api-headless-cms-workflows/src/graphql/CmsWorkflowsSchemaFactory.ts:242-247`).
  - `cancelWebsiteBuilderPageReviewsForDelete(...)` (`WebsiteBuilderWorkflowsSchemaFactory.ts:200-204`, `pageId: ID!`).
- The use case reads the target's reviews with `ListTargetReviewsUseCase`, checks
  `canDeleteAnyEntry` once per model, reads the target and checks entry access, then cancels
  (`api-headless-cms-workflows/src/features/wrappers/CancelCmsEntryReviewsForDelete/CancelCmsEntryReviewsForDeleteUseCase.ts`).
- `api-workflows` already has `ListReviewsByTargetsUseCase` (`model`, `targetIds[]`, `state`;
  `api-workflows/src/features/review/ListReviewsByTargets/abstractions.ts:5-12`).

## 2. Approach

The mutation takes `targetIds: [ID!]!` in place of `entryId` / `pageId`, and returns the
cancelled reviews of all of them. The use case:

- Checks the model-level permission once.
- Lists the in-progress reviews of every target in one `ListReviewsByTargetsUseCase` call.
- Per target that has one, keeps today's read and access check. These are per-target reads,
  where the CMS reader's per-request cache applies.
- Cancels with `CancelTargetReviewsUseCase`.

`revisionId` stays single and optional. It is set only on the single-item path, where `targetIds`
has one element.

The admin sends one request per namespace. Blocked targets of one bulk action share a namespace,
since a bulk action runs on one model's or the pages' list. Group `distinctReviewTargets` by
`model` anyway.

Alternative: run the admin calls in parallel. It keeps N requests and races the server, so it is
rejected.

## 3. Steps

1. **API, CMS.** In `CancelCmsEntryReviewsForDelete/abstractions.ts`, change `Input.targetId: string`
   to `targetIds: string[]`.
   - In the use case:
     - Return `ok([])` for an empty list.
     - Run the model check first, as today.
     - List the reviews with `ListReviewsByTargetsUseCase` (`state: "inProgress"`), filtered to
       `targetRevisionId` when it is set.
     - Group them by `targetId`. Run today's per-target read and access check. A target whose
       check fails is skipped, as today's `ok([])` does.
     - Cancel the rest.
     - Swap the `ListTargetReviewsUseCase` dependency for `ListReviewsByTargetsUseCase`.
   - In the schema and resolver (`CmsWorkflowsSchemaFactory.ts:56-61,242-247` and its resolver),
     replace `entryId: ID!` with `entryIds: [ID!]!`.
2. **API, WB.** Make the same change in `CancelWebsiteBuilderPageReviewsForDelete`, with
   `pageIds: [ID!]!`.
3. **Admin.**
   - Update the documents `app-headless-cms-workflows/src/features/gateway/graphql/cancelCmsEntryReviewsForDelete.ts`
     and the WB twin.
   - Update `cancelForDelete` in `CmsReviewGateway`, `WbReviewGateway` and `IReviewAppGateway`.
   - Update the `ReviewGateway` / `ReviewRepository` / `CancelReviewsForDeleteUseCase` params
     (`targetId` becomes `targetIds`).
4. `ActiveReviewGuard.cancelTargets`: group the targets by `model`, and per group send one
   `execute({ namespace, targetIds, targetRevisionId, action })`. A bulk run has one group; keep
   the first failure as today.
   - The loop over groups stays, with the comment `// One request per namespace; a bulk action has one.`
5. `e2e`: `grep -rn "ReviewsForDelete" e2e/` and update any caller.

## 4. Tests

- API: in the existing cancel-for-delete tests (`grep -rl "ReviewsForDelete" packages/workflows-cms/__tests__ packages/workflows-wb/__tests__`),
  switch the calls to the list form. Add one case: two targets in one call, one of them not
  deletable by the user, cancels only the other.
- `app-workflows/src/review/trash/ActiveReviewGuard/ActiveReviewGuard.test.ts`: change the bulk
  case to assert one `cancelReviewsForDelete` call with all target ids.
- Gateway tests (`CmsReviewGateway.test.ts`, `WbReviewGateway.test.ts`): update the
  `cancelForDelete` variables.

## 5. Risks and out of scope

- **Breaking GraphQL change**, allowed by `no-backwards-compat`. Clients outside the repo that call
  these mutations break.
- **Partial failure.** One request either cancels all permitted targets or fails as a whole. Today
  the loop stops at the first failure and leaves earlier ones cancelled. The new behaviour is
  simpler to explain.
- Out of scope: batching the cancel writes themselves on the API, one review save per cancelled
  review.

## 6. Verification

```bash
yarn build -p @webiny/api-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-website-builder-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-website-builder-workflows --safe-replace 2>&1 | tail -30
yarn test packages/workflows/src/admin/review/trash/ActiveReviewGuard/ActiveReviewGuard.test.ts 2>&1 | tail -50
yarn test packages/workflows-cms/src/admin/features/gateway/CmsReviewGateway/CmsReviewGateway.test.ts 2>&1 | tail -50
yarn test packages/workflows-wb/src/admin/features/gateway/WbReviewGateway/WbReviewGateway.test.ts 2>&1 | tail -50
# API test files found in §4, one at a time, with WEBINY_STORAGE=sql
grep -rn "entryId: ID!" packages/workflows-cms/src/api/graphql/CmsWorkflowsSchemaFactory.ts   # the cancel-for-delete field no longer has it
```

## Review corrections (apply these; they override the text above)

1. Step 1: no read inside a loop: one `CmsEntryTargetReader.readMany({ model, targetRevisionIds })` call (`abstractions.ts:30-36`) using the first in-progress review's revision per target; WB `WbPageTargetReader.readMany` (`abstractions.ts:33`). Delete "where the CMS reader's per-request cache applies". `canDelete(target)` stays per target (verify it does no uncached I/O).
2. Outcomes: a target missing from `readMany` fails the call with NotFound; `!canDelete` skips the target; any non-cancellable review fails the whole call. The `targetRevisionId` filter runs in memory (`ListReviewsByTargets` has no revision filter).
3. Order: can land before O1; O1 step 7 then keeps `CancelForDeleteParams` with `targetIds`.

## Owner decision (2026-12-14)

Dropped: keep one cancel call per item. Considered and rejected: batching (this plan) and cancelling reviews inside a confirmed delete.
