# Review: phases 7 and 9

Independent review at commit 1c457d5362. **Applied 2026-12-23**; one fix was replaced (phases 6 and 8, finding 4: the handler remembers the save time instead of reading it again). Documents and code were read, nothing was run. Line numbers refer to that commit.

No blockers. Phase 7 needs one edit, phase 9 five.

## Important

1. **Final-check notification is lost when the task gave up** (phase-7:96, :111, :140). The texts are built from `counts.errors`, but phase-4:224 publishes the event with `check: null` plus an error. The handler catches everything, so nobody learns that the scheduled run did not happen. Verified.
   - **Fix:** for `check: null`, show `report.error.message` without a count, and test it. Do the same at phase-9:467.
2. **The items table goes stale** (phase-9:340-342, tests at :374). Items reload only when the operation or its step changes. Verified in the documents; the visible effect is inferred.
   - A check is not an operation (contracts.md:843), so findings and the Errors and Warnings counts stay old when a check ends.
   - Adding or removing one item has no operation either.
   - On OpenSearch, a single read at the end can miss fresh records (plan.md:89).
   - **Fix:** also reload when `check.inProgress` ends and after each item mutation, repeat the last read once after a few seconds, and test all three.
3. **The schedule can be cancelled without asking** (phase-9:330, :364). The user clicks Schedule, then edits the run time while the check runs. The poll shows Scheduled, but the unsaved draft still has the Draft baseline, so `cancelsSchedule` is false. Inferred.
   - **Fix:** compute `cancelsSchedule` from the presenter's current release status, and test it.
4. **The run time cannot be emptied** (phase-9:362). The `dateTimeLocal` picker ignores deselection and has no clear button (`admin-ui/src/DatePicker/primitives/DateTimePicker.tsx:85-88`). Verified.
   - **Fix:** add a "Clear" button that sets `runAt: null`, and test it.
5. **The scheduling failure alert has no message** (phase-9:471). When the check failed, the report has `error: null` and only counts (phase-5:134, :144). Verified.
   - **Fix:** add a variant "…because the check found N errors".
6. **"Retry undo" can look empty** (phase-9:482). Dismissed items keep `undoOutcome: "failed"` (contracts.md:697-698), and the API filter cannot exclude them. After 100 dismissals, page one is empty although more remain. Filter verified, effect inferred.
   - **Fix:** load on until undismissed rows appear, and close only when `undo.unresolved` is 0.

## Minor (recommended, not required)

- phase-9:220: during an automatic revert the undo is in `run.undo`, so restored items still read "Published". Count `undoOutcome` for the current run's unfinished `undo` too.
- phase-9:468: the `autoRevert` alert lists failed items only. When a step decided the revert, name the step and its error.
- phase-9:340: an open Scheduled page never polls, so it misses the run starting. Refresh once at `runAt`.
- phase-9:367: names come from one call, and 101 ids are refused (:103). No recipient cap was found in phases 1-3. Cap recipients at 100.
- phase-9:432: clone has no dialog, so a double click can create two clones. Disable the action while it is pending.
- phase-7:113, :132: "You can retry or undo" is wrong when `canUndo` is false. Name undo only when it is possible.
- phase-9:256, :524: the picker offers users without "View releases", and their link then has no route. Say what they see, and test it.

## Design changes of spec.md

| Where | Numbers |
| --- | --- |
| Phase 9, covered subject to the findings above | 1-3, 7-11, 14, 15, 18-22 |
| Phase 8 | 4, 5, 6, 16, 17 |
| Phase 7 | 13, and the notification part of 7 |
| Phases 2 and 6 | 12: message text; phase 9 displays it |

## Checked and correct

- **Phase 7:** `UpdateNotificationRepository` rebuilds every field; the GraphQL enum is closed; the workflows mail transport is behind the workflows license; chunk size 50 and the mail helpers; the 200-id user lookup in `withoutAuthorization`; `EventPublisher` runs handlers in sequence and passes on throws; `PublicUrls`, the `tenantId` link rule, `SystemIdentityValue` and the test helpers exist; deleted users, missing emails and a missing mailer are covered and tested.
- **Phase 9:** `ListPresenter` clears its selection on search and filter, so the separate `Set` is right; router first match, `pushState` with an empty base URL, menu `after` and `pinnable`; all tag variants and seven sampled icons; `MultiAutoComplete` search, `OverlayLayout`, `SortablePresenter`, `StepCard`, `usePermissionValue`, `useFeatureFlags`; the five existing notification types keep their rendering.
- **Events:** at most one per run or retry. A crash after the final save loses it, which is a documented limit (phase-4:520).

**Not checked:** whether a platform retry of the check task can send the early-check notification twice; whether a slow mail server can delay the entry save that triggers a withdrawal (no timeout setting found in `api-mailer/src`); rendering; list speed with thousands of items.

## Verdicts

- **phase-7-notifications.md:** approve with edit 1.
- **phase-9-admin-releases.md:** approve with edits 2 to 6, and the `check: null` alert from 1.
