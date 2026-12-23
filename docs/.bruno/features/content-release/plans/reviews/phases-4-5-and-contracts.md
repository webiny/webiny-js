# Review: phases 4 and 5, contracts, changes to phases 1-3

Independent review at commit 1c457d5362. **Applied 2026-12-23**; one fix was replaced (phases 6 and 8, finding 4: the handler remembers the save time instead of reading it again). Code was read, nothing was run. Line numbers refer to that commit.

The crash design for runs holds up. One scheduler race can leave a Scheduled release that never runs, and two smaller gaps can lose results or block a release.

## Blocker

1. **A late job can delete the new job's record** (contracts.md "Scheduler jobs", phase-5:96, :178-183). Old and new schedule share the target id `<releaseId>`. Verified in code, race inferred.
   - A leftover 15:00 job fires while the check task holds the lock and moves the job to 16:00. The handler gets Busy, calls `repeat` and returns.
   - `ExecuteScheduledActionUseCase` then deletes the record, which now belongs to 16:00. The repeated job is "tooEarly" and ends. Nothing runs at 16:00.
   - Throwing is not safe either. The error update can write back the record loaded before the move (`ExecuteScheduledActionUseCase.ts`, catch block). On standalone, the old due time's claim then blocks the run for 24 hours (`RunScheduledActionOnceDecorator.ts`, `RETRY_AFTER_FAILURE_MS`).
   - **Fix:** put the due time in the target id, `<releaseId>:<due epoch seconds>:<attempt>`. A job whose due time differs from the release's current one ends normally, and "tooEarly" no longer throws. Leftover jobs are harmless.

## Important

2. **Reads after a save are not always fresh** (phase-4:44). Emptying the DataLoader does not make DynamoDB consistent, and entry reads never request consistency (`api-headless-cms-ddb/.../getRevisionById.ts:19`). Verified; effect inferred.
   - A `continue` without a wait can read an old release and save over a step result. An old link can turn `succeeded` into `skipped`, and undo then ignores that item.
   - A first iteration that reads the old release ends and deletes the operation key (phase-4:215). The run stalls until the watchdog.
   - **Fix:** trigger run tasks with `delay: 2`, wait at least 2 seconds on every `continue`, and keep saved links in memory within an iteration.
3. **A crash during the first add blocks the release** (phase-3:97). The link is saved but the counts stay 0. "Check", "Schedule" and "Run now" then treat the release as empty, so no check corrects it. Removing the item gives -1. Inferred.
   - **Fix:** `CheckRelease` always starts the task, and counts never go below 0.

## Minor

4. phase-5:183 does not say what happens when `repeat` fails. **Fix:** throw, so the failure is recorded and AWS tries again.

## Checked and correct

- Writes around a step and around an item, apart from finding 2. `beginChange` comes before `apply`, so a resumed task recognises its own change and keeps `previousState`.
- Attempt 4, which only finishes. If it dies too, attempt 5 finishes, because the next watchdog is already armed.
- Counts, once finding 3 is fixed.
- "Run now" at the same moment as the scheduled run: one run.
- The public `ReleaseStep` export.
- Publish options and both decorators, unpublish refusing another revision id, merged task input, `States.ALL`, EventBridge without milliseconds, job name length, the 65 and 90 second limits, refusing generic cancel through the namespace handler, `VoidSchedulerService`, `ClaimRenewal.stop()` not waiting, standalone recovery of overdue jobs, `ScheduledActionId` export, `useTaskHandler.ts`.

After a failure, AWS Lambda repeats the call (not visible in this repo). On standalone, the claim blocks that due time for a day; a new due time gets a new claim.

**Not checked:** SQL restores, EventBridge when a schedule is moved while it fires, timing with many items, the generated skills page.

## Verdicts

- **contracts.md:** approve with edits 1 (job target ids, no failing jobs), 2 (delay and minimum wait for `contentReleasesRun`) and 3 (counts never below 0).
- **phase-1-foundation.md:** approve with a test that counts stay at 0 or above (3).
- **phase-2-marking-cms.md:** approve.
- **phase-3-releases.md:** approve with edit 3 and a test for a crash during the first add.
- **phase-4-runs.md:** approve with edit 2, including the statement on line 44.
- **phase-5-scheduling.md:** approve with edits 1 and 4, and the test "a job of the old time that meets a locked release leaves the new job in place".
