# P1 — Load the bound workflows once per request

Rules: `check-the-layer-below-before-caching`, `request-state-is-container-scoped`,
`use-cases-may-share-a-repository`, `without-authorization-only-for-private-models`,
`no-backwards-compat`.

Order: independent of every S and O plan; land it after O8, or earlier between any two plans (it
touches no file an O plan edits). O6 phase 1 (`ReviewTargetRemovalGuard`) and S2 depend on
`GetBoundWorkflowUseCase`, whose interface this plan keeps. O7 keeps `ListWorkflowsUseCase` and its
test seams ("Drop: pure-forwarder engine use cases"); this plan only stops the binding lookup from
going through it. O7 part C changes the `PersistenceError` constructor to take `unknown`; the new
code below passes an `Error`, so it fits either order.

## 1. Problem

Verified. Every binding lookup is a storage list, and nothing below caches it.

- `GetBoundWorkflowUseCase.execute` calls `ListWorkflowsUseCase` with `models_in: [model], limit: 1`
  (`api-workflows/src/features/workflow/GetBoundWorkflow/GetBoundWorkflowUseCase.ts:8-17`), which
  forwards to `WorkflowRepository.list` (`ListWorkflows/ListWorkflowsUseCase.ts:7-13`), which calls
  CMS `ListLatestEntriesUseCase` (`workflow/shared/WorkflowRepository.ts:59-64`).
- The layer below does not cache: `ListLatestEntriesUseCase` → `ListEntriesUseCase` →
  `ListEntriesRepository` → `ListEntriesStorageOperation`
  (`api-headless-cms/src/features/contentEntry/ListEntries/ListLatestEntriesUseCase.ts:17`,
  `ListEntriesRepository.ts:55`). On DynamoDB the storage operation reads the whole model
  partition every call (`api-headless-cms-ddb/src/operations/entry/DdbListEntries.ts:72-75`).
  The DataLoaders in `api-headless-cms-ddb` cover get-by-id reads only.
- Callers (source, not tests): 4 CMS block hooks, 4 WB block hooks, `RequireApprovedReviewOnRepublish`,
  `ListCmsEntryBlockingReviewsUseCase:78`, `RequestReviewUseCase:30`, `ReviewTargetUpdateGuard:22`,
  `ReviewTargetFolderChangeGuard:18`, `ApprovedReviewPublishRule:26` (reached by the CMS/WB publish
  hooks and both schedule decorators).
- Repeats within one request, confirmed:
  - A folder-changing update runs both `ReviewTargetUpdateGuard` and `ReviewTargetFolderChangeGuard`.
  - Republish of a bound, unpublished revision: `RequireApprovedReviewOnRepublish.ts:31` and then the
    rule (`:47` → `ApprovedReviewPublishRule.ts:26`).
  - Per entry in one container: bin emptying deletes one entry at a time
    (`api-headless-cms-bulk-actions/src/tasks/EmptyTrashBinTask.ts:122`), as do the delete and
    trash bulk actions (`DeleteEntriesBulkAction.ts:33`, `MoveToTrashBulkAction.ts:33`). Each
    delete runs `BlockDeleteWhileInReview`.

**Overstated:** WB autosave runs one lookup per `PageBeforeUpdate`, and each autosave is its own
request. A per-request cache does not reduce that; it stays one list per autosave. Only a
cross-request cache would, and that is ruled out (a stale binding is an enforcement gap).

## 2. Approach

`WorkflowRepository` keeps the current tenant's bound workflows for the request: one paged
`list` of every workflow builds a `namespace → workflow` map, and every lookup in the request reads
it. `create`, `update` and `delete` clear it. A loaded map older than 5 seconds is read again, so a
long task container (bin emptying, bulk actions: minutes in one container) sees a new binding within
seconds, not at the end of the run. `GetBoundWorkflowUseCase` calls the repository directly.

Why in the repository: every workflow write goes through it (`StoreWorkflowUseCase`,
`DeleteWorkflowUseCase`, `WorkflowRepository.ts:75-119`), so clearing on write needs no events and
no extra class. The workflow model is private (`domain/workflow/workflow.model.ts:12`), so the list
does not vary by identity and one map serves every identity in the request. The map is keyed by
tenant id because one container can run work in several tenant scopes (`EmptyTrashBinTask.ts:67`).

Main trade-off: inside one request, a workflow bound by **another** request is seen at most 5
seconds late. Today the OpenSearch refresh already makes a new workflow invisible for about a
second (`GetBoundWorkflow/abstractions.ts:24-26`).

Alternatives considered:

- Memo in `GetBoundWorkflowUseCase`: invalidation would need the write use cases to reach into it.
- A separate `BoundWorkflows` service plus `WorkflowAfterCreate/Update/Delete` handlers: two more
  classes for the same effect.
- Per-namespace memo: one list per namespace instead of one per request.
- A cross-request cache: rejected by the owner.

## 3. Steps

Paths under `packages/api-workflows/src/` unless stated. The build stays green after each step.

1. `domain/workflow/abstractions/WorkflowRepository.ts`: add to `IWorkflowRepository`
   ```ts
   /** The workflow bound to a namespace, or `null`; read once per request and tenant (P1). */
   getBound(model: string): Promise<Result<Workflow | null, WorkflowPersistenceError>>;
   ```
2. `features/workflow/shared/WorkflowRepository.ts`:
   - Add `TenantContext` (`@webiny/api-core/features/tenancy/TenantContext/index.js`) to the
     constructor and to `dependencies`.
   - Module constants `BOUND_MAX_AGE_MS = 5_000` and `BOUND_PAGE_SIZE = 100`.
   - Field `private readonly bound = new Map<string, { loadedOn: number; byModel: Map<string, Workflow> }>();`
     keyed by `this.tenantContext.getTenant().id`.
   - `getBound(model)`: use the entry when `Date.now() - loadedOn < BOUND_MAX_AGE_MS`; otherwise
     page through `this.list({ limit: BOUND_PAGE_SIZE, after })` (no `where`; it sorts
     `createdOn_ASC`, `:61`) until `meta.hasMoreItems` is false. For each workflow and each of its
     models, set the map entry only when absent, so the oldest wins, as today. A failed page returns
     the failure and stores nothing. Return `byModel.get(model) ?? null`. The page loop carries
     `// oxlint-disable-next-line no-await-in-loop -- one query per page of workflows.`
     like `ReviewRepository.ts:220`.
   - `create`, `update`, `delete`: on success, `this.bound.clear()` before returning.
   - Class comment: one paragraph on the cache, the 5 s bound and why it is safe (private model).
3. `features/workflow/shared/feature.ts:9`: `container.register(WorkflowRepository).inContainerScope();`
   with the comment `// Holds the bound workflows for one request.`
4. `features/workflow/GetBoundWorkflow/GetBoundWorkflowUseCase.ts`: depend on
   `WorkflowRepository` (domain abstraction), and `execute` returns
   `this.repository.getBound(input.model)`. Drop the `ListWorkflowsUseCase` import.
5. `features/workflow/GetBoundWorkflow/abstractions.ts:20-27`: rewrite the doc. Keep the two
   accepted races, and add the third: within a request, a binding stored by another request is seen
   up to 5 seconds late.

## 4. Tests

- `api-workflows/__tests__/review/TargetReviews.test.ts`, describe "Bound workflow query" (line 179):
  add one case. Count `ListLatestEntriesUseCase` calls whose model is `WORKFLOW_MODEL_ID`, using the
  inline decorator pattern from `__tests__/workflow/WorkflowUseCases.test.ts:51-70`. Then:
  - Three lookups (`ARTICLE_MODEL`, `"wb.page"`, `ARTICLE_MODEL`) make 1 call.
  - Store a second workflow for `"wb.page"`. The next lookup makes 1 more call and returns it.
  - Delete it. The next lookup returns `null`.
- `api-workflows/__tests__/routing/RoutingStepAssignmentResolver.test.ts:152`: add a delegating
  `getBound` to `FaultyWorkflowReadsImpl` (it implements the interface).
- Binding-failure tests that failed the lookup through `ListWorkflowsUseCase` now fail it at
  `GetBoundWorkflowUseCase`. Swap the plugin; keep the assertions:
  - `api-headless-cms-workflows/__tests__/hooks/publishAndMove.test.ts:15,141`: `failListWorkflows` → `failGetBoundWorkflow` (`~tests/__helpers/FailingGetBoundWorkflow.js`).
  - `api-headless-cms-workflows/__tests__/hooks/revisionAndSaveBlock.test.ts:11,213`: the same.
  - `api-website-builder-workflows/__tests__/target/WbPageAdapter.test.ts:62-...,422-440`: delete the
    local `FailingListWorkflows` class and register `failGetBoundWorkflow` from
    `~tests/__helpers/FailingGetBoundWorkflow.js`.
- `api-headless-cms-workflows/__tests__/wrappers/listBlockingReviews.test.ts:368-369`: expect
  `["GetBoundWorkflow"]`. The comment becomes "The binding lookup reads the workflows itself".
- No new files. `deleteModel.test.ts`, `cmsPersistenceErrors.test.ts`, `pagePersistenceErrors.test.ts`,
  `pageWorkflows.test.ts` and the `workflowWrappers` tests fail `ListWorkflowsUseCase` callers that
  don't change, so they stay as they are.

## 5. Risks and out of scope

- **Test containers.** Tests that store a workflow in one context and check it in another context
  created earlier now see the binding up to 5 s late. Run the suites below. If one fails, store the
  workflow before creating the second context, and don't add a sleep.
- **Fail closed is unchanged.** A failed load is not cached, so every lookup retries it.
- **Out of scope:** the per-autosave list (see section 1), and `ListWorkflowsUseCase` callers that list
  for display or model deletion (`ListCmsEntryWorkflowsUseCase`, `DeleteModel*Decorator`).

## 6. Verification

```bash
yarn build -p @webiny/api-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-website-builder-workflows --safe-replace 2>&1 | tail -30

WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/review/TargetReviews.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/workflow/WorkflowUseCases.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/routing/RoutingStepAssignmentResolver.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows/__tests__/hooks/publishAndMove.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows/__tests__/hooks/revisionAndSaveBlock.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows/__tests__/hooks/trashAndDelete.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows/__tests__/wrappers/listBlockingReviews.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-website-builder-workflows/__tests__/target/WbPageAdapter.test.ts 2>&1 | tail -50

# GetBoundWorkflow no longer goes through ListWorkflows (expect no output).
grep -n "ListWorkflows" packages/api-workflows/src/features/workflow/GetBoundWorkflow/*.ts
```

Run one at a time, and check that no run reports `N skipped`.

## Review corrections (apply these; they override the text above)

1. Drop the tenant key: each tenant scope is its own per-request container (`TenantScopes.ts:82-83`, `registerApiRequestStack.ts:111-113`; a container's tenant can't change, `TenantContext/errors.ts:15`; `EmptyTrashBinTask.ts:67-70` resolves per tenant scope). Step 2: field `private bound: { loadedOn: number; byModel: Map<string, Workflow> } | null = null;` (no TenantContext); `create`/`update`/`delete` set `this.bound = null`. §2: "Each tenant scope is its own container (TenantScopes.ts:82-83), so each tenant gets its own instance."
2. Step 2: take `loadedOn = Date.now()` before the first page, so a slow load never extends the 5 s bound.
3. Step 3: keep the existing `inSingletonScope()` (already per request: it sits in a tenant-scope container and nothing creates children of one). Don't change the registration.
4. Evidence for the private-model claim: `AccessControl.ts:696-699` short-circuits private models, so `ListEntriesUseCase.ts:38` never adds `createdBy`; the FLP list filter keeps entries without a `folderId` (`api-aco/src/flpTaskCatalog/listEntries/ListEntriesFactory.ts:62-66`); every workflow write goes through the repository.
5. Class comment: "The returned workflows are shared for the request; callers must not mutate them."
6. Tests: reset the list counter after each store (`StoreWorkflowUseCase.ts:197` lists workflows itself); add one case for the 5 s reload with `vi.spyOn(Date, "now")`.
