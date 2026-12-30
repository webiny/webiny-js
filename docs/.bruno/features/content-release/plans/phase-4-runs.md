# Content Releases Phase 4: Runs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Run a release through its steps, publish and unpublish its items, and retry, revert and undo it, so that a process that dies at any point never leaves content or a release in an unknown state.

**Architecture:** One background task handles run, retry, undo and retry undo. It keeps no progress of its own: what to do next follows from the release and link records, which it saves before and after every change. A lock lets only one task work, and a scheduled watchdog starts a new task when that one dies. "Release Content" is a step like any other, apart from the exceptions contracts.md names.

**Tech Stack:** as phase 3, plus `@webiny/api-scheduler` for the watchdog and `AuthenticatedIdentity` from `@webiny/api-core/features/security/IdentityContext`.

**Spec:** [spec.md](../spec.md) section 6 without "Schedule", "Early check" and "Cancel schedule", section 7, section 8 (Running and finished releases), section 11 (run data). Decisions D10–D20, D29, D35, D52, D58, D61, D62, D69, D78, D79, D81, D82, D84–D88, D90–D94, D100–D112, D115, D117–D121 and D123. Master plan: [plan.md](../plan.md), "Runs". Names: [contracts.md](./contracts.md), above all "Runs, undo and scheduling".

## Global Constraints

- All constraints of phases 1 to 3, and the rules in contracts.md.
- No storage or network calls inside loops, except in background tasks. One further exception, in the two previews: reading the item index in pages of 1,000 ids.
- Order: CMS entries, then WB pages, then WB redirects. Within each type, publishes run before unpublishes.
- Items run without permission checks and are attributed to their publishing user. Workflow approval is still enforced for publish items. Undo and automatic revert skip approval and validation.
- With "Revert everything", a failing item is retried automatically up to 2 more times before it counts as failed.
- Only one run, retry or undo can be active per release.
- A retry and an undo lock the content they work on until they end (contracts.md, "Content locked by a retry or undo").
- Retry and undo keep the release's status. A retry never returns the release to Draft.
- `skipValidation` and `RestorePublishRun` are internal: no GraphQL input, scheduler action or API input reaches them.
- Run and watchdog handlers are registered without the license, like the models.
- Projects import `ReleaseStep` from `webiny/api/content-releases`, never from `@webiny/*` (D112).

**Blocked until the owner approves** (contracts.md, "Needs approval"): `RestorePublishRun` (task 1), `ReleaseFinalCheckFailedEvent` and `ReleaseRunFailedEvent` (task 5), and `ReleaseStep` with its public export (needed since phase 3; tasks 6 and 13). Nothing else in this phase waits for an approval.

## Review Focus

1. The process dies between publishing an item and saving its result: undo must still restore it (plan.md case 1; tasks 7 and 12).
2. A content user withdraws an item while the run starts: it either runs or is withdrawn, never both (plan.md case 3; task 5).
3. The marking user was deleted before the run: the item still runs and shows their name (plan.md case 5; task 7).
4. A step's call never returns: the release must not stay Running forever (task 6).
5. Someone publishes a newer revision after the run: undo warns, then overwrites it, but leaves an item alone that the run itself never changed (task 9).

## Not in this phase

Scheduling, the run and early-check jobs, `HandleCheckFollowUp` (phase 5): a Scheduled release is seeded in tests. Pages and redirects (phase 6): their rules are tested here with fake handlers. Sending notifications (phase 7). Screens (phase 9).

## Storage facts this plan relies on

Checked in the code:

- On DynamoDB, every successful write of a CMS entry empties the DataLoaders of the tenant (`dataLoaders.clearAll` in `api-headless-cms-ddb/src/operations/entry/Ddb*.ts`, the same in `-ddb-es`). The next read therefore goes to the table, but it is **not** always fresh: entry reads never ask for consistency (`dataLoader/getRevisionById.ts`), so it can return the record from before the save. The three rules of contracts.md, "Reads after a save", cover this. A **failed** publish does not empty the loaders, so the state read after it can be the old one.
- `TaskRunner` returns `continue` with an input that is **merged** into the stored one, so a key must be set to `null`, not left out.
- On AWS a killed Lambda ends the Step Functions execution (`Catch: States.ALL` in `project-aws/src/pulumi/apps/api/backgroundTask/definition.ts`), and no lifecycle hook runs. On standalone the same task starts again with its last saved input.
- An EventBridge expression has no milliseconds (`EventBridgeSchedulerService.createScheduleExpression`), so a job can fire up to one second early.
- Key-value expiry compares with the client's `Date.now()` on both storages, so tests can move the clock with `vi.useFakeTimers({ toFake: ["Date"] })`.

---

### Task 1: Publishing without validation and without approval

**Files:**
- Modify `packages/api-headless-cms/src/features/contentEntry/PublishEntry/abstractions.ts`, `PublishEntryUseCase.ts`
- Modify `packages/api-headless-cms/src/features/contentEntry/entryDataFactories/CreatePublishEntryDataFactory/abstractions.ts`, `CreatePublishEntryDataFactory.ts`
- Create `packages/workflows/src/api/features/publishRule/RestorePublishRun/` (`abstractions.ts`, `RestorePublishRun.ts`, `index.ts`; copy `ScheduledPublishRun/`)
- Modify `packages/workflows/src/api/features/publishRule/ApprovedReviewPublishRule/ApprovedReviewPublishRule.ts`, `publishRule/feature.ts` (`.inSingletonScope()`)
- Test: `packages/api-headless-cms/__tests__/contentEntry/publishSkipValidation.test.ts`, `packages/workflows/__tests__/api/publishRule/RestorePublishRun.test.ts`, `packages/workflows-cms/__tests__/api/hooks/restorePublishRule.test.ts`

**Interfaces:** Produces: `skipValidation` and `RestorePublishRun`, exactly as in contracts.md ("Changes to other packages used later").

The two decorators of `PublishEntryUseCase` (`api-aco/src/features/cms/decorators/PublishEntryWithFlpDecorator.ts`, `workflows-cms/src/api/features/publishRule/OpenForcePublishScopeOnPublishDecorator.ts`) already pass the options on.

- [ ] **Step 1: Write the failing tests**
  - "publishes a revision that no longer passes validation, only with skipValidation": create and publish an entry, add a required field to the model → without the option `Cms/Entry/ValidationError`; with it the status is `"published"`
  - "still needs the publish right": `Cms/Entry/NotAuthorized` with the option
  - "publishing through GraphQL still validates"
  - `RestorePublishRun`: "is active inside run only"; "parallel runs do not see each other"
  - "publishes an unapproved revision inside run, and refuses it outside": outside `Workflows/Review/PublishBlocked`
  - "a review that is not approved stays as it is after a restore": its state is unchanged and not `overridden`
- [ ] **Step 2: Run them**, one `yarn test <file>` at a time. Expected: FAIL. **Step 3: Implement.** The option's comment says `@internal` and names its only use.
- [ ] **Step 4: Run them**, then `yarn test packages/workflows-cms` and `yarn test packages/api-website-builder` (its page repository uses the use case). Expected: PASS.
- [ ] **Step 5: Commit** `feat(api-headless-cms): publish without validation and approval for restores`

### Task 2: `apply` and `restore` for CMS entries

**Files** (in `packages/content-releases-cms`):
- Modify `src/api/features/target/CmsEntryReleaseTargetHandler.ts`
- Create `src/api/features/target/PublishErrorToTargetErrorMapper.ts`
- Test: `__tests__/api/target/apply.test.ts`, `restore.test.ts`

**Interfaces:** Consumes: task 1. Produces: both methods for `cmsEntry`.

| Method | Behaviour |
| --- | --- |
| `apply`, publish | own revision live → ok; else `PublishEntryUseCase.execute(model, revisionId)`. The storage takes the previous live revision offline in the same write. |
| `apply`, unpublish | nothing live → ok; else `UnpublishEntryUseCase.execute(model, <id of the live revision>)`, because that use case refuses any other id |
| `restore` | state not live → as unpublish; else publish `state.liveRevisionId` with `skipValidation`, inside `RestorePublishRun.run`. Already in that state → ok |

- Both run in `withoutAuthorization`, catch thrown errors, and keep the caller's identity.
- Errors: `Cms/Entry/NotFound` → `ReleaseTargetNotFoundError`; `Cms/Entry/ValidationError` → `ReleaseTargetNotReadyError` `"invalid"`; `Workflows/Review/PublishBlocked` → the same with `"notApproved"`; everything else → `ReleaseTargetFailedError` with the original message, its code in `data.code` (contracts.md, "`ReleaseTargetHandler`").
- `RestorePublishRun` is `{ optional: true }`; without it the entry is published directly.

- [ ] **Step 1: Write the failing tests**
  - `apply`: "publishes a draft"; "the entry then names the publishing user of the item, not the user who started the run": `getLiveState` gives them as `changedBy`, also after `restore`; "replaces another live revision"; "does nothing when its revision is live": no publish event; "takes any live revision offline": revision 1 marked, revision 2 live → nothing live; "does nothing when nothing is live"
  - "returns invalid, notApproved, not found and failed", one case each with its code
  - "an after-publish handler that throws gives a failed Result, not an exception", and the entry is live
  - "works for a user without any rights, and records that user as publisher": `lastPublishedBy.id` is the identity set with `withIdentity`
  - `restore`: "publishes the previous revision although it is no longer valid and not approved"; "takes the entry offline when nothing was live"; "does nothing when the state is already right"; "a deleted previous revision fails": `ContentReleases/Target/NotFound`; "works without the workflows package"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases-cms): apply and restore entries`

### Task 3: Run, retry and undo in the domain

**Files** (from here on in `packages/content-releases` unless noted):
- Modify `src/api/domain/ContentRelease.ts`, `ReleaseLink.ts`, `types.ts`, `src/shared/constants.ts`
- Create `src/api/domain/ReleaseRunHistory.ts` (used only by `ContentRelease`: the 10-run and 100-item limits, clearing states, latest step per id), `ReleaseRunResult.ts` ("How a run ends"), `errors/ReleaseNotReadyError.ts`, `errors/ReleaseStepFailedError.ts`, `errors/ReleaseStepTimedOutError.ts`, `errors/ReleaseStepInvalidResultError.ts`
- Test: `__tests__/api/domain/run.test.ts`, `retry.test.ts`, `undo.test.ts`, `runHistory.test.ts`, `itemRun.test.ts`

**Interfaces:** Produces: every type and transition of contracts.md "Types" and "Transitions on `ContentRelease`" except `schedule`, `cancelSchedule` and `recordSchedulingFailure` (phase 5), and the four methods on `ReleaseLink`. The type declarations and `withOperationProgress` exist since phase 1.

- [ ] **Step 1: Write the failing tests** (no storage, fixed `now`)
  - One table per transition: each listed status succeeds, every other one gives `ContentReleases/Release/InvalidStatus`. "startRun refuses an empty release": `ContentReleases/Release/NotReady`, `reason` `"empty"`; "… but not one without Release Content"; "startRun clears the failure report"
  - "every start sets the active operation and every finish clears it"; "a second start of a retry or an undo is refused": `ContentReleases/Release/Busy`
  - `finishRun` and `finishRetry`: one case per cell of "How a run ends". Also: "steps that never started are `notRun` in the finished entry", the same for `finishRevert` and a retry that reverted; "a failure with continue does not count"; "a stopped run gives Draft only while Release Content was ahead: stop in the step before it → draft, in the step after it → partiallyReleased, without it in the list → partiallyReleased"
  - "the undo deadline is the end of the last step plus the window at the start": last step ends 10:00Z, window 360 → `16:00Z`, although `finishRun` is called at 10:07Z and the setting is now 60; "no window gives no deadline"; "a retry keeps the deadline"
  - `rejectRun`: "returns a Scheduled release to Draft", with a report of kind `license` and of kind `notStarted` (used by phase 5): `scheduledBy` null, run time and `runs` unchanged, the report stored as given; "returns a Running release to Draft" with kind `finalCheck`
  - `finishRevert`: "returns to Draft with a report of kind autoRevert"; "ends as reverted when an item was not restored"; "a failed step undo alone still ends as draft"
  - "a revert in a retry ends as reverted and closes the retry's run entry": outcome `"reverted"`, `finishedOn` set
  - History: "a new run clears the step states of earlier runs", in `steps` and `undo`; "a retry keeps the states of its run and of earlier retries, and undo gets the latest one of each step"; "failed items are kept for 10 runs, counts for all"; "keeps 100 failed items and the exact count"; "cuts an error message to 500 characters"
  - `latestSteps`: a run, then a retry that started at step 2 → step 1 from the run, step 2 from the retry
  - `startRetry`: "from failure starts at the first step that stopped or has failed items; earlier ones are notRun"; "the latest result of each step decides": retry 1 fixes step 1 and stops at step 2 → retry 2 from failure starts at step 2; "when the first step is the starting point, both values give the same steps", and only `from` differs; "a first step that failed with continue is not the starting point"; "from start leaves no step out"
  - `startUndo`: "lists the undo of each step that ran, also of one that failed, and not of one that did not run or has none"
  - Retry undo and dismiss: "unresolvedUndoCount": 3 failed links and 1 failed step undo, one link dismissed → 3; "dismissing the same id twice counts once"; "a retry undo keeps what was dismissed"; "a retry undo resets only failed, not dismissed step undos"
  - `refuseOperation`: "takes back what the start added": for each of the three starts the release equals the one before it, apart from `operationReport` `{ type, skipped: [], error }`; "the next start clears the report"
  - `dismissFailureReport`: "removes the report of a Draft and keeps `runs`, the check and its token"; "a report with another `createdOn` stays"; "no report is no error"; "the other five statuses" → `ContentReleases/Release/InvalidStatus`
  - `ReleaseLink`: "prepareForRun stores the check and clears run, runOutcome and undoOutcome; withCheck keeps them"; "beginChange clears the undo outcome and any run of an earlier attempt"; "finishChange stores outcome, error and warning, and takes targetSavedOn from the result state"; "finish keeps run and outcome"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.** Step states that were cleared stay `null`; nothing else is removed from an entry.
- [ ] **Step 4: Run them**, and the phase 1 domain tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add runs, retry and undo to the domain`

### Task 4: Watchdog, lock renewal and resuming

**Files:**
- Create `src/api/features/runs/OperationWatchdog/` (internal: `arm`), `runs/ResumeOperation/`, `runs/watchdog/WatchdogActionHandler.ts`, `feature.ts`, `src/api/domain/errors/ReleaseOperationInterruptedError.ts`, and `src/api/features/scheduling/ReleaseNamespaceHandler.ts`, one `NamespaceHandler` for all three release namespaces (phase 5 adds the jobs of the other two)
- Create `src/api/features/runs/engine/LockRenewal.ts`, `OperationSession.ts`, `RunLinks.ts`
- Create `__tests__/api/__helpers/StaleReads.ts`: a decorator on the CMS reads by id that returns the previous version of a record until 1.5 seconds (test clock) after its write
- Modify `AddItems`, `DeleteRelease`, `CloneRelease` (arm before the save), `AddItemsTask`, `DeleteReleaseTask`, `CloneReleaseTask` (arm and save progress in every iteration)
- Modify `__tests__/api/__helpers/context.ts`: register `SchedulerFeature` and a `VoidSchedulerService` instance as `SchedulerService`, as `api-headless-cms-scheduler/__tests__/__mocks/context/useHandler.ts` does; an option passes callbacks that record the calls, another leaves the scheduler out
- Create `__tests__/api/__helpers/OperationDriver.ts` (see below); extend `RecordingScheduleAction.ts` of phase 2 (keep the last call per namespace and target); extend `FakeTaskController.ts` (its source is `activity-log/__tests__/api/support/`) with `state.getTask().iterations`, `getRemainingMilliseconds` and the wait of `continue`
- Test: `__tests__/api/runs/lockRenewal.test.ts`, `watchdog.test.ts`, `resumeOperation.test.ts`; extend the phase 3 task tests

**Interfaces:**
- Produces:

```ts
// internal token "ContentReleases/OperationWatchdog"
interface IOperationWatchdog { arm(p: { releaseId: string; operationId: string; attempt: number; watch: number; after: Date }): Promise<Result<void, ReleasePersistenceError>> }

class LockRenewal {                       // one per iteration
    constructor(p: { locks: OperationLockRepository.Interface; key: LockKey; owner: string; logger: Logger.Interface });
    start(): void;
    isHeld(): boolean;                    // false after a refused renewal, or once the last one is older than its lifetime
    stop(): Promise<void>;                // waits for a renewal that is under way
}
class OperationSession {                  // one per iteration; the only way the run task saves the release
    readonly release: ContentRelease; readonly operation: ReleaseOperation;
    save(release: ContentRelease): Promise<Result<void, ReleaseBusyError | ReleasePersistenceError>>;   // Busy, without a write, when the lock is no longer held
    readonly links: RunLinks;
    canContinue(): boolean;               // lock held, task not aborted, not close to timeout
    isLockHeld(): boolean;                // `LockRenewal.isHeld()`
}
class RunLinks {                          // the links of the release in this iteration
    list(p?: { after?: string }): AsyncIterable<ReleaseLink[]>;   // batches in index order; a link saved in this iteration comes from memory
    save(link: ReleaseLink): Promise<Result<void, ReleaseLinkNotFoundError | ReleasePersistenceError>>;
}
```

- `ResumeOperationUseCase` as in contracts.md.

Decisions:
- `arm` schedules at `after` plus 20 minutes, rounded up to a full second, in `withoutAuthorization`, with the tenant of `TenantContext`. `ScheduleActionUseCase` is an optional dependency: without a scheduler it logs a warning and succeeds.
- **The watchdog is armed before the release is saved**, with the same `now` that becomes `progressOn`. A crash between the two leaves a job that finds no such operation. The other order would leave a Running release that nothing ever looks at.
- When arming fails at the start of an operation, the operation does not start. In a later iteration the failure is logged: the job of the previous iteration still exists.
- `ReleaseNamespaceHandler` returns `SchedulerNotAuthorizedError` whenever `identityContext.isAuthorizationEnabled()`, for `schedule` and `cancel`, also for full access. Otherwise it returns the title "Content release"; it does not read the release. `WatchdogActionHandler` parses the target id, calls `ResumeOperation` and throws when it fails, for example when the next watchdog could not be armed, so that the failure is recorded and AWS tries again.
- `ResumeOperation`, in this order: take the lock, or arm `watch` + 1 when it is busy; read the release; nothing to do → end; progress newer than 20 minutes → arm `watch` + 1; arm the watchdog of the raised attempt with `watch` 0, or with `watch` + 1 of the job that fired when that job already has this attempt (its save was lost): the scheduler deletes the fired job after its handler returns, and the same id would go with it; save the raised attempt; release the lock; trigger the task with the raised attempt and the start delay. A failed trigger is only logged, since the next watchdog is armed.
- Attempts 1 to 3 work normally. From attempt 4 on a run task **gives up**: it fails what is unfinished and finishes the operation (tasks 6, 7 and 9 say how). An add, delete or clone has no such mode: instead of a 4th attempt `ResumeOperation` calls `finishOperation`, starts a full check and deletes the operation key, so the release can be used again with what was done. For add and clone the report has the operation's type, no skipped items and the error `ReleaseOperationInterruptedError` with the message of its type (contracts.md, "Error codes"), so the user learns that the release is incomplete. For delete it is null: the release is still there with the items that are left.

`OperationDriver` plays the background-task runtime and the scheduler: it runs triggered tasks to their end, each iteration in a new container of the test handler, moves the clock over waits, and fires due jobs through `ScheduledActionHandler`, deleting each job afterwards. Later tasks use it for every run.

- [ ] **Step 1: Write the failing tests**
  - `LockRenewal` (fake timers): "one step call longer than 300 seconds keeps the lock": 700 seconds → 11 renewals, another `acquire` returns `null`; "a refused renewal reports the lock lost"; "a failed write is tried again"; "a process that was frozen for 301 seconds does not hold the lock, before any renewal ran"; "stop waits for a running renewal, so a longer lock set afterwards is not cut"
  - `OperationSession`: "saves nothing after the lock was lost"
  - `RunLinks` (with `StaleReads`): "returns a link saved in this iteration, not the one storage still shows"
  - Watchdog
    - "fires 20 minutes after the given time, never earlier": `after` 10:00:00.500 → 10:20:01.000
    - "a watchdog that finds the lock held is armed again after its job was deleted": target id `<release>:<operation>:1:1`
    - "arming again moves the existing job": two iterations → one job with `watch` 0
    - "does nothing for a finished operation, a deleted release, and an older attempt"
    - "a watchdog whose attempt was never saved resumes the operation": crash between arming attempt 2 and saving it → its job starts a task, and a watchdog for attempt 2 (`<release>:<operation>:2:1`) still exists after the fired job was deleted, also when the trigger fails
    - "two watchdogs firing together start one task"
    - "the generic scheduler API cannot create or cancel a watchdog job": `Scheduler/ScheduledAction/NotAuthorized`
  - Phase 3 operations: for add, delete and clone "a task killed halfway is finished by the watchdog"; "a task that never started is started by the watchdog"; "after three attempts the release can be used again": no active operation, `itemCount` is right, a check was started; "an add or clone that gave up says so": `operationReport` `{ type, skipped: [], error, scheduling: null }` with the code `ContentReleases/Release/OperationInterrupted` and the message of its type; null after a delete; the next start clears it
  - "without a scheduler the operations still work"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.** Copy `LockRenewal` from `background-tasks-standalone/src/claim/ClaimRenewal.ts`; its `stop()` does not wait.
- [ ] **Step 4: Run them**, and the phase 3 tests in `__tests__/api/releases/`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): resume interrupted operations`

### Task 5: Start a run and the final check

**Files:**
- Create `src/api/features/runs/StartReleaseRun/`, `RunRelease/`, `DismissFailureReport/`
- Create `src/api/features/tasks/ReleaseRunTask.ts` (definition and handler; the handler lives in `runs/engine/ReleaseRunTaskHandler.ts`), `runs/engine/FinalCheck.ts`
- Create `src/api/features/runs/events/`: `ReleaseFinalCheckFailedEvent.ts`, `ReleaseRunFailedEvent.ts`, each with its handler abstraction
- Test: `__tests__/api/runs/startRun.test.ts`, `finalCheck.test.ts`, `dismissFailureReport.test.ts`

**Interfaces:**
- Consumes: tasks 3 and 4, `CheckItemsUseCase`, `ReleaseSteps`, `TargetMarkerRepository`.
- Produces: `RunReleaseUseCase`, `StartReleaseRunUseCase`, `DismissFailureReportUseCase`, task `contentReleasesRun`. The engine classes are registered under internal tokens and answer with:

```ts
type PhaseResult = { type: "done" } | { type: "yield"; waitSeconds: number | null } | { type: "ended" };   // ended: the operation is finished
```

`StartReleaseRun`, under the release lock: the status, and with trigger `"schedule"` also `dueAt`, both below → busy check → license → `startRun` → operation key → arm the watchdog → save → release the lock → trigger with `TASK_START_DELAY_SECONDS`. `operation.input` holds the task input and what the task needs later (contracts.md, "Types"). When the key, the arming or the trigger fails, it puts back the release as it was, deletes the key and returns the error; after a failed trigger it takes the lock again for that.
- The status comes before the busy check (contracts.md, rule 7), so "Run now" on a Running or finished release gives `ReleaseStatusError`. With trigger `"schedule"` the release must be Scheduled, else `ReleaseStatusError`: the job and "Cancel schedule" can meet here. `dueAt` must be its current `runAt` in whole seconds, else `ReleaseNotReadyError` `"otherRunTime"`: a delayed job of an old run time can meet a new schedule.
- License: `FeatureFlags.get().isEnabled("contentReleases")`. Without it: trigger `"schedule"` → `rejectRun` with a report of kind `license`, returned as success; trigger `"manual"` → `ReleaseNotAuthorizedError`.
- No passing check is asked for beforehand. The final check decides.

One iteration of the run task:

1. Hold the lock: `renew` with `input.lockOwner`, else `acquire`. Busy → `continue` after `TASK_BUSY_WAIT_SECONDS` with the same input.
2. Read the release. The operation is no longer active → remove its operation key and, from task 9 on, its markers, release the lock, done. It is active with another attempt → release the lock, done: key and markers belong to the newer task.
3. Start the renewal, arm the watchdog, save `progressOn`.
4. Do phase after phase until one yields. The phase follows from the records; the first match decides: an unfinished `undo` → revert or undo (task 8); no run entry with the operation's id → final check; a step of that entry that asks for a revert (decision `revert`, or a finished "Release Content" with failed items and "Revert everything") → `beginRevert` (task 8); a step with the decision `stop` → finish; a step without a final status → steps (task 6); otherwise → finish.
5. Before returning `continue`, with a wait of at least `TASK_CONTINUE_MIN_SECONDS`: stop the renewal, extend the lock to the wait plus `TASK_LOCK_TTL_MS`, pass `lockOwner` on.

A thrown error is logged and rethrown without releasing the lock: the watchdog, or the runtime on standalone, continues.

The final check follows contracts.md ("Final check inside a run"). It can take several iterations for a large release, without a cursor in the input: a link whose `check.checkedOn` is not older than the operation's `startedOn` and whose `run` is null is done; every other link is saved with `prepareForRun`, one write for the check and the cleared results; and the counts are added up from the links at the end. The token is reset only when the stored check began before the operation. The item counts are compared and corrected as in `contentReleasesCheckRelease`. The message of `changingElsewhere` is "A retry or undo of another release is changing this content. Try again when it has finished."

**Failed check:** `rejectRun` with a report of kind `finalCheck`, whose `items` are the first 100 items with an error and whose `itemCount` is their exact number, save, delete the key, release the lock, publish the event. When the task gives up during the check, it does the same with `check: null`, no items and `error` `{ code: "ContentReleases/Step/Failed", message: "The final check could not be completed." }`. Phases 7 and 9 show this message, because there is no count.

**`DismissFailureReport`** takes the release lock, does the busy check, calls `dismissFailureReport` and saves. It publishes no event. A failed final check has no entry in `runs`, so its report is gone afterwards (D117).

- [ ] **Step 1: Write the failing tests**
  - "runs a Draft and a Scheduled release": status `"running"`, `activeOperation` `{ type: "run", done: 0 }` with `total` `itemCount`, 0 without Release Content, one task, one watchdog; "refuses the four other statuses": `ContentReleases/Release/InvalidStatus`
  - "refuses an empty release": `NotReady`, `"empty"`; "runs an empty release without Release Content"
  - "needs Manage releases, and no right on the content"
  - "two clicks give one run": `Promise.all` of two → one success, one task; the other call fails with `ContentReleases/Release/Busy`, or with `InvalidStatus` when the first has already saved the release as Running
  - "**a withdrawal and a starting run**: 20 rounds of `Promise.all`" → either the run's release has no such item, or the item runs and the withdrawal failed with `Release/Busy` or `Target/Locked`; `itemCount`, index and links agree in every round
  - "a failed trigger leaves the release as it was": same status and run time, no key, the next run works
  - "a scheduled run of a release that is a Draft again does nothing": `InvalidStatus`
  - "a scheduled start for another run time is refused": release Scheduled for 16:00, `dueAt` of 15:00 → `NotReady`, `"otherRunTime"`, release unchanged; `dueAt` of 16:00 → `"running"`; a run time with milliseconds matches its job
  - "the first iteration sees the started run" (with `StaleReads`): triggered with a delay of 2 seconds → the run continues and the operation key stays
  - "without a license a scheduled run returns the release to Draft": report kind `"license"`, `ReleaseRunFailedEvent` with `run: null` and reason `"license"`, no `runs` entry
  - Final check
    - "an error stops the run before anything is published": `apply` count 0, status `"draft"`, run time kept, report `finalCheck` with counts and with title, type and error of the item, one `ReleaseFinalCheckFailedEvent`, `runs` `[]`
    - "a Scheduled release ends as Draft too, without ReleaseReturnedToDraftEvent"
    - "warnings do not stop it"; "a step that is not registered stops it"
    - "a target that another release's undo is changing stops it": marker of `op-x` → finding `changingElsewhere` on that item, with its message; "without Release Content markers are not read"
    - "450 items over three iterations are each checked once"
    - "clears the results of an earlier run": a Draft after an automatic revert → after the final check `run`, `runOutcome` and `undoOutcome` are null, `runOutcome` is not counted, and a step before Release Content sees `outcome: null`; also without Release Content
    - "a final check that fails or is killed halfway can be repeated": some links cleared, some not → the content is unchanged, and the next run clears the rest
    - "120 items with errors": the report has 100 of them and `itemCount` 120; "an item with two errors is listed once"
    - "a final check that gives up": `check` null, no items, `itemCount` 0, the message above, one event
    - "an outside change during the check does not stop the run; the check then shows notChecked"
    - "the release counts as Running before its first item is checked": an update of a marked draft inside the fake `check` → `ContentReleases/Target/Locked`
  - Dismiss: "needs Manage releases"; "a busy release is refused": `ContentReleases/Release/Busy`; "a second user no longer sees the report"; "a dismissal from an old page leaves a newer report in place"; "a dismissed automatic revert stays in `runs`"
  - "a second task with an old attempt changes nothing"; "a task waits while another request holds the lock, then continues"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): start runs with a final check`

### Task 6: Go through the steps

**Files:**
- Modify `ReleaseContentStep.ts`: `execute` answers `done` instead of throwing
- Create `src/api/features/runs/engine/StepRunner.ts`, `StepCall.ts` (one call: context, identity, time limits, checking the answer; also used for undo), `StepItems.ts` (`items()`), `RunFinisher.ts`
- Extend `__tests__/api/__helpers/FakeStep.ts`: scripted answers for `execute` and `undo`, records every context
- Test: `__tests__/api/runs/steps.test.ts`, `stepLimits.test.ts`, `finishRun.test.ts`

**Interfaces:** Consumes: `ReleaseSteps`, `OperationSession`. Produces: `StepRunner`, `StepCall`, `RunFinisher`. `ReleaseContentStep` stays a stub that answers `done` until task 7.

"Calling a step" in contracts.md is the specification. In addition:
- `waitingUntil` in the future when an iteration starts, for example after a crash: the task waits for the rest of it and does not call the step early.
- The time limit is checked after an answer of `continue` or `wait`, not before a call. A step therefore always gets the one call after its last wait.
- A call that is still running when the step's time limit passes, or 60 seconds before the iteration ends, fails with `ReleaseStepTimedOutError` and decision `stop`. The call itself cannot be cancelled; its late answer is dropped. `isCloseToTimeout()` answers true 3 minutes before the end, so a well-behaved step never gets there. "Release Content" is exempt.
- Giving up (attempt 4): the current step fails with `ReleaseStepFailedError` and `stop`; for "Release Content" see task 7.

`RunFinisher`, in this order: per link `finish()` and save, then release its claim (only when the release will not return to Draft); `finishRun` or `finishRetry` and save; delete the operation key; remove own markers (added in task 9); release the lock; publish `ReleaseRunFailedEvent` when there is a reason. Every part can be repeated. The markers go after the save, so another release never sees a target free while this one still changes it.

- [ ] **Step 1: Write the failing tests**
  - "calls the steps in the release's order": three fakes, order `["c", "a", "b"]`; the run entry has their labels, and `hasUndo` as registered
  - One test per row of the answer table, with the step status, the next step called or not, and the final status: e.g. "stop after Release Content ends as Partially released", "stop before it returns to Draft with a report of kind step", "continue shows the failure and ends as Released"
  - "continue is called again at once, with the last state"; "a continue that needs a new iteration waits 2 seconds, and the next one sees the saved step result" (with `StaleReads`); "wait ends the iteration and calls again with the state after the delay"; "a wait below 15 seconds takes 15"; "a step with a limit of 10 hours waits at least 120 seconds"
  - "the state is saved before anything else": the save after the answer fails → the next call gets the old state; it succeeds and the arming throws → the next call gets the new state
  - "during a wait of one hour the lock is held for 3900 seconds and the watchdog is due after 80 minutes"
  - "a step that disappears during a wait stops the run": decision `"stop"`, `ContentReleases/Step/NotAvailable`
  - Limits: "a waiting step fails after its limit, waits included, after one last call"; "a call that never returns fails the step" (fake timers); "iteration 1400 fails a waiting step and the run still finishes"; "a state over 10,000 bytes, one that is not JSON, and an unknown answer": `ContentReleases/Step/InvalidResult`; "a thrown error": `ContentReleases/Step/Failed` with its message
  - Context: "runs as the user who started the run", also when another user's request triggered the watchdog; "authorization is off"; "`items` returns 450 items in batches of 200, 200 and 50, and continues after a given id"; "an item's action is null without Release Content"; "`previous` is null in a first run"
  - "a step can neither update nor delete marked content": `ContentReleases/Target/Locked`
  - Finishing: "links are finished and their claims free": the target can be marked again; "a run that ends in Draft keeps links and claims"; "a run without Release Content finishes its links with outcome null"; "a release without items finishes"
  - Events: "a run with a stopped step publishes one ReleaseRunFailedEvent, after the lock is free": reason `"stepStopped"`, `release.status` `"partiallyReleased"`; "a successful run and a failure with continue publish none"; "a handler that throws does not fail the task"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): run release steps in order`

### Task 7: "Release Content", keep what succeeded

**Files:**
- Modify `src/api/features/steps/ReleaseContent/ReleaseContentStep.ts`; create `ReleaseItemRunner.ts` next to it (one item)
- Extend `FakeTargetHandler.ts`: a small world of live states, with `changedBy` and `changedOn`, that `apply` and `restore` change, with scripted failures before and after the change; one instance per target type
- Test: `__tests__/api/runs/releaseContent.test.ts`, `releaseItem.test.ts`

**Interfaces:** `ReleaseContentStep.Interface` extends `ReleaseStep.Interface`; its context has one more field, `links: RunLinks`, which other steps do not get. Produces: `ReleaseItemRunner.run(p: { link: ReleaseLink; runId: string; chain: string[]; attempts: number }): Promise<Result<ReleaseLink, ReleasePersistenceError>>`. `chain` holds the ids of the run and its retries.

The step works for up to 30 seconds per call, then answers `continue`, so that the progress is saved and the lock and time are checked. At each call it takes the links from `OperationSession.links`, which reads them once per iteration and keeps what was saved, sorts them by `runOrder`, `markedOn` and id, counts the finished ones and goes on with the rest, checking `isCloseToTimeout()` before every item. Its answer carries a `ReleaseContentResult` as state, which the step runner stores in `content`, not in `state`. Its `total` is `release.itemCount`, also in a retry and when links are missing. When fewer links are found than `itemCount`, it reads again as phase 3 does, and fails with `stop` after 3 attempts: an item must never be left out silently.

One item, inside `ReleaseRunScope` and `withIdentity(publishing user)`:

1. Read the live state.
2. In the target state? The run did not start this item → `skipped`, one save. It did, or it is a retry whose first saved state was different → `succeeded`: an earlier attempt did it.
3. The target is gone → `failed`, code `deleted`. A publish item or redirect whose `savedOn` differs from `targetSavedOn` → `failed`, code `editedAfterMarking`.
4. Save `beginChange`. `previousState` is the state from 1, or the one already saved when the item belongs to this run or the run being retried.
5. `apply`.
6. Read the live state again and save `finishChange`.

- `apply` returned ok → `succeeded`, even if the read still shows the old state: DynamoDB can return it for a moment. `resultState` is then the state `apply` was asked for, with the `savedOn` that was read. For a redirect that is the time of the switch, because its handler remembers its own writes (phase 6, task 3).
- `apply` failed → save the link once more unchanged, wait 1 second, then read. The save empties the DataLoaders and the wait covers the replication delay. The target state is live → `succeeded` with the error as `warning`. Otherwise → next attempt, or `failed`.
- `attempts` is 1, or 3 with "Revert everything". Step 3 is not repeated: waiting does not bring back deleted or edited content.

**Giving up:** an item that was started is settled by its live state. One that was not is `failed` with `ReleaseStepFailedError`, its live state read in batches. Then "If items fail" applies: with "keep" the step fails with `stop`; with "revert" task 8 finishes, also without calling a handler.

- [ ] **Step 1: Write the failing tests**
  - "entries, then pages, then redirects, publishes first": six items marked in reverse order → `apply` order by `runOrder`; "items of one group run in the order they were marked"
  - "the stored states contain no user": neither `previousState` nor `resultState` has `changedBy` or `changedOn`
  - "publishes, unpublishes and stores each result": outcome, `finishedOn`, `previousState`, `resultState`, `runOutcome`; `counts` `{ succeeded: 2, skipped: 0, failed: 0 }`, `total` 2; status `"released"`
  - "skips what is already done": own revision live, and an offline unpublish item → `"skipped"`, `apply` not called; "a different live revision is replaced, not skipped"
  - "each item runs as its publishing user", also "**when that user was deleted**": no user lookup, the entry's publisher and the item show the stored id and name
  - "an unapproved publish item fails, an unapproved unpublish item does not"
  - "keeps going after a failure": item 2 of 3 fails → 1 and 3 succeed, the next step runs and sees `outcome: "failed"` for item 2, status `"partiallyReleased"`, one event with reason `"failedItems"`
  - "an item that went live but reported an error succeeded with a warning"; "an item whose publish failed in storage after it was written succeeded", with the DataLoaders filled before
  - "a publish that worked but reads back as old counts as succeeded"
  - "a saved result is not lost while storage still shows the old record" (with `StaleReads`): 3 items over several calls and iterations → no `succeeded` item becomes `skipped`, `apply` is called once per item, undo restores all three
  - "a draft edited since marking fails": `editedAfterMarking`; "a deleted one fails": `deleted`; "a redirect edited since marking fails for both actions": one to turn on and one to turn off → `editedAfterMarking` (fake redirect); "a redirect that this run already switched is not reported as edited" (fake redirect, crash after `apply`)
  - "**killed between publishing and saving the result**: `apply` is called once, the outcome is succeeded, and `previousState` is the state before the run"
  - "killed before publishing: the item runs"; "a second run after a revert saves a new previous state"
  - "a guard ignores the run's own changes, and resets the check of another release"
  - "after three dead attempts the unfinished items count as failed": item 2 kills every attempt → item 1 `"succeeded"`, 2 and 3 `"failed"`, no further step, `"partiallyReleased"`, reason `"stepStopped"`
  - "an item missing from the index stops the step instead of being left out", and `total` still counts it
  - "shows progress": `activeOperation.done` grows between two calls; "after a crash `done` still counts the items that have a result", and `total` stays the same
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): publish and unpublish release items`

### Task 8: Put content back: "Revert everything" and steps that revert

**Files:**
- Create `src/api/features/runs/engine/ContentRestorer.ts`, `ItemRestorer.ts`, `StepUndoRunner.ts`, `RevertFinisher.ts`
- Modify `StepRunner.ts` (a `revert` decision, or failed items with "Revert everything" → `beginRevert`)
- Test: `__tests__/api/runs/revert.test.ts`, `itemRestorer.test.ts`

**Interfaces:** Produces: `ItemRestorer.restore(p: { link: ReleaseLink; operationId: string }): Promise<Result<ReleaseLink, ReleasePersistenceError>>`; `ContentRestorer` and `StepUndoRunner`, used by task 9 for undo.

Items go back in the reverse of the run order. One item, in the same scope and identity as in task 7:

1. The operation already saved a result for it → next item.
2. The run did not change it → `unchanged`: no `run`, `skipped`, or `failed` with a result state equal to the previous one.
3. Live state already equal to `previousState` → `restored`. Save `withUndoResult`, and `withSavedOn` from the live state just read: an attempt that was killed after `restore` may have switched a redirect without saving its new time.
4. `restore(ref, previousState)`; when it fails, read again as in task 7. Save `withUndoResult`, and the new save time with `withSavedOn`.

"Equal" compares `isLive` and `liveRevisionId` only. Save times change without the content being different, and a target deleted meanwhile is as offline as one that was never live.

Then `StepUndoRunner` calls the undos through `StepCall`, with the same limits. State is the step's latest one from `latestSteps()`, then the one the undo returned. A step that had an undo and is no longer registered → failed with `Step/NotAvailable`. The decision of a failed undo is ignored.

`RevertFinisher` passes `finishRevert` through `StartFullCheck` when it ends as Draft, because the check from before the run no longer says anything; that saves the release once. When it ends as reverted, links and claims are finished first, as in task 6. During a retry it calls `finishUndo`, and task 10 adds the markers: the release is not Running then, so nothing else locks the items that go back.

**Giving up:** every item that the run changed and that has no result, and the current and all later step undos, count as failed, without further calls. Items the run did not change are `unchanged`, as in step 2.

- [ ] **Step 1: Write the failing tests**
  - "Revert everything stops at the first failed item and puts the others back": items 1 and 2 succeed, 3 fails, 4 waits → 4 never touched, 2 then 1 restored; status `"draft"`, report `autoRevert` with the run id and no items; the run entry has item 3 with its error in `failedItems` and `total` 4 with `counts` `{ succeeded: 2, skipped: 0, failed: 1 }`, links `"inRelease"` with claims, run outcome `"reverted"`, one event with reason `"reverted"` and none with `"failedItems"`
  - "a failing item is tried three times": fails twice, then works → `"succeeded"`, no revert; three failures → `apply` count 3
  - "a published item returns to its previous revision, or goes offline"; "an unpublished one is published again"; "skipped and unchanged failed items are left alone": `undoOutcome` `"unchanged"`
  - "an item that could not be restored makes the release Reverted": `revertFailed`, `undo.counts.failed` 1, links finished, claims free
  - "during an automatic revert `total` is the number of items that go back, and `done` starts at 0": 3 of 5 items changed → 0 of 3, then up to 3 of 3; killed after the first one → the resumed task goes on with 1 of 3
  - "during the revert the release stays Running": an update of a marked draft is refused
  - "a step that reverts after Release Content": content back first, then the undos of all steps that ran, in list order and including the failed one; "before Release Content only the steps are undone, and the release is a Draft"
  - "a failed step undo does not stop the next one, and the release still returns to Draft"; "an undo gets the state from done, then its own"; "runs as the user who started the run"; "an undo can wait"; "a removed step counts as a failed undo"
  - "a reverted redirect can run again": no `editedAfterMarking` in the next check
  - "after the revert a new check runs"; "the next run starts over with its own previous states and deadline"
  - **"run 1 reverts, another revision is published, run 2 fails at item 1, item 2 is left alone"**: `restore` is not called for item 2, its live revision stays, `undoOutcome` `"unchanged"`
  - "**a task killed while reverting continues to revert**": no step and no `apply` is called again; "**a task killed during a step undo continues with that undo**", with its saved state
  - "killed between restoring a redirect and saving it: the next check has no editedAfterMarking" (fake redirect): the resumed task calls `restore` no second time, and the link has the time of the switch
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): revert failed runs`

### Task 9: Undo, retry undo and dismiss

**Files:**
- Create `src/api/features/runs/UndoRelease/`, `RetryUndo/`, `DismissUndoFailures/`, `GetUndoPreview/`
- Create `src/api/features/runs/engine/TargetMarkers.ts` (used by task 10 too), `ChangedItems.ts` (shared by the previews)
- Modify `runs/engine/RunFinisher.ts`, `RevertFinisher.ts`, `StepCall.ts` and `ReleaseRunTaskHandler.ts` (renew and remove the markers)
- Test: `__tests__/api/runs/undo.test.ts`, `retryUndo.test.ts`, `undoPreview.test.ts`, `targetMarkers.test.ts`, `contentLock.test.ts`

**Interfaces:** Produces: the four use cases, and:

```ts
class TargetMarkers {
    /** Places markers on `links`, the items still to change, and renews every other marker of the release. ttlMs: TARGET_MARKER_TTL_MS by default. Fails with ReleaseBusyError once the lock is lost. */
    hold(p: { session: OperationSession; links: ReleaseLink[]; ttlMs?: number }): Promise<Result<{ blocked: TargetKey[] }, ReleaseBusyError | ReleasePersistenceError>>;
    /** Removes every marker of the operation. Needs no session, because a task also calls it when its operation is already over. Stops when the lock is lost. */
    release(p: { owner: MarkerOwner; links: RunLinks; renewal: LockRenewal }): Promise<Result<void, ReleasePersistenceError>>;
}
```

`UndoRelease` and `RetryUndo` start like `StartReleaseRun`, without a license report and without a final check. `DismissUndoFailures` takes the release lock and does the busy check, as `DismissFailureReport` does.

**Markers.** One write per target, so the task places them, not the request: `TargetMarkers.hold` is steps 1 to 3 of "Undo and retry against a starting run", called before anything else while nothing has been changed yet, and in every iteration before its first item is applied or put back, also when the iteration began with another step. An iteration that only goes on with another step does not call it: the default lifetime would cut the longer one set for that step. Blocked are the targets in `links` that another release has marked or that are in a Running release.
- **The markers are the content lock** (D120). An undo holds the items the run changed, a retry undo the failed ones that are not dismissed. Both methods find the operation's own markers by reading those of all items of the release in batches, so finished items stay locked while later items, steps and step undos run. Before a step or its undo is called for the first time, `hold` gets no links and the longer `ttlMs`, before `startedOn` is saved.
- Before it returns, `hold` removes its own marker from every target in `links` that is in a Running release: the operation will not change it.
- **Leftovers.** `hold` takes over every marker that names its own release but another operation, on whatever item, and `release` then removes them with the rest. This is safe, because the task holds the release lock, so no other operation of this release is alive (contracts.md, "Undo and retry against a starting run").
- **Lost lock.** A task that no longer holds the lock (`LockRenewal.isHeld()`) places, renews, takes over and removes no marker. `hold` and `release` check this before every write, so they call the repository with one target at a time. The `LockRenewal` of an iteration exists from the moment the lock is taken, also before `start()`.
- `release` runs at every end: after the final save, on a refused start, when the task gives up, and when a task finds that its operation is over. A plain run never places markers and skips it.
- Nothing changed yet (no link has a result of this operation, no step of a retry has started) and something is blocked → remove the own markers, `refuseOperation` with the code `ContentReleases/Target/Busy`, end. The release then shows it in `operationReport.error`.
- Otherwise the operation was interrupted longer than its markers lasted, another release started between two iterations, or a retry reverts. The blocked items fail with `ContentReleases/Target/Busy` and the rest continues; "Retry undo" or another retry covers them. Waiting instead could let two interrupted operations wait for each other.

**Preview:** A release for which `canUndo` (`canRetry` for the retry preview) is false is refused with `ReleaseStatusError`. `total` is the number of items the undo would change. An item has changed when `exists`, `isLive` or `liveRevisionId` differs from `resultState`; `savedOn`, `changedBy` and `changedOn` do not count (contracts.md, "Types"). One `getLiveState` per handler, which also gives the user, the time and the live revision (D123), so nothing else is read. `ChangedItems` sets `change` by the table "What changed" of contracts.md.

- [ ] **Step 1: Write the failing tests**
  - "undoes a Released and a Partially released release": every changed item back, `"reverted"`, `undo.counts`, `startedBy` is the manager while each item is attributed to its publishing user; the status stays `"released"` and `activeOperation` shows progress until the end
  - "`total` of an undo is the number of items the run changed": 5 items, 1 skipped and 1 failed without a change → `total` 3 before the first one goes back; a retry undo with 2 failed items, one dismissed → 1; an undo without Release Content → 0; "killed after 1 of 3 items: goes on with `done` 1 and `total` 3"
  - "is refused after the deadline, at the deadline, and for other statuses": `InvalidStatus`; "has no limit when the window is off"; "changing the window later changes nothing"
  - "overwrites a revision published after the run"; "leaves a failed, unchanged item alone although someone published it since"
  - "does not check approval, validation or the publishing user's rights"
  - "restores what is live, not the draft": the revision that was a draft is unpublished and locked
  - "**an item whose result was never saved is restored**": the run was killed after `apply` and given up
  - "undoes to the state before the run, not before the retry"
  - Steps: "a release without Release Content is undone only if a step has an undo", and places no markers; "undo gets the latest state of each step across the run and its retries"; "a step undo runs as the user who started the undo"
  - Markers: "refuses while a target is in a Running release": `operationReport` `{ type: "undo", error.code: "ContentReleases/Target/Busy" }`, status `"released"`, `undo` null, no marker left, content untouched, and the undo can be started again; "a target in a Draft or Scheduled release does not block, and that release's check is reset"; "refuses while the undo of another release holds the target"; "an undo that is refused because release B is Running does not make B's redirect fail": B switches it while the markers of A are in place (fake redirect); "a run of another release that starts meanwhile fails its final check"; "markers are gone at the end, also after a failure"; "a resumed undo renews its markers and fails only the blocked items"; "a resumed undo and a revert in a retry keep no marker on a target in a Running release" (the retry in task 10); "**a leftover marker of the same release does not block the next operation**": killed between the final save and the removal, for a retry followed by an undo and an undo followed by a retry undo → once the lock of the dead task has expired it starts, although the marker is still there, and no marker is left at its end, also on items it does not change; "a leftover of another release does block"; "a task that lost its lock inside `hold` or `release` writes nothing more"; "a crash between renewing the markers for a step and saving `startedOn` repeats the renewal"; "a second iteration that waits for a step does not shorten the markers"; "before a step undo with a limit of 2 hours the markers last 2.5 hours"
  - Content lock (through the guard and marking use cases, called inside the fake `restore` and the fake step undo)
    - "**an undo locks the items the run changed until it ends**": update of the marked revision, delete and mark → `ContentReleases/Target/Locked`, for an item not yet restored, one already restored, and during a step undo; all work after the end; withdrawing it from another Draft release works meanwhile, and the undo goes on; a skipped item of the release is never locked
    - "a retry undo locks only what is still to restore"
    - "a refused undo, one with failed items and one that gives up leave nothing locked"
    - "an undo can switch a redirect that is in another release, also while that release is in its final check" (fake redirect)
    - "content is not locked before the task has started"; "after a crash it is locked until the marker expires, and again, for the items still to do, when the operation continues"; "a late task of an older attempt removes no markers"
  - "a failed item gives Reverted with one unresolved": outcome `"failed"`, its error stored
  - Retry undo: "handles only failed, not dismissed items and steps"; "works after the deadline"; "ends with nothing unresolved when all succeed"; "a deleted previous revision keeps failing and can be dismissed"
  - Dismiss: "an unknown, foreign or restored item, and a step without a failed undo, are refused": `ContentReleases/Release/ValidationError`; "is one write for 100 items"; "a busy release is refused": `ContentReleases/Release/Busy`; "after dismissing all, retry undo is refused"
  - Preview: "lists the first 100 changed items and counts all": 120 changed of 150; "is refused for a Draft, a Reverted release and after the deadline": `InvalidStatus`; "reads nothing per item"; "an item deleted since is listed"; "a redirect whose path was edited since is not listed, one that was switched is"
  - Preview, what changed: "another revision was published": run left #5, now #6 → `"published"`, `live.liveRevisionId` of #6, its user and time; "an unpublished item was published again, also in the same revision" → `"published"`; "unpublished" and "deleted" → no user and no time; "the marked revision was deleted" → `"deleted"`, with another one live or not, unless that one was published since → `"published"`; "the live revision of an unpublish item was unpublished again, or deleted while the entry stays" → `"unpublished"`; a redirect switched → `"published"`, `"unpublished"`, with the last save (fake redirect); "publishing the live revision again is no change"; "a change by another release is listed with the publishing user of that release's item"; "an unknown user or time is null, and the item is still listed"
  - "all need Manage releases"; "none can start while another operation is active": `Busy`
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): undo releases`

### Task 10: Retry

**Files:**
- Create `src/api/features/runs/RetryRelease/`, `GetRetryPreview/`
- Modify `StepRunner.ts` (`previous`, starting point), `ReleaseContentStep.ts` (which items), `ContentRestorer.ts` (markers during a retry)
- Test: `__tests__/api/runs/retry.test.ts`, `retryPreview.test.ts`

**Interfaces:** Produces: `RetryReleaseUseCase`, `GetRetryPreviewUseCase`.

- The use case refuses with `ReleaseStepNotAvailableError` when a step from the starting point on is not registered. There is no final check.
- The starting point of `failure` comes from `latestSteps()`, so earlier retries count (contracts.md, "Retry").
- "Release Content" handles items that failed or have no outcome, and leaves all others alone. Its counts cover the whole release after the retry.
- Markers are held for the items it will handle, and only when the retry includes "Release Content". They stay until the retry ends, also after the item has been published.
- **A retry that reverts** (contracts.md, "Undo and retry against a starting run"): after `beginRevert` is saved, `ContentRestorer` calls `TargetMarkers.hold` with all items it will put back, before the first one, and again in each later iteration before its first item. Without this, items that had succeeded would be neither locked nor visible to a starting run. This also applies when the retry started after "Release Content" and had no markers. Blocked items fail with `ContentReleases/Target/Busy` and stay for "Retry undo". The revert of a run does not do this, because its release is Running.
- Preview: the items the retry would handle; changed as in task 9, with the same `change`, user and time, compared with `previousState` when there is no result.
- "Revert everything" applies in a retry too: a failed item puts back the whole run, and the release ends as Reverted.

- [ ] **Step 1: Write the failing tests**
  - "from the failure": Release Content with 1 failed item, then step B → only that item is applied again, B runs again with `previous` set to its earlier result and state, `"released"`, the steps before are `"notRun"`
  - "from the start": a step before Release Content runs again and is told its earlier result; items that succeeded are not applied again, also when someone changed them since
  - "a retry of 3 failed items has `total` 3", also after a crash when one of them has succeeded: `done` 1; "one that starts after Release Content has `total` 0"; "when a retry reverts, `total` becomes the number of items that go back, and `done` starts at 0"
  - "a step that stopped is where the retry starts, although no item failed"
  - "a second retry starts where the first one stopped": run with 1 failed item, then step B; retry 1 publishes the item and B stops; retry 2 → Release Content is `"notRun"`, no item is applied, B runs with `previous` from retry 1
  - "uses the same revision and publishing user"; "the results of the run are still there when the retry starts"; "an item someone published in the meantime is not published again and counts as succeeded"
  - "**undo after a retry restores the state before the first run**", for an item that succeeded in the retry
  - One case per row of the retry column of "How a run ends"; "stop before Release Content does not give Draft"
  - "is offered on every Partially released release within the window, whatever If items fail says"; "is refused after the deadline and for a Released release": `InvalidStatus`
  - "a step that is no longer available refuses the retry, but only from the starting point on": `ContentReleases/Step/NotAvailable` with `stepIds`
  - "a revert in a retry": all items of the run go back, `"reverted"`, never Draft; "**a task killed while reverting a retry continues to revert**"
  - "**a retry locks the failed items only**", until its last step has ended: update, delete and mark → `ContentReleases/Target/Locked` for the failed item, all allowed for one that succeeded; "a retry that starts after Release Content locks nothing"; "a refused retry leaves nothing locked"
  - "a retry that resumes in a waiting step after its markers expired places them again before Release Content, in the same iteration"; an item that is in a Running release by then fails with `ContentReleases/Target/Busy`
  - "**a retry that reverts locks the items it puts back, before the first one is changed**", also when it started after Release Content; "an item that is in a Running release by then fails with `ContentReleases/Target/Busy`, the others go back, and Retry undo restores it later"; "nothing is locked afterwards"
  - "an item that fails again keeps the release Partially released, with one event per retry"
  - "is refused while a target is in a Running release": the run history has no new entry, and `operationReport` has the type `"retry"` and the error
  - Preview: 3 failed items, 1 published since → `total` 3, `changedCount` 1, `change` `"published"` with user, time and revision, for the item's own revision and for another one; "is refused for a Released release and after the deadline": `InvalidStatus`
  - Preview, an item that failed because it was in the trash: "still there → not listed"; "restored → `restored`, also when an old revision is live again"; "restored and then published → `published`, with the user"
  - Preview, the marked revision was already missing at the run: "the other live revision was unpublished since → `unpublished`, not `deleted`"; "another one was published since → `published`"; "the entry was in the trash and came back with an old revision live → `restored`"; "a new draft got the number of the deleted revision → `restored`"
  - Preview: "every changed pair of states gives one code": a table of all combinations of `exists`, nothing, the marked or another revision live, before and after, with the expected code
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): retry partially released releases`

### Task 11: GraphQL

**Files:**
- Modify `src/api/graphql/ContentReleasesSchema.ts`, `ReleaseViewToGraphQLMapper.ts`, `ReleaseLinkToGraphQLMapper.ts`; create `ReleaseRunToGraphQLMapper.ts`, `ReleaseUndoToGraphQLMapper.ts`, `ReleaseFailureReportToGraphQLMapper.ts`, `ChangePreviewToGraphQLMapper.ts`
- Modify `ListReleaseItems` (`dismissedLinkIds`)
- Test: `__tests__/api/graphql/runs.test.ts`, `packages/content-releases-cms/__tests__/api/graphql/runs.test.ts`

**Interfaces:** Produces: the phase 4 operations and types of contracts.md.

- [ ] **Step 1: Write the failing tests**
  - "run, poll, undo" with fakes: `runRelease` returns the active operation, `getRelease` shows the current step and progress, then `runs[0]` with its steps, counts and failed items, `undoDeadline`, `canUndo` true, `canRetry` false
  - "a waiting step shows `waitingUntil`"; "a step's state is in no response": the state value `"secret-build-id"` does not occur in the JSON
  - "`retryRelease` accepts only failure and start"
  - "failed undo": `undo.unresolved` 2, `canRetryUndo` true, `undoDismissed` true for the item after `dismissUndoFailures`
  - "the previews return what changed": `changed { item { id } change liveRevisionNumber changedBy { id displayName } changedOn }`, for a published item (6, user, time), an unpublished one (null, null, null) and a redirect (null, user, time)
  - "a refused undo shows its error, and so does an add that gave up": `operationReport { type error { code message } }`
  - "the failure report of a Draft has kind, counts, unavailable steps, failed items and `itemCount`"; "`dismissFailureReport` returns the release without it"
  - "each operation returns the error code of its use case": one call without rights per operation
  - "without the license none of them exist"
  - With real entries and a workflow: two drafts and one live entry → run → the read API (`PublishedEntries`) has the new state → undo → the old one; a fake step before "Release Content" adds a required field to the model → the item fails with `ContentReleases/Target/NotReady`; after the entry is edited, the retry fails that item with `editedAfterMarking`; while a fake step undo runs, the entry can be neither deleted nor marked: `ContentReleases/Target/Locked`, and both work after the undo
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement**, one use case per resolver.
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the runs GraphQL API`

### Task 12: Kill the task after every write

**Files:**
- Create `__tests__/api/__helpers/CrashPoint.ts`: decorators on `KeyValueStore`, `CreateEntryUseCase`, `UpdateEntryUseCase`, `DeleteEntryUseCase`, `TaskService` and `ScheduleActionUseCase`, and hooks in the fake handler and fake step, share one counter. After the nth change, every further one throws, so that `catch` and `finally` blocks cannot clean up, as in a killed process
- Test: `__tests__/api/runs/crash.test.ts`, `crashOperations.test.ts`

**Interfaces:** Consumes: everything above. Produces: nothing for other phases.

Each scenario first runs without a crash and counts its changes, N. It then runs N times, killed after change 1, 2, … N, and is left to `OperationDriver`: the lock expires, the watchdog fires, the new task finishes.

| Scenario | Release |
| --- | --- |
| Run, keep | 3 items (publish, unpublish, already live), one failing; steps: A, "Release Content", B that waits once |
| Run, revert | the same with "Revert everything", and undos on A and B |
| Run that stops | steps: A answers `stop`, "Release Content", B; and the same with "Release Content" before A |
| Failed final check | one item with an error |
| Undo and retry undo | after the first scenario; one item cannot be restored |
| Retry, both ways | after the first scenario |
| Retry that reverts | B answers `revert` |

- [ ] **Step 1: Write the tests.** After every kill point:
  - "the content ends as in the run without a crash"
  - "the release ends with the same status, outcomes and counts"; the undo deadline is the stored end of the last step plus the window
  - "`previousState` of every item is the state before the run"
  - "a step is called at most once more than without the crash, with the last saved state"
  - "no claim, marker, lock or operation key remains once their lifetime has passed, and another operation can start"
  - "at most one event is published"
  - Points before the release was saved as Running: "nothing has started, and after 5 minutes the release can be run"
  - Points after the final save: "the release is finished and usable"; here the event may be missing
  - "killed twice, in two attempts, gives the same result", for every tenth pair of points
  - The same loop for add, delete and clone in `crashOperations.test.ts`
- [ ] **Step 2: Run them** with `yarn test`. Fix what they find in the task that owns the code. Expected: PASS.
- [ ] **Step 3: Run once** with a real `contentReleasesRun` through `TaskRunner` (copy `background-tasks/__tests__/helpers/useTaskHandler.ts`): "the task definition is found, is private, allows 1500 iterations and passes the lock owner on".
- [ ] **Step 4: Commit** `test(content-releases): interrupt runs after every write`

### Task 13: `ReleaseStep` for projects

**Files:**
- Create `packages/webiny/src/api/content-releases.ts`, exactly as in contracts.md ("Public step API")
- Modify `packages/webiny/package.json`: the dependency `@webiny/content-releases` and the entry in `exports`. `node scripts/generateTsConfigsInPackages.js` updates the tsconfig files
- Modify `packages/webiny/API_ABSTRACTIONS_REGISTRY.md`; run `yarn generate-skills` for the generated page of the new file
- Create `extensions/releaseSteps/BuildFrontendStep.ts`, a sample step like `extensions/tasks/SelfCleaningTask.ts`, `ClearCacheStep.ts`, and `tsconfig.json`: `{ "extends": "../../tsconfig.json", "include": ["*.ts"], "compilerOptions": { "composite": false } }`

**Interfaces:** Consumes: `ReleaseStep` (phase 3). Produces: `webiny/api/content-releases`.

The sample steps are the type check: they import only from `webiny/...`, and the root tsconfig maps `webiny/*` to `packages/webiny/src/*`. `extensions/tsconfig.json` includes only the files directly in `extensions/`, so the folder has its own. The samples are not registered in `webiny.config.tsx`. The doc comments of `ReleaseStep` and its types name only `webiny` imports.

- [ ] **Step 1: Write the samples**
  - `BuildFrontendStep`: starts a build, answers `wait` with the build id as state, then `done` or `failed` with `stop`; has an `undo`; ends with `export default ReleaseStep.createImplementation({ … })`
  - `ClearCacheStep`: walks `context.items({ after })`, answers `continue` when `isCloseToTimeout()`, and `failed` with `continue`; keeps a `ReleaseStepItem[]`, a `ReleaseTargetRef` and a `ReleaseAction | null` in typed variables; declares a `ReleaseStepContext` and a `ReleaseStepResult` by name; one `// @ts-expect-error` on a step without `timeLimitInMinutes`
- [ ] **Step 2: Run** `yarn build -p @webiny/content-releases 2>&1 | tail -30`, then `yarn tsc -p extensions/releaseSteps`. Expected: FAIL, `Cannot find module 'webiny/api/content-releases'`.
- [ ] **Step 3: Implement. Step 4: Run** `yarn tsc -p extensions/releaseSteps`, `yarn check -p webiny` and `grep -rn "@webiny/" extensions/releaseSteps`. Expected: PASS, and no match.
- [ ] **Step 5: Commit** `feat(webiny): expose content release steps to projects`

---

## Contract changes needed

None open: [contracts.md](./contracts.md) contains the changes this phase asked for.

## Known limits

- On AWS, a watchdog whose handler fails and whose Lambda retries fail too is gone. If the task is also dead, the release stays Running (after a retry or undo: busy) and its content locked until somebody repairs the record; the markers of a retry or undo expire by themselves. On standalone the watchdog is tried again after 24 hours.
- A crash between the final save and the event loses that one notification. The release itself is right. Publishing first could announce a result that was never saved.
- After `apply` succeeded, the task trusts it over a read that shows the old state. The state read **before** a change can be equally old if someone published the target within the replication delay; undo would then restore the older one.
- Undo leaves content in the trash alone and reports it as restored when it was offline before the run. The trash keeps the published record, so restoring the content from the trash later puts the released revision live again.
- A step's call that ran out of time cannot be cancelled. Its work may still happen.
- The resumed attempt starts at least 20 minutes after the last sign of life on AWS. The content of a Running release stays locked until then. For a retry or undo the lock is the marker, which lasts 30 minutes from its last renewal, or 30 minutes longer than the time limit of the step being called; if the operation resumes later than that, its content is unlocked in between, and items already done are not locked again.
- A retry or undo locks its content only when the task has placed the markers, a moment after the click and later for a large release. The items that a retry puts back are locked from the start of that revert.

## Not verified

- Restoring on SQL storages (master plan, risk 5): the `yarn test:sql` run of "Done when" covers it.
- That one iteration costs about 10 Step Functions history events, plus 2 for its wait, taken from contracts.md.
- The time per item and per page of links, from which the 30 seconds per call were chosen. Phase 10 measures a release with 10,000 items.

## Done when

- [ ] The run, retry and undo rules of spec sections 6 and 7 pass for entries, and with fake handlers for all three types.
- [ ] `crash.test.ts` passes for every kill point.
- [ ] Every test that contracts.md ("Tests") asks of this plan exists: task 3 (two), task 4 (two), task 6 (one), tasks 8 and 10 (four), and for the content lock tasks 9 (one) and 10 (two).
- [ ] `yarn test`, `yarn test:os`, `yarn test:sql` and the Postgres run (contracts.md, "Tests") pass for `packages/content-releases` and `packages/content-releases-cms`, with no skipped tests except the performance one of phase 2.
- [ ] A step written with `webiny` imports only passes the type check (task 13).
- [ ] `yarn check -p` passes for `webiny`, `@webiny/content-releases`, `@webiny/content-releases-cms`, `@webiny/api-headless-cms` and `@webiny/workflows`.
