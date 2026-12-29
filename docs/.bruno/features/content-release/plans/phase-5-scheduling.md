# Content Releases Phase 5: Scheduling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a release manager schedule a release and cancel the schedule, check it early, and start its run at the run time, on AWS and standalone.

**Architecture:** "Schedule" starts a full check with a follow-up. When the check passes, the check task creates two scheduler jobs and saves the release as Scheduled. The run job only calls `StartReleaseRun`; the final check and the run are phase 4. The id of a job contains its due time, so an old and a new schedule never share a job, and a job that no longer fits its release does nothing. A leftover job is always harmless.

**Tech Stack:** as phases 1–4. `@webiny/api-scheduler` with both transports: `api-scheduler-aws` (EventBridge) and `api-scheduler-standalone` (timers).

**Spec:** [spec.md](../spec.md) section 4 ("Changes to a Scheduled release"), section 5 (when the check runs), section 6 (Schedule, Early check, Final check, Run now, Cancel schedule, missing license), section 8 (Draft and Scheduled). Decisions D3, D23, D27–D29, D55, D56, D61, D65, D68, D76, D77, D90, D91, D115, D117, D126. Master plan: [plan.md](../plan.md) "Scheduling", review-focus case 2. Names: [contracts.md](./contracts.md).

## Global Constraints

- All constraints of [phase 1](./phase-1-foundation.md) to [phase 3](./phase-3-releases.md), and the rules in contracts.md.
- Scheduling requires a passing check, at least one item (only with "Release Content"), and a run time at least 65 seconds ahead (`SCHEDULE_MIN_FUTURE_SECONDS` in `@webiny/api-scheduler/constants.js`).
- Early check: 15 minutes, 30 minutes (default), 1 hour or 4 hours before the run time. Skipped when its time has already passed at scheduling. On failure the release stays Scheduled.
- When the final check fails, nothing is published, nothing is retried automatically, and the release returns to Draft with the report.
- Without a valid license at the run time, the release does not run and returns to Draft.
- When a due run cannot be started after 10 attempts, the release returns to Draft with a report of kind `notStarted`, and the recipients are notified (D126).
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

None open: [contracts.md](./contracts.md) contains the changes this phase asked for. `ReleaseEarlyCheckFailedEvent` still needs the owner's approval (task 5).

---

### Task 1: Schedule transitions

**Files** (all tasks work in `packages/content-releases` unless noted):
- Modify `src/api/domain/ContentRelease.ts`
- Test: `__tests__/api/domain/scheduleTransitions.test.ts`

**Interfaces:**
- Produces: `schedule`, `recordSchedulingFailure`, `cancelSchedule`, `clearOperationReport`, exactly as in contracts.md, "Transitions on `ContentRelease`"; `finishOperation` (phase 1) now keeps a scheduling failure when its own report has skipped items and no error.

- [ ] **Step 1: Write the failing tests** (now is `2026-12-03T14:00:00.000Z`)
  - "a Draft with a passed check becomes Scheduled": status `"scheduled"`, `scheduledBy` is the given user, `operationReport` null, `failureReport` and `runAt` unchanged
  - "needs a current, passed check": failed, not checked, in progress, and passed with another token → `ContentReleases/Release/NotReady`, `data.reason` `"checkNotPassed"`; "warnings do not block"
  - "needs items only with Release Content": no items → `"empty"`; the same release without the step and with a passed check → `"scheduled"`
  - "the run time must be 65 seconds ahead": now + 64 s, a time in the past and no run time → `"runTimeTooClose"`; now + 65 s → ok
  - "only a Draft can be scheduled": the other five statuses → `ContentReleases/Release/InvalidStatus`
  - `cancelSchedule`: "returns to Draft and keeps items, run time, check and failure report"; `scheduledBy` null; the other five statuses → `InvalidStatus`
  - `recordSchedulingFailure`: "stores an operation report of type `schedule`, keeps the failure report and stays Draft"; "keeps the skipped items of the stored report"; every other status → `InvalidStatus`
  - `finishOperation`: "a report with skipped items is added to a stored scheduling failure": type `"schedule"`, its `createdOn`, `error` and `scheduling` stay, `skipped` is the new list; "a report with an error replaces it": an add that gave up; "without a stored one it is stored as it is"; "null changes nothing"
- [ ] **Step 2: Run them** with `yarn test packages/content-releases/__tests__/api/domain/scheduleTransitions.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the schedule transitions`

### Task 2: Release jobs and the closed scheduler API

**Files:**
- Create `src/api/features/scheduling/ReleaseJobs/` (`abstractions.ts`, `ReleaseJobs.ts`, `feature.ts`, `index.ts`)
- Create `src/api/domain/ReleaseJobTarget.ts`
- Modify `src/api/Extension.ts`, outside the license check
- Test: `__tests__/api/scheduling/releaseJobs.test.ts`, `__tests__/api/graphql/schedulerApi.test.ts`

**Interfaces:**
- Consumes: `ReleaseNamespaceHandler` (phase 4, task 4: it refuses all three namespaces while authorization is on) and the scheduler in the test context (same task); `ScheduleActionUseCase`, `CancelScheduledActionUseCase` and `ListScheduledActionsUseCase` from `@webiny/api-scheduler/exports/api/scheduler.js`; `ScheduledActionId` from `@webiny/api-scheduler`.
- Produces:

```ts
class ReleaseJobTarget {                 // "<releaseId>:<dueAt>:<attempt>", dueAt in whole epoch seconds
    static forRun(release: ContentRelease): ReleaseJobTarget | null;          // attempt 0; null without a run time
    static forEarlyCheck(release: ContentRelease): ReleaseJobTarget | null;   // dueAt is runAt minus earlyCheckMinutes
    static parse(targetId: string): ReleaseJobTarget | null;                  // null for any other form
    isSameTime(other: ReleaseJobTarget | null): boolean;                      // same release and dueAt, any attempt
    next(): ReleaseJobTarget;
    readonly releaseId: string; readonly dueAt: number; readonly attempt: number; readonly value: string;
}
interface IReleaseJobs {
    /** Creates or moves the run job and the early check job. */
    schedule(p: { release: ContentRelease; scheduledBy: PublishingUser; now: Date }): Promise<Result<void, ScheduleActionUseCase.Error>>;
    /** Cancels every run and early check job of the release, repeated ones too. Failures are logged. */
    cancel(releaseId: string): Promise<void>;
    /** A new job for the same work about 90 seconds from now. */
    repeat(p: { namespace: string; target: ReleaseJobTarget }): Promise<Result<void, ScheduleActionUseCase.Error>>;
}
```

Decisions:
- `schedule` runs inside `withIdentity(scheduledBy)` and `withoutAuthorization`: the scheduler stores the current identity as `scheduledBy` and runs the job as that user (`ExecuteScheduledActionUseCase.ts`). In the check task the current identity is not reliable.
- The early check is due at `runAt` minus `earlyCheckMinutes`. Due now or earlier: no job. Due within 65 seconds: scheduled 65 seconds ahead, because the scheduler refuses anything closer; its `dueAt` stays the real due time, so the handler can compare it. Smallest lead is 15 minutes, so this is always before the run.
- If the second job fails, `schedule` cancels both by their ids and returns the error.
- `cancel` lists the jobs with one call, `namespace_startsWith: "ContentRelease/"` and `targetId_startsWith: "<releaseId>:"`, leaves out those of `RELEASE_WATCHDOG_NAMESPACE`, and cancels the others in parallel, usually two. It cannot build the ids itself: the run time has often changed already. A job the list misses is a leftover and ends by itself.
- `repeat` uses `immediately: true` (90 seconds) and `target.next()`. The new target id gives a new job with the same `dueAt`: the scheduler deletes the current one after its handler returns.
- The other packages do not claim these namespaces: CMS and Website Builder match their own prefix only (`api-headless-cms-scheduler/src/utils/namespace.ts`, `PageNamespaceHandler.ts`, `RedirectNamespaceHandler.ts`). The phase 2 schedule refusal and the workflows decorators pass unknown namespaces.

- [ ] **Step 1: Write the failing tests**
  - `ReleaseJobTarget`: "round-trips": `"rel1:1796310000:2"` → release `rel1`, `dueAt` 1796310000, attempt 2, `next().value` `"rel1:1796310000:3"`; `"rel1"` and `"rel1:x:0"` → null; "milliseconds of the run time are cut off"; "another run time or lead is not the same time"
  - `ReleaseJobs` (now 14:00, run time 15:00 UTC)
    - "creates a run job and an early check job": 30 minutes → `ContentRelease/Run` at 15:00 and `ContentRelease/EarlyCheck` at 14:30, action type `publish`, `scheduledBy` is the given user although another identity is active
    - table: 15 → 14:45, 30 → 14:30, 60 → none (due now), 240 → none; with the run time 15:00:30, 60 → 14:01:05 (due in 30 seconds)
    - "scheduling for the same time again keeps one job per namespace"; "scheduling for another time gives new jobs and leaves the old records alone"
    - "a failing second job leaves none"
    - "cancel removes both, also after the run time changed, and repeated ones"; "it leaves the jobs of another release whose id starts the same": `rel1` and `rel10`; "it leaves the watchdog job of the same release"; "nothing to cancel is no error"
    - "repeat creates a second job 90 seconds ahead, and the first record stays as it is"
  - Generic API, as a user with full access, through GraphQL: "`scheduleAction` and `cancelScheduledAction` are refused for `ContentRelease/Run`, `/EarlyCheck` and `/Watchdog`": `Scheduler/ScheduledAction/NotAuthorized`; nothing created, the existing job is still there. "Refused without the license too"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the release scheduler jobs`

### Task 3: Schedule and cancel

**Files:**
- Create `src/api/features/scheduling/ScheduleRelease/`, `CancelSchedule/`, `HandleCheckFollowUp/`
- Create `src/api/features/scheduling/CancelJobsOnReturnToDraft.ts` (a `ReleaseReturnedToDraft` event handler)
- Modify `src/api/features/check/StartFullCheck/`, `src/api/features/tasks/CheckReleaseTask.ts`
- Modify `src/api/graphql/ContentReleasesSchema.ts`: `scheduleRelease`, `cancelSchedule`, the type `ContentReleaseSchedulingFailure`; `ReleaseViewToGraphQLMapper.ts`: `operationReport.scheduling`
- Test: `__tests__/api/scheduling/scheduleRelease.test.ts`, `cancelSchedule.test.ts`, `__tests__/api/graphql/scheduling.test.ts`; extend `__tests__/api/check/checkReleaseTask.test.ts`

**Interfaces:**
- Consumes: `ReleaseJobs`, the transitions of task 1, `StartFullCheckUseCase`, which gets its second argument here.
- Produces: `ScheduleReleaseUseCase`, `CancelScheduleUseCase`, `HandleCheckFollowUpUseCase`.

**`ScheduleRelease`**, after the right was checked, under the release lock: status Draft, busy check (contracts.md, rule 7), then refuse at once what a check cannot repair (`"empty"`, `"runTimeTooClose"`; wrong counts after a crash are corrected by "Check release"), then `StartFullCheck(release.clearOperationReport(), { type: "schedule", requestedBy })`, so the message of an earlier attempt disappears. A stored failed check does not refuse: the new check decides. The answer is still a Draft with `checkInProgress` true. If the task could not be started, the use case saves a scheduling failure and returns the release with it.

**The check task** calls `HandleCheckFollowUp` after it has saved the completed check, under the same lock:

1. `release.schedule({ currentToken, scheduledBy: requestedBy, now })`. A failure goes to step 4.
2. `ReleaseJobs.schedule(…)`. A failure goes to step 4.
3. Save the release. The jobs come first: a job without a Scheduled release does nothing, but a Scheduled release without a job would never run.
4. Failure: save `recordSchedulingFailure` with the `failure` of the table below and `error` `{ code, message }` of the reason. For a failed check that is `ContentReleases/Release/NotReady` with the number of errors, unavailable steps included: "The check found 2 errors." The errors themselves are in the check result of the release.

| `failure.reason` | When |
| --- | --- |
| `checkFailed` | the check found errors or unavailable steps; `errors` is their number |
| `runTimeTooClose` | under 65 seconds are left when the check has passed |
| `changed` | the token changed during the check, also when it changed just before `schedule()` |
| `checkNotCompleted` | the check could not be started or did not complete |
| `empty` | the check finds no items, although the stored count said otherwise |
| `schedulerFailed` | `ReleaseJobs.schedule` failed |

The admin builds its texts from the reason (4l and the release list, phase 9).

**A check that does not complete**, with follow-up `schedule`: when the token changed, or in `onError`, `onAbort` and `onMaxIterations`, the task saves a scheduling failure with the code `ContentReleases/Release/NotReady` and the message "The release changed while it was checked. Schedule it again." or "The check could not be completed. Schedule it again." If the release is no longer a Draft, for example because a second click scheduled it, nothing is saved. A later successful schedule clears the message. A failed "Schedule" is not a failed run, so none of this touches `failureReport`.

**Returning to Draft.** `CancelSchedule` saves `cancelSchedule()` and publishes `ReleaseReturnedToDraftEvent`. The handler of that event covers every way back (items, run time, early check, steps, withdrawal, replacement, cancel). It takes the release lock and reads the release. Still or again Scheduled, or lock busy: it leaves the jobs alone, and those of the old time end by themselves. Otherwise it cancels all of them. So it cannot remove the jobs of a new schedule. It never throws and only logs, because it also runs while an entry is saved.

- [ ] **Step 1: Write the failing tests** (`RecordingTaskService` and `FakeTaskController` of phase 3; fake timers)
  - Schedule
    - "starts a check and becomes Scheduled when it passes": first `"draft"` with `checkInProgress` true; after the task `"scheduled"`, both jobs exist, `scheduledBy` is the user who asked, also when the task runs as someone else
    - "warnings do not prevent it"
    - "a target that a retry or undo of another release is changing does not prevent it" (a placed marker): only the final check looks at markers
    - "a failing check leaves a Draft with a message": `operationReport` `{ type: "schedule", skipped: [], error: { code: "ContentReleases/Release/NotReady", message: "The check found 1 error." }, scheduling: { reason: "checkFailed", errors: 1 } }`, no jobs; "an unavailable step counts as an error"; "the report of an earlier failed run stays"
    - "is refused at once": no items → `"empty"`; no run time, and 64 seconds ahead → `"runTimeTooClose"`; no task triggered
    - "a release without Release Content and without items can be scheduled"
    - "the run time becomes too close during the check": run time 70 seconds ahead, the check takes 10 → Draft, `operationReport.error.code` `ContentReleases/Release/NotReady`, `scheduling` `{ reason: "runTimeTooClose", errors: 0 }`, no jobs
    - "a change during the check is reported": reset the token between two passes → Draft with the "changed" message and the reason `"changed"` in `operationReport`, no jobs
    - "a check that finds no items reports `empty`": the stored count says 1, the item index has none
    - "items added while the check runs: the skipped ones and the scheduling message are both in operationReport", whichever is saved first: the add that ends after the failure adds its `skipped` and keeps `createdOn`, `error` and `scheduling`
    - "two clicks schedule once and leave no operation report": the first task finishes after the second
    - "a failing scheduler leaves a Draft with a message and no job": `operationReport.error.code` `Scheduler/Service/Error`, reason `"schedulerFailed"`
    - "a crash after the jobs were created leaves a Draft": fail the save → release Draft; executing the run job starts nothing
    - "a task that cannot start is reported"; "so is a task error, an abort and the maximum iterations": reason `"checkNotCompleted"`
    - "only a Draft": the other five statuses → `InvalidStatus`; "a locked release" → `ContentReleases/Release/Busy`; "needs Manage releases"
    - "a successful schedule clears a scheduling message and keeps the failure report"
    - "a second attempt removes the message of the first at once, and keeps the failure report"
  - Cancel: "returns to Draft with items, run time and failure report, and removes both jobs"; "a Draft and a Running release are refused": `InvalidStatus`; "needs Manage releases"
  - Changes to a Scheduled release (table; jobs through the real use cases of phases 2 and 3)
    - item added, removed, withdrawn, replaced; run time, early check, steps changed → `"draft"`, run time kept (or as given), no jobs left
    - name, recipients, "If items fail" changed → `"scheduled"`, both jobs unchanged
    - `ResetTargetsCheck` for one of its targets → `"scheduled"`, `checkStatus` `"notChecked"`, both jobs unchanged
  - "the cancel handler keeps the jobs of a release that was scheduled again in the meantime"; "a failing scheduler does not fail the entry update that withdrew the item"
  - GraphQL: `scheduleRelease` and `cancelSchedule` return the release; one unauthorized call each → `ContentReleases/Release/NotAuthorized`; `operationReport` has the type `"schedule"`, the error and `scheduling { reason errors }`
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`, and the phase 3 check tests again. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): schedule releases and cancel schedules`

### Task 4: The run job

**Files:**
- Create `src/api/features/scheduling/RunReleaseActionHandler.ts` (a `ScheduledActionHandler` for `ContentRelease/Run`), `RejectUnstartedRun/`, `src/api/domain/errors/ReleaseRunNotStartedError.ts`
- Modify `src/shared/constants.ts` (the two `RUN_JOB_…` limits)
- Modify `src/api/Extension.ts`, outside the license check
- Test: `__tests__/api/scheduling/runJob.test.ts`, `rejectUnstartedRun.test.ts`

**Interfaces:**
- Consumes: `StartReleaseRunUseCase`, `RunReleaseUseCase` (phase 4), `ReleaseJobs.repeat`, `ExecuteScheduledActionUseCase` (tests run the job through it); `rejectRun` and `ReleaseRunFailedEvent` (phase 4).
- Produces: `RejectUnstartedRunUseCase`.

The handler parses the target id (another form: log and end), calls `StartReleaseRun({ releaseId, trigger: "schedule", startedBy: action.scheduledBy, dueAt })` and reads nothing itself:

| Result | Handler |
| --- | --- |
| ok | done. Also when the license was missing: `StartReleaseRun` has returned the release to Draft and published `ReleaseRunFailedEvent` |
| `ReleaseNotFoundError`, `ReleaseStatusError` | done: deleted, a Draft again, already running or finished |
| `ReleaseNotReadyError`, `"otherRunTime"` | done: a leftover of an old schedule. The new time has its own job |
| anything else, such as `ReleaseBusyError` | `repeat`. When that fails too, throw: the failure is recorded on the job, and AWS tries it again. After the last attempt (`attempt` 9): give up, see below |

**Giving up** follows contracts.md, "Scheduler jobs". The handler logs the last error with its code and calls `RejectUnstartedRun({ releaseId, dueAt })`. A job with `attempt` 10 or higher does only this, without `StartReleaseRun`:

| Result of `RejectUnstartedRun` | Handler |
| --- | --- |
| ok, `ReleaseNotFoundError`, `ReleaseStatusError`, `"otherRunTime"` | done |
| anything else, `ReleaseBusyError` included | `repeat`, up to `attempt` 14. When that one fails too, or the `repeat` fails: throw (known limit of D126, see contracts.md) |

- 5 more attempts of 90 seconds outlast every lock and the operation key (300 seconds each) that a crashed attempt can leave behind.
- Repeating is not left to the platform: standalone waits a day after a failed job (`RunScheduledActionOnceDecorator.ts`, `RETRY_AFTER_FAILURE_MS`).
- 10 attempts of 90 seconds outlast every lock (`TASK_LOCK_TTL_MS` is 300 seconds).
- A run that was missed because the standalone server was down starts when the server is back: its recovery runs overdue jobs (`TimerSchedulerService.recover`). There is no limit for this (D127).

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
  - "a release that is locked when its time comes still runs": hold the lock, execute the job → a job with target `<id>:<dueAt>:1` 90 seconds ahead; release the lock, execute it → `"running"`
  - **"gives up after 10 attempts"**: `StartReleaseRun` fails with a storage error whose message is `"secret"` → `attempt` 0 to 8 each create the next job; after `attempt` 9 the status is `"draft"`, `scheduledBy` null, run time, items, links and claims unchanged, `runs` has no new entry, no new job; the report has the kind `"notStarted"`, `runId`, `stepId` and `check` null, no items, `itemCount` 0 and the code and message of `ReleaseRunNotStartedError`, without `"secret"`; one `ReleaseRunFailedEvent` with reason `"notStarted"` and `run` null, after the lock is free, and no `ReleaseReturnedToDraftEvent`
  - "an attempt that works before that starts the run": `attempt` 9 succeeds → `"running"`, no report
  - "the release can be scheduled again or run after giving up", and the next run clears the report; "the report can be dismissed"; "GraphQL returns its kind and error"
  - "gives up later when the release is locked": hold the lock at `attempt` 9 → a job with `attempt` 10; release the lock, execute it → `"draft"`, and `StartReleaseRun` was not called again; "still locked at `attempt` 14: throws, no further job, stays Scheduled"
  - `RejectUnstartedRun` leaves alone: "a Draft", "a Running release", "a finished one": `InvalidStatus`; "one that was rescheduled": `NotReady`, `"otherRunTime"`; "one whose operation key shows a run although the record still says Scheduled": `Busy`. Record, jobs and claims unchanged, no event
  - "a final save that fails is repeated": a job with `attempt` 10, which then returns the release to Draft; "at `attempt` 14 it throws": the error is on the job's record, still Scheduled, no event, no further job
  - "a job that gives up twice publishes one event"
  - "a late job of an old time leaves the new schedule in place": reschedule from 15:00 to 16:00, execute the 15:00 job at 15:01 → it ends and only its own record is gone; execute the 16:00 job → `"running"`
  - **"a job of the old time that meets a locked release leaves the new job in place"**: the 15:00 job fires while the check task holds the lock and schedules 16:00 → a repeated job `<id>:<15:00>:1` that later does nothing, the 16:00 record is unchanged, and the release runs at 16:00; the same on standalone, where no claim blocks 16:00
  - "a repeat that fails is thrown": the job's record has the error, and executing it again starts the run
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

The handler takes the release lock, reads the release and calls `StartFullCheck(release, { type: "earlyCheck" })`. It ends without doing anything when the release is missing, not Scheduled or busy with an operation, or when there is no license: the run job handles a missing license. It also ends when `ReleaseJobTarget.forEarlyCheck(release)` has another `dueAt` than the job, and when the run time has passed: the final check is due then. A held lock, and any failure to start: `repeat`, and throw when that fails, as in task 4. After `RUN_JOB_MAX_ATTEMPTS` attempts it logs an error and ends; the release stays Scheduled, because the final check still protects the run.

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
  - "a locked release is checked 90 seconds later"; "after 10 attempts it only logs": still `"scheduled"`, no report, no event, run job unchanged
  - "a late job of an old time does nothing and leaves the new early check in place", also when it meets a locked release; "a job that was scheduled 65 seconds ahead instead of its due time still runs"; "an early check job that fires after the run time does nothing"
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
- [ ] No sequence of "Run now", cancel, reschedule and a firing job gives two runs, or a Scheduled release without a job, except when neither the run, its repeat nor the return to Draft can be saved (known limit, contracts.md, "Scheduler jobs").
- [ ] The generic scheduler API cannot create or cancel a release job.
- [ ] `yarn check -p` passes for both packages.

## Not verified

- AWS behaviour that is not visible in this repo: Lambda repeats a failed asynchronous call (by default twice). This is what repeats a job whose `repeat` failed. On standalone such a job is tried again after 24 hours.
