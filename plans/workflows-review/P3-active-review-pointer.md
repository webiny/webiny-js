# P3 — Find the active review of a revision by key, not by listing

Rules: `use-cases-go-through-repositories`, `check-the-layer-below-before-caching`,
`no-backwards-compat`, `error-codes-are-app-entity-error`.

**DECISION NEEDED** (section 2): whether DynamoDB-only is a supported setup for workflows at scale,
and whether a data backfill is needed.

Order: after O7. O7 part C edits the error constructors in `ReviewRepository.ts`, and part E deletes
`AssignmentPageSize` next to it, so landing after O7 avoids a rebase. Land before P5; both are
review-save paths. O6 phase 1 (`ReviewTargetRemovalGuard`) uses `listByTarget(s)`, which this plan
does not change. O5 has already moved `ApprovedReviewPublishRule` into api-workflows; it calls
`GetActiveTargetReviewUseCase`, which this plan speeds up without editing it.

## 1. Problem

Verified on DynamoDB-only (`api-headless-cms-ddb`). Every review lookup reads the tenant's whole
review partition:

- `DdbListEntries.execute` runs `queryAll` on the model's GSI partition
  (`api-headless-cms-ddb/src/operations/entry/DdbListEntries.ts:66-75`), then filters, sorts and
  slices in memory. A cursor is an offset into that full read, so every page reads everything again
  (same file, lines 171-180: `start = decodeCursor(after)`, `slice(start, end)`).
- The partition key is `{tenant, modelId}`, so it holds every review of the tenant across all
  namespaces. Reviews are kept until their target is deleted (`DeleteTargetReviewsUseCase`), so the
  partition only grows.
- On a bound model the hot paths call `getActiveByTarget` (`review/shared/ReviewRepository.ts:148-181`)
  through `GetActiveTargetReviewUseCase`:
  - every update or autosave: `ReviewTargetUpdateGuard.ts:27`
  - every publish, republish and schedule: `ApprovedReviewPublishRule.ts:34`
  - `RequestReviewUseCase.ts:39`, `GetTargetReviewUseCase.ts:15`, `OverrideReviewUseCase.ts:19`

  `listConfirmed` re-reads per page (`:321-344`). It runs on rarer paths (folder change, removal,
  workflow delete).

DynamoDB-only is a documented production setup, "recommended for small to medium projects"
(docs.webiny.com `docs/developer-docs/6.x/infrastructure/introduction.mdx:39-41`;
`packages/project-aws-template/package.json:19-20` ships both compositions). On OpenSearch
(ddb-os) and SQL the same lookup is one filtered query plus one batch get. SQL builds the query
with knex (`api-headless-cms-sql/src/operations/entry/SqlListEntries.ts` → `queryHelpers`); its
plan was not profiled.

**Scope down:** `listReviewedModels`, `listConfirmed` and `listInProgressByWorkflow` run on the
review list, folder change and workflow delete paths, not on every save. They stay. This plan fixes
only the per-save and per-publish lookup.

## 2. Approach

The repository keeps a key-value pointer from a target revision to its active review, in the
api-core tenant-scoped `KeyValueStore` (`api-core/src/features/keyValueStore/abstractions.ts:153-171`;
implemented for DynamoDB in `api-core-ddb/src/createApiCoreDdb.ts` and for SQL in
`api-core-sql/src/keyValueStore/`).

- Key: `workflows#activeReview#<model>#<targetRevisionId>`. Value: the review id.
- **Write order makes every failure fail safe.** A missing pointer would let an update or publish
  through. A stale pointer only costs a read, because the pointed review is always confirmed from
  primary storage.
  - `create` / `update` of an **active** review: set the pointer **before** the CMS write. If the
    write then fails, the pointer is dangling, which is harmless.
  - Save of an **inactive** (cancelled) review: delete the pointer **after** the CMS write, with
    `condition: { equals: review.id }`, so a newer review's pointer is never removed. If the delete
    fails, the pointer leads to an inactive review, which reads as none.
  - A review goes inactive only through cancel (`Review.prepareForSave`, `domain/review/Review.ts`,
    where `isActive = false` is set when no current step resolves) and never becomes active again.
- `getActiveByTarget`: KV `get` → `KeyNotFound` returns `null` → otherwise `this.get(reviewId)` and
  keep it only if `isActive`, `model` and `targetRevisionId` match. That is two key reads on every
  storage, instead of a partition scan on DynamoDB.
- It applies to every storage, with one code path. On OpenSearch it also closes the accepted race
  in the class comment (`ReviewRepository.ts:82-89`): a just-written active review is now found at
  once, so two concurrent requests on one revision can no longer both pass the D23 check.

Main trade-off: every save of an active review makes one extra small KV write, and reviews deleted
while active leave a dangling pointer (one record per deleted active review). Review saves happen
at human pace, so this is cheap.

**DECISION NEEDED**

- (a) **Recommended.** Ship the pointer for every storage now. If the new review engine has already
  shipped with stored reviews, add a one-time backfill that writes pointers for existing active
  reviews. Without it, their guards fail open until the next save.
- (b) Document that workflows on DynamoDB-only slow down as reviews accumulate, and recommend ddb-os
  for workflow-heavy tenants. No code.
- (c) Delete inactive reviews after a retention period, to bound the partition. It doesn't fix
  tenants with many active reviews, and it loses review history.

Assumption, not verified: the new engine (`wbyWorkflowReview`) has not shipped. The 6.5.x release
notes describe only the older workflow states. If so, (a) needs no backfill.

## 3. Steps (option a)

Paths under `packages/workflows/src/api/`.

1. `features/review/shared/ReviewRepository.ts`:
   - Add `KeyValueStore` (`@webiny/api-core/features/keyValueStore/index.js`) to the constructor and
     `dependencies` (`:515-…`).
   - Add `public static activeReviewKey(model: string, targetRevisionId: string): string` to
     `ReviewEntryMapper` (`review/shared/ReviewEntryMapper.ts:111`); the mapper already owns the
     storage shape. No new file, no free function.
   - `create(review)` (`:465`) and `update(review)` (`:479`): if `review.isActive`, set the pointer
     first. A failed `set` returns `ReviewPersistenceError` and skips the CMS write. Otherwise, after
     a successful CMS write, delete the pointer with `condition: { equals: review.id }`. Ignore
     `ConditionFailed` and `KeyNotFound`; log nothing, since both mean another review owns the key or
     none does.
   - `getActiveByTarget` (`:148-181`): replace the list and batch read with KV `get` plus `this.get`, as
     in section 2. A `ReviewNotFoundError` from `get` reads as `null`. Delete `ACTIVE_BY_TARGET_LIMIT`
     (`:33`).
   - Rewrite the class comment (`:82-89`): lists stay index-backed, and the active lookup is by key.
2. `domain/review/abstractions/ReviewRepository.ts:110`: the doc of `getActiveByTarget` says it is
   read by key and confirmed from primary storage.
3. Option (a) with shipped data only: add the backfill as a data migration in the package's existing
   migration mechanism. Find it with `grep -rn "Migration" packages/workflows/src`. If there is
   none, stop and raise it.

## 4. Tests

- `api-workflows/__tests__/review/ReviewRepositoryBatch.test.ts`, case "listByTarget and
  getActiveByTarget confirm their hits with one batch read" (line 137): the reads expected for
  `getActiveByTarget` (`:174-180`) become `listLatestEntries: 0, getEntriesByIds: 0, getEntryById: 1`.
  Rename the case to "...listByTarget confirms with one batch read; getActiveByTarget reads by key".
- Same file, one new case: create an active review, cancel it (save with `isActive: false`), then
  create a new active review for the same revision. `getActiveByTarget` returns the new one. Delete
  the new one with `deleteMany`; `getActiveByTarget` returns `null` (the dangling pointer is
  harmless).
- `api-workflows/__tests__/review/TargetReviews.test.ts:52-88` covers the get and null cases and
  must pass unchanged.
- No new files. The fakes that implement `ReviewRepository.Interface` don't change, because the
  interface doesn't.

## 5. Risks and out of scope

- **Writes outside the repository.** Anything that writes the review model through CMS use cases
  directly skips the pointer. Check with
  `grep -rn "REVIEW_MODEL_ID\|ReviewModelProvider" packages/*/src | grep -v /dist/`: only the
  repository and the model provider may appear.
- **KV in tests.** This assumes `createContextHandler` registers `ApiCoreFeature` with a KV storage.
  The first run of the batch test proves it.
- **Out of scope:** the list paths named in section 1, and `listReviewedModels` on DynamoDB (one scan
  per review list request).

## 6. Verification

```bash
yarn build -p @webiny/api-workflows --safe-replace 2>&1 | tail -30

WEBINY_STORAGE=sql yarn test packages/workflows/__tests__/api/review/ReviewRepositoryBatch.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows/__tests__/api/review/TargetReviews.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows-cms/__tests__/api/hooks/forcePublishRule.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows-cms/__tests__/api/hooks/revisionAndSaveBlock.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows-cms/__tests__/api/hooks/publishAndMove.test.ts 2>&1 | tail -50

# The list-based active lookup is gone (expect no output).
grep -n "ACTIVE_BY_TARGET_LIMIT" packages/workflows/src/api/features/review/shared/ReviewRepository.ts
```

Also run the batch test once on DynamoDB, using the storage flag the package's CI job uses, to cover
the `api-core-ddb` KV implementation.

## Review corrections (apply these; they override the text above)

1. Set the pointer only in `create`: "`create`: if `review.isActive`, `set` the pointer before the CMS write. Never write it on `update`, never delete it." (No optimistic locking, `ReviewSaver.ts:48`; a stale save racing a cancel could otherwise leave an active review with no pointer and fail open. `targetRevisionId` never changes and cancel is final, `Review.ts:1093`; a pointer to an inactive or missing review reads as none.) Trade-off: one small record per reviewed revision. Delete "every save of an active review makes one extra KV write".
2. `getActiveByTarget`: `Core/KeyValueStore/KeyNotFound` (`keyValueStore/errors.ts:4`) → `null`; any other KV error → `ReviewPersistenceError` (fail closed).
3. Replace "closes the D23 race" with "narrows the race; the class comment keeps it as accepted. If the race leaves two active reviews, only the pointed one is found."
4. No backfill needed (verified: at `v6.5.4`, `api-workflows/src/constants.ts` has only `wbyWorkflow` and `wbyWorkflowState`). Delete the backfill part of the decision and step 3, and the "Assumption, not verified" line.
5. Order: O7 landed (`2a75cf98ed`) without touching `ReviewRepository.ts`; no ordering constraint with it.
6. Verification: add `review/ReviewRepository.test.ts`, `review/RequestReview.test.ts`, `review/OverrideReview.test.ts`, `review/CancelTargetReviews.test.ts` (fixtures seed several reviews on `article-1#0001`, `__helpers/fixtures.ts:143`). DynamoDB: `yarn test packages/workflows/__tests__/api/review/ReviewRepositoryBatch.test.ts 2>&1 | tail -50` (ddb) and the same with `yarn test:os`. api-workflows CI runs `ddb` and `ddb-os,ddb` (`ci.config.json`), not `sql`.

## Owner decision (2026-12-14)

(b): document only. No pointer, no backfill. Document that workflows on DynamoDB-only slow down as reviews accumulate and recommend ddb-os for workflow-heavy tenants.

## Owner decision (2026-12-15)

Dropped: no documentation note either.
