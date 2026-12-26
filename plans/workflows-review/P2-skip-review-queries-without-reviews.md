# P2 — Skip review queries in namespaces without reviews

Verdict: **drop**. The mechanism is real. A per-request gate saves nothing on an interactive request,
and on a long task it would hide reviews requested while the task runs.

Order: none (no code change). If it is revisited, it goes after P1 and O6.

## 1. Problem (re-checked)

The hooks query reviews without a binding check, and that part of the finding holds:

- Folder sync. `SyncReviewFolderOnEntryMove.ts:36`, `SyncReviewFolderOnEntryUpdate.ts:36` (only when
  the folder changed, `:25`), `SyncReviewFolderOnPageMove`, and `SyncReviewFolderOnPageUpdate`
  (folder check first) all call `SyncTargetFolderUseCase`. It always runs
  `ReviewRepository.listByTarget` (`api-workflows/src/features/review/SyncTargetFolder/SyncTargetFolderUseCase.ts:22-25`).
  The bypass of the binding check is deliberate: "bound or not: reviews outlive an unbind"
  (`SyncReviewFolderOnEntryMove.ts:11-12`).
- Delete cleanup. `DeleteReviewsOnEntryDelete` (permanent only, `:21`), `DeleteReviewsOnRevisionDelete`,
  `DeleteReviewsOnEntriesDeleteMultiple`, `DeleteReviewsOnPageDelete` and `DeleteReviewsOnPageRevisionDelete`
  call `DeleteTargetReviewsUseCase`, which runs `listByTargets` first (`DeleteTargetReviewsUseCase.ts:41-44`).
  It also deletes inactive reviews, so a binding or active-review gate would be wrong for it.

**Why a gate does not pay for itself:**

1. The proposed gate is a query too. `ListReviewedModelsUseCase` caches per request
   (`ListReviewedModels/feature.ts:8`), but its first call is `GetUniqueFieldValues`
   (`review/shared/ReviewRepository.ts:183-197`). On DynamoDB that lists the whole review partition
   (`api-headless-cms-ddb/src/operations/entry/DdbGetUniqueFieldValues.ts:32-35`), the same read
   `listByTarget` does. On OpenSearch it is one aggregation against one term query. A move, a
   folder change or a permanent delete is one event per request, so a gated request makes the same
   one query, just a different one.
2. The gate only saves on multi-entry runs in one container. Those are bin emptying
   (`EmptyTrashBinTask.ts:122`, one `DeleteEntryUseCase` per entry), the bulk delete and trash
   actions, and bulk move. All of them are background tasks, not user latency. Each entry there
   already costs several storage writes; one empty query per entry is a small share of that
   (estimate, not measured). P1 already removes the binding list from the same loops.
3. On a long task it would be wrong. A task container lives for minutes (`EmptyTrashBinTask.ts:61-67`).
   A per-container "namespaces with reviews" set misses a review requested mid-run, so a later move
   skips its folder sync. The review lists filter on that folder (`applyReadFilter`, denied folders,
   `ReviewRepository.ts:74-76`). So a stale folder can show a review to a user denied the target's
   new folder.
4. The delete gate needs "namespaces with any review", active or not. That is a new repository query,
   plus a method on `ReviewRepository.Interface` that five test fakes implement
   (`FailingReviewSave`, `GoneAfterListReviews`, `FailingReviewGet`, `CountingReviewList`, and the one in
   `RoutingStepAssignmentResolver.test.ts`).

## 2. Approach

None. A tenant without workflows pays one query per move, folder-changing update or permanent delete,
on a review partition that is empty or small. That already meets "close to nothing".

Revisit only with a measurement that shows bulk move or bin emptying is slow in tenants with reviews.
The fix then is a gate with the same 5-second bound as P1, placed inside `SyncTargetFolderUseCase` and
`DeleteTargetReviewsUseCase`, not in the nine hooks.

## 3. Steps / 4. Tests

None.

## 5. Risks and out of scope

On DynamoDB-only, `listByTarget` reads the whole review partition. That cost belongs to P3, not here.

## 6. Verification

None.

## Review note

Drop confirmed: `SyncTargetFolderUseCase.ts:22-25` lists the target's reviews (one query on an empty partition per move or permanent delete in a tenant without reviews), and P1's map can't be the gate because reviews outlive an unbind (`SyncReviewFolderOnEntryMove.ts:11-12`).
