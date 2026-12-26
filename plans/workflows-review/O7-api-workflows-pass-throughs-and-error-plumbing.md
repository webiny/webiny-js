# O7 — api-workflows: pass-through layers, speculative catches, error plumbing

Rules: `no-free-standing-helpers`, `domain-is-objects-not-helpers`, `no-stateless-private-methods`,
`use-cases-may-share-a-repository`, `no-backwards-compat`, `no-nested-call-arguments`.

Order: last, after O1. Part C sweeps the resolvers in `CmsWorkflowsSchemaFactory.ts` and
`WebsiteBuilderWorkflowsSchemaFactory.ts`, and O1 deletes about 20 of them. Parts A, B, D, E and F
don't depend on O1, O4 or O5. Each part is its own commit and keeps the build green.

## 1. Problem (each claim re-checked)

| #   | Claim                                                                                         | Verdict                       |
| --- | --------------------------------------------------------------------------------------------- | ----------------------------- |
| A   | Transports go through three layers over an in-memory array                                    | **holds**                     |
| B   | try/catch around code that can't throw                                                        | **holds for 5 sites, drop 1** |
| C   | `instanceof Error ? … : new Error(String(…))` and `hasErrorSource(e) ? e.source : e` repeated | **holds**                     |
| D   | Four near-identical team resolvers                                                            | **scope down**                |
| E   | `AssignmentPageSize` exists only for a test                                                   | **holds**                     |
| F   | `forEachWithConcurrency` re-implements `ConcurrencySlots`                                     | **holds**                     |
| —   | Pure-forwarder engine use cases                                                               | **drop**                      |
| —   | Two identical AsyncLocalStorage flag classes                                                  | **drop**                      |

**A.** The transport list has three layers:

- `ListWorkflowNotificationTransportsUseCase` checks `editor`
  (`features/config/ListWorkflowNotificationTransports/ListWorkflowNotificationTransportsUseCase.ts:15`).
- It calls `ListNotificationTransportsUseCase`, which only forwards
  (`features/notifications/ListNotificationTransports/ListNotificationTransportsUseCase.ts:13-15`).
- That calls `ListNotificationTransportsRepository`, which maps the injected
  `NotificationTransport[]` (`ListNotificationTransportsRepository.ts:12-25`). There is no storage.

The outer use case also wraps the call in a try/catch (`ListWorkflowNotificationTransportsUseCase.ts:21-30`).
Nothing else in the API uses the inner two. app-workflows has its own unrelated admin use case with
the same name.

**B.** These try/catch blocks guard calls that can't throw:

- `ListWorkflowAiToolsUseCase.ts:20-35` maps `WorkflowAiToolRegistryService.list()`, a copy of a
  `Map` (`WorkflowAiToolRegistryService.ts`, `list()`).
- `this.featureFlags.get().isEnabled(...)` reads build params in memory
  (`api-core/src/features/featureFlags/FeatureFlags.ts:9-12`). The same read in `WorkflowsFeature.ts:85`
  is not wrapped. It is wrapped at:
  - `ListWorkflowUsersUseCase.ts:45-53`
  - `ListWorkflowTeamsUseCase.ts:66-…`
  - `ListWorkflowStepTypesUseCase.ts:59-…`
- The transports catch from A.

**Drop:** `ListAutomationDefinitionsUseCase.ts:24-62`. It runs `zod.toJSONSchema` over
developer-written schemas, a third-party conversion that can throw. The comment at lines 27-29 ties
it to R138. Keep it.

**C.** Counted in `src/` of api-workflows, api-headless-cms-workflows and
api-website-builder-workflows:

- `instanceof Error ?` appears 79 times. 60 of them feed a persistence error's constructor:
  33 `ReviewPersistenceError`, 21 `WorkflowPersistenceError`, 4 `RoutingDependencyError`,
  2 `WorkflowLookupError`.
- `hasErrorSource(` appears 97 times. About 30 are the ternary `hasErrorSource(x) ? x.source : x`;
  53 are `if (hasErrorSource(x))` guards before logging.
- The base class already unwraps a wrapped error (`domain/PersistenceError.ts:34-36`), but its
  constructor takes only an `Error` (`:25-29`). So every caller normalises `unknown` first.
- `domain/hasErrorSource.ts` is an exported function in `domain/`, which
  `domain-is-objects-not-helpers` forbids.

**D.** The four team resolvers (`graphql/WorkflowsSchemaFactory.ts:675-787`) return different
shapes:

- all teams;
- names in step order;
- teams sorted by name;
- review steps only, in config order.

So one resolver can't replace them. What they share is a try/catch plus a `Logger` around
`ListReviewCandidateTeamsUseCase`. That use case never rejects: it catches the loader's throw and
returns `Result.fail` (`features/review/ListReviewCandidateTeams/ListReviewCandidateTeamsUseCase.ts`,
the try/catch around `teamLoader.load`). The four catches are dead code.

**E.** `AssignmentPageSize` and `DefaultAssignmentPageSize` (`features/review/DeleteTargetReviews/`)
hold the constant `100`. The only other implementation is
`registerInstance(AssignmentPageSize, { value: pageSize })` in
`__tests__/review/DeleteTargetReviews.test.ts:46-50`, used once (`createTargetData(2)`, line 178).

**F.** `domain/forEachWithConcurrency.ts:20-40` is a 20-line worker pool exported from `domain/`.
`@webiny/utils` already has `ConcurrencySlots` (`packages/utils/src/ConcurrencySlots.ts`), used by
`background-tasks-standalone` and `api-scheduler-standalone`. It has four callers:

- `ReviewSaver.ts:82`
- `DeleteTargetReviewsUseCase.ts:116`
- `SyncTargetFolderUseCase.ts:47`
- `notifications-integrations/src/api/workflows/WorkflowReviewRequestedNotificationSink.ts:57`

**Drop: pure-forwarder engine use cases.** `ListReviewsByTargetsUseCase`, `ListTargetReviewsUseCase`,
`GetActiveTargetReviewUseCase`, `GetWorkflowUseCase` and `ListWorkflowsUseCase` do just forward to a
repository. But they are the engine's cross-package API, and the CMS and WB tests use them as
seams: `__tests__/__helpers/Failing{ListReviewsByTargets,ListTargetReviews,GetActiveTargetReview,GetWorkflow,ListWorkflows}.ts`
and `__helpers/countingEngineCalls/Counting*.ts` in both packages, about 12 files. Removing them
would hand the multi-method `ReviewRepository` / `WorkflowRepository` to about 20 app classes, and
each of those test seams would have to fake a whole repository. The cost is larger than the class
saved.

**Drop: the AsyncLocalStorage flags.** `StepRunScope.ts` and `WorkflowBypassService.ts` (and
`ScheduledPublishRun`, which O5 moves next to them) share a 6-line body. Each is its own DI token
with its own meaning. `no-free-standing-helpers` allows repeating short code, and a base class
would add a file and an inheritance hop for no behaviour change.

## 2. Approach

- **A:** the outer use case reads the registered transports itself. Delete the inner use case and
  the repository.
- **B:** delete the five catches and the tests that only exercise them.
- **C:** make the `PersistenceError` constructor accept `unknown`, and move `hasErrorSource` onto
  `PersistenceError` as two statics. No `from()` factories are needed: the constructor is the
  factory.
- **D:** drop the try/catch and `Logger` from the four resolvers; keep four resolvers.
- **E:** replace the abstraction with a module constant. The test caps `limit` in the
  `AssignmentRepository` wrapper it already has.
- **F:** use `ConcurrencySlots` inline at the four callers and delete the helper.

Alternatives considered:

- C with `ReviewPersistenceError.from(unknown)` statics on every subclass: more code than one
  constructor change.
- D, merging the four resolvers behind a callback: the shapes differ, so it would trade four short
  resolvers for one parameterised one.
- F, adding a `forEach` static to `ConcurrencySlots` in `@webiny/utils`: that package rule says
  don't grow utils for one feature.

## 3. Steps

Paths are under `packages/api-workflows/src/` unless stated.

### A. Transports (one commit)

1. In `features/config/ListWorkflowNotificationTransports/ListWorkflowNotificationTransportsUseCase.ts`:
   - Replace the `ListNotificationTransportsUseCase` dependency with
     `[NotificationTransport, { multiple: true }]`.
   - Move the body of `ListNotificationTransportsRepository.ts:13-24` into `execute`. That is the
     `Map` by id, where the last registration wins; keep its comment.
   - Keep the sort, and delete the try/catch.
   - `WorkflowLookupError` leaves this file if nothing else uses it. Remove it from the use case's
     error interface in `abstractions.ts`.
2. `git rm -r features/notifications/ListNotificationTransports/`. In `WorkflowsFeature.ts`, delete
   the import (line 7) and the registration (line 97).

### B. Speculative catches (one commit)

3. Delete the try/catch in:
   - `features/config/ListWorkflowAiTools/ListWorkflowAiToolsUseCase.ts:20-35`. Assign `rows`
     directly, and drop the `WorkflowPersistenceError` import if unused.
   - `features/config/ListWorkflowUsers/ListWorkflowUsersUseCase.ts:45-53`:
     `const teamsEnabled = this.featureFlags.get().isEnabled(TEAMS_FEATURE_FLAG);`. Keep the catch
     around `listUsers` (line 75): that one wraps storage.
   - `features/config/ListWorkflowTeams/ListWorkflowTeamsUseCase.ts` (the catch around line 67).
   - `features/config/ListWorkflowStepTypes/ListWorkflowStepTypesUseCase.ts` (the catch around
     line 60).

   Remove any error type that becomes unreachable from the use case's `I…Errors` interface.

### C. Error plumbing (one commit; mechanical)

4. `domain/PersistenceError.ts`:
   - Move the `ErrorWithSource` interface here from `domain/hasErrorSource.ts`.
   - Constructor: `protected constructor(message: string, error: unknown, causeCode?: string)`.
     Normalise first:
     1. `const raw = PersistenceError.sourceOf(error);`
     2. `const source: PersistenceErrorSource = raw instanceof Error ? raw : new Error(String(raw));`
     3. `data.cause.code` is `causeCode ?? source.code`.
   - Add the statics:
     - `static hasSource(error: unknown): error is ErrorWithSource`, the body of
       `hasErrorSource.ts:13-15`;
     - `static sourceOf(error: unknown): unknown`, which returns `error.source` when
       `hasSource(error)`, else `error`.
5. Change every subclass constructor to `constructor(error: unknown)`:
   - `ReviewPersistenceError` (`domain/review/errors.ts:32`)
   - `WorkflowPersistenceError` and `WorkflowLookupError` (`domain/workflow/errors.ts:74,87`)
   - `AssignmentPersistenceError`
   - `WorkflowSettingsPersistenceError`
   - `RoutingDependencyError` (`domain/routing/errors.ts:22`; first parameter only)

   `ReviewTargetSyncError` (`domain/review/errors.ts:296`) uses `PersistenceError.sourceOf(params.error)`.

6. Sweep the three API packages:
   - `new XPersistenceError(error instanceof Error ? error : new Error(String(error)))` becomes
     `new XPersistenceError(error)`. The same for `const cause = …` locals that only feed such a
     constructor.
   - `hasErrorSource(x) ? x.source : x` becomes `PersistenceError.sourceOf(x)`.
   - `if (hasErrorSource(x))` becomes `if (PersistenceError.hasSource(x))`. These are the resolver
     logging guards: do not log errors without a source, to keep current behaviour.
   - The remaining `instanceof Error ?` sites that only feed a logger `err` field pass the raw
     value; the logger takes `unknown`. Sites that read `.code` or `.name` off the value (for
     example `ReviewTargetLinkService.ts:49-56`) keep their normalisation.
7. `git rm domain/hasErrorSource.ts`. The imports from other packages
   (`@webiny/api-workflows/domain/hasErrorSource.js`) become
   `@webiny/api-workflows/domain/PersistenceError.js`.

### D. Team resolvers (one commit)

8. In `graphql/WorkflowsSchemaFactory.ts:675-787`, for the four `addResolver` calls
   (`WorkflowsReviewStep.candidateTeams`, `WorkflowsStepCandidate.teams`, `WorkflowsListedUser.teams`
   and `WorkflowsStep.candidateTeams`):
   - remove `Logger` from `dependencies` and from the resolver parameters;
   - remove the try/catch;
   - keep each projection.

   Keep the comment "The use case logged the failure."

### E. Page size (one commit)

9. In `features/review/DeleteTargetReviews/DeleteTargetReviewsUseCase.ts`:
   - add `const ASSIGNMENT_PAGE_SIZE = 100;` next to `REVIEW_BATCH_SIZE` (line 17);
   - use it at line 67;
   - delete the import (line 11), the constructor parameter (line 31) and the dependency
     (line 138).
10. `git rm` `AssignmentPageSize.ts` and `DefaultAssignmentPageSize.ts`. In `feature.ts`, delete
    lines 2 and 8.

### F. Concurrency (one commit)

11. At each caller, replace `await forEachWithConcurrency(items, LIMIT, async item => { … })` with:

    ```ts
    const slots = new ConcurrencySlots(LIMIT);
    const runs = items.map(async item => {
      await slots.acquire();
      try {
        // The former task body, unchanged.
      } finally {
        slots.release();
      }
    });
    await Promise.all(runs);
    ```

    The callers are `ReviewSaver.ts:82`, `DeleteTargetReviewsUseCase.ts:116`,
    `SyncTargetFolderUseCase.ts:47` and `notifications-integrations/src/api/workflows/WorkflowReviewRequestedNotificationSink.ts:57`.
    Import with `import { ConcurrencySlots } from "@webiny/utils";`.

    Keep a one-line comment at each site saying why it is an accepted per-item write. That
    justification used to live in `forEachWithConcurrency.ts:8-18`, for example "The CMS has no
    create-multiple; one to three records." Remove the `oxlint-disable no-await-in-loop` lines that
    belonged to the helper.

12. `git rm domain/forEachWithConcurrency.ts`. Add `"@webiny/utils": "0.0.0"` to
    `packages/notifications-integrations/package.json` `dependencies`, then run
    `node scripts/generateTsConfigsInPackages.js` and `yarn adio`.

## 4. Tests

- **A.**
  - Move the case "lists one row per id, the last registration overriding an earlier one"
    (`__tests__/notifications/ListNotificationTransports.test.ts:56`) into
    `__tests__/config/ListWorkflowNotificationTransports.test.ts`, then
    `git rm __tests__/notifications/ListNotificationTransports.test.ts`. Its other cases (no
    permission needed) no longer apply: the only entry point checks `editor`.
  - Delete `ListWorkflowNotificationTransports.test.ts:172` and `:189` (engine list throws / fails).
  - In `__tests__/registration.test.ts`, delete lines 67-69 and 183-184.
- **B.** Delete:
  - `__tests__/config/ListWorkflowAiTools.test.ts:242` and `:260`;
  - `__tests__/config/ListWorkflowUsers.test.ts:346`;
  - `__tests__/config/ListWorkflowTeams.test.ts:158`;
  - `__tests__/config/ListWorkflowStepTypes.test.ts:387`.

  Keep the "lookup throws" and "permission check throws" cases; those catches stay.

- **C.** No new test. Fix the imports in tests that use `hasErrorSource`. The persistence tests
  that build errors from strings keep passing, because the constructor now accepts them.
- **D.** Delete `__tests__/graphql/workflowsReviewTeams.test.ts:258` ("…when the use case throws…").
  Keep `:246` (lookup fails): it proves the `Result.fail` path still resolves `[]`.
- **E.** In `__tests__/review/DeleteTargetReviews.test.ts:46-60`:
  - Drop the `AssignmentPageSize` import (line 20) and the `registerInstance` (lines 48-50).
  - The `AssignmentRepository` wrapper there (lines 55-68) gets
    `list: params => { listCalls += 1; return assignments.list(pageSize ? { ...params, limit: pageSize } : params); }`.
    Write the ternary as an `if`, per `no-multiline-ternaries`, if it wraps.
  - The multi-page case at line 177 is unchanged.
- **F.** `git rm __tests__/domain/forEachWithConcurrency.test.ts`. `ConcurrencySlots` has its own
  tests (`packages/utils/__tests__/concurrencySlots.test.ts`). The callers' suites (ReviewSaver,
  DeleteTargetReviews, SyncTargetFolder) cover the behaviour.

## 5. Risks and out of scope

- **B removes the R87 handling for throws that real implementations cannot produce.** A third-party
  `WorkflowAiTool` with a throwing getter would now reject the GraphQL call instead of returning
  `Workflows/Workflow/Persistence`. Accepted. Flag it to the owner if R87 is meant to cover
  developer extensions.
- **C is wide but mechanical.** Behaviour is the same:
  - the constructor still keeps only the code in `data`;
  - `source` stays non-enumerable;
  - the logging guards still skip errors without a source.
- **F.** `ConcurrencySlots` creates all promises at once and lets at most `LIMIT` run. The worker
  pool started at most `LIMIT`. Both bound concurrency the same way. Item order was "no particular
  order" before too.
- **Out of scope:**
  - the forwarder use cases and the flag classes (dropped above);
  - `ListAutomationDefinitionsUseCase` (kept);
  - `toChunks.ts` and other `domain/` helpers (O2).

## 6. Verification

```bash
yarn build -p @webiny/api-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-website-builder-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/notifications-integrations --safe-replace 2>&1 | tail -30

WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/config/ListWorkflowNotificationTransports.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/config/ListWorkflowAiTools.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/config/ListWorkflowUsers.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/config/ListWorkflowTeams.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/config/ListWorkflowStepTypes.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/graphql/workflowsReviewTeams.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/review/DeleteTargetReviews.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/review/ReviewSaver.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/review/SyncTargetFolder.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/registration.test.ts 2>&1 | tail -50
```

C touches error handling in all three API packages, so run the CMS and WB suites after it, one at a
time:

```bash
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-website-builder-workflows 2>&1 | tail -50
```

```bash
# Removed code is gone (expect no output).
grep -rnE "hasErrorSource|forEachWithConcurrency|AssignmentPageSize|ListNotificationTransports(UseCase|Repository)\b" packages/api-workflows packages/api-headless-cms-workflows packages/api-website-builder-workflows packages/notifications-integrations --include=*.ts | grep -v /dist/ | grep -v "app-workflows"
# Expect only sites that read `.code` or `.name` off a non-persistence error (for example
# ReviewTargetLinkService); none may feed a PersistenceError constructor.
grep -rnE "instanceof Error \? [a-zA-Z]+ : new Error\(String" packages/api-workflows/src packages/api-headless-cms-workflows/src packages/api-website-builder-workflows/src
```

## Review corrections (apply these; they override the text above)

1. Step 4 must keep behaviour: `causeCode` today defaults to the normalised outer error's `code` before unwrapping (`PersistenceError.ts:28,35`), and `ReviewPersistenceError.test.ts:22-29`, `AssignmentPersistenceError.test.ts:29`, `WorkflowSettingsPersistenceError.test.ts:29` assert it. Replace steps 4.1-4.3 with: `const normalized: PersistenceErrorSource = error instanceof Error ? error : new Error(String(error)); const source = PersistenceError.sourceOf(normalized);` and `data.cause.code = causeCode ?? normalized.code`. Fix the §5 claim "Behaviour is the same" accordingly.
2. §4-A: delete lines 66-69 of `registration.test.ts` (line 66 opens the import).
3. Step 7: `ai-powerups/__tests__/features/WorkflowReview/ListWorkflowAiModelsUseCase.test.ts:5` imports `hasErrorSource`; update it, add `packages/ai-powerups` to the §6 grep and run that test.
4. Wording: `ScheduledPublishRun` lives in `features/publishRule/` after O5, not next to `StepRunScope`.
