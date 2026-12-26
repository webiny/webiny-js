# O1 — One set of review actions that take only a `reviewId`

Rules: `no-backwards-compat`, `routes-delegate-to-use-cases`, `use-cases-go-through-repositories`,
`admin-use-cases-return-result`, `error-codes-are-app-entity-error`, `one-class-per-file`,
`reach-abstractions-through-the-namespace`.

Order: after O4 (soft: the guard uses O4's `findLast` convention) and after O5 (this plan edits
`CmsEntryReviewTargetReadAccess.ts` and `WbPageReviewTargetReadAccess.ts`, whose imports O5 changes).
O7 lands after this plan, so its error-plumbing sweep doesn't touch resolvers this plan deletes.
O2 turns `canCancelByPermission` and its siblings into a class. Whichever of O1 and O2 lands second
updates the moved use case bodies.

**Breaking GraphQL change.** It is allowed under no-backwards-compat. The names and location are a
DECISION NEEDED (section 2).

## 1. Problem

Each review action that takes only a `reviewId` exists twice, once per app. The two copies differ
only in names and in one namespace check. A normalised diff (app names replaced by `X`) shows only
names, doc wording and line wrapping changing in all ten pairs:

| Action                   | CMS wrapper (api-headless-cms-workflows/src/features/wrappers/) | WB wrapper (api-website-builder-workflows/src/features/wrappers/) |
| ------------------------ | --------------------------------------------------------------- | ----------------------------------------------------------------- |
| Approve                  | `ApproveCmsEntryReviewStep/` (78 lines)                         | `ApproveWebsiteBuilderPageReviewStep/` (82)                       |
| Reject                   | `RejectCmsEntryReviewStep/`                                     | `RejectWebsiteBuilderPageReviewStep/`                             |
| Start                    | `StartCmsEntryReviewStep/`                                      | `StartWebsiteBuilderPageReviewStep/`                              |
| TakeOver                 | `TakeOverCmsEntryReviewStep/`                                   | `TakeOverWebsiteBuilderPageReviewStep/`                           |
| Reassign                 | `ReassignCmsEntryReviewStep/`                                   | `ReassignWebsiteBuilderPageReviewStep/`                           |
| Restart                  | `RestartCmsEntryReviewStep/`                                    | `RestartWebsiteBuilderPageReviewStep/`                            |
| Cancel                   | `CancelCmsEntryReview/`                                         | `CancelWebsiteBuilderPageReview/`                                 |
| GetStepRun               | `GetCmsEntryReviewStepRun/`                                     | `GetWebsiteBuilderPageReviewStepRun/`                             |
| ListReviewStepCandidates | `ListCmsEntryReviewStepCandidates/`                             | `ListWebsiteBuilderPageReviewStepCandidates/`                     |
| GetReview                | `GetCmsEntryReview/`                                            | `GetWebsiteBuilderPageReview/`                                    |
| Guard                    | `CmsEntryReviewGuardService/`                                   | `WbPageReviewGuardService/`                                       |

Each wrapper is 4 files. Every import except its own guard comes from `@webiny/api-workflows`.
Grouping the imports of all ten CMS wrappers (`grep -h ^import | sort | uniq -c`) shows only engine
use cases, engine domain functions and the guard. Example:
`ApproveCmsEntryReviewStepUseCase.ts:6-35` calls `guard.authorize`, then
`ApproveReviewStepUseCase.execute`.

The two guards differ in only four lines (normalised diff of `CmsEntryReviewGuardService.ts` against
`WbPageReviewGuardService.ts`):

- The namespace check: `isCmsNamespace(model)` against `model === WB_PAGE_NAMESPACE`
  (`CmsEntryReviewGuardService.ts:42`).
- The target check: `target?.entry.entryId` against `target?.page.entryId` (line 54).

The rest is identical: viewer, review load, read access, error mapping (lines 22-68).

The duplication goes on up the stack:

- **GraphQL.** Each app has the same ten fields and resolvers:
  - CMS typeDefs at `api-headless-cms-workflows/src/graphql/CmsWorkflowsSchemaFactory.ts:167,170-174,199-202,223-241`.
  - CMS resolvers at lines 376-415, 528-686 and 758-779.
  - WB typeDefs at `api-website-builder-workflows/src/graphql/WebsiteBuilderWorkflowsSchemaFactory.ts:127,131-135,151-154,176-198`.
  - WB resolvers from line 309 on.
- **Admin.** `IReviewAppGateway` (`app-workflows/src/review/appGateway/IReviewAppGateway.ts:107,111-113,116-122,124`)
  makes each app implement the ten calls again. `CmsReviewGateway.ts` (316 lines) and
  `WbReviewGateway.ts` (313 lines) do so, with 10 GraphQL documents each under
  `features/gateway/graphql/`. `ReviewGateway` (`app-workflows/src/review/gateway/ReviewGateway.ts:47-140`)
  routes each call by `namespace` only to reach one of them.

The engine use cases (`ApproveReviewStepUseCase`, …) are internal on purpose. They take the actor
as input, and `WorkflowStepRunTaskHandler` calls them without a caller identity. So the new
authorized layer must be separate from them, not a decorator on them.

**What does not belong here.** `OverrideReviewOnForced*` and the `Block*WhileInReview` /
`DeleteReviewsOn*` hooks listen to app-specific events (CMS entry events against WB page events,
`api-website-builder-workflows/src/features/hooks/feature.ts:19-52`). They take no `reviewId`, so
they stay for O6.

Operations keyed by namespace stay per app. They need app-specific target ids and model checks:

- request review
- list reviews
- get target review
- list blocking reviews
- list step candidates (before a review exists)
- inspect routing
- folder exists
- cancel reviews for delete
- the workflow CRUD and model list

## 2. Approach

**Backend.** Put one guard and ten authorized use cases in api-workflows. The only per-app question
the guard needs is "can the current identity read this target revision?". Add it to the per-app
port that already answers read access for other users, `ReviewTargetReadAccess`. Both app
implementations already inject the reader and the access check this needs:

- `CmsEntryReviewTargetReadAccess.ts:135-142` (`CmsEntryTargetReader`, `CmsEntryAccess`)
- `WbPageReviewTargetReadAccess.ts:108` (`WbPageTargetReader`, `WbPageAccess`)

So no new port is needed. The guard picks the adapter with
`readAccesses.findLast(item => item.canHandle(review.model))` (O4). No adapter means "not found",
which keeps R46: a review of an app whose workflows are not installed stays invisible.

**GraphQL.** Expose the ten operations once, on the core `workflows` root. Their resolvers are
deleted from both app schema factories.

**Admin.** `ReviewGateway` in app-workflows calls the core operations directly on
`MainGraphQLClient`, as it already does for `listReviewsAcrossApps`
(`ReviewGateway.ts:120-140`). The ten methods leave `IReviewAppGateway` and both app gateways.
The `namespace` field that existed only to route them leaves the gateway params.

**DECISION NEEDED: GraphQL names and location.**

- (a) **Recommended.** `WorkflowsQuery` and `WorkflowsMutation`, with app-neutral names:
  - Queries: `getReview(id)`, `getReviewStepRun(reviewId, stepId, taskId)`,
    `listReviewStepCandidates(reviewId, stepId)`.
  - Mutations: `startReviewStep`, `takeOverReviewStep(notifyPreviousOwner = true)`,
    `reassignReviewStep`, `restartReviewStep`, `approveReviewStep`, `rejectReviewStep`,
    `cancelReview`.

  The arguments are the same as today. One schema, and the admin needs no routing.

- (b) Keep the fields on `cms` and `websiteBuilder`, backed by the shared use cases. No client
  break, but the 20 resolvers, the per-app documents and the app-gateway routing stay.
- (c) The core root with app-prefixed names (`cmsApproveReviewStep`, …): no benefit over (a).

Main trade-off of (a): GraphQL clients outside this repo break. Inside the repo, the only other
caller is `e2e/tests/workflows/support/review.ts:111-137`. `docs.webiny.com` and
`webiny-js-testing` contain none of these field names (`grep`).

Rejected:

- A generic `ReviewAction` dispatcher use case keyed by action name: it loses the typed
  inputs and errors, and the per-action decoration point.
- Putting the guard inside the engine use cases: it would break the step-run task, which acts
  without a caller.

## 3. Steps

### Phase A: backend (one commit; the API packages build green at the end)

1. **Port.** In `api-workflows/src/features/review/ReviewTargetReadAccess/abstractions.ts`, add to
   `IReviewTargetReadAccess`:

   ```ts
   /**
    * Whether the current identity can read the target revision with the app's own rules: the
    * revision exists, belongs to `targetId`, and passes the app's model, folder and content
    * access. Throws when the target or the permissions cannot be read.
    */
   canCurrentIdentityRead(params: ReviewTargetReadTarget): Promise<boolean>;
   ```

   Add `ReviewTargetReadTarget { model: string; targetId: string; targetRevisionId: string }` and
   `export type Target = ReviewTargetReadTarget` to the namespace. Rewrite the doc sentence "the
   engine never asks it about the caller" (abstractions.ts, the block before `ReviewTargetReadAccess`)
   to "`ReviewActionGuard` asks it about the caller with `canCurrentIdentityRead`; every other
   question is about other users."

2. **Implementations.**
   - `api-headless-cms-workflows/src/features/target/CmsEntryReviewTargetReadAccess.ts`: implement
     the method with the body of `CmsEntryReviewGuardService.ts:50-55`:
     `this.targets.read({ model, targetRevisionId })`, then
     `target?.entry.entryId === targetId && (await this.access.canRead(target))`. No try/catch; the
     guard maps a throw.
   - `api-website-builder-workflows/src/features/target/WbPageReviewTargetReadAccess.ts`: the same,
     from `WbPageReviewGuardService` (`target?.page.entryId`).
   - Test fake `api-workflows/__tests__/__helpers/FakeReviewTargetReadAccess.ts`: add the method,
     configurable like the existing ones.

3. **New folder `api-workflows/src/features/review/ReviewActions/`.** To keep the file count down,
   one `abstractions.ts` holds all eleven abstractions. Each implementation class has its own file
   (one-class-per-file).
   - `abstractions.ts`:
     - `ReviewActionGuard`: interface, params, errors and `Authorized` type, copied from
       `CmsEntryReviewGuardService/abstractions.ts:12-53` without the CMS words. Token
       `"Workflows/ReviewActionGuard"`.
     - Ten use case abstractions, each with `Interface`, `Input`, `Error`, `Return` and an exported
       `I…Errors` interface (so extensions can augment it):
       - `AuthorizedGetReviewUseCase`
       - `AuthorizedGetReviewStepRunUseCase`
       - `AuthorizedListReviewStepCandidatesUseCase`
       - `AuthorizedStartReviewStepUseCase`
       - `AuthorizedTakeOverReviewStepUseCase`
       - `AuthorizedReassignReviewStepUseCase`
       - `AuthorizedRestartReviewStepUseCase`
       - `AuthorizedApproveReviewStepUseCase`
       - `AuthorizedRejectReviewStepUseCase`
       - `AuthorizedCancelReviewUseCase`

       Copy the inputs and error interfaces from the CMS `abstractions.ts` files. Tokens are
       `"Workflows/<Name>"`.
   - `ReviewActionGuard.ts`: the body of `CmsEntryReviewGuardService.ts:22-68`, with
     `[ReviewTargetReadAccess, { multiple: true }]` in place of reader and access. The steps:
     1. Get the viewer.
     2. Load the review.
     3. `const access = this.readAccesses.findLast(item => item.canHandle(review.value.model))`.
        No adapter → `ReviewNotFoundError`.
     4. `await access.canCurrentIdentityRead({ model, targetId, targetRevisionId })` inside the
        existing try/catch. A throw → `ReviewPersistenceError`, `false` → `WorkflowsNotAuthorizedError`.
   - Ten `Authorized*UseCase.ts` files. Move the bodies of the CMS wrappers verbatim (for example
     `ApproveCmsEntryReviewStepUseCase.ts:12-29`), injecting `ReviewActionGuard` in place of
     `CmsEntryReviewGuardService`.
   - `feature.ts`: `ReviewActionsFeature` (`"Workflows/ReviewActions"`) registers the guard and the
     ten use cases.
   - `index.ts`: exports the eleven abstractions.

   Register `ReviewActionsFeature` in `api-workflows/src/WorkflowsFeature.ts` after
   `OverrideReviewFeature` (line 133).

4. **GraphQL.** Add `api-workflows/src/graphql/ReviewActionsSchemaFactory.ts`. It is its own
   factory because `WorkflowsSchemaFactory.ts` is already 1007 lines.
   - Shared response types:
     - `WorkflowsReviewResponse { data: WorkflowsReview, error: WorkflowsError }`
     - `WorkflowsReviewWithFlagsResponse`
     - `WorkflowsStepRunInfoResponse`
     - `WorkflowsStepCandidateListResponse`
   - `extend type WorkflowsQuery` and `extend type WorkflowsMutation` with the fields from the
     decision.
   - Resolvers are copied from `CmsWorkflowsSchemaFactory.ts` (for example lines 528-548). Each
     calls one `Authorized*UseCase` and maps the `Result`; the `hasErrorSource` logging stays as it
     is (O7 rewrites it later).
   - Register it in `WorkflowsFeature.ts` next to `WorkflowsSchemaFactory` (line 208).
   - The schema key is `"api-workflows/ReviewActionsSchemaFactoryImpl"`.

5. **Delete the per-app copies.**
   - CMS: the eleven folders in the table (`git rm -r`), their lines in `wrappers/feature.ts`
     (lines 2, 9, 11, 14-18, 20-21, 23 imports; lines 35, 46, 48, 51-57, 62 registrations).
   - In `CmsWorkflowsSchemaFactory.ts`, delete:
     - the ten fields and their resolvers;
     - the `CmsEntryReviewStepRunResponse` type, which nothing else uses after this;
     - the matching imports.

     Keep `CmsEntryReviewResponse` (request), `CmsEntryReviewWithFlagsResponse` (target review)
     and `CmsEntryStepCandidateListResponse` (step candidates).

   - WB: the same for the eleven WB folders, `wrappers/feature.ts`,
     `WebsiteBuilderWorkflowsSchemaFactory.ts` and `WbPageReviewStepRunResponse` (line 97).
   - `isCmsNamespace` (`api-headless-cms-workflows/src/utils/appName.ts`) loses one caller with the
     guard and stays for the others. O2 may already have replaced it with `CmsNamespace`.

### Phase B: admin (one commit; app packages build green)

6. **Core gateway.**
   - Add `app-workflows/src/review/gateway/reviewActions.ts`. It holds the ten GraphQL documents
     on the `workflows` root, in one file to keep the file count down. Each selects the same fields
     as today's app documents (reuse `reviewFields.ts`).
   - In `ReviewGateway.ts`, the ten methods call `this.client.execute` with these documents and
     unwrap with `requireEnvelopeData` / `unwrapGraphQLResponse`, as `listReviewsAcrossApps` does
     (lines 120-140). Delete `forNamespace` if no remaining method uses it. `getTargetReview`,
     `listStepCandidates`, `requestReview`, `cancelForDelete` and `listBlockingReviews` still route,
     so it stays.

7. **App gateway contract.**
   - Delete the ten methods from `IReviewAppGateway.ts` (lines 107, 111-113, 116-122, 124).
   - Move the parameter types only those methods used (`ReviewStepRef`, `TakeOverReviewParams`,
     `ReassignReviewParams`, `ApproveReviewParams`, `RejectReviewParams`, `CancelReviewParams`,
     `GetStepRunParams`, `ListReviewStepCandidatesParams`) into `review/gateway/params.ts`.
   - Delete the eight `*GatewayParams` that only added `namespace` (`params.ts`), and use the moved
     types in their place.
   - Follow the tsc errors up through `ReviewRepository` (`repository/ReviewRepository.ts`,
     `repository/abstractions.ts:19-29`) and the review use cases and presenters. Stop passing
     `namespace` where it was only forwarded to the gateway.

8. **App gateways.**
   - Delete the ten methods from
     `app-headless-cms-workflows/src/features/gateway/CmsReviewGateway/CmsReviewGateway.ts` and
     `app-website-builder-workflows/src/features/gateway/WbReviewGateway/WbReviewGateway.ts`.
   - `git rm` their documents:
     - CMS: `approveCmsEntryReviewStep.ts`, `cancelCmsEntryReview.ts`, `getCmsEntryReview.ts`,
       `getCmsEntryReviewStepRun.ts`, `listCmsEntryReviewStepCandidates.ts`,
       `reassignCmsEntryReviewStep.ts`, `rejectCmsEntryReviewStep.ts`,
       `restartCmsEntryReviewStep.ts`, `startCmsEntryReviewStep.ts`,
       `takeOverCmsEntryReviewStep.ts`.
     - WB: the ten `*WebsiteBuilderPage*` counterparts.
   - Update `app-workflows/src/review/testing/fakeReviewAppGateway.ts`.

9. **e2e.** In `e2e/tests/workflows/support/review.ts:111-137`, switch `startCmsEntryReviewStep`
   and `approveCmsEntryReviewStep` to `workflows { startReviewStep … }` and
   `workflows { approveReviewStep … }`, and read `result.data.workflows.*`.

## 4. Tests

No new fixtures. Keep the app-level suites: they now prove each app's `canCurrentIdentityRead`.

- **api-workflows.**
  - One new file, `__tests__/review/ReviewActionGuard.test.ts`. No existing suite covers a guard
    in this package. It has three cases, using `FakeReviewTargetReadAccess`:
    - no adapter for the namespace → `Workflows/Review/NotFound`;
    - the adapter answers `false` → `NotAuthorized`;
    - the adapter throws → `Persistence`.
  - `__tests__/registration.test.ts:98`: add `toHaveLength(1)` for the guard and the ten use cases.
- **CMS and WB wrapper tests** (`__tests__/wrappers/reviewTransitions.test.ts`,
  `restartReviewStep.test.ts`, `getReviewStepRun.test.ts`, the review-step-candidates part of
  `routingWrappers.test.ts`, the get-review part of `requestAndGetReview.test.ts`, in both packages):
  - Resolve `Authorized*UseCase` in place of the app wrapper abstraction. Keep the cases.
  - In the CMS context the WB adapter is not registered, so the "reports a Website Builder review
    as not found (R46)" cases still pass. They now prove "no adapter → not found". Collapse the
    per-action `.each` table at `reviewTransitions.test.ts:239` to one row: the rule now lives in
    one guard.
- **GraphQL tests.** Change the operation documents to the `workflows` root:
  - CMS: `cmsRestartSchema.test.ts`, `cmsStepRunSchema.test.ts`, `cmsReviewCancelledBy.test.ts`,
    `cmsAssignmentUserName.test.ts`, `cmsReviewCandidateTeams.test.ts`, `cmsWorkflowsSchema.test.ts`,
    `cmsWorkflowsSchemaLicense.test.ts`.
  - WB: `pageReviews.test.ts`, `pageRestart.test.ts`, `pageStepRun.test.ts`, `license.test.ts`, and
    the helper `__tests__/__helpers/graphql.ts`.
- **Registration tests.** In both apps' `__tests__/registration.test.ts`, remove the expectations
  for the deleted wrappers.
- **Admin.**
  - In `CmsReviewGateway.test.ts` and `WbReviewGateway.test.ts`, delete the cases of the removed
    methods.
  - In `app-workflows/src/review/gateway/ReviewGateway.test.ts`, replace the routing cases of the
    ten methods with one table-driven case: each method posts its `workflows` document on
    `MainGraphQLClient` and unwraps the envelope.
  - Fix `app-headless-cms-workflows/src/index.test.tsx` where it names the deleted documents.

## 5. Risks and out of scope

- **Breaking GraphQL** for clients outside the repo (accepted; DECISION NEEDED on names).
- **R46 semantics.** Today a CMS endpoint refuses a WB review. After this change the shared endpoint
  answers for any namespace that has an installed adapter, under that app's read rules. That is the
  intent, but confirm it with the owner along with the naming decision.
- **Error codes** are unchanged: the guard returns the same `Workflows/*` errors. The admin's
  `error.is(code)` checks keep working.
- **License gate.** `WorkflowsFeature` registers nothing without `advancedPublishingWorkflow`
  (`WorkflowsFeature.ts:85-87`), so the new fields stay gated like the old ones.
- **Out of scope:**
  - The namespace-keyed operations listed in section 1.
  - The event hooks (O6).
  - O7's error-plumbing sweep.

## 6. Verification

```bash
yarn build -p @webiny/api-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-website-builder-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-website-builder-workflows --safe-replace 2>&1 | tail -30

WEBINY_STORAGE=sql yarn test packages/workflows/__tests__/api/review/ReviewActionGuard.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows/__tests__/api/registration.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows-cms/__tests__/api/wrappers/reviewTransitions.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows-cms/__tests__/api/wrappers/getReviewStepRun.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows-cms/__tests__/api/graphql/cmsWorkflowsSchema.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows-wb/__tests__/api/wrappers/reviewTransitions.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows-wb/__tests__/api/graphql/pageReviews.test.ts 2>&1 | tail -50
yarn test packages/workflows/src/admin/review/gateway/ReviewGateway.test.ts 2>&1 | tail -50
yarn test packages/workflows-cms/src/admin/features/gateway/CmsReviewGateway/CmsReviewGateway.test.ts 2>&1 | tail -50
yarn test packages/workflows-wb/src/admin/features/gateway/WbReviewGateway/WbReviewGateway.test.ts 2>&1 | tail -50
```

Then run the remaining edited test files listed in section 4, one at a time.

```bash
# The per-app copies are gone (expect no output).
grep -rnE "(Approve|Reject|Start|TakeOver|Reassign|Restart)(CmsEntry|WebsiteBuilderPage)ReviewStep|Cancel(CmsEntry|WebsiteBuilderPage)Review\b|Get(CmsEntry|WebsiteBuilderPage)Review(StepRun)?\b|List(CmsEntry|WebsiteBuilderPage)ReviewStepCandidates|CmsEntryReviewGuardService|WbPageReviewGuardService" packages e2e --include=*.ts --include=*.tsx | grep -v /dist/
```

## Review corrections (apply these; they override the text above)

1. Step 2: `canCurrentIdentityRead` copies the guard exactly. WB: call `this.access.canRead(target)` with no `folderRule` and not through `CandidateReadAccess` (it is the current identity's own check, `WbPageAccess/abstractions.ts:17-21`); do NOT copy the candidate path at `WbPageReviewTargetReadAccess.ts:100`, which passes a folder rule. Same for CMS (`CmsEntryAccess/abstractions.ts:22`). Moved use-case bodies stay verbatim.
2. The WB test context registers `CmsWorkflowsFeature` (`api-website-builder-workflows/__tests__/__helpers/handler.ts:10,47`), so with a shared endpoint a CMS review returns NotAuthorized (not NotFound) for `WB_READER`. In api-website-builder-workflows delete: `requestAndGetReview.test.ts:198`; `requestAndGetReview.test.ts:213` and its import (`:28`) of the deleted `GetCmsEntryReviewUseCase`; `getReviewStepRun.test.ts:207`; the `.each` at `reviewTransitions.test.ts:239`. Keep the CMS R46 cases.
3. §4 also covers: CMS `__tests__/graphql/cmsRoutingSchema.test.ts`, `__tests__/wrappers/targetReviewAndAssignments.test.ts`; WB `__tests__/graphql/pageReviewCancelledBy.test.ts`, `pageReviewCandidateTeams.test.ts`, `pageRouting.test.ts`, `__tests__/wrappers/targetReviewAndAssignments.test.ts`, `routingWrappers.test.ts`; admin `app-website-builder-workflows/src/index.test.tsx`; both apps' `registration.test.ts` (the `WRAPPERS` list includes the guard, so the no-license case changes too).
4. Follow the package conventions: one folder per use case in api-workflows (as `features/review/ApproveReviewStep/`) and one GraphQL document per file in app-workflows (as `gateway/listReviewsAcrossApps.ts`); don't pack 11 abstractions or 10 documents into one file.
5. O1 lands before O7 and O8; O7 sweeps the `instanceof Error` ternary the new guard copies.

## Ordering note (added when O7 was built first)

O7 landed before O1. Where the moved code converts unknown errors or picks a log cause, use O7's `PersistenceError` statics instead of the `error instanceof Error ? error : new Error(String(error))` and `hasErrorSource(e) ? e.source : e` patterns.

## Owner decision (2026-12-14)

(a): shared review actions on `WorkflowsQuery`/`WorkflowsMutation` with app-neutral names; the shared endpoint answers for any installed app's review under that app's read rules.
