# Content Releases Phase 9: Admin, Releases Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give release managers the "Releases" section of the admin: lists, release detail, dialogs, progress, global settings, role permissions and notification rows.

**Architecture:** One gateway talks to the GraphQL API, one use case per operation turns its errors into a `Result`, and presenters hold the screen state. Every rule that decides what a user may click or read is a small class in `src/admin/domain/`, tested without React. Screens are composed from `ListView`, `DataTable`, `SidePanel` and `Dialog`.

**Tech Stack:** React, MobX, `@webiny/admin-ui`, `@webiny/app`, `@webiny/app-admin`, Vitest, `@testing-library/react` with jsdom.

**Spec:** [spec.md](../spec.md) sections 3, 4 (settings, items, delete, clone), 5 (findings), 6 (dialogs, steps, retry), 7 (undo), 8, 9 (in-app rows), 10, 12, and "Design status". Decisions: D49, D51, D54, D55, D57, D58, D61–D63, D65, D68–D74, D76–D82, D84, D92, D100–D113, D115–D119, D122, D123, D125, D126. Master plan: [plan.md](../plan.md). Names: [contracts.md](./contracts.md). Screens 2–8 of the design; 2–4 are lists and detail (4g and 4k a Draft with a failure report, 4h a running undo, 4i a failed undo, 4j a Released release with a failed step, 4l check errors and a failed attempt to schedule, 4m the report), 5 the dialogs (5a–5k), 6 empty states, 7a notifications, 8 permissions, 8b the global settings.

## Global Constraints

- All constraints of [phase 1](./phase-1-foundation.md) to [phase 3](./phase-3-releases.md) that apply to admin code, and the rules in contracts.md.
- Existing admin-ui and app-admin components only; no new design-system component.
- Without the license nothing renders: no menu, route, permission group or dialog. `src/admin/Extension.tsx` (phase 8) returns `null` when `useFeatureFlags().isEnabled("contentReleases")` is false; everything here mounts below that check.
- Lists read only link records and releases. The admin never loads content to show a release.
- Times are shown in the viewer's browser time zone and sent as ISO UTC.
- The undo window is never written as "6 hours" in a text.
- The server decides. Actions that the user has no right for or that the status does not offer are not shown. An offered action that is blocked at the moment is disabled, with the reason (D119). The admin shows the server's message when it is refused anyway.
- No GraphQL calls inside loops.
- Component tests start with `// @vitest-environment jsdom` and render inside `AdminUiProvider`, as `activity-log/__tests__/admin/presentation/components/ActivityPanel.test.tsx`. Tests of browser times set the zone with `vi.stubEnv("TZ", …)`.

## Review Focus

1. The manager selects items in "Add content", then searches for another one: the first selection must survive (task 7).
2. A run has just started and the final check is still running: the page must not show the results of an earlier run as the current ones (tasks 3 and 9).
3. A poll answers while the settings have unsaved changes: typed values must stay (task 6).
4. The release changes while a dialog is open, for example the scheduled run starts: the refusal is shown and the page reloads (task 8).
5. A step's package was removed: the step is still shown and can be removed (task 6).

## Order and dependencies

- Needs phases 1–5 (the GraphQL API) and the admin foundation of phase 8: `Extension.tsx`, `routes.ts`, `useContentReleasesPermissions.ts`, `ContentReleasesGateway.ts`. So tasks 1 and 2 of phase 8 come first.
- Task 11 (notifications) needs phase 7. Nothing else depends on it.
- Task 1 is API code and needs only phase 1. Tasks 2 to 9 follow each other. Task 10 needs task 6 (`UserPicker`, `ReleaseStepList`); task 12 needs only the foundation.
- `ContentReleasesGateway.ts` and `Extension.tsx` belong to phase 8 too, whose tasks 1 and 2 are the last ones there that change them. This phase only adds to both files: the four methods and two dialogs of phase 8 stay, and its tests of both files pass unchanged (contracts.md, "Admin").

## Not in this phase

Marking, withdrawing, the release bar, the Release column and the schedule dialog's "in a release" state (phase 8). Emails (phase 7). Redirect forms and blocked marking (spec section 2) are phase 8.

## Provisional texts

The texts of this phase come from the canvas. The ones below are not on it, because the canvas does not draw the case or its text would not be true there. The owner confirms them all at once, before the user guide is written (phase 10, task 7). They are in the classes of task 3 or in one component each.

- **Reasons of disabled actions:** "Another change to this release is in progress", "Save the settings first", "The check is running", "Add content first".
- **Failed attempt to schedule (4l):** every reason except "the check found N errors" and "the run time was too close", in both forms; "it has no run time". Refusals in the dialogs: "Fix the errors first." and "This release has no content. Add content first."
- **Lines under the status:** "Final check", "Retrying", "Undoing", "Reverting", "Adding items", "Cloning" and "Deleting", with their numbers; "Reverted <time>"; "Undo until <time>" on a Released release; the activity tags "Retrying…" and "Reverting…".
- **Item results:** "Unpublishing…", "Turning on…", "Turning off…", "Already unpublished" and the forms for redirects.
- **Lists and dialogs:** "Checking…", "A release needs at least one step.", "Clear", "Nobody", the "New release" dialog, "Release deleted", "Deleting the release…".
- **Lists (2, 3, 6):** "No content yet" and "No content" for a release without items; the texts for users who are not authorized or open a release that is gone.
- **Add to a release (2b, 4c):** "a release will publish it" and its other forms. The canvas adds "it's a draft", which is not true for an unpublished revision, or when the content was published since. Also the "New release" line for an entry or a redirect, and the messages after adding fails.
- **Skipped items (5j):** the headings, without the number of all items of the original, and the reasons `notEligible`, `busy` and `ownSchedule`; "Not all items could be added." and "The copy is not complete.", with the messages of the API.
- **Remove eligibility (5h):** the redirect without a revision.
- **Check (4a, 4d):** the singular forms; "3 items have warnings." after "Check passed …"; the final check alone, when the early check is over; the check texts of a Scheduled release whose run time has passed.
- **Settings (4a, 8b):** the question before a schedule is cancelled, the note under Notify, "Applies only when "Release Content" is in the steps.", "Nobody is notified.", "Deleted user", the info alert without "Release Content".
- **Schedule and Run now (5a, 5c):** "It runs straight away." on a Draft; an early check that is skipped; "Nobody is notified if it fails", one name, and more than three names; redirects that are all turned on, or all off; the singular forms; "<name> won't run." when the run time has passed.
- **Progress (4e, 4h):** the info alerts for a retry, a revert, adding, cloning and deleting, and the bar texts of the last three; "12 of 45 items" for an undo instead of "12 of 45 restored", because the number includes items that could not be restored; "(waiting until <time>)". The filters of a Running release are those of 4b, not "Done".
- **Result alerts:** "<step> did not run."; every text about a retry that reverted; "Reverted <time>, because <step> failed in the run."; "Every item that the run changed …" (4f says "Every item …", which is not true for a skipped item that somebody changed later); a failed undo that includes a step; a final check that failed or could not be completed; a run that could not be started; refused operations.
- **Undo, retry (5b, 5g, 5k):** "Items that the run did not change are left alone." (5b says that the failed and skipped items were not changed, but a failed item can have been); "The undo of these steps runs too …"; changed items without a user or time, or on another day, and "Available again after it was deleted."; the texts of a first step other than "Release Content"; "Dismissed", and the tooltip of "Dismiss".
- **Failure report (4m):** "No content to put back", "… so the run was reverted.", "and N more", and the report of a final check.
- **Notifications (7a):** "Scheduled for <time>" and "Can be retried until <time>". The canvas has "runs …" and "undo until …", but the row stays after the run, and undo is not always possible.
- **Permissions (8):** the text of "Mark content eligible" for redirects. The canvas speaks of the right to publish them, which does not exist.

## Contract changes needed

None open: [contracts.md](./contracts.md) contains the changes this phase asked for.

---

## Components used

| Use | Component |
| --- | --- |
| List screens, search, bottom bar | `ListView` and its parts, `app-admin/src/components/ListView/` |
| List state | `ListPresenter`, `SimpleDataSource`, `app-admin/src/presentation/listPresenter/` |
| Tables | `DataTable`, `admin-ui/src/DataTable/` |
| Filters | `Select`, `MultiSelect`, `DatePicker` (`type="date"`), in `admin-ui/src/<name>/` |
| Run time | `DatePicker` with `type="dateTimeLocal"` and `showTimezone`: it emits an ISO UTC time and names the browser's zone. `dateTimeTz` lets the user pick another zone |
| Users | `MultiAutoComplete`, `admin-ui/src/MultiAutoComplete/`, with `shouldFilter={false}` and `onValueSearch` |
| Status, results | `Tag`, `Tooltip`, `TimeAgo` |
| Alerts, progress | `Alert`, `ProgressBar`, `SteppedProgress` for the steps (4e), in `admin-ui/src/<Name>/` |
| Failure report | `Drawer`, `admin-ui/src/Drawer/` |
| Settings, history | `SidePanel` with `SidePanelBody`, `SidePanelFooter`, `admin-ui/src/SidePanel/`; `Accordion` for the runs |
| Steps | `List`, `List.Item` with a handle, and `SortablePresenter` (`app-admin/src/presentation/sortable/`); copy `workflows/src/admin/editor/presentation/editor/components/StepCard.tsx` for the handle, drop line and move buttons. The card there is an `Accordion.Item`; here the buttons are `List.Item.Action` |
| Item filter, role access | `SegmentedControl`, `admin-ui/src/SegmentedControl/` |
| Dialogs | `Dialog`, `admin-ui/src/Dialog/`, opened from presenter state as in `app-website-builder/src/presentation/redirects/RedirectList/components/EditRedirectDialog.tsx` |
| "Add content", full screen | `OverlayLayout`, `app-admin/src/components/OverlayLayout/` |
| Empty states | `EmptyState`, `admin-ui/src/EmptyState/` |
| Toasts | `Notifications` (`success`, `error`, with `link`), `app-admin/src/features/notifications/` |
| Dates | `DateFormatter`, `app-admin/src/features/dateFormatter/`; it formats in the browser's zone |
| Links to content | `DropdownMenu.Item` with a click handler that calls `RouterGateway.pushState(contentPath)`, as `SimpleLink` does (`app/src/presentation/router/components/SimpleLink.tsx`) |

---

### Task 1: Users for the "Notify" field (API)

**Files** (all tasks work in `packages/content-releases` unless noted):
- Create `src/api/features/releases/ListReleaseUsers/` (`abstractions.ts`, `ListReleaseUsersUseCase.ts`, `feature.ts`, `index.ts`)
- Modify `src/api/graphql/ContentReleasesSchema.ts`, `src/api/Extension.ts`
- Test: `__tests__/api/releases/listReleaseUsers.test.ts`, `__tests__/api/graphql/listUsers.test.ts`

Copy `workflows/src/api/features/config/ListWorkflowUsers/ListWorkflowUsersUseCase.ts` without the team parts and `missingIds`: it reads users inside `withoutAuthorization` after its own rights check and returns names only.

**Interfaces:** Produces: `ListReleaseUsersUseCase`, `contentReleases.listUsers`.

- [ ] **Step 1: Write the failing tests**
  - "View releases is enough, and `adminUsers.user` is not needed"; "without View or Manage it is refused": `ContentReleases/Release/NotAuthorized`
  - "searches name and email without regard to case": user `Ana Kos <ana@x.com>` is found by `"KOS"` and `"ana@"`
  - "returns only id and display name": the keys of a result are `["id", "displayName"]`
  - "ids returns those users in any number up to 100 and leaves out deleted ones"; "101 ids are refused": `ContentReleases/Release/ValidationError`
  - "limit defaults to 50 and is capped at 100"; "the 100 recipients a release can have fit into one call"
- [ ] **Step 2: Run** `yarn test packages/content-releases/__tests__/api/releases/listReleaseUsers.test.ts`, then the second file. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run both again.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): list users for release notifications`

### Task 2: Admin data layer

**Files:**
- Modify `src/admin/features/api/ContentReleasesGateway.ts` and its `abstractions.ts`: add one method per operation below; the four of phase 8 stay as they are
- Create `src/admin/types.ts`: `ReleaseDto`, `ReleaseItemDto`, `ReleaseRunDto`, `ReleaseUndoDto`, `ReleaseFailureReportDto`, `ReleaseChangePreviewDto` and `ReleaseSettingsDto`, field by field as the GraphQL types of contracts.md, statuses typed with `shared/constants.ts`. So `ReleaseChangePreviewDto` has `changed` with `item`, `change`, `liveRevisionNumber`, `changedBy` and `changedOn`, `ReleaseFailureReportDto` has `items` and `itemCount`, and `ReleaseSettingsDto` has `steps` with label and `available`
- Create one use case folder per operation in `src/admin/features/` and register them in `src/admin/features/feature.ts`
- Test: `__tests__/admin/features/releaseUseCases.test.ts`

Copy the structure of `packages/notifications/src/admin/features/`: a gateway with one method per operation that throws `GatewayError` (`unwrapGraphQLResponse`), and use cases that return `Result` with `DomainError.from(error)`. GraphQL fragments for release and item live once in the gateway file.

**Interfaces:** Produces, each `<Name>UseCase` with `execute`:

| Use cases | Arguments |
| --- | --- |
| `ListReleases`, `ListReleaseItems`, `ListEligibleContent` | the `…Params` of contracts.md |
| `GetRelease`, `CloneRelease`, `CheckRelease`, `ScheduleRelease`, `CancelSchedule`, `RunRelease`, `UndoRelease`, `RetryUndo`, `GetUndoPreview`, `GetRetryPreview`, `DeleteRelease` | `(id)` |
| `CreateRelease` | `({ name })`; the server fills in the defaults |
| `UpdateRelease` | `(id, Partial<ReleaseSettingsInput>)` |
| `AddItems`, `RemoveItem` | `(releaseId, linkIds)`, `(releaseId, linkId)` |
| `RetryRelease` | `(id, from: "failure" \| "start")` |
| `DismissFailureReport` | `(id, createdOn)` |
| `DismissUndoFailures` | `(id, { linkIds, stepIds })` |
| `RemoveEligibility` | `(linkId)` |
| `GetEligibleContentFilters`, `GetAvailableSteps`, `GetReleaseSettings` | none |
| `UpdateReleaseSettings` | `(Partial<ReleaseSettingsDto>)`, but `steps` as a list of ids |
| `ListReleaseUsers` | `({ search } \| { ids })` |

- [ ] **Step 1: Write the failing tests** (fake `MainGraphQLClient`, as `notifications/__tests__/admin/notificationsUseCases.test.ts`)
  - Table test: every use case sends its operation with the expected variables and returns `data`
  - "a failed response keeps the API's code, message and data": `ContentReleases/Release/NotReady` with `data.reason` `"runTimeTooClose"`
  - "a request without an answer is a failed Result, not an exception"
  - "list results carry the cursor, `hasMoreItems` and `totalCount`"; "items carry the counts"
- [ ] **Step 2: Run** `yarn test packages/content-releases/__tests__/admin/features/releaseUseCases.test.ts`. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run it, the `ContentReleasesGateway.test.ts` of phase 8, and `yarn check -p @webiny/content-releases`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the admin data layer`

### Task 3: Rules and texts

**Files:**
- Create in `src/admin/domain/`: `ReleaseActions.ts`, `CurrentRun.ts`, `ReleaseStatusLine.ts`, `ReleaseStatusTag.ts`, `ReleaseActivityTag.ts`, `ItemActionLabel.ts`, `ItemResult.ts`, `ItemCounts.ts`, `RunProgress.ts`, `RetryStart.ts`, `ReleaseErrorText.ts`, `SkippedReasonText.ts`, `SchedulingFailureText.ts`
- Test: `__tests__/admin/domain/<Class>.test.ts`

**Interfaces** (Produces; no exported functions):

```ts
type ReleaseActionId = "check" | "schedule" | "run" | "cancelSchedule" | "addContent" | "delete" | "clone" | "retry" | "undo" | "retryUndo";
interface ReleaseActionState { id: ReleaseActionId; disabledReason: string | null }
class ReleaseActions {
    static of(p: { release: ReleaseDto; canManage: boolean; hasUnsavedSettings: boolean; now: Date }): ReleaseActions;
    list(): ReleaseActionState[];                    // only the visible ones, in the order of the type above
    get(id: ReleaseActionId): ReleaseActionState | null;
}
class CurrentRun {                                   // which entries of `runs` belong to what the page shows
    static of(release: ReleaseDto): CurrentRun;
    readonly run: ReleaseRunDto | null;              // null while the final check runs
    readonly isFinalCheck: boolean;
    contains(runId: string): boolean;                // the last run and its retries
    readonly failedItems: number;                    // from the latest entry in which "releaseContent" ran
    readonly stoppedStep: ReleaseRunStepDto | null;  // this and the next two: from the latest result of each step
    readonly failedSteps: ReleaseRunStepDto[];       // failed with "continue"
    readonly stepsNotRun: ReleaseRunStepDto[];       // never ran, in the run or a retry
}
class ItemResult {
    static of(p: { item: ReleaseItemDto; release: ReleaseDto }): ItemResult;
    readonly label: string; readonly tone: "neutral" | "success" | "warning" | "danger"; readonly detail: string | null;
}
class ItemCounts { static of(byActionAndType: Record<string, number>): ItemCounts; lines(): { title: string; detail: string | null }[]; readonly total: number }
class RunProgress {                                  // null when there is nothing to show, see task 9
    static of(release: ReleaseDto): RunProgress | null;
    readonly alert: string | null;                   // the info alert; null without an active operation
    readonly bar: { text: string; done: number; total: number } | null;   // null without an active operation, during the final check, and when `total` is 0
    steps(): { id: string; label: string; state: "idle" | "inProgress" | "completed"; errored: boolean }[];   // `label` is complete, for example "Clear cache (failed)"
}
class RetryStart { static of(release: ReleaseDto): RetryStart; readonly stepLabel: string | null; readonly failedItems: number; readonly isFirstStep: boolean }   // failedItems: of that step, 0 when it stopped
```

The other classes have `static of(…)` and `text`, or `variant`, `icon` and `text` for the two tags.

**`ReleaseActivityTag`** (D115) is the second tag next to the status, `neutral-dark` with `schedule.svg`; `of` returns null when there is none.

| Active operation | Tag |
| --- | --- |
| `run` or `retry` whose content is being put back: the `undo` of the current run, or for a retry that of the release, has no `finishedOn` | "Reverting…" |
| `retry` otherwise | "Retrying…" |
| `undo`, `retryUndo` | "Undoing…" |
| any other | none |

The release list requests `finishedOn` of these two `undo` fields as well, and `outcome` of the runs for the status line.

**`ReleaseActions`** (spec sections 5 and 8). Nothing but reading is offered without "Manage releases".

| Action | Shown when |
| --- | --- |
| check, run, addContent | draft, scheduled |
| schedule, delete | draft |
| cancelSchedule | scheduled |
| retry | `canRetry`, and the same deadline as undo |
| undo | `canUndo`, and `undoDeadline` is null or later than `now` |
| retryUndo | `canRetryUndo` |
| clone | released, partiallyReleased, reverted |

The first matching reason disables an action:

| Reason text | Actions |
| --- | --- |
| "Another change to this release is in progress" (`activeOperation`) | all |
| "Save the settings first" | schedule, run |
| "The check is running" (`check.inProgress`) | schedule, run, check |
| "Add content first" (0 items and "Release Content" in the steps) | schedule, run |
| "Fix the N errors first" (`check.status` `"failed"`; unavailable steps count as errors; "Fix the error first" for one) | schedule, run |
| "Set a run time first" / "The run time is in the past. Set a new one to schedule." | schedule |

`"notChecked"` alone disables nothing: "Schedule" and "Run now" start a check themselves.

**`CurrentRun`**: a run's id is its operation id, and the run is added to `runs` only after the final check passed. So while a `run` operation is active and no entry has its id, the final check is running and older entries are history. Otherwise the current run is the last entry of kind `run`, with the retries whose `retryOf` leads to it.

**`RetryStart`** finds the first step whose latest result, across the run and its retries, stopped or has failed items (contracts.md, "Retry"). A step that failed with "continue" is never it.

**Labels.** Redirects are turned on and off; everything else is published and unpublished.

| Item state | Label |
| --- | --- |
| no action ("Release Content" not in the steps) | "-" |
| Running, no `run` of the current run | "Waiting" |
| an undo, retry undo or automatic revert runs, no `undoOutcome` yet | "Waiting" |
| `run.outcome` null | "Publishing…", "Unpublishing…", "Turning on…", "Turning off…" |
| succeeded | "Published", "Unpublished", "Turned on", "Turned off"; the warning as detail, else the time of `finishedOn` (4b) |
| skipped | "Skipped", detail "Already published" and so on |
| failed | "Failed", with the error message |
| `undoOutcome` restored | "Restored" |
| `undoOutcome` unchanged | "Not changed"; the detail "Skipped in the run, so nothing to undo" or "Failed in the run, so nothing to undo" when `runOutcome` is that (4h) |
| `undoOutcome` failed | "Undo failed" with the error, or "Dismissed" |

`undoOutcome` counts only when the release has an `undo`, or while the current run has an unfinished one (`run.undo` without `finishedOn`): during an automatic revert, items that were already put back read "Restored".

The rows about undo come before all others except the first: while an undo, retry undo or automatic revert runs, only they apply, and afterwards they apply to every item whose `undoOutcome` counts. So an item that a reverting run never reached reads "Waiting" and then "Not changed", without a detail.

**`ReleaseStatusLine`** (under the status, in the list and on the detail page): Running "31 of 46 done", or "Final check"; other operations "Retrying", "Undoing" (also for a retry undo), "Reverting", "Adding items", "Cloning", "Deleting", each as in "Undoing · 12 of 45"; Partially released "3 failed · undo until <time>", or without failed items "Stopped at <step> · undo until <time>"; Released "Undo until <time>", with failed steps "1 step failed · undo until <time>"; Reverted "Undone <time>", or "Reverted <time>" when the last entry of `runs` has the outcome `reverted` or `revertFailed`, because nobody clicked "Undo" then; with unresolved failures "Undo: 2 failed", which counts items and steps. The undo part is left out when there is no deadline, it has passed, or there is no undo.

An active operation always decides the line, before the status and every report. While the activity tag reads "Reverting…", the line is "Reverting", also on a Running release, without "Release Content", and while only steps are undone. With a `total` of 0 the numbers are left out; a run without "Release Content" that is not being reverted then has no line, except "Final check".

Draft: with an `operationReport` of the type `schedule` that has `scheduling`, "Not scheduled: <short reason>", or only "Not scheduled" once a later check has completed. This wins over a `failureReport`, because it is always newer. Without it, a `failureReport` gives "Last run failed". The list requests `operationReport { type createdOn scheduling { reason errors } }` for this.

**`SchedulingFailureText`** (4l) has both forms of a failed attempt to schedule: the alert "This release wasn't scheduled: <reason>." and the short one for the list.

| `scheduling.reason` | Reason in the alert | Short reason |
| --- | --- | --- |
| `checkFailed` | "the check found 2 errors today at 10:42" (`errors`, and `createdOn` of the report) | "2 errors" |
| `runTimeTooClose` | "the run time was too close" | "run time too close" |
| `changed` | "it changed while it was checked" | "changed during the check" |
| `checkNotCompleted` | "the check could not be completed" | "check not completed" |
| `empty` | "it had no content" | "no content" |
| `schedulerFailed` | "the scheduler returned an error" | "scheduler error" |
| any other | "it could not be scheduled" | none: only "Not scheduled" |

The number is the one of the failed attempt, unavailable steps included. The alert names the time and keeps it. In the list the short reason is left out once a later check has completed (`check.checkedOn` is later than `createdOn` of the report), because it would stand next to the newer result. A "Schedule" that is refused at once stores nothing: `ReleaseErrorText` uses the alert form for `runTimeTooClose` and `empty` in the dialog, with "it has no run time" when `runAt` of the release read after the refusal is null, and the list does not change.

- [ ] **Step 1: Write the failing tests**
  - `ReleaseActions`
    - Table test over the six statuses with `canManage: true`: draft `check, schedule, run, addContent, delete`; scheduled `check, run, cancelSchedule, addContent`; running `[]`; released `clone, undo`; partiallyReleased `clone, retry, undo`; reverted `clone`, plus `retryUndo` with `canRetryUndo`
    - "without Manage releases the list is empty for every status"
    - one test per reason row; "a failed check disables Schedule and Run now, warnings do not"; "a release that was never checked can be scheduled"
    - "without Release Content an empty release can run"
    - "undo and retry disappear at the deadline": deadline equal to `now` → null; deadline null → shown
  - `CurrentRun`
    - "is null and isFinalCheck while the started run has no entry": `runs` holds a finished run `r1`, `activeOperation` `{ id: "r2", type: "run" }`
    - "contains the run and its retries, not the run before"
    - "failedItems comes from the last entry in which Release Content ran": run 3 failed, retry 1 failed, a second retry with `releaseContent` `notRun` → 1
    - "a step that failed in the run and succeeded in a retry is neither stopped nor failed"; "a step that never ran is in stepsNotRun, one that only the retry left out is not"
  - `ItemResult`: one test per row of the table; "a restored item reads Restored during an automatic revert, and one that the run never reached Waiting, then Not changed"; "an item without an action reads - during an undo too"; "an item with a result of an earlier run is waiting"; "a redirect is turned on"
    - "during an undo an item without a result is waiting, a failed one reads Undo failed"
  - `ReleaseActivityTag`: one test per row; "an automatic revert during a run and during a retry reads Reverting…"; "a run, an add and a finished undo have none"
  - `ReleaseStatusLine`: one test per text; "a Draft with a failed attempt to schedule reads Not scheduled: 2 errors, also when it has a failure report, and only Not scheduled after a later check has completed", passed or failed; "a check that is still running keeps the reason"; "… and Not scheduled: run time too close"; "1 step failed" on Released; "a retry that reverted by itself reads Reverted, not Undone, also after a retry undo"; "a deadline in the past is not shown"; "Stopped at Build frontend" without a failed count; "a failed undo of only a step reads Undo: 1 failed"; "a Scheduled release with a failure report does not show it"; "names no fixed number of hours"; "an active operation decides the line": a Draft with a failure report that is adding items reads Adding items, a retry Retrying, a retry undo Undoing, a run that puts content back Reverting; "with a `total` of 0 there are no numbers", no line for a run without Release Content, and Reverting when a step reverts it
  - `ItemCounts`: `{ "publish:cmsEntry": 12, "unpublish:wbPage": 1, "publish:wbRedirect": 2 }` → "Publish 12 items" with "12 entries", "Unpublish 1 item" with "1 page", "Turn 2 redirects on" without a detail, in this order, `total` 15; 46 entries and 30 pages to publish → "Publish 76 items" with "46 entries · 30 pages"; redirects both ways → "Turn 8 redirects on or off" with "4 on · 4 off"; `{ "cmsEntry": 5 }` → "5 items" with "5 entries"
  - `RunProgress`
    - Without an active operation: "null for a Draft, a Scheduled release, a Released one without a failed step, and a Reverted one without an unresolved failure or without step undos"; "a Partially released release and a Released one with a failed step have each step's latest result across the run and its retries, without alert and bar"; "a Reverted one with `undo.unresolved` above 0 has the step undos"
    - "the current step is inProgress, a step with waitingUntil adds the time to its label, later ones are idle"; "during a retry a step with `notRun` shows its latest result"; "during the final check Final check… is the first, current entry, and there is no bar"; "with a `total` of 0 there are the alert and the steps, but no bar": a run without Release Content, and a retry that starts after it; "the bar of an automatic revert has the numbers of the revert and no Release Content in its text"
    - "Release Content with failed items is inProgress and not errored while it runs, and idle and errored once it has finished", with "(3 failed)" in the label only then; "a step that failed, whatever its decision, and a failed step undo are idle and errored, with (failed)"
    - "an undo and an automatic revert list the step undos with their state" (`run.undo` unfinished, or for a retry the `undo` of the release); one alert per operation; "an automatic revert has its own alert, not that of the run"; "adding, cloning and deleting have a bar and no steps"
    - "each entry has the step id, and Final check… its fixed one, the same after every poll"
  - `RetryStart`: "is the first step that stopped or has failed items"; "the latest result of each step decides": retry 1 fixed step 1 and stopped at step 2 → step 2, `isFirstStep` false; "a step that failed with continue is not it"; "isFirstStep is true for the first step, whichever step that is, and for the only one"
  - `SchedulingFailureText`: both texts of every row; "1 error" in the singular; "names the time in the browser's zone"; an unknown reason
  - `ReleaseErrorText`: `ContentReleases/Release/NotReady` with `"checkNotPassed"`, `"empty"`, `"runTimeTooClose"` → "Fix the errors first."; for "Schedule" the other two as in `SchedulingFailureText`, for "Run now" `empty` is "This release has no content. Add content first."; "a cleared run time reads it has no run time"; any other code → the API's message
- [ ] **Step 2: Run them** one file at a time: `yarn test packages/content-releases/__tests__/admin/domain/<Class>.test.ts`. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the admin rules for releases`

### Task 4: Menu, routes and the eligible content list

**Files:**
- Create `src/admin/presentation/ReleasesRoutes.tsx`, `src/admin/presentation/HasReleasePermission.tsx`; modify `src/admin/Extension.tsx`: add the features and `ReleasesRoutes` next to the dialogs of phase 8
- Create `src/admin/presentation/eligibleContent/`: `abstractions.ts`, `EligibleContentDataSource.ts`, `EligibleContentPresenter.ts`, `feature.ts`, `components/EligibleContentView.tsx`, `EligibleContentTable.tsx`, `EligibleContentFilters.tsx`, `RemoveEligibilityDialog.tsx`
- Test: `__tests__/admin/presentation/ReleasesRoutes.test.tsx`, `EligibleContentPresenter.test.ts`, `components/EligibleContentView.test.tsx`

**Interfaces:**
- Produces: `EligibleContentPresenter` (`vm.list`, `vm.filterOptions`, `vm.showModelFilter`, `actions`, `removeEligibility(item)`), and `EligibleContentTable` with `rowMenu?`, `showAction?`, `selection?`. Task 7 reuses both.

Decisions:
- Menu `contentReleases` ("Releases", icon `rocket_launch.svg`), `after="wb"`, `pinnable`; children "Releases", "Eligible content" and "Settings". With no `wb` menu, react-properties appends it, which is fine. Parent and first two entries need View or Manage; Settings needs Manage.
- `Router.resolve` takes the first match (`app/src/features/router/Router.ts`), so `Eligible` and `Settings` are registered before `Detail` (`/content-releases/:id`).
- With the license, all four routes are registered for everyone. Without its right a screen shows `NotAuthorizedError` (`app-admin/src/components/NotAuthorizedError/`) and sends no request: `Settings` needs Manage, the other three View or Manage. `HasReleasePermission` does this. Notifications and emails link to `Detail`, and their recipients need no "View releases". A route that is missing for a user would not help either: `/content-releases/settings` would then match `Detail` and say that the release no longer exists. Menu entries stay hidden without the right.
- Every screen sits in `AdminLayout` with breadcrumbs "Releases" and its own name. Presenters are registered in a child container per screen, as `background-tasks/src/admin/presentation/TaskExecutions/components/TaskExecutionsView.tsx` does.
- The filter inputs are controlled by `vm.list.filters`, and are placed in the `filters` slot of `ListView`. `ListView.Filters` is not used: its form keeps its own values, so "Clear filters" would leave them on screen.
- Type is a multi-select (`types`, D112); nothing chosen means all types. When types are chosen and "Entry" is not among them, the model filter is cleared and hidden.
- "Marked from" is sent as the start of that day and "Marked to" as its end, both in the browser's zone, converted to UTC.
- Sortable: Content (`title`) and Marked (`markedOn`, default newest first). Page size 50; more on scroll.
- Row menu: "Open content" for everyone. "Add to release…" (task 7) and "Remove eligibility", last and destructive, need Manage. For redirects the Revision column is "-".
- Remove eligibility asks: title "Remove eligibility?", text "<title>, revision #4, leaves the eligible list and won't be offered for releases. <marking user>, who marked it, gets a notification." (redirects without the revision), buttons "Cancel" and "Remove eligibility".
- Under the title: "Revisions content users marked as ready. Add them to a release to publish or unpublish them."
- Empty: "No eligible content", "Content users mark revisions as eligible in Headless CMS and Website Builder. They show up here." With search or filters: "Nothing matches", "Try another title or fewer filters." and a "Clear filters" button that clears both.

- [ ] **Step 1: Write the failing tests**
  - Routes (render with the real `AdminConfig`, as `workflows/src/admin/presentation/permissions/SecurityPermissions.test.tsx`)
    - "without the license there is no menu, route or permission group"
    - "Releases comes right after Website Builder"; "it is there without the Website Builder menu"
    - "View releases shows two entries, Manage releases three, Mark content eligible alone none"
    - "a user without View releases who opens the link of a notification sees that they are not authorized, and no release is requested"
    - "each of the four routes shows that the user is not authorized without its right": `Settings` with only View releases, all four with only Mark content eligible; nothing is requested
    - "/content-releases/eligible and /content-releases/settings do not open the detail screen"
  - Presenter
    - "sends search, filters, sort and cursor to the server": `where` `{ search: "summer", types: ["cmsEntry", "wbPage"], modelIds: ["article"], action: "publish", publishingUserIds: ["u1"] }`, `sort` `"title_ASC"`
    - "a day range covers both days in the browser's zone": with `TZ=Europe/Zagreb`, from and to 2027-01-10 → `"2027-01-09T23:00:00.000Z"` and `"2027-01-10T22:59:59.999Z"`
    - "choosing only Page and Redirect drops the model filter; Entry and Page keeps it"
    - "removing eligibility reloads the list"; "the question names the revision and the marking user, and for a redirect no revision"; "a refused removal shows the server's message and keeps the row"
    - "failing filter options leave the list usable"
  - View: "shows a redirect with - as revision"; both empty states; "Clear filters empties search and inputs"; "Open content opens the item's content path"; "a user with View sees only Open content"
- [ ] **Step 2: Run them** by file. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them**, and `__tests__/admin/Extension.test.tsx` of phase 8. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the Releases menu and the eligible content list`

### Task 5: Release list

**Files:**
- Create `src/admin/presentation/releaseList/`: `abstractions.ts`, `ReleaseListDataSource.ts`, `ReleaseListPresenter.ts`, `feature.ts`, `components/ReleaseListView.tsx`, `ReleaseTable.tsx`, `ReleaseRowMenu.tsx`, `NewReleaseDialog.tsx`
- Test: `__tests__/admin/presentation/ReleaseListPresenter.test.ts`, `components/ReleaseListView.test.tsx`

**Interfaces:**
- Consumes: `ReleaseActions`, `ReleaseStatusLine`, `ReleaseStatusTag` (task 3).
- Produces: `ReleaseListPresenter`; `NewReleaseDialog` with `onCreate(name): Promise<Result<ReleaseDto, …>>`, reused in task 7.

Decisions:
- Columns: Name (link, creator below), Status (tag, activity tag and status line), Run time, Items ("15 items", and below it "12 publish · 3 unpublish", from `publishCount` and `unpublishCount` of the same list request; a count of 0 is left out; only "15 items" when they are null, without "Release Content"; "-" when empty), Check (result with time, or the number of errors, unavailable steps included; "Not checked" with nothing under it; "-" for finished releases). Sortable: Name and Run time; default order is newest first (`createdOn_DESC`).
- Status filter: a `MultiSelect` of all six statuses; nothing chosen means all.
- Tags: Draft `neutral-light`; Scheduled `accent-light` with `event.svg`; Running `neutral-dark` with `schedule.svg`; Released `success-light` with `check_circle.svg`; Partially released `warning-light` with `warning.svg`; Reverted `neutral-base-outline`.
- The row menu shows "Open" and the actions of `ReleaseActions` except `addContent`. "Schedule", "Run now", "Undo", "Retry" and the others open the dialogs of tasks 8 and 9; until then the menu has only "Open" and "Check release". The dialogs take a release id, so list and detail use the same ones.
- "New release" asks for the name only (title "New release", field "Name", buttons "Cancel" and "Create release"), creates the release with the server's defaults and opens it. Steps and settings are edited there.
- Empty (6): "No releases yet", "Group eligible content into a release to publish and unpublish it together." and, with "Manage releases", "New release". With search or a filter: "Nothing matches", as in task 4.
- While a visible row has an active operation or a running check, the list reloads every 10 seconds, only while no further page was loaded. It uses one list request, not one per row.

- [ ] **Step 1: Write the failing tests**
  - "choosing Draft and Partially released sends both": `statuses` `["draft", "partiallyReleased"]`; "nothing chosen sends no statuses"
  - "reloads every 10 seconds while a row is Running, and stops when it is done" (fake timers); "does not reload after a second page was loaded"; "stops when the screen closes"
  - "creates a release with only the name and opens it": variables `{ data: { name: "Spring" } }`, then the detail route with the new id
  - "an empty name cannot be submitted": "Create release" is disabled; "a refused creation keeps the dialog open with the message"
  - View: "shows the status line and the tag of all six statuses"; "a running undo shows Released and Undoing…"; "a Draft after a failed run shows Last run failed, after a failed attempt to schedule Not scheduled: 2 errors"; "a Released release with a failed step shows 1 step failed"; "a check that is not checked shows nothing under it"; "Items shows the number and below it both counts, one of them, or nothing without Release Content"; "a View user has no New release button and only Open in the menu"; "No releases yet with the sentence below it, and with a New release button only for Manage releases"; "Nothing matches with Clear filters"
  - "a disabled action shows its reason"
- [ ] **Step 2: Run them** by file. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the release list`

### Task 6: Release detail with settings and steps

**Files:**
- Create `src/admin/presentation/releaseDetail/`: `abstractions.ts`, `ReleaseDetailPresenter.ts`, `ReleaseItemsDataSource.ts`, `feature.ts`, `components/ReleaseDetailView.tsx`, `ReleaseHeaderActions.tsx`, `ReleaseItemsTable.tsx`, `ReleaseItemFilter.tsx`, `ReleaseCheckAlert.tsx`
- Create `src/admin/presentation/releaseSettings/`: `abstractions.ts`, `ReleaseSettingsPresenter.ts`, `feature.ts`, `components/ReleaseSettingsPanel.tsx`, `ReleaseSettingsReadOnly.tsx`, `ReleaseStepList.tsx`, `UserPicker.tsx`
- Create `src/admin/domain/ReleaseSettingsDraft.ts`
- Test: `__tests__/admin/domain/ReleaseSettingsDraft.test.ts`, `__tests__/admin/presentation/ReleaseDetailPresenter.test.ts`, `ReleaseSettingsPresenter.test.ts`, `components/ReleaseDetailView.test.tsx`, `components/ReleaseStepList.test.tsx`

**Interfaces** (Produces):

```ts
class ReleaseSettingsDraft {
    static from(release: ReleaseDto): ReleaseSettingsDraft;
    with(change: Partial<ReleaseSettingsInput>): ReleaseSettingsDraft;
    addStep(id: string): ReleaseSettingsDraft; removeStep(id: string): ReleaseSettingsDraft; moveStep(from: number, to: number): ReleaseSettingsDraft;
    readonly isDirty: boolean; readonly errors: { name?: string; steps?: string };
    changes(): Partial<ReleaseSettingsInput>;        // only what differs
    cancelsSchedule(status: ReleaseStatus): boolean; // the release is scheduled now, and run time, early check or steps differ
}
interface IReleaseDetailPresenter {
    vm: { release: ReleaseDto | null; loading: boolean; notFound: boolean; error: string | null; items: ListPresenter.ViewModel<ReleaseItemDto>; counts: ReleaseItemCountsDto; actions: ReleaseActionState[] };
    init(id: string): void; dispose(): void;
    apply(release: ReleaseDto): void;                // the release returned by a mutation
    refresh(): Promise<void>;
}
```

**Polling.** `getRelease` is asked again while `activeOperation` is set, `check.inProgress` is true or the status is `running`: every 3 seconds, and every 15 seconds while `waitingUntil` is more than 30 seconds away or after a failed request. A failed poll keeps the last data on screen. Each request has a ticket; an answer older than the last mutation is dropped. When the last operation ends, release and items are read once more.

An open Scheduled page would miss the start of its run, since nothing is polled. A timer therefore refreshes it at `runAt`, and then every 15 seconds while it is still Scheduled. The timer is set only when `runAt` is less than a day away, because `setTimeout` cannot wait longer than 24.8 days.

Items and their counts reload when the operation or its step changes, when `check.inProgress` ends (a check is not an operation), and after every change of a single item (`AddItems`, `RemoveItem`), which has no operation either. The reload after the end of an operation, after a check and after a change is repeated once after 3 seconds, because OpenSearch can miss a fresh record (plan.md). The repeat also replaces rows by id without the loading state. It is skipped when a second page is loaded. A newer reload, a filter change or dispose cancels it, so at most one is pending. While Running they also refresh every 15 seconds, only when no second page is loaded (page size 100): the data source replaces rows by id and does not show the loading state. The interval is long because on DynamoDB each item list loads the whole link model (plan.md, risk 1).

`NotFound` shows "This release no longer exists" with a link to the list; after a delete it goes to the list without that text.

`Check release` needs no dialog: it calls `CheckRelease` and applies the answer, from the header and from the row menu of task 5.

**Page.** `ListView` without a sidebar, next to a `SidePanel`. The name is the header title with the status tag, the `ReleaseActivityTag` while there is one, "N failed" after a failed undo or automatic revert (N is `undo.unresolved`, items and steps), and "N steps failed" ("1 step failed") on a Released release with steps that failed with "continue" (4j). Alerts, progress and the item filter use the `filters` slot. The item filter is a `SegmentedControl` with counts from the API:

| Status | Filters |
| --- | --- |
| draft, scheduled | All, Errors, Warnings (`checkSeverity`) |
| running, released, partiallyReleased | All, Failed, Skipped, Changed (`runOutcome` `"succeeded"`) |
| reverted, and any status while an undo or automatic revert runs | All, Restored, Not changed, Undo failed (`undoOutcome`) |

There is no filter for "Waiting": the API cannot filter items without an outcome.

The header has the search field "Search items…". It sends `where.search`, combined with the item filter. Empty tables:

| State | Text |
| --- | --- |
| a search or a filter has no result | "Nothing matches", "Try another title or fewer filters." and "Clear filters", which clears both |
| no items, Draft or Scheduled | "No content yet"; with "Manage releases" also "Add eligible content to this release." and the button "Add content" |
| no items, any other status | "No content" |

Item columns: Content (title, model or path, type), Revision ("-" for redirects), Action, Publishes as ("Published as" on a finished release), then Check on draft and scheduled, else Result, and the row menu (none while Running). Check has a tag by the worst severity, so that it is not shown by color alone: "Ready" (`success-light`), "Error" (`destructive-light`), "Warning" (`warning-light`) or, for `info`, "Revision replaced" (`neutral-light`). Below it are the messages of the findings, for `editedAfterMarking` "Edited after it was marked. Withdraw it and mark it eligible again." (contracts.md, "`ReleaseTargetHandler`"), "Not checked" for null. When the release says `notChecked`, the last findings stay visible, tag and messages in grey.

**Check alerts** on Draft and Scheduled:

| State | Alert |
| --- | --- |
| Failed, Draft, items with errors | danger: "3 items have errors, so this release can't be scheduled or run. Fix them in the content, or remove them from the release." ("1 item has an error, … Fix it in the content, or remove it from the release.") The number is `check.errors`, which counts items only. The last sentence only with "Manage releases" |
| Failed, Scheduled | danger: "Check failed at 09:30: 2 errors. The release runs at 10:00 only if they're fixed by then. If a fix returns the release to Draft, schedule it again." ("1 error … only if it's fixed by then …") The number includes the unavailable steps. It does not say "early check": the failed check can also be a manual one. The last sentence only with "Manage releases" |
| Each unavailable step | a danger alert of its own: "A step is no longer available: <step>. Remove it from Steps." The last sentence only with "Manage releases" |
| Not checked, Scheduled | info: "Something changed after the last check. It runs again before the release." with "Check now", only with "Manage releases"; it does the same as "Check release" |
| Passed | success: "Check passed today at 09:41." On a Scheduled release also "The early check runs Sat, 9 Jan at 09:30 and the final check at 10:00.", or only "The final check runs Sat, 9 Jan at 10:00." when the time of the early check has passed. With warnings "3 items have warnings." at the end ("1 item has a warning.") |
| In progress | "Checking…" |

When the run time of a Scheduled release has passed, these texts name no time: "Check failed at 09:30: 2 errors. The release runs only if they're fixed before it starts." ("1 error … if it's fixed …") and "The final check runs when the release starts."

Both "failed" alerts have "Show errors", which sets the filter, when an item has an error. An unavailable step belongs to no item, so it is not in the item filter. On a Draft whose only errors are such steps, their own alerts are the only ones. The reason of a disabled action (task 3) and the release list count both.

**Settings.** One form with one "Save" button, shown while there are changes. Saving each keystroke would cancel a schedule and start a check every time.

- Name; Run time (optional, "(optional) Empty = run manually", names the browser's zone, with a "Clear" button next to it that sets `runAt: null`: the picker itself has no way to empty it, `DateTimePicker.tsx`); Early check: "15 minutes", "30 minutes", "1 hour", "4 hours" before; Notify (users only, at most `MAX_RECIPIENTS`, without a placeholder, because an empty list on an existing release notifies nobody: "Nobody is notified." stands under the empty field; with the note "People without View releases are notified, but cannot open the release."); If items fail: "Keep what succeeded" and "Revert everything", disabled with the note "Applies only when "Release Content" is in the steps." when it is not; Steps.
- Saving asks first when `cancelsSchedule(status)` is true for the **current** status of the detail presenter, not for the one the draft started from: a release can become Scheduled while its settings are being edited. The question: "Save and cancel the schedule? The release goes back to Draft. The run time is kept."
- On a Scheduled release an info alert in the panel says "Changing items, run time, early check or steps returns this release to Draft." (4d), only with "Manage releases".
- Under "Steps": "Run in this order. At least one; each once." Under "If items fail": "Release Content only. Other steps decide for themselves."
- The draft takes the server's values on load and after a save; while it is dirty, polls do not touch it.
- Steps: handle, label, description, "Move up", "Move down", "Remove"; "Add step" lists `getAvailableSteps` without the ones in use. The last step cannot be removed: "A release needs at least one step." A step with `available: false` shows its id when it has no label and the tag "Not available", inside the `title` of its `List.Item`, which has no slot for tags; it can be moved and removed. `ReleaseStepList` takes an optional text to show under such a step (task 10).
- With "Release Content" missing, an info alert says "Nothing is published or unpublished, because "Release Content" is not in the steps."
- Without "Manage releases", and for Running and finished releases, the same facts are read-only rows with a "Read only" tag. Names come from one `ListReleaseUsers` call; an id without a user shows "Deleted user", and an empty Notify list "Nobody".

- [ ] **Step 1: Write the failing tests**
  - `ReleaseSettingsDraft`: "changes holds only what differs"; "setting a value back makes it clean"; "adding, removing and moving steps keeps the order given"; "a step can be added once"; "the last step cannot be removed"; "name, recipients and onFailure do not cancel the schedule; run time, early check and steps do"; "on a Draft nothing cancels"; "the same draft cancels once the release is Scheduled"; "clearing the run time is the change `{ runAt: null }`"; "a blank name is an error"
  - Detail presenter (fake timers)
    - "polls every 3 seconds while running and stops when done"; "polls while a check is in progress"; "every 15 seconds while a step waits"; "keeps the data after a failed poll and goes on"
    - "drops a poll that was sent before a mutation"
    - "reloads the items when the step changes and when the operation ends"; "the refresh while running keeps the rows on screen, and does not run after a second page"
    - "reloads the items when a check ends, and after adding and removing one item"; "repeats the last reload once after 3 seconds", with the rows staying on screen
    - "the repeat is skipped when a second page is loaded"; "a newer reload, a filter change and dispose cancel it": two item changes one second apart → one repeat, 3 seconds after the second
    - "refreshes at the run time and sees the run start"; "sets no timer for a run time in 30 days"
    - "a missing release is notFound"; "dispose stops polling"
    - "each filter sends its where": Errors → `{ checkSeverity: "error" }`, Undo failed → `{ undoOutcome: "failed" }`; "searching sends `where.search` together with the filter, and Clear filters clears both"; "a Released release switches to the undo filters while its undo runs"
  - Settings presenter: "a poll does not overwrite unsaved changes"; "saving sends only the changes and applies the answer"; "saving a scheduled release with a new run time asks first, and cancel saves nothing"; "asks too when the release became Scheduled after the first edit"; "Clear empties the run time and saves null"; "a 101st recipient cannot be added"; "a refused save keeps the values and shows the message"; "searching users asks the server and keeps the selected ones listed"
  - Detail view: one rendering test per status for tag, columns and read-only settings; "Show errors sets the filter"; "on a Draft the alert counts items, 1 item in the singular, and an unavailable step has its own alert"; "a Draft with only an unavailable step has only that alert, without Show errors"; "on a Scheduled release the number includes the step"; "a View user is not told to fix, remove or schedule anything"; "each severity has its tag, also after the check was reset"; "a release without items offers Add content on a Draft, not to a View user and not on a Released one"; "a filter without a result shows Nothing matches"; "the info alert about returning to Draft shows only on a Scheduled release"; "N failed counts items and steps that are not dismissed"; "a failed check on a Scheduled release says what happens at the run time"; "a Scheduled release whose run time has passed names no time in the check alerts"; "a reset check on a Scheduled release offers Check now, not to a View user"; "a passed check on a Scheduled release names the early and the final check, and only the final one once the early check is over"; "the empty Notify field of a release shows no placeholder, but Nobody is notified"; "a Released release with a failed step has the tag 1 step failed and no Retry"; "a View user sees no Save, Add content or action"; "a run time is shown in the browser's zone": `TZ=Europe/Zagreb`, `"2027-01-10T08:00:00.000Z"` shows 09:00
  - Step list: "moves with the buttons"; "an unavailable step can be removed"; "Add step hides the steps in use"
- [ ] **Step 2: Run them** by file. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the release detail with settings and steps`

### Task 7: Add and remove content

**Files:**
- Create `src/admin/presentation/addToRelease/`: `abstractions.ts`, `AddToReleasePresenter.ts`, `feature.ts`, `components/AddToReleaseDialog.tsx`
- Create `src/admin/presentation/addContent/`: `abstractions.ts`, `AddContentPresenter.ts`, `feature.ts`, `components/AddContentOverlay.tsx`
- Create `src/admin/presentation/releaseDetail/components/RemoveItemDialog.tsx`; modify `EligibleContentTable.tsx`, `ReleaseItemsTable.tsx`, `ReleaseDetailView.tsx`
- Test: `__tests__/admin/presentation/AddToReleasePresenter.test.ts`, `AddContentPresenter.test.ts`, `components/AddContentOverlay.test.tsx`, `components/RemoveItemDialog.test.tsx`

Decisions:
- **From one item (2b):** title "Add <title> to a release", below it "Page · revision #6 · a release will publish it" (or "unpublish it"; for a redirect without the revision, "turn it on" or "turn it off"). Then a search field, "New release" with "Creates a draft release with this page and opens it" ("entry", "redirect"), and the Draft and Scheduled releases (`statuses: ["draft", "scheduled"]`, newest first, 50 per page) with their status tag and "Sat, 9 Jan 2027, 10:00 · 92 items" or "No run time · 8 items". Clicking a row adds the item and closes. Rows with an active operation are disabled, with "Another change to this release is in progress". One line below the list: "Only draft and scheduled releases are listed. Adding to a scheduled release returns it to Draft, so it has to be scheduled again." "New release" opens `NewReleaseDialog`, then creates, adds and opens the release. If adding fails after creating, the new release opens anyway and the message is shown.
- After adding: toast "Added to <release>" with the link "Open release", and the list reloads.
- **From a release (4c):** `OverlayLayout` with the list of task 4 plus checkboxes and an Action column, without a row menu. Bar: "Add content to <release>", "N selected", "Cancel", "Add N items". On a Scheduled release an info alert above the list says "<release> is scheduled. Adding content returns it to Draft, and you'll have to schedule it again."
- `ListPresenter` clears its selection on every search and filter change (`requery` in `ListPresenter.ts`). `AddContentPresenter` therefore keeps its own `Set` of ids: what the table reports replaces only the ids of the rows on screen.
- One item is added in the request, two or more in the background. The overlay closes at once; the detail page shows "Adding items, N of M". Items that were left out are listed afterwards from `operationReport.skipped`, in a closable alert with "<title> · <reason>" per item: for `addItems` a warning "2 items could not be added:", for `clone` (5j) an info "4 items were left out of this copy:" ("1 item was …"). A report of the type `schedule` can have skipped items too, because it takes over those of the operation before it (contracts.md, `finishOperation`): then a warning "2 items were left out:", next to the alert of the failed attempt. When the work was given up after a crash, the report has an `error` and no skipped items, because their list is lost: task 9 shows it.
- **Remove from release:** at once on a Draft. On a Scheduled release it asks (5i): title "Remove from <release>?", text "<title> goes back to the eligible list. <release> is scheduled, so it goes back to Draft and has to be scheduled again.", buttons "Cancel" and "Remove from release".

`SkippedReasonText`: `alreadyEligible` "already eligible, add it from Eligible content", `inOtherRelease` "in another release", `ownSchedule` "has its own schedule", `notEligible` "no longer eligible", `busy` "was being changed". The API gives neither the name of the other release nor the kind of schedule (spec.md, "Known differences").

- [ ] **Step 1: Write the failing tests**
  - Add to release: "lists only drafts and scheduled releases"; "adds, closes, reloads the list and offers Open release"; "New release creates, adds and opens it"; "when adding fails after creating, the new release opens with the message"; "a refused add keeps the dialog open and shows the message": `ContentReleases/Release/Busy`; "a release with an active operation cannot be clicked and says why"; "the header of a page names its revision and what a release will do, that of a redirect no revision"; "the note about scheduled releases is there once, below the list"
  - Add content: "keeps the selection across a search": select `a`, search, select `b` → `["a", "b"]`; "unticking a visible row removes only that one"; "select all adds the visible rows"; "sends all ids in one call"; "Add is disabled with nothing selected"; "the alert shows only for a Scheduled release"
  - "shows the skipped items with their reasons, as a warning after adding and as an info after cloning"; "skipped items in a report of the type schedule are shown too, next to its alert"; "closing hides them, also after the next poll"
  - Remove: "a Draft removes without asking"; "a Scheduled release asks with the text of 5i, and cancel changes nothing"; "a Running or finished release offers only Open content or no menu"
- [ ] **Step 2: Run them** by file. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add and remove release content in the admin`

### Task 8: Schedule, run now, cancel schedule, delete, clone

**Files:**
- Create `src/admin/presentation/releaseDialogs/`: `abstractions.ts`, `ReleaseDialogsPresenter.ts`, `feature.ts`, `components/ReleaseDialogs.tsx`, `ScheduleDialog.tsx`, `RunNowDialog.tsx`, `CancelScheduleDialog.tsx`, `DeleteReleaseDialog.tsx`, `ReleaseSummary.tsx`
- Modify the row menu of task 5 and the header actions of task 6
- Test: `__tests__/admin/presentation/ReleaseDialogsPresenter.test.ts`, `components/ReleaseDialogs.test.tsx`

**Interfaces:** Produces: `ReleaseDialogsPresenter` with `open(action: ReleaseActionId, releaseId: string)`, `close()`, `confirm(): Promise<ReleaseDialogOutcome>`, `vm.dialog`; `type ReleaseDialogOutcome = { type: "updated"; release: ReleaseDto } | { type: "cloned"; release: ReleaseDto } | { type: "deleted"; finished: boolean } | { type: "refused"; message: string }`. The screens decide where to go. Task 9 adds its dialogs here.

On opening, the presenter reads the release again. For Schedule and Run now it also makes one `listReleaseItems` call with `{ checkSeverity: "warning" }`, limit 100: its counts cover the whole release, and its rows are the warnings. For Schedule it reads the names of the recipients with one `ListReleaseUsers` call with `ids`, unless the list is empty.

| Dialog | Content | Buttons |
| --- | --- | --- |
| Schedule <name>? | "The final check runs at the run time. If it fails, nothing runs."; run time with the zone's short name; early check time and "Maja Kos and Ivan Horvat are notified if it fails" ("Maja Kos is …"; from four on "Maja Kos, Ivan Horvat, Ana Perić and 5 others are …"; "Nobody is notified if it fails" for an empty list or when all were deleted; without the line when the names could not be read), or "The early check is skipped, because its time has passed."; summary | Cancel · Schedule for <time> |
| Run <name> now? | "It runs straight away instead of on Sat, 9 Jan at 10:00." when Scheduled and the run time has not passed, else "It runs straight away."; "The final check runs first; if it fails, nothing runs."; summary | Cancel · Run now |
| Cancel the schedule? | "<name> won't run on Sat, 9 Jan at 10:00. It goes back to Draft with its 92 items, and you can schedule or run it later." Without items "with its 92 items" is left out. When the run time has passed: "<name> won't run. It goes back to Draft …" | Keep schedule · Cancel schedule |
| Delete <name>? | "The draft release is deleted. Its 7 items go back to the eligible content list, so they can be added to another release."; without items only the first sentence | Cancel · Delete release |

Summary: the lines of `ItemCounts`; the steps by name in order; "If items fail: …", with "Release Content only; other steps decide for themselves", only with "Release Content"; the warnings per item under "3 items have warnings. They don't stop the release." ("1 item has a warning. It doesn't stop the release."), and "and N more" above 100. "If it fails, nothing runs" is the same for every release, with and without "Release Content". Without "Release Content" only "This release runs N steps. No content is published or unpublished." ("1 step") and the steps, without counts and item warnings.

- Schedule and Run now answer at once with a check or operation in progress; the page then shows the progress. A schedule that fails later appears as an operation message, from `operationReport` (task 9).
- Clone asks nothing. Its action is disabled from the click until the answer, in the menu and in the header, so a double click creates one clone. It opens the new Draft, which shows "Cloning, N of M" and then the items left out, with their reasons (task 7), or that the copy is not complete (task 9).
- Delete goes to the list: "Release deleted", or "Deleting the release…" when the API answers `false`.
- Every refusal closes nothing: the message of `ReleaseErrorText` is shown in the dialog and the release is read again. If the action is no longer offered, the confirm button is disabled.

- [ ] **Step 1: Write the failing tests**
  - "Schedule shows the time in the browser's zone, the counts, the steps and the warnings", also "1 item has a warning"; "it names the recipients with one request, for one, two and eight of them, and says Nobody for an empty list, without a request"; "names that cannot be read do not stop the dialog"; "Cancel schedule names the release, its time and its items, and no items when there are none"; "150 warnings show 100 and 'and 50 more'"
  - "a run time 10 minutes ahead with a 30-minute early check says that the check is skipped"
  - "without Release Content the summary says how many steps run and that no content is published or unpublished, and hides counts, item warnings and If items fail"
  - "Run now on a Scheduled release names the time it replaces, on a Draft it names none, and none when that time has passed"
  - "both dialogs say that nothing runs if the final check fails", with and without "Release Content"
  - "a run time that is too close shows the text of runTimeTooClose and keeps the dialog open"
  - "the scheduled run starts while the dialog is open": the answer is `ContentReleases/Release/InvalidStatus`, because the status is judged before the busy check → message shown, release read again, confirm disabled
  - "clone opens the new release"; "delete with `false` goes to the list and says it is being deleted"
  - "a double click sends one request", for the dialogs and for clone, which has none
- [ ] **Step 2: Run them** by file. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): schedule, run, delete and clone releases in the admin`

### Task 9: Progress, run history, retry and undo

**Files:**
- Create in `src/admin/presentation/releaseDetail/components/`: `RunProgressBlock.tsx`, `FailureReportAlert.tsx`, `FailureReportDrawer.tsx`, `RunResultAlert.tsx`, `RunHistory.tsx`, `FailedStepUndoRows.tsx`
- Create `src/admin/domain/ChangedItemText.ts`, with its test `__tests__/admin/domain/ChangedItemText.test.ts`
- Create in `src/admin/presentation/releaseDialogs/components/`: `UndoDialog.tsx`, `RetryDialog.tsx`, `ChangedItems.tsx`
- Modify `ReleaseDialogsPresenter.ts`, `ReleaseDetailPresenter.ts` and its `abstractions.ts`, `ReleaseDetailView.tsx`, `ReleaseItemsTable.tsx`, `ReleaseSettingsReadOnly.tsx`
- Test: `__tests__/admin/presentation/ReleaseUndoDialogs.test.ts`, `components/RunHistory.test.tsx`, `components/RunProgressBlock.test.tsx`, `components/RunAlerts.test.tsx`, `components/FailureReportDrawer.test.tsx`, `components/UndoFailures.test.tsx`; extend `ReleaseDetailPresenter.test.ts`

**Interfaces:** Produces, on `IReleaseDetailPresenter`: `dismissUndoFailure(target: { linkId: string } | { stepId: string }): Promise<void>`.

**Progress** (4b, 4e, 4h–4j, D115, D125; spec section 8). `RunProgress` decides what is shown:

| Release | Info alert and `ProgressBar` | `SteppedProgress` |
| --- | --- | --- |
| an operation is active | yes | the steps, or the step undos while an undo, retry undo or automatic revert runs; none for adding, cloning and deleting |
| Partially released, or Released with a failed step | no | each step with its latest result across the run and its retries |
| Reverted, `undo.unresolved` above 0 | no | the step undos, when there are any |
| any other | no | none |

| Operation | Info alert | Text of the bar |
| --- | --- | --- |
| run (4e) | "This release is running. Nothing can be changed until it finishes." | "Release Content · 31 of 46 items" |
| retry | "Retry is running. Nothing can be changed until it finishes." | "Release Content · 1 of 3 items" |
| automatic revert of either | "This release is being reverted. Nothing can be changed until it finishes." | "12 of 45 items" |
| undo (4h), retry undo | "Undo is running. Nothing can be changed until it finishes." | "12 of 45 items" |
| adding | "Items are being added. Nothing can be changed until it finishes." | "Adding items, 12 of 45" |
| cloning | "Items are being copied. Nothing can be changed until it finishes." | "Cloning, 12 of 45" |
| deleting | "This release is being deleted. Nothing can be changed." | "Deleting, 12 of 45" |

Both numbers count items, and `done` includes items that failed or were skipped (contracts.md, "GraphQL"). `total` is, for a run, all items of the release; for a retry, the items it will handle; for an automatic revert, the items that go back, with `done` starting at 0 again; for an undo, the items the run changed; for a retry undo, those still to restore. With a `total` of 0 there is no bar: without "Release Content", for a retry that starts after it, and until the task has set the number.

An entry of the `SteppedProgress`:

| Step | `state`, `errored` | Label |
| --- | --- | --- |
| `pending`, or `notRun` without an earlier result | `IDLE` | the name |
| running, also "Release Content" that has failed items already | `IN_PROGRESS` | the name; "Build frontend (waiting until 10:05)" while it waits |
| succeeded | `COMPLETED` | the name |
| failed, whether it continued, stopped or reverted the run; a failed step undo | `IDLE`, errored | "Clear cache (failed)" |
| "Release Content" that has finished with failed items (its status is `succeeded`, so `counts.failed` decides) | `IDLE`, errored | "Release Content (3 failed)" |

- `IDLE` with `errored` shows the red error icon without a check mark. Not `COMPLETED` with `errored`: that uses the class `bg-destructive-default`, which `theme.css` does not define. The label says it in words, so the state is not shown by color alone.
- Each entry passes the step id as `id`; "Final check…" has the fixed id `finalCheck`. Without one `SteppedProgress` makes new ids whenever it gets new data, so every poll would mount the rows again.
- During a retry, a step with `notRun` shows its latest result from before. In a run that has ended, steps that never started are `notRun`, never `pending`.
- While `CurrentRun.isFinalCheck`, "Final check…" is the first, current entry before the steps, there is no `ProgressBar`, and all items are "Waiting".

**Alerts.** The rows for Partially released, a step that failed with "continue", and Reverted are hidden while an operation is active: the info alert above takes their place (4h).

| State | Text |
| --- | --- |
| Partially released, failed items (4b) | warning: "3 of 50 items failed. The other changes stay in place, and Build frontend and Clear cache ran. You can retry or undo the release until 15:04." with "Show failed". "The other changes stay in place" only when an item was changed (`counts.succeeded` of the latest entry in which "Release Content" ran is not 0); the steps are the other ones whose latest result is succeeded, and are left out when there are none. The last sentence names only the actions that `ReleaseActions` offers, and no time without a deadline |
| Partially released, a step stopped | warning: "<step> stopped the release. The content changes stay in place." The second sentence only when an item was changed, as above. Then, for each of `stepsNotRun`: "<step> did not run." |
| A step failed with "continue" (4j) | warning line: "<step> failed. The release continued." |
| Reverted, nothing unresolved (4f) | info: "Undone on 30 Nov at 05:20 by Maja Kos. Every item that the run changed went back to its state before the run at 00:00. Clone the release to run it again." The time of the run is the start of the current run, with the day when it is another one. The second sentence only when `undo.restored` is above 0 and `undo.failed` is 0: a dismissed item did not go back. The third only when "Clone" is offered. When the last entry of `runs` has the outcome `reverted` or `revertFailed`, nobody clicked "Undo": "Reverted <time>, because <step> failed in a retry.", or "… in the run." when that entry is a run. The step is the one that decided the revert, or "Release Content" for failed items |
| Reverted, unresolved failures (4i) | danger: "Undo didn't finish: 2 of 64 items couldn't be restored." The first number is `undo.unresolved` minus the failed step undos that are not dismissed, the second `undo.restored` plus `undo.failed`. When the first is 0, only "Undo didn't finish." Then "The undo of <step> failed." for each such step. When the undo was an automatic revert (outcome `revertFailed`), it starts with "The automatic revert didn't finish" instead. Last, only when "Retry undo" is offered: "Retry the undo, or dismiss items that can't be restored.", with a failed step "… or dismiss what can't be restored." |
| Draft, report `finalCheck` | danger: "The final check failed in the run on <time>. No content was changed." with the error count, unavailable steps included |
| Draft, report `finalCheck` without a check result (`errors` null) | danger: "The final check failed in the run on <time>. <message> No content was changed.", no count |
| Draft, report `autoRevert` | danger: "<step> failed in the run on <time>. The content was put back, so this release is a Draft again." When no item was put back (`run.undo.restored` is 0): "<step> failed in the run on <time>. No content was changed." The step is `stepId`; its message is in the report. Then "The undo of <step> failed." for each failed step undo of the run |
| Draft, report `step` | danger: "The run <time> stopped at <step>, before Release Content. No content was changed." The message is in the report |
| Draft, report `license` | danger: "The run <time> didn't start: there was no valid license. No content was changed." |
| Draft, report `notStarted` (D126) | danger: "The scheduled run didn't start because of a system error. This release went back to Draft <time>. No content was changed." and, only with "Manage releases", "Schedule it again or run it now." The time is `createdOn`, 15 minutes or more after the run time, so the text does not call it the time of the run |
| Any status, `operationReport.error` | danger, closable, by the type of the report: `undo` and `retryUndo` "The undo did not start: <message>"; `retry` "The retry did not start: <message>"; `addItems` "Not all items could be added. <message>"; `clone` "The copy is not complete. <message>"; `schedule` (4l) the alert of `SchedulingFailureText` (task 3), without a report |

Closing hides the `operationReport` with this `createdOn` until the page is opened again, also after a poll. The same holds for the alert with the skipped items (task 7).

The messages of steps are not in these alerts: the run history and the report show them per step.

**Failure report** (4g, D115, D117). `<time>` is the start of the run `runId`, and `createdOn` for `finalCheck`, `license` and `notStarted`, which have no run. It reads "in the run on Sun, 20 Dec at 18:00", or for the current day "in the run today at 18:00". The label of the step comes from the same run. It shows only while the release is a Draft, and above a scheduling message when there are both.

- "View report", for every kind except `license` and `notStarted`, opens `FailureReportDrawer` (4m): for `finalCheck` the unavailable steps and `items`, or the message when there are none; else first a row "Final check" with "Passed" and no time, because none is stored; then the steps of the run `runId` with state, time range and error, "Not started" for one that did not run, and for "Release Content" "9 changed, 1 failed, 14 not processed"; after an automatic revert a row "Automatic revert" with "9 items restored" ("No content to put back" for 0), its time range and the failed step undos; then the `failedItems` of its "Release Content" step. "Not processed" is `counts.total` minus the three other counts, and like "skipped" it is left out when it is 0. The section "Failed items (1)" is left out when there are none. When failed items caused the revert, an alert at the top says "1 item failed in Release Content, so the content was put back." When none was put back: "1 item failed in Release Content, so the run was reverted." Items show title, type and error, and "and N more" from `itemCount` or that step's `counts.failed`. Successful items are not listed, because they are not stored per run: "Only failed items are kept in the report."
- "Dismiss", only with "Manage releases", calls `DismissFailureReport` with the report's `createdOn` and applies the answer. It asks nothing. A refusal shows the server's message and reads the release again, so a run or schedule started meanwhile appears.

Without "Release Content", texts about content are left out.

**History** (in the panel, newest first, one `Accordion` item per run): kind and trigger, who, start and end, outcome. Inside, per step: state, time range, error, for "Release Content" the counts and the first 100 failed items ("and N more"), then an automatic revert. The undo record of the release is the top entry.

**Undo** (5b), title "Undo <name>?": "Ran today from 09:00 to 09:04.", "Undo is available until <time>" only with a deadline, "N items go back to their state before the run. Items that the run did not change are left alone.", "The undo of these steps runs too, if they have one: …", and the changed items under "2 items changed after the run. Undo can overwrite these changes." ("1 item … this change."). "Can", because an item that was deleted, or is already back in its old state, is not overwritten. Changed means published, unpublished, switched, deleted or restored from the trash since; an edited redirect path is not listed, because undo keeps it. Shows the first 100 and "and N more". Buttons: Cancel · Undo release. For a run without "Release Content", and when `total` of the preview is 0, the text about items and the changed items are replaced by "Undo reverses the steps that support it. No content is changed."

**Retry** (5g, 5k, spec section 6, D119), title "Retry <name>?". The first line says "3 items failed in the last run." or "Build frontend stopped the last run.", and "You can retry until 15:04." only with a deadline. "Last" and not "first": the release can have earlier runs and retries.

| Case | Content |
| --- | --- |
| `RetryStart.isFirstStep` (5g) | no choice, only the text of what runs; sends `failure` |
| otherwise (5k) | a `RadioGroup` "What to run" with "Continue from the failure" (default; `from: "failure"`) and the text of what runs, and "Run all steps again" (`from: "start"`) with "Starts from Release Content, which never changes items that already succeeded." When another step is the first: "Starts from <step>. Release Content never changes items that already succeeded." |

What runs, for failed items: "Retries the 3 failed items, then runs Build frontend and Clear cache again."; for a step that stopped: "Runs Build frontend again, then Clear cache." Both name the steps after the one it starts from, and end before "then" when there are none. For failed items "again" is left out when one of those steps has never run. In 5g "Items that succeeded aren't changed." follows. Texts about items are left out without "Release Content" in the steps of the run.

Below, in both cases, the failed items that changed: "1 failed item changed after the run. Retrying can overwrite this change." ("2 failed items … these changes."). "Can", because an item that somebody has published meanwhile is not published again. Buttons: Cancel · Retry.

A preview is refused with `ContentReleases/Release/InvalidStatus` when undo or retry is no longer possible, for example because the deadline has passed since the page was loaded. Both dialogs then show the message, the confirm button is disabled, and the release is read again.

**Changed items** (`ChangedItems.tsx`, D123), the same list in 5b, 5g and 5k. A row has the title of the content and below it its type and what changed: "Page · Ivan Horvat published #6 at 11:42." `ChangedItemText` (`src/admin/domain/`) builds the sentence from the item, `change`, `liveRevisionNumber`, `changedBy` and `changedOn`:

| Case | Text | Without a user |
| --- | --- | --- |
| `published`, entry or page, whether another revision or nothing was live before | "Ivan Horvat published #6 at 11:42." | "#6 was published at 11:42." |
| `published`, redirect | "Turned on. Last saved by Ivan Horvat at 11:42." | "Turned on. Last saved at 11:42." |
| `unpublished`, redirect | "Turned off. Last saved by Ivan Horvat at 11:42." | "Turned off. Last saved at 11:42." |
| `unpublished`, entry or page | "No longer live." | |
| `deleted`, publish item of an entry or page | "Revision #5 was deleted.", with the number of the item | |
| `deleted`, unpublish item, and every redirect | "Deleted." | |
| `restored` | "Available again after it was deleted." | |

- Without a time, which only imported content can lack, the text is "#6 was published.", "Turned on." or "Turned off."
- "No longer live." and not "Unpublished.": the live revision can also have been deleted, and the API cannot tell the two apart.
- "Revision #5 was deleted." is also true when the whole content was deleted.
- "at 11:42" is today; for another day "on Sat, 9 Jan at 10:00", in the browser's time zone.
- For a redirect the user is the one of the last save, who may have edited only the path after somebody else switched it. The text therefore does not say who switched it.
- The name is the one stored with the change, so it also shows for a user who was deleted since. There is no lookup and no link.
- After a run, retry or undo of another release, the user is the publishing user of that item, as everywhere else (spec section 6).
- The canvas has a second sentence per row, such as "Undo unpublishes #6 and restores #4." It is left out: the result can differ, for example when the old revision was deleted, and the line above the list already says that the changes can be overwritten.

**A failed undo** (4i, D119), also after an automatic revert:

- "Retry undo" in the header and the row menu tries everything that is left. It asks nothing and is disabled from the click until the answer, as "Clone" is. A refusal is shown as a toast, and the release is read again.
- Each item with "Undo failed" that is not dismissed has "Dismiss" in its row, next to the row menu. Each failed, not dismissed step undo is a row above the items (`FailedStepUndoRows`) with the step, its error and its own "Dismiss".
- "Dismiss" shows with "Manage releases". Its tooltip says "It stays as it is now." While an operation is active it is disabled with "Another change to this release is in progress"; while a dismissal is being sent, every "Dismiss" is disabled. It asks nothing, sends one id through `DismissUndoFailures` and applies the answer. The row is changed in place, without reloading the items: the item reads "Dismissed", the row of a step disappears.
- Several items cannot be dismissed at once in the admin; the API allows it.

- [ ] **Step 1: Write the failing tests**
  - Progress: "a failed step has the error icon and no check mark", for a step that continued, stopped and reverted, for a failed step undo and for Release Content with failed items; "a Partially released release and a Released one with a failed step show the steps without a bar and without the info alert, and so does a Reverted one with a failed step undo"; "Release Content that is running with failed items has no error icon"; "a poll keeps the same row elements"; "shows Final check… as the first, current entry, without a progress bar and without the results of the run before"; "shows a waiting step with its time"; "a running undo keeps the Released tag, adds Undoing… and shows the progress"; one test per info alert; "while an undo runs, the alert of the run's result is hidden, and shown again when the undo was refused"
  - Alerts: one test per row; "names the steps that ran after the failed items, not the one that stopped"; "when every item failed or was skipped it does not say that changes stay in place", for failed items and for a stopped step; "a retry that reverted by itself names the step and nobody who undid it", also after a retry undo; "an undone release names the user, the run and Clone, and Clone not to a View user"; "after a dismissal it does not say that every item went back, and neither without Release Content"; "a failed undo says 2 of 64 items", with one dismissed 1 of 64, and with a failed step undo the same item numbers; "it offers Retry undo in the text only when it is offered"; "a refused Retry undo says that the undo did not start"; "an add and a clone that gave up say so with the message": `ContentReleases/Release/OperationInterrupted`, for both types; "a closed report stays closed after a poll, and a newer one shows"; "a run that could not be started names the time of the return to Draft, has Dismiss and no View report, and the list shows Last run failed"; "a View user is not told to schedule it again"; "offers undo in the text only when it is offered"; "a report names the start of its run, not the time of the failure"; "a release that wasn't scheduled because the run time was too close says so, without View report"; "a stopped release names only the steps that never ran": Clear cache ran in the run, and the retry stopped before it → it is not named; "a failed undo of only a step names the step and no item count"; "a revert that put nothing back does not say that content was put back": a step before Release Content, and a first item that failed; "an automatic revert that did not finish says so"; "the report is hidden while the release is Scheduled and shown again after cancelling"; "it disappears when the next run starts"; "a scheduling message does not replace it"; "Dismiss sends the id and `createdOn`, and removes the alert here and Last run failed in the list"; "a dismissal refused because a run has started shows the message, and the page then shows the run"; "a View user has View report but no Dismiss"; "a missing license has no View report"; "a step failure with continue does not hide that the release is Released"
  - Dismissing: "a second Dismiss cannot be clicked while the first is being sent"; "dismissing an item on the second page keeps both pages"; "during a retry undo Dismiss is disabled with the reason"
  - Drawer: "shows Final check as passed, without a time"; "shows 9 changed, 1 failed, 14 not processed, also after an item was removed from the Draft"; "says that a failed item caused the revert, and does not when a step did"; "says that the run was reverted when the first item failed"; "steps that did not run read Not started"; "shows the automatic revert with a failed step undo"; "leaves out Failed items when there are none"; "shows the steps of the run and its failed items"; "shows 100 of 120 check errors and 'and 20 more'"; "names an unavailable step"; "a final check that could not be completed shows its message"
  - History: "groups steps per run, newest first"; "shows 100 of 130 failed items and 'and 30 more'"; "names the user who scheduled a scheduled run"
  - `ChangedItemText`: one exact string per filled cell of its table, and the three without a time; "a deleted publish item names its revision, whether another one is live or not"; "a deleted unpublish item and a deleted redirect read Deleted"; "today shows only the time, another day the date too, in the browser's zone"; "a redirect never says who switched it"; "no text contains null or undefined"
  - Changed items, in 5b, 5g and 5k: "each row has the title, the type and what changed"; "a user who was deleted since is named, and no user is requested"; "shows 100 of 120 and 'and 20 more'"
  - "a preview that is refused shows the message and disables the button", for undo and retry: `ContentReleases/Release/InvalidStatus`
  - Undo: "without Release Content it says that no content is changed"; "lists the changed items and says that they can be overwritten"; "a run that changed no item says that no content is changed"; "with the window off it shows no deadline"; "an undo refused because a target is in a Running release shows the message", once as the answer of the mutation and once as `operationReport.error`: `ContentReleases/Target/Busy`
  - Retry: "says what runs again and sends `failure` by default", for failed items and for a stopped step; "offers no choice when the first step is the one to continue from, and sends `failure`" (5g), for failed items and for a first step that stopped; "offers it when Build frontend stopped the release" (5k); "names the steps that follow, and none after the last one"; "does not say again for a step that has never run"; "says that a changed item can be overwritten"; "Run all steps again names the first step, also when it is not Release Content"; "offers it again after a retry that fixed the first step"; "Run all steps again sends `start`"; "a missing step is refused with the message": `ContentReleases/Step/NotAvailable`; "is offered when only a step failed"
  - Failed undo: "Dismiss on an item sends its id": `{ linkIds: ["l1"], stepIds: [] }`; "Dismiss on a step sends its id": `{ linkIds: [], stepIds: ["build"] }`, and its row disappears; "a dismissed item reads Dismissed and has no button"; "a restored item has none"; "a View user sees the errors but no Dismiss"; "a refused dismissal shows the message"; "Retry undo sends one request, also on a double click"; "Retry undo is gone when `undo.unresolved` is 0"
- [ ] **Step 2: Run them** by file. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): show progress and history, retry and undo releases`

### Task 10: Global settings page

**Files:**
- Create `src/admin/presentation/globalSettings/`: `abstractions.ts`, `GlobalSettingsPresenter.ts`, `feature.ts`, `components/GlobalSettingsView.tsx`; modify `ReleasesRoutes.tsx`
- Test: `__tests__/admin/presentation/GlobalSettingsPresenter.test.ts`, `components/GlobalSettingsView.test.tsx`

Copy `background-tasks/src/admin/presentation/BackgroundTaskSettings/` for the screen (`SimpleForm`, `CenteredView`). Title "Release settings", below it "A changed undo window applies only to runs that start after the change. Defaults are copied into new releases and can be changed there." Button "Save settings". Fields (8b): `Switch` "Limit the undo window" ("Off: a release can be undone at any time") and, while it is on, a `Select` "Undo window" ("How long after a run it can be undone") with "1 hour", "6 hours", "24 hours" and "7 days"; then "Defaults for new releases": Early check ("Checks again before the run time"), Notify (`UserPicker` of task 6 with the placeholder "The release creator" and the description "Up to 100 users; empty means the release creator. They hear about failures and changed items, not successful runs."; it lists only users, and "The release creator" is not an option), If items fail, and Steps with the `ReleaseStepList` of task 6: same rules, also for a step that is not available, with "This project no longer offers this step. Remove it, or new releases can't run." under it. Without "Release Content" in the steps, "If items fail" is disabled as there.

- [ ] **Step 1: Write the failing tests**
  - "the four windows are 60, 360, 1440 and 10080 minutes"
  - "turning the limit off saves `undoWindowMinutes: null`"; "turning it on again selects 6 hours"
  - "saves the default steps as ids in order"; "the last step cannot be removed"; "an unavailable step is marked and explained, can be moved and removed, and is not offered by Add step"
  - "an empty Notify shows The release creator as a placeholder, offers no such option and saves an empty list"
  - "saves only what changed"; "a refused save shows the message and keeps the values": `ContentReleases/Settings/ValidationError`
  - "without Manage releases there is no menu entry, and the page shows that the user is not authorized"
- [ ] **Step 2: Run them** by file. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the release settings page`

### Task 11: Notification rows

**Needs phase 7.**

**Files:**
- Modify `packages/notifications/src/admin/types.ts` (six types; `path` on `NotificationLink`; `relevantOn`), `src/admin/features/api/NotificationsGateway.ts` (`link.path` and `relevantOn` in the fields), `src/admin/presentation/notifications/NotificationTarget.ts` and `components/NotificationItem.tsx`
- Create `packages/notifications/src/admin/domain/ReleaseNotificationStyle.ts`
- Test: extend `packages/notifications/__tests__/admin/NotificationTarget.test.ts`; create `packages/notifications/__tests__/admin/NotificationItem.test.tsx`; its svg stub and alias in `packages/notifications/vitest.config.ts`, as in activity-log

`notifications` must not depend on `content-releases`. A row of the six types shows `title` as its whole first line, without "<actor> did", then the snippet. In place of the avatar it has an icon: red (`error.svg`) for the early check, final check and failed run, grey (`info.svg`) for withdrawn, replaced and eligibility removed. When `relevantOn` is set, a line below the snippet shows it in the browser's time zone: "Scheduled for <time>" for the early check, "Can be retried until <time>" for the failed run (whether undo is possible too, the row does not know). The other five types stay as they are.

Clicking marks it read, closes the panel and opens the link. `NotificationTarget.fromLink` decides where a link leads, by its `app`: `cms` and `wb`, and nothing for any other. It gets a third kind: a link of the app `contentReleases` with a `path` opens that path. A path is not a route, and `useRouter` cannot open one, so `NotificationItem` also passes the `RouterGateway` to `open`, whose `pushState` can. The links of the other types keep their targets. Without a path, or for the five release rows when the flag `contentReleases` is off, it only marks it read: the row is an old message, but its screen is not there.

- [ ] **Step 1: Write the failing tests**
  - Table test over the six types: icon tone, first line equal to `title`, and the path that opens: `/content-releases/r1` for five, the content path for `releaseEligibilityRemoved`
  - "shows relevantOn in the browser's zone": `TZ=Europe/Zagreb`, `"2027-01-10T08:00:00.000Z"` → 09:00, with the text of each of the two types; "null shows no line"
  - "without the license a release row is marked read and opens nothing"; "removed eligibility still opens the content"
  - "a mention still shows its actor and opens the entry"
  - `NotificationTarget`: "a link of Content Releases opens its path, one without a path nothing"; its existing tests pass unchanged
- [ ] **Step 2: Run** `yarn test packages/notifications/__tests__/admin/NotificationItem.test.tsx`. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run it, `NotificationTarget.test.ts` and `notificationsUseCases.test.ts` of the same folder.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(notifications): show release notifications`

### Task 12: Role permissions

**Files:**
- Create `src/admin/domain/ReleasesRoleAccess.ts`, `src/admin/presentation/permissions/ReleasesRolePermissions.tsx`, `SecurityPermissions.tsx`; modify `src/admin/Extension.tsx`: add `SecurityPermissions`
- Test: `__tests__/admin/domain/ReleasesRoleAccess.test.ts`, `__tests__/admin/presentation/components/ReleasesRolePermissions.test.tsx`

A custom element, because the built-in renderer shows an access-scope select per permission and the design has three checkboxes. Copy `workflows/src/admin/presentation/permissions/` (`SegmentedControl` and `Checkbox`, `usePermissionValue`) and the domain class `workflows/src/admin/domain/permissions/WorkflowsAccess.ts`.

```ts
class ReleasesRoleAccess {
    static read(permissions: Permission[]): ReleasesRoleAccess;
    readonly level: "none" | "full" | "custom"; readonly locked: boolean;   // locked: "*" or another pattern that covers it
    readonly mark: boolean; readonly view: boolean; readonly manage: boolean; // view is true with manage
    withLevel(level: "none" | "full" | "custom"): ReleasesRoleAccess;
    withPermission(id: "mark" | "view" | "manage", value: boolean): ReleasesRoleAccess;
    write(permissions: Permission[]): Permission[];
}
```

- Group "Content Releases", "Publish and unpublish content together, now or on a schedule", label "Content Releases access": No access, Full access, Custom. An info alert below: "Managing releases doesn't need any access to the content." The checkboxes (8):

| Checkbox | Text |
| --- | --- |
| Mark content eligible | "Mark revisions eligible for release and withdraw them. Works only on entries and pages this role can publish, and on redirects it can edit." |
| View releases | "See releases, their items, check results and run history, and the eligible content list." |
| Manage releases | "Create, edit, check, schedule, run, clone, delete and undo releases, and add eligible content to them. Includes View releases." |

- "Manage releases" ticks and disables "View releases"; only `contentReleases.manage` is written.
- "Custom" with nothing ticked writes no permission and would read back as "No access". The component therefore remembers that Custom was chosen until the form closes.

- [ ] **Step 1: Write the failing tests**
  - "reads and writes each combination": none → `[]`; full → `[{ name: "contentReleases.*" }]`; mark and view → two entries; manage → `[{ name: "contentReleases.manage" }]`
  - "keeps the permissions of other apps, in order"; "a role with `*` is shown as Full access, disabled, and nothing is written"
  - "choosing Custom keeps the checkboxes open with nothing ticked"; "opening a role does not call onChange"
  - "Manage releases ticks and locks View releases; unticking it restores the earlier choice of View"
  - "each checkbox has its text"; "without the license the group is not registered"
- [ ] **Step 2: Run them** by file. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the role permissions`

## Done when

- [ ] Screens 2–8 exist with the differences listed in this plan, and every row of spec section 8 is covered by the `ReleaseActions` table test.
- [ ] In a running admin with real data: create a release, add an entry, run it, watch the progress, undo it. Then the same with "Release Content" removed and one fake step, and once with a user who has only "View releases".
- [ ] `yarn test packages/content-releases` and `yarn test packages/notifications` pass with no skipped admin tests; `yarn check -p` passes for both packages.
