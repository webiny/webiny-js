# Content Releases Phase 5: Scheduling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a release manager schedule a release and cancel the schedule, check it early, and start its run at the run time, on AWS and standalone.

**Architecture:** "Schedule" starts a full check with a follow-up. When the check passes, the check task creates two scheduler jobs and saves the release as Scheduled. The run job only calls `StartReleaseRun`; the final check and the run are phase 4. A job that no longer fits its release does nothing, so a leftover job is always harmless.

**Tech Stack:** as phases 1–4. `@webiny/api-scheduler` with both transports: `api-scheduler-aws` (EventBridge) and `api-scheduler-standalone` (timers).

**Spec:** [spec.md](../spec.md) section 4 ("Changes to a Scheduled release"), section 5 (when the check runs), section 6 (Schedule, Early check, Final check, Run now, Cancel schedule, missing license), section 8 (Draft and Scheduled). Decisions D3, D23, D27–D29, D55, D56, D61, D65, D68, D76, D77, D90, D91. Master plan: [plan.md](../plan.md) "Scheduling", review-focus case 2. Names: [contracts.md](./contracts.md).

## Global Constraints

- All constraints of [phase 1](./phase-1-foundation.md) to [phase 3](./phase-3-releases.md), and the rules in contracts.md.
- Scheduling requires a passing check, at least one item (only with "Release Content"), and a run time at least 65 seconds ahead (`SCHEDULE_MIN_FUTURE_SECONDS` in `@webiny/api-scheduler/constants.js`).
- Early check: 15 minutes, 30 minutes (default), 1 hour or 4 hours before the run time. Skipped when its time has already passed at scheduling. On failure the release stays Scheduled.
- When the final check fails, nothing is published, nothing is retried automatically, and the release returns to Draft with the report.
- Without a valid license at the run time, the release does not run and returns to Draft.
- The scheduler handlers are registered with and without the license, like the models.
- Release jobs are created and cancelled inside `withoutAuthorization`, after the use case has checked "Manage releases".
- Times are stored in UTC.

## Review Focus

1. "Run now" is clicked at the moment the scheduled run starts: one run (task 4). This is case 2 of plan.md.
2. The release is locked by something short, for example a rename, when its run time comes: the run starts a little later and is not lost (task 4).
3. A delayed job of the old run time fires after the release was rescheduled: it must not take the new job with it (task 4).
4. "Schedule" is confirmed and the content changes while the check runs: the user learns that the release was not scheduled (task 3).
5. The run time becomes too close while a long check runs (task 3).

## Not in this phase

The run, the final check, `StartReleaseRun`, `RunRelease`, `startRun`, `rejectRun` and the watchdog (phase 4). Sending the notifications (phase 7). The confirmation dialogs; their counts per action and type come from `listReleaseItems` (phase 9).

## Contract changes needed

1. **Guard for the scheduled start.** Under "`StartReleaseRun` is the only way into a run", add: "With trigger `schedule` it checks, under the lock and before the busy check, that the release is Scheduled (else `ReleaseStatusError`) and that `runAt` is not later than now plus `JOB_EARLY_TOLERANCE_MS` (else `ReleaseNotReadyError` with `data.reason` `"tooEarly"`)." New constant: `JOB_EARLY_TOLERANCE_MS` = `1_000`. The job handler cannot check this itself: its read before the lock would fill the DataLoader (rule 1), and the release can change in between.
2. **`StartFullCheckUseCase`:** `(release: ContentRelease, then?: CheckFollowUp) → ContentRelease`. "With a follow-up it always triggers the task, also for a release without items." Without this there is no way to pass the follow-up, and a release without "Release Content" could not be scheduled when it has no items.
3. **`HandleCheckFollowUpUseCase`:** returns `{ release: ContentRelease; earlyCheckFailed: CheckResult | null }`. "The check task publishes `ReleaseEarlyCheckFailedEvent` when it is set, after it has released the lock." With the current signature the event would have to be published under the lock, against rule 6.
4. **"Scheduler jobs":** the `targetId` of the first two is `<releaseId>`, or `<releaseId>:<attempt>` for a repeated start. Replace "do nothing … when they fire too early" with: "A job that fires too early fails instead of returning, because the scheduler deletes the job's record after its handler returns, and that record already belongs to the new time."
5. **`schedule()`:** "`"runTimeTooClose"` also covers a missing run time."
6. Open approval: `ReleaseEarlyCheckFailedEvent` (already marked in contracts.md).

No new public abstraction. One internal token, not exported from any package entry: `ReleaseJobs` (`"ContentReleases/ReleaseJobs"`).

---

### Task 1: Schedule transitions

**Files** (all tasks work in `packages/content-releases` unless noted):
- Modify `src/api/domain/ContentRelease.ts`
- Test: `__tests__/api/domain/scheduleTransitions.test.ts`

**Interfaces:**
- Produces: `schedule`, `recordSchedulingFailure`, `cancelSchedule`, exactly as in contracts.md, "Transitions on `ContentRelease`".

- [ ] **Step 1: Write the failing tests** (now is `2026-12-03T14:00:00.000Z`)
  - "a Draft with a passed check becomes Scheduled": status `"scheduled"`, `scheduledBy` is the given user, `failureReport` null, `runAt` unchanged
  - "needs a current, passed check": failed, not checked, in progress, and passed with another token → `ContentReleases/Release/NotReady`, `data.reason` `"checkNotPassed"`; "warnings do not block"
  - "needs items only with Release Content": no items → `"empty"`; the same release without the step and with a passed check → `"scheduled"`
  - "the run time must be 65 seconds ahead": now + 64 s, a time in the past and no run time → `"runTimeTooClose"`; now + 65 s → ok
  - "only a Draft can be scheduled": the other five statuses → `ContentReleases/Release/InvalidStatus`
  - `cancelSchedule`: "returns to Draft and keeps items, run time and check"; `scheduledBy` null; the other five statuses → `InvalidStatus`
  - `recordSchedulingFailure`: "replaces the previous report and stays Draft"; every other status → `InvalidStatus`
- [ ] **Step 2: Run them** with `yarn test packages/content-releases/__tests__/api/domain/scheduleTransitions.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the schedule transitions`

### Task 2: Release jobs and the closed scheduler API

**Files:**
- Create `src/api/features/scheduling/ReleaseJobs/` (`abstractions.ts`, `ReleaseJobs.ts`, `feature.ts`, `index.ts`)
- Create `src/api/domain/ReleaseJobTarget.ts`
- Create `src/api/features/scheduling/ReleaseNamespaceHandler.ts`, or extend the `NamespaceHandler` that phase 4 made for the watchdog: one class covers all three namespaces
- Modify `src/api/Extension.ts`, outside the license check
- Modify `__tests__/api/__helpers/context.ts`: register `SchedulerFeature` and a `VoidSchedulerService` instance as `SchedulerService`, as `api-headless-cms-scheduler/__tests__/__mocks/context/useHandler.ts` does; an option passes callbacks that record the calls
- Test: `__tests__/api/scheduling/releaseJobs.test.ts`, `__tests__/api/graphql/schedulerApi.test.ts`

**Interfaces:**
- Consumes: `ScheduleActionUseCase`, `CancelScheduledActionUseCase`, `NamespaceHandler`, `SchedulerNotAuthorizedError` from `@webiny/api-scheduler/exports/api/scheduler.js`; `ScheduledActionId` from `@webiny/api-scheduler`.
- Produces:

```ts
class ReleaseJobTarget {                 // "<releaseId>" is attempt 0, "<releaseId>:2" is attempt 2
    static of(releaseId: string, attempt?: number): ReleaseJobTarget;
    static parse(targetId: string): ReleaseJobTarget;
    next(): ReleaseJobTarget;
    readonly releaseId: string; readonly attempt: number; readonly value: string;
}
interface IReleaseJobs {
    /** Creates or moves the run job and the early check job. */
    schedule(p: { release: ContentRelease; scheduledBy: PublishingUser; now: Date }): Promise<Result<void, ScheduleActionUseCase.Error>>;
    /** Cancels both. A missing job is fine; other failures are logged. */
    cancel(releaseId: string): Promise<void>;
    /** A new job for the same work about 90 seconds from now. */
    repeat(p: { namespace: string; target: ReleaseJobTarget }): Promise<Result<void, ScheduleActionUseCase.Error>>;
}
```

Decisions:
- `schedule` runs inside `withIdentity(scheduledBy)` and `withoutAuthorization`: the scheduler stores the current identity as `scheduledBy` and runs the job as that user (`ExecuteScheduledActionUseCase.ts`). In the check task the current identity is not reliable.
- The early check is due at `runAt` minus `earlyCheckMinutes`. Due now or earlier: no job, and an old early check job is cancelled. Due within 65 seconds: scheduled 65 seconds ahead, because the scheduler refuses anything closer. Smallest lead is 15 minutes, so this is always before the run.
- If the second job fails, `schedule` cancels both and returns the error.
- `repeat` uses `immediately: true` (90 seconds) and `target.next()`. The new target id gives a new job: the scheduler deletes the current one after its handler returns.
- The namespace handler returns `SchedulerNotAuthorizedError` whenever `identityContext.isAuthorizationEnabled()`, for `schedule` and `cancel`, also for full access. Otherwise it returns the title "Content release"; it does not read the release.
- The other packages do not claim these namespaces: CMS and Website Builder match their own prefix only (`api-headless-cms-scheduler/src/utils/namespace.ts`, `PageNamespaceHandler.ts`, `RedirectNamespaceHandler.ts`). The phase 2 schedule refusal and the workflows decorators pass unknown namespaces.

- [ ] **Step 1: Write the failing tests**
  - `ReleaseJobTarget`: "parses both forms": `"rel1"` → attempt 0; `"rel1:2"` → attempt 2, `next().value` `"rel1:3"`
  - `ReleaseJobs` (now 14:00, run time 15:00 UTC)
    - "creates a run job and an early check job": 30 minutes → `ContentRelease/Run` at 15:00 and `ContentRelease/EarlyCheck` at 14:30, action type `publish`, `scheduledBy` is the given user although another identity is active
    - table: 15 → 14:45, 30 → 14:30, 60 → none (due now), 240 → none; with the run time 15:00:30, 60 → 14:01:05 (due in 30 seconds)
    - "scheduling again moves the jobs": still one record per namespace, with the new times
    - "cancels an old early check job when the new one is skipped"
    - "a failing second job leaves none"
    - "cancel removes both, and a missing job is no error"
    - "repeat creates a second job 90 seconds ahead, and the first record stays as it is"
  - Generic API, as a user with full access, through GraphQL: "`scheduleAction` and `cancelScheduledAction` are refused for `ContentRelease/Run`, `/EarlyCheck` and `/Watchdog`": `Scheduler/ScheduledAction/NotAuthorized`; nothing created, the existing job is still there. "Refused without the license too"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`; then the phase 2 tests in `__tests__/api/marking/` and `__tests__/api/guards/` file by file, because their context changed. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the release scheduler jobs`

### Task 3: Schedule and cancel

**Files:**
- Create `src/api/features/scheduling/ScheduleRelease/`, `CancelSchedule/`, `HandleCheckFollowUp/`
- Create `src/api/features/scheduling/CancelJobsOnReturnToDraft.ts` (a `ReleaseReturnedToDraft` event handler)
- Modify `src/api/features/check/StartFullCheck/`, `src/api/features/tasks/CheckReleaseTask.ts`
- Modify `src/api/graphql/ContentReleasesSchema.ts`: `scheduleRelease`, `cancelSchedule`
- Test: `__tests__/api/scheduling/scheduleRelease.test.ts`, `cancelSchedule.test.ts`, `__tests__/api/graphql/scheduling.test.ts`; extend `__tests__/api/check/checkReleaseTask.test.ts`

**Interfaces:**
- Consumes: `ReleaseJobs`, the transitions of task 1, `StartFullCheckUseCase` (contract change 2).
- Produces: `ScheduleReleaseUseCase`, `CancelScheduleUseCase`, `HandleCheckFollowUpUseCase` (contract change 3).

**`ScheduleRelease`**, under the release lock: right, busy check, status Draft, then refuse at once what a check cannot repair (`"empty"`, `"runTimeTooClose"`), then `StartFullCheck(release, { type: "schedule", requestedBy })`. A stored failed check does not refuse: the new check decides. The answer is still a Draft with `checkInProgress` true. If the task could not be started, the use case saves a scheduling failure and returns the release with it.

**The check task** calls `HandleCheckFollowUp` after it has saved the completed check, under the same lock:

1. `release.schedule({ currentToken, scheduledBy: requestedBy, now })`. A failure goes to step 4.
2. `ReleaseJobs.schedule(…)`. A failure goes to step 4.
3. Save the release. The jobs come first: a job without a Scheduled release does nothing, but a Scheduled release without a job would never run.
4. Failure: save `recordSchedulingFailure` with kind `"scheduling"`, `check` the result when the check failed and else null, `error` `{ code, message }` for every other reason.

**A check that does not complete**, with follow-up `schedule`: when the token changed, or in `onError`, `onAbort` and `onMaxIterations`, the task saves a scheduling failure with the code `ContentReleases/Release/NotReady` and the message "The release changed while it was checked. Schedule it again." or "The check could not be completed. Schedule it again." If the release is no longer a Draft, for example because a second click scheduled it, nothing is saved. A later successful schedule clears the report.

**Returning to Draft.** `CancelSchedule` saves `cancelSchedule()` and publishes `ReleaseReturnedToDraftEvent`. The handler of that event covers every way back (items, run time, early check, steps, withdrawal, replacement, cancel). It takes the release lock and reads the release. Still or again Scheduled, or lock busy: it leaves the jobs alone. Otherwise it cancels both. So it cannot remove the jobs of a new schedule. It never throws and only logs, because it also runs while an entry is saved.

- [ ] **Step 1: Write the failing tests** (`RecordingTaskService` and `FakeTaskController` of phase 3; fake timers)
  - Schedule
    - "starts a check and becomes Scheduled when it passes": first `"draft"` with `checkInProgress` true; after the task `"scheduled"`, both jobs exist, `scheduledBy` is the user who asked, also when the task runs as someone else
    - "warnings do not prevent it"
    - "a failing check leaves a Draft with a report": `failureReport` `{ kind: "scheduling", check: { counts: { errors: 1, … } }, error: null }`, no jobs
    - "is refused at once": no items → `"empty"`; no run time, and 64 seconds ahead → `"runTimeTooClose"`; no task triggered
    - "a release without Release Content and without items can be scheduled"
    - "the run time becomes too close during the check": run time 70 seconds ahead, the check takes 10 → Draft, `error.code` `ContentReleases/Release/NotReady`, no jobs
    - "a change during the check is reported": reset the token between two passes → Draft with the "changed" message, no jobs
    - "two clicks schedule once and leave no report": the first task finishes after the second
    - "a failing scheduler leaves a Draft with a report and no job": `error.code` `Scheduler/Service/Error`
    - "a crash after the jobs were created leaves a Draft": fail the save → release Draft; executing the run job starts nothing
    - "a task that cannot start is reported"; "so is a task error, an abort and the maximum iterations"
    - "only a Draft": the other five statuses → `InvalidStatus`; "a locked release" → `ContentReleases/Release/Busy`; "needs Manage releases"
    - "a successful schedule clears the last failure report"
  - Cancel: "returns to Draft with items and run time and removes both jobs"; "a Draft and a Running release are refused": `InvalidStatus`; "needs Manage releases"
  - Changes to a Scheduled release (table; jobs through the real use cases of phases 2 and 3)
    - item added, removed, withdrawn, replaced; run time, early check, steps changed → `"draft"`, run time kept (or as given), no jobs left
    - name, recipients, "If items fail" changed → `"scheduled"`, both jobs unchanged
    - `ResetTargetsCheck` for one of its targets → `"scheduled"`, `checkStatus` `"notChecked"`, both jobs unchanged
  - "the cancel handler keeps the jobs of a release that was scheduled again in the meantime"; "a failing scheduler does not fail the entry update that withdrew the item"
  - GraphQL: `scheduleRelease` and `cancelSchedule` return the release; one unauthorized call each → `ContentReleases/Release/NotAuthorized`; `failureReport` has kind, counts and error
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`, and the phase 3 check tests again. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): schedule releases and cancel schedules`

### Task 4: The run job

**Files:**
- Create `src/api/features/scheduling/RunReleaseActionHandler.ts` (a `ScheduledActionHandler` for `ContentRelease/Run`)
- Modify `src/api/Extension.ts`, outside the license check
- Test: `__tests__/api/scheduling/runJob.test.ts`

**Interfaces:**
- Consumes: `StartReleaseRunUseCase`, `RunReleaseUseCase` (phase 4), `ReleaseJobs.repeat`, `ExecuteScheduledActionUseCase` (tests run the job through it).

The handler calls `StartReleaseRun({ releaseId, trigger: "schedule", startedBy: action.scheduledBy })` and reads nothing itself:

| Result | Handler |
| --- | --- |
| ok | done. Also when the license was missing: `StartReleaseRun` has returned the release to Draft and published `ReleaseRunFailedEvent` |
| `ReleaseNotFoundError`, `ReleaseStatusError` | done: deleted, a Draft again, already running or finished |
| `ReleaseNotReadyError`, `"tooEarly"` | attempt 0: throw. The scheduler then keeps the job's record, which has the new time. A repeated job (attempt 1 or higher) just ends |
| anything else, such as `ReleaseBusyError` | `repeat`. From attempt 10 on, log an error and end |

- Repeating is not left to the platform: standalone waits a day after a failed job (`RunScheduledActionOnceDecorator.ts`, `RETRY_AFTER_FAILURE_MS`).
- 10 attempts of 90 seconds outlast every lock (`TASK_LOCK_TTL_MS` is 300 seconds).
- A run that was missed because the standalone server was down starts when the server is back: its recovery runs overdue jobs (`TimerSchedulerService.recover`). The spec sets no limit for this.

- [ ] **Step 1: Write the failing tests** (each call that stands for another process gets its own context on the same storage)
  - "starts the run at the run time, as the user who scheduled it": status `"running"`, one `contentReleasesRun` triggered; the run has `trigger` `"schedule"` and `startedBy` the scheduling user
  - "ends as Released", and "a failing final check returns to Draft": report kind `"finalCheck"`, no item published, `ReleaseFinalCheckFailedEvent` once, no new job
  - "without the license": status `"draft"`, report kind `"license"`, nothing triggered, `ReleaseRunFailedEvent` with reason `"license"` and `run` null
  - "Run now at the same moment gives one run": `Promise.all([runRelease, runJob])`, 20 rounds on new releases → each time one task triggered and one entry in `runs` after the task; the loser gets `Busy` or `InvalidStatus`, or repeats its job
  - The same case step by step
    - "Run now holds the lock": the job repeats itself; the repeated job then does nothing
    - "only the operation key shows the run": the release record still says Scheduled → no second run
    - "the run of Run now has finished": `"released"` stays, `runs` has one entry
    - "the final check of Run now failed": `"draft"` stays, and no run starts at the old run time
  - "a release that is locked when its time comes still runs": hold the lock, execute the job → a job with target `<id>:1` 90 seconds ahead; release the lock, execute it → `"running"`
  - "gives up after 10 attempts and logs"
  - "a late job of an old time leaves the new schedule in place": reschedule from 15:00 to 16:00, execute the job at 15:01 → it fails, the job record is still there with 16:00; execute it at 16:00 → `"running"`
  - "half a second early is not too early"
  - "does nothing for a cancelled, a deleted and an unknown release"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): run releases at their scheduled time`

### Task 5: The early check

**Files:**
- Create `src/api/features/scheduling/EarlyCheckActionHandler.ts` (a `ScheduledActionHandler` for `ContentRelease/EarlyCheck`)
- Create `src/api/features/scheduling/events/ReleaseEarlyCheckFailedEvent.ts` with its handler abstraction
- Modify `HandleCheckFollowUp`, `CheckReleaseTask.ts`, `src/api/Extension.ts`
- Test: `__tests__/api/scheduling/earlyCheck.test.ts`

**Interfaces:** Produces: `ReleaseEarlyCheckFailedEvent` (phase 7 sends the notification).

The handler takes the release lock, reads the release and calls `StartFullCheck(release, { type: "earlyCheck" })`. It ends without doing anything when the release is missing, not Scheduled or busy with an operation, or when there is no license: the run job handles a missing license. A held lock, and any failure to start: `repeat`, as in task 4. Before `runAt` minus `earlyCheckMinutes`, less `JOB_EARLY_TOLERANCE_MS`: as "tooEarly" in task 4.

`HandleCheckFollowUp` for `earlyCheck` changes nothing on the release. It sets `earlyCheckFailed` when the check failed and the release is still Scheduled.

If the token changed during the early check, the task starts it again, but only while the release is Scheduled and no newer check is in progress or complete. Otherwise two checks would keep restarting each other. A newer check was started by a user, who sees its result.

If the early check cannot be completed (task error, maximum iterations), this is logged and nobody is notified: it is not a failed check, and the final check still protects the run.

- [ ] **Step 1: Write the failing tests**
  - "a failing early check publishes one event and stays Scheduled": payload `result.counts.errors` 1; status `"scheduled"`, run job unchanged, `checkStatus` `"failed"`; the event is published after the lock was released
  - "a passing early check publishes nothing"; "warnings publish nothing"
  - "an unavailable step is a failure": `unavailableStepIds` `["buildFrontend"]`
  - "after a failed early check the release can be fixed and still runs": the item becomes valid again without a change to the release → the run starts at the run time and passes
  - "an early check that failed does not stop the run job": still broken at the run time → `"finalCheck"` report
  - "a release that returned to Draft during the check publishes nothing"
  - "an outside change during the check starts it again": one event, from the second check; "a check started by a user is not replaced": no further task
  - "does nothing for a Draft, a Running release and without the license"
  - "a locked release is checked 90 seconds later"
  - "a late job of an old time leaves the new early check in place"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): check scheduled releases early`

### Task 6: Both transports, with real entries

**Files:**
- Test: `__tests__/api/scheduling/transports.test.ts`, `packages/content-releases-cms/__tests__/api/scheduling/scheduledRelease.test.ts`
- Modify `packages/content-releases/package.json`: devDependencies `@webiny/api-scheduler-aws`, `@webiny/api-scheduler-standalone`

No product code is expected here. On standalone, `RunScheduledActionOnceDecorator` lets one process run a job; on AWS, EventBridge calls the API function. Both end in `ExecuteScheduledActionUseCase`.

- [ ] **Step 1: Write the tests**
  - AWS, `EventBridgeSchedulerService` with a recording client: "scheduling, moving and cancelling send Create, Update and Delete", with `at(2026-12-03T15:00:00)` for the run; "every name fits EventBridge": at most 64 characters of `[0-9a-zA-Z-_.]`, for all three namespaces
  - Standalone, `TimerSchedulerService` whose `runAction` executes the job in a new context: "runs at the run time"; "a restart keeps the schedule": a new service with `recover` of the stored jobs runs it at its time; "a run time that passed while the server was down runs after the restart"; "a release that was cancelled before the restart does not run"
  - With real entries: "schedule, early check, run": one draft and one live entry → at the end the first is published, the second is not, the release is `"released"`; "an entry deleted after scheduling": early check event, then a Draft with the final check report, and the other entry was not published; "an entry update after scheduling returns the release to Draft and nothing runs at the run time"
- [ ] **Step 2: Run them** with `yarn test` and `yarn test:os`. Expected: PASS. A failure is a bug in tasks 1–5: fix it there and add its test there.
- [ ] **Step 3: Run the scheduler's own tests**, one at a time: `yarn test packages/api-scheduler`, `yarn test packages/api-headless-cms-scheduler`. Expected: PASS.
- [ ] **Step 4: Commit** `test(content-releases): cover scheduled releases on both transports`

## Done when

- [ ] A scheduled release runs at its time, and one whose final check fails returns to Draft with its report, on all storage presets and without skipped tests.
- [ ] No sequence of "Run now", cancel, reschedule and a firing job gives two runs, or a Scheduled release without a job.
- [ ] The generic scheduler API cannot create or cancel a release job.
- [ ] `yarn check -p` passes for both packages.

## Not verified

- AWS behaviour that is not visible in this repo: Lambda repeats a failed asynchronous call (by default twice). A job that fails as "too early" is therefore called again; the result is the same.
- `StartReleaseRun`, its license check and its order of checks: phase 4 was written at the same time.
