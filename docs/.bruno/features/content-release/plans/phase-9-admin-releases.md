# Content Releases Phase 9: Admin, Releases Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give release managers the "Releases" section of the admin: lists, release detail, dialogs, progress, global settings, role permissions and notification rows.

**Architecture:** One gateway talks to the GraphQL API, one use case per operation turns its errors into a `Result`, and presenters hold the screen state. Every rule that decides what a user may click or read is a small class in `src/admin/domain/`, tested without React. Screens are composed from `ListView`, `DataTable`, `SidePanel` and `Dialog`.

**Tech Stack:** React, MobX, `@webiny/admin-ui`, `@webiny/app`, `@webiny/app-admin`, Vitest, `@testing-library/react` with jsdom.

**Spec:** [spec.md](../spec.md) sections 3, 4 (settings, items, delete, clone), 5 (findings), 6 (dialogs, steps, retry), 7 (undo), 8, 9 (in-app rows), 10, 12, and "Design changes" 1–3, 7–12, 14, 15, 18–22. Decisions: D49, D51, D54, D55, D57, D58, D61–D63, D65, D68–D74, D76–D82, D84, D92, D100–D111. Master plan: [plan.md](../plan.md). Names: [contracts.md](./contracts.md). Screens 2–8 of the design; 2–4 are lists and detail, 5 the dialogs, 6 empty states, 7a notifications, 8 permissions.

## Global Constraints

- All constraints of [phase 1](./phase-1-foundation.md) to [phase 3](./phase-3-releases.md) that apply to admin code, and the rules in contracts.md.
- Existing admin-ui and app-admin components only; no new design-system component.
- Without the license nothing renders: no menu, route, permission group or dialog. `src/admin/Extension.tsx` (phase 8) returns `null` when `useFeatureFlags().isEnabled("contentReleases")` is false; everything here mounts below that check.
- Lists read only link records and releases. The admin never loads content to show a release.
- Times are shown in the viewer's browser time zone and sent as ISO UTC.
- The undo window is never written as "6 hours" in a text.
- The server decides. The admin hides or disables what will be refused, and shows the server's message when it is refused anyway.
- No GraphQL calls inside loops.
- Component tests start with `// @vitest-environment jsdom` and render inside `AdminUiProvider`, as `activity-log/__tests__/admin/presentation/components/ActivityPanel.test.tsx`. Tests of browser times set the zone with `vi.stubEnv("TZ", …)`.

## Review Focus

1. The manager selects items in "Add content", then searches for another one: the first selection must survive (task 7).
2. A run has just started and the final check is still running: the page must not show the results of an earlier run as the current ones (tasks 3 and 9).
3. A poll answers while the settings have unsaved changes: typed values must stay (task 6).
4. The release changes while a dialog is open, for example the scheduled run starts: the refusal is shown and the page reloads (task 8).
5. A step's package was removed: the step is still shown and can be removed (task 6).

## Order and dependencies

- Needs phases 1–5 (the GraphQL API) and the admin foundation of phase 8: `Extension.tsx`, `routes.ts`, `useContentReleasesPermissions.ts`, `ContentReleasesGateway.ts`. If phase 9 starts first, do the foundation task of phase 8 first.
- Task 11 (notifications) needs phase 7. Nothing else depends on it.
- Task 1 is API code and needs only phase 1. Tasks 2 to 9 follow each other. Task 10 needs tasks 1 and 2; task 12 needs only the foundation.
- Phase 8 and this phase both change `ContentReleasesGateway.ts` and `Extension.tsx`. Do not run them on those two files at the same time.

## Not in this phase

Marking, withdrawing, the release bar, the Release column and the schedule dialog's "in a release" state (phase 8). Emails (phase 7). Redirect forms (design change 16) and blocked marking (17) are phase 8.

## Open design questions and the defaults used

The designer has not answered the questions at the end of spec.md. Each default is the simplest one, in one place in the code, and marked there with `// Design question N`.

| Question | Default here | Task |
| --- | --- | --- |
| 1. Where the settings page lives | Third entry under "Releases": "Settings", shown with "Manage releases" | 4, 10 |
| 2. "Partially released": tag and filter | `Tag` variant `warning-light` with `warning.svg`; its own entry in the status filter | 3, 5 |
| 4. Progress of a retry or undo | Status tag unchanged; the same progress block as while Running, with its own title | 9 |
| 5. Failure report on a Draft | `Alert` above the items. It stays until the next successful "Schedule" or the next run, because the API clears the report then | 9 |
| 7. Text for "not checked" | "Not checked", and below it "Last check <time>" when there was one | 3, 5 |

Questions 3 and 6 belong to phase 8.

## Contract changes needed

Contracts.md is not changed by this plan. These need approval first; tasks marked with the letter wait for them.

**A. A user list for release managers** (tasks 1, 6, 10). The "Notify" field needs users, and the read-only view needs the names behind `recipientIds`. The existing `adminUsers.listUsers` requires `adminUsers.user` (`api-core/src/features/users/ListUsers/ListUsersUseCase.ts`), which a release manager need not have. Workflows solved the same problem with its own `ListWorkflowUsersUseCase`. Add to "Use cases":

> `ListReleaseUsersUseCase` | `(p: { search?: string; ids?: string[]; limit?: number }) → ReleaseUser[]`, `interface ReleaseUser { id: string; displayName: string }`; at most 100 ids; `ids` ignores `search` and `limit`; a deleted user is left out | view | 9

and to the GraphQL operations:

> `listUsers(search, ids, limit)` | `[ContentReleasesUser!]` | 9

**B. Return type of the permission hook** (all tasks). Contracts.md names the file only. Add to "Admin":

> `useContentReleasesPermissions(): { canMark: boolean; canView: boolean; canManage: boolean }`; `canView` is true with "View releases" or "Manage releases"

**C. Link of a notification** (task 11). Contracts.md says phase 7 owns "the link field" but does not name it. Add to "Notifications":

> `NotificationLink` gains `path: String`, the admin path to open: `/content-releases/<releaseId>` for the five release events, the content path of the handler for `releaseEligibilityRemoved`. `title` holds the whole first line, `snippet` the detail.

**D. Meaning of `ChangePreview.total`.** Not defined. This plan reads it as the number of items the retry or undo will touch. Add: "`total`: items the operation will change; `changedCount`: those of them changed since the run".

**E. A retry or undo that is refused in the background** (task 9). The markers that detect another Running release are written only in the background task, so `ReleaseTargetBusyError` can come after `undoRelease` or `retryRelease` has already answered. Contracts.md has no field that tells the user: `ReleaseOperationReport` holds only skipped items. Add:

> `ReleaseOperationReport` and `ContentReleaseOperationReport` gain `error: ReleaseItemError | null`. The run task sets it when a retry, undo or retry undo is refused before it changed an item.

Differences from the design that need no contract change: the release list shows only the item count, not "N publish · N unpublish", because the counts would take one request per row. The Type filter is a single select, because `ListEligibleParams.where.type` is one value.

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
| Alerts, progress | `Alert`, `ProgressBar`, `admin-ui/src/Alert/`, `admin-ui/src/ProgressBar/` |
| Settings, history | `SidePanel` with `SidePanelBody`, `SidePanelFooter`, `admin-ui/src/SidePanel/`; `Accordion` for the runs |
| Steps | `List`, `List.Item` with a handle, and `SortablePresenter` (`app-admin/src/presentation/sortable/`); copy `app-workflows/src/editor/presentation/editor/components/StepCard.tsx` for the handle, drop line and move buttons |
| Item filter, role access | `SegmentedControl`, `admin-ui/src/SegmentedControl/` |
| Dialogs | `Dialog`, `admin-ui/src/Dialog/`, opened from presenter state as in `app-website-builder/src/presentation/redirects/RedirectList/components/EditRedirectDialog.tsx` |
| "Add content", full screen | `OverlayLayout`, `app-admin/src/components/OverlayLayout/` |
| Empty states | `EmptyState`, `admin-ui/src/EmptyState/` |
| Toasts | `Notifications` (`success`, `error`, with `link`), `app-admin/src/features/notifications/` |
| Dates | `DateFormatter`, `app-admin/src/features/dateFormatter/`; it formats in the browser's zone |
| Links to content | `DropdownMenu.Item` with a click handler that calls `RouterGateway.pushState(contentPath)`, as `SimpleLink` does (`app/src/presentation/router/components/SimpleLink.tsx`) |

---

### Task 1: Users for the "Notify" field (API)

**Waits for:** contract change A.

**Files** (all tasks work in `packages/content-releases` unless noted):
- Create `src/api/features/releases/ListReleaseUsers/` (`abstractions.ts`, `ListReleaseUsersUseCase.ts`, `feature.ts`, `index.ts`)
- Modify `src/api/graphql/ContentReleasesSchema.ts`, `src/api/Extension.ts`
- Test: `__tests__/api/releases/listReleaseUsers.test.ts`, `__tests__/api/graphql/listUsers.test.ts`

Copy `api-workflows/src/features/config/ListWorkflowUsers/ListWorkflowUsersUseCase.ts` without the team parts: it reads users inside `withoutAuthorization` after its own rights check and returns names only.

**Interfaces:** Produces: `ListReleaseUsersUseCase`, `contentReleases.listUsers`.

- [ ] **Step 1: Write the failing tests**
  - "View releases is enough, and `adminUsers.user` is not needed"; "without View or Manage it is refused": `ContentReleases/Release/NotAuthorized`
  - "searches name and email without regard to case": user `Ana Kos <ana@x.com>` is found by `"KOS"` and `"ana@"`
  - "returns only id and display name": the keys of a result are `["id", "displayName"]`
  - "ids returns those users in any number up to 100 and leaves out deleted ones"; "101 ids are refused": `ContentReleases/Release/ValidationError`
  - "limit defaults to 50 and is capped at 100"
- [ ] **Step 2: Run** `yarn test packages/content-releases/__tests__/api/releases/listReleaseUsers.test.ts`, then the second file. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run both again.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): list users for release notifications`

### Task 2: Admin data layer

**Files:**
- Modify `src/admin/features/api/ContentReleasesGateway.ts` and its `abstractions.ts`
- Create `src/admin/types.ts`: `ReleaseDto`, `ReleaseItemDto`, `ReleaseRunDto`, `ReleaseUndoDto`, `ReleaseFailureReportDto`, `ReleaseChangePreviewDto` and `ReleaseSettingsDto`, field by field as the GraphQL types of contracts.md, statuses typed with `shared/constants.ts`
- Create one use case folder per operation in `src/admin/features/` and register them in `src/admin/features/feature.ts`
- Modify `vitest.config.ts`: the svg alias of `activity-log/vitest.config.ts` and its stub, if phase 8 has not added them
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
| `DismissUndoFailures` | `(id, { linkIds, stepIds })` |
| `RemoveEligibility` | `(linkId)` |
| `GetEligibleContentFilters`, `GetAvailableSteps`, `GetReleaseSettings` | none |
| `UpdateReleaseSettings` | `(Partial<ReleaseSettingsDto>)` |
| `ListReleaseUsers` | `({ search } \| { ids })` |

- [ ] **Step 1: Write the failing tests** (fake `MainGraphQLClient`, as `notifications/__tests__/admin/notificationsUseCases.test.ts`)
  - Table test: every use case sends its operation with the expected variables and returns `data`
  - "a failed response keeps the API's code, message and data": `ContentReleases/Release/NotReady` with `data.reason` `"runTimeTooClose"`
  - "a request without an answer is a failed Result, not an exception"
  - "list results carry the cursor, `hasMoreItems` and `totalCount`"; "items carry the counts"
- [ ] **Step 2: Run** `yarn test packages/content-releases/__tests__/admin/features/releaseUseCases.test.ts`. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run it, and `yarn check -p @webiny/content-releases`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the admin data layer`

### Task 3: Rules and texts

**Files:**
- Create in `src/admin/domain/`: `ReleaseActions.ts`, `CurrentRun.ts`, `ReleaseStatusLine.ts`, `ReleaseStatusTag.ts`, `ItemActionLabel.ts`, `ItemResult.ts`, `ItemCounts.ts`, `RunProgress.ts`, `RetryStart.ts`, `ReleaseErrorText.ts`, `SkippedReasonText.ts`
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
    readonly stoppedStep: ReleaseRunStepDto | null;
}
class ItemResult {
    static of(p: { item: ReleaseItemDto; release: ReleaseDto }): ItemResult;
    readonly label: string; readonly tone: "neutral" | "success" | "warning" | "danger"; readonly detail: string | null;
}
class ItemCounts { static of(byActionAndType: Record<string, number>): ItemCounts; lines(): string[]; readonly total: number }
class RunProgress { static of(release: ReleaseDto): RunProgress | null; readonly title: string; readonly done: number; readonly total: number; steps(): { label: string; text: string }[] }
class RetryStart { static of(release: ReleaseDto): RetryStart; readonly stepLabel: string | null }
```

The other classes have `static of(…)` and `text`, or `variant`, `icon` and `text` for the tag.

**`ReleaseActions`** (spec section 8, design changes 1 and 8). Nothing but reading is offered without "Manage releases".

| Action | Shown when |
| --- | --- |
| check, run, addContent | draft, scheduled |
| schedule, delete | draft |
| cancelSchedule | scheduled |
| retry | `canRetry` |
| undo | `canUndo`, and `undoDeadline` is null or later than `now` |
| retryUndo | `canRetryUndo` |
| clone | released, partiallyReleased, reverted |

The first matching reason disables an action:

| Reason text | Actions |
| --- | --- |
| "Another change to this release is in progress." (`activeOperation`) | all |
| "Save the settings first." | schedule, run |
| "The check is running." (`check.inProgress`) | schedule, run, check |
| "Add content first." (0 items and "Release Content" in the steps) | schedule, run |
| "Fix the errors first." (`check.status` `"failed"`) | schedule, run |
| "Set a run time first." / "The run time is in the past." | schedule |

`"notChecked"` alone disables nothing: "Schedule" and "Run now" start a check themselves.

**`CurrentRun`**: a run's id is its operation id, and the run is added to `runs` only after the final check passed. So while a `run` operation is active and no entry has its id, the final check is running and older entries are history. Otherwise the current run is the last entry of kind `run`, with the retries whose `retryOf` leads to it.

**Labels.** Redirects are turned on and off; everything else is published and unpublished.

| Item state | Label |
| --- | --- |
| no action ("Release Content" not in the steps) | "-" |
| Running, no `run` of the current run | "Waiting" |
| `run.outcome` null | "Publishing…", "Unpublishing…", "Turning on…", "Turning off…" |
| succeeded | "Published", "Unpublished", "Turned on", "Turned off"; the warning as detail |
| skipped | "Skipped", detail "Already published" and so on |
| failed | "Failed", with the error message |
| `undoOutcome` restored / unchanged | "Restored" / "Not changed" |
| `undoOutcome` failed | "Not restored" with the error, or "Dismissed" |

`undoOutcome` counts only when the release has an `undo`.

**`ReleaseStatusLine`** (under the status, in the list and on the detail page): Running "31 of 46 done", or "Final check"; other operations "Retrying", "Undoing", "Retrying undo", "Adding items", "Cloning", "Deleting", each with "N of M"; Partially released "3 failed · undo until <time>", or "<step> stopped · …"; Released "Undo until <time>"; Reverted "Undone <time>", with "· 2 not restored"; Draft with a failure report "Last attempt failed <time>". The undo part is left out when there is no deadline or no undo.

- [ ] **Step 1: Write the failing tests**
  - `ReleaseActions`
    - Table test over the six statuses with `canManage: true`: draft `check, schedule, run, addContent, delete`; scheduled `check, run, cancelSchedule, addContent`; running `[]`; released `clone, undo`; partiallyReleased `clone, retry, undo`; reverted `clone`, plus `retryUndo` with `canRetryUndo`
    - "without Manage releases the list is empty for every status"
    - one test per reason row; "a failed check disables Schedule and Run now, warnings do not"; "a release that was never checked can be scheduled"
    - "without Release Content an empty release can run"
    - "undo disappears at the deadline": deadline equal to `now` → null; deadline null → shown
  - `CurrentRun`
    - "is null and isFinalCheck while the started run has no entry": `runs` holds a finished run `r1`, `activeOperation` `{ id: "r2", type: "run" }`
    - "contains the run and its retries, not the run before"
    - "failedItems comes from the last entry in which Release Content ran": run 3 failed, retry 1 failed, a second retry with `releaseContent` `notRun` → 1
  - `ItemResult`: one test per row of the table; "an item with a result of an earlier run is waiting"; "a redirect is turned on"
  - `ReleaseStatusLine`: one test per text; "names no fixed number of hours"
  - `ItemCounts`: `{ "publish:cmsEntry": 12, "unpublish:wbPage": 1, "publish:wbRedirect": 2 }` → `["Publish: 12 entries", "Turn on: 2 redirects", "Unpublish: 1 page"]`, `total` 15; `{ "cmsEntry": 5 }` → `["5 entries"]`
  - `RunProgress`: "null without an active operation"; "the current step is Running, a step with waitingUntil is Waiting until <time>, later ones are Pending"; "an automatic revert has the title Putting content back" (`run.undo` unfinished)
  - `RetryStart`: "is the first step that stopped or has failed items"; "a step that failed with continue is not it"
  - `ReleaseErrorText`: `ContentReleases/Release/NotReady` with `"checkNotPassed"`, `"empty"`, `"runTimeTooClose"` → three texts; any other code → the API's message
- [ ] **Step 2: Run them** one file at a time: `yarn test packages/content-releases/__tests__/admin/domain/<Class>.test.ts`. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the admin rules for releases`

### Task 4: Menu, routes and the eligible content list

**Files:**
- Create `src/admin/presentation/ReleasesRoutes.tsx`, `src/admin/presentation/HasReleasePermission.tsx`; modify `src/admin/Extension.tsx`
- Create `src/admin/presentation/eligibleContent/`: `abstractions.ts`, `EligibleContentDataSource.ts`, `EligibleContentPresenter.ts`, `feature.ts`, `components/EligibleContentView.tsx`, `EligibleContentTable.tsx`, `EligibleContentFilters.tsx`, `RemoveEligibilityDialog.tsx`
- Test: `__tests__/admin/presentation/ReleasesRoutes.test.tsx`, `EligibleContentPresenter.test.ts`, `components/EligibleContentView.test.tsx`

**Interfaces:**
- Produces: `EligibleContentPresenter` (`vm.list`, `vm.filterOptions`, `vm.showModelFilter`, `actions`, `removeEligibility(item)`), and `EligibleContentTable` with `rowMenu?`, `showAction?`, `selection?`. Task 7 reuses both.

Decisions:
- Menu `contentReleases` ("Releases", icon `rocket_launch.svg`), `after="wb"`, `pinnable`; children "Releases", "Eligible content" and "Settings". With no `wb` menu, react-properties appends it, which is fine. Parent and first two entries need View or Manage; Settings needs Manage.
- `Router.resolve` takes the first match (`app/src/features/router/Router.ts`), so `Eligible` and `Settings` are registered before `Detail` (`/content-releases/:id`).
- Every screen sits in `AdminLayout` with breadcrumbs "Releases" and its own name. Presenters are registered in a child container per screen, as `background-tasks/src/admin/presentation/TaskExecutions/components/TaskExecutionsView.tsx` does.
- The filter inputs are controlled by `vm.list.filters`, and are placed in the `filters` slot of `ListView`. `ListView.Filters` is not used: its form keeps its own values, so "Clear filters" would leave them on screen.
- Choosing type Page or Redirect clears the model filter and hides it.
- "Marked from" is sent as the start of that day and "Marked to" as its end, both in the browser's zone, converted to UTC.
- Sortable: Content (`title`) and Marked (`markedOn`, default newest first). Page size 50; more on scroll.
- Row menu: "Open content" for everyone. "Add to release…" (task 7) and "Remove eligibility", last and destructive, need Manage. For redirects the Revision column is "-".
- Remove eligibility asks: title "Remove eligibility?", text "<title> leaves the list and can no longer be added to a release. <marking user> will be notified. To bring it back, it must be marked eligible again."
- Empty: "No eligible content", "Content users mark finished revisions in Headless CMS and Website Builder." With search or filters: "Nothing matches" and a "Clear filters" button that clears both.

- [ ] **Step 1: Write the failing tests**
  - Routes (render with the real `AdminConfig`, as `app-workflows/src/presentation/permissions/SecurityPermissions.test.tsx`)
    - "without the license there is no menu, route or permission group"
    - "Releases comes right after Website Builder"; "it is there without the Website Builder menu"
    - "View releases shows two entries, Manage releases three, Mark content eligible alone none"
    - "/content-releases/eligible and /content-releases/settings do not open the detail screen"
  - Presenter
    - "sends search, filters, sort and cursor to the server": `where` `{ search: "summer", type: "cmsEntry", modelIds: ["article"], action: "publish", publishingUserIds: ["u1"] }`, `sort` `"title_ASC"`
    - "a day range covers both days in the browser's zone": with `TZ=Europe/Zagreb`, from and to 2027-01-10 → `"2027-01-09T23:00:00.000Z"` and `"2027-01-10T22:59:59.999Z"`
    - "changing the type to Page drops the model filter"
    - "removing eligibility reloads the list"; "a refused removal shows the server's message and keeps the row"
    - "failing filter options leave the list usable"
  - View: "shows a redirect with - as revision"; both empty states; "Clear filters empties search and inputs"; "Open content opens the item's content path"; "a user with View sees only Open content"
- [ ] **Step 2: Run them** by file. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the Releases menu and the eligible content list`

### Task 5: Release list

**Files:**
- Create `src/admin/presentation/releaseList/`: `abstractions.ts`, `ReleaseListDataSource.ts`, `ReleaseListPresenter.ts`, `feature.ts`, `components/ReleaseListView.tsx`, `ReleaseTable.tsx`, `ReleaseRowMenu.tsx`, `NewReleaseDialog.tsx`
- Test: `__tests__/admin/presentation/ReleaseListPresenter.test.ts`, `components/ReleaseListView.test.tsx`

**Interfaces:**
- Consumes: `ReleaseActions`, `ReleaseStatusLine`, `ReleaseStatusTag` (task 3).
- Produces: `ReleaseListPresenter`; `NewReleaseDialog` with `onCreate(name): Promise<Result<ReleaseDto, …>>`, reused in task 7.

Decisions:
- Columns: Name (link, creator below), Status (tag and status line), Run time, Items, Check (result with count and time; "-" for finished releases). Sortable: Name and Run time; default order is newest first (`createdOn_DESC`).
- Status filter: All, Upcoming (`draft`, `scheduled`), Running, Released, Partially released, Reverted.
- Tags: Draft `neutral-light`; Scheduled `accent-light` with `event.svg`; Running `neutral-dark` with `schedule.svg`; Released `success-light` with `check_circle.svg`; Partially released `warning-light` with `warning.svg`; Reverted `neutral-base-outline`.
- The row menu shows "Open" and the actions of `ReleaseActions` except `addContent`. "Schedule", "Run now", "Undo", "Retry" and the others open the dialogs of tasks 8 and 9; until then the menu has only "Open" and "Check release". The dialogs take a release id, so list and detail use the same ones.
- "New release" asks for the name only, creates the release with the server's defaults and opens it. Steps and settings are edited there.
- While a visible row has an active operation or a running check, the list reloads every 10 seconds, only while no further page was loaded. It uses one list request, not one per row.

- [ ] **Step 1: Write the failing tests**
  - "Upcoming asks for drafts and scheduled releases": `statuses` `["draft", "scheduled"]`; "All sends no statuses"
  - "reloads every 10 seconds while a row is Running, and stops when it is done" (fake timers); "does not reload after a second page was loaded"; "stops when the screen closes"
  - "creates a release with only the name and opens it": variables `{ data: { name: "Spring" } }`, then the detail route with the new id
  - "an empty name cannot be submitted"; "a refused creation keeps the dialog open with the message"
  - View: "shows the status line and the tag of all six statuses"; "a View user has no New release button and only Open in the menu"; "No releases yet with a New release button"; "Nothing matches with Clear filters"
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
    readonly cancelsSchedule: boolean;               // scheduled, and run time, early check or steps differ
}
interface IReleaseDetailPresenter {
    vm: { release: ReleaseDto | null; loading: boolean; notFound: boolean; error: string | null; items: ListPresenter.ViewModel<ReleaseItemDto>; counts: ReleaseItemCountsDto; actions: ReleaseActionState[] };
    init(id: string): void; dispose(): void;
    apply(release: ReleaseDto): void;                // the release returned by a mutation
    refresh(): Promise<void>;
}
```

**Polling.** `getRelease` is asked again while `activeOperation` is set, `check.inProgress` is true or the status is `running`: every 3 seconds, and every 15 seconds while `waitingUntil` is more than 30 seconds away or after a failed request. A failed poll keeps the last data on screen. Each request has a ticket; an answer older than the last mutation is dropped. When the last operation ends, release and items are read once more.

Items reload when the operation or its step changes. While Running they also refresh every 15 seconds, only when no second page is loaded (page size 100): the data source replaces rows by id and does not show the loading state. The interval is long because on DynamoDB each item list loads the whole link model (plan.md, risk 1).

`NotFound` shows "This release no longer exists" with a link to the list; after a delete it goes to the list without that text.

`Check release` needs no dialog: it calls `CheckRelease` and applies the answer, from the header and from the row menu of task 5.

**Page.** `ListView` without a sidebar, next to a `SidePanel`. The name is the header title with the status tag, and "N failed" or "N not restored" after it. Alerts, progress and the item filter use the `filters` slot. The item filter is a `SegmentedControl` with counts from the API:

| Status | Filters |
| --- | --- |
| draft, scheduled | All, Errors, Warnings (`checkSeverity`) |
| running, released, partiallyReleased | All, Failed, Skipped, Changed (`runOutcome` `"succeeded"`) |
| reverted | All, Restored, Not changed, Not restored (`undoOutcome`) |

Item columns: Content (title, model or path, type), Revision ("-" for redirects), Action, Publishes as, then Check on draft and scheduled, else Result, and the row menu (none while Running). Check: "Ready" for `"ok"`, the messages of the findings with the worst severity's color, "Not checked" for null. When the release says `notChecked`, the last findings stay visible in grey.

Check alert: failed "N errors. Fix them before the release can run." with "Show errors", which sets the filter; unavailable steps are named in it, as they belong to no item; passed "Ready to run. Checked <time>", with the number of warnings; in progress "Checking…".

**Settings.** One form with one "Save" button, shown while there are changes. Saving each keystroke would cancel a schedule and start a check every time.

- Name; Run time (optional, "Empty: run manually", names the browser's zone); Early check: "15 minutes", "30 minutes", "1 hour", "4 hours" before; Notify; If items fail: "Keep what succeeded" and "Revert everything", disabled with a note when "Release Content" is not in the steps; Steps.
- Saving a Scheduled release with `cancelsSchedule` asks first: "Save and cancel the schedule? The release goes back to Draft. The run time is kept."
- The draft takes the server's values on load and after a save; while it is dirty, polls do not touch it.
- Steps: handle, label, description, "Move up", "Move down", "Remove"; "Add step" lists `getAvailableSteps` without the ones in use. The last step cannot be removed: "A release needs at least one step." A step with `available: false` shows its id when it has no label and the tag "Not available"; it can be moved and removed.
- With "Release Content" missing, an info alert says "Nothing is published or unpublished, because "Release Content" is not in the steps."
- Without "Manage releases", and for Running and finished releases, the same facts are read-only rows with a "Read only" tag. Names come from one `ListReleaseUsers` call; an id without a user shows "Deleted user".

- [ ] **Step 1: Write the failing tests**
  - `ReleaseSettingsDraft`: "changes holds only what differs"; "setting a value back makes it clean"; "adding, removing and moving steps keeps the order given"; "a step can be added once"; "the last step cannot be removed"; "name, recipients and onFailure do not cancel the schedule; run time, early check and steps do"; "on a Draft nothing cancels"; "a blank name is an error"
  - Detail presenter (fake timers)
    - "polls every 3 seconds while running and stops when done"; "polls while a check is in progress"; "every 15 seconds while a step waits"; "keeps the data after a failed poll and goes on"
    - "drops a poll that was sent before a mutation"
    - "reloads the items when the step changes and when the operation ends"; "the refresh while running keeps the rows on screen, and does not run after a second page"
    - "a missing release is notFound"; "dispose stops polling"
    - "each filter sends its where": Errors → `{ checkSeverity: "error" }`, Not restored → `{ undoOutcome: "failed" }`
  - Settings presenter: "a poll does not overwrite unsaved changes"; "saving sends only the changes and applies the answer"; "saving a scheduled release with a new run time asks first, and cancel saves nothing"; "a refused save keeps the values and shows the message"; "searching users asks the server and keeps the selected ones listed"
  - Detail view: one rendering test per status for tag, columns and read-only settings; "Show errors sets the filter"; "names an unavailable step in the alert"; "a View user sees no Save, Add content or action"; "a run time is shown in the browser's zone": `TZ=Europe/Zagreb`, `"2027-01-10T08:00:00.000Z"` shows 09:00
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
- **From one item (2b):** the header names the item, its type, revision and action. Below: a search field, "New release", then Draft and Scheduled releases (`statuses: ["draft", "scheduled"]`, newest first, 50 per page) with run time and item count. Clicking a row adds the item and closes. Scheduled rows say "Adding content cancels the schedule."; rows with an active operation are disabled. "New release" opens `NewReleaseDialog`, then creates, adds and opens the release. If adding fails after creating, the new release opens anyway and the message is shown.
- After adding: toast "Added to <release>" with the link "Open release", and the list reloads.
- **From a release (4c):** `OverlayLayout` with the list of task 4 plus checkboxes and an Action column, without a row menu. Bar: "Add content to <release>", "N selected", "Cancel", "Add N items". On a Scheduled release an info alert says that adding returns it to Draft.
- `ListPresenter` clears its selection on every search and filter change (`requery` in `ListPresenter.ts`). `AddContentPresenter` therefore keeps its own `Set` of ids: what the table reports replaces only the ids of the rows on screen.
- One item is added in the request, two or more in the background. The overlay closes at once; the detail page shows "Adding items, N of M". Items that could not be added are listed afterwards from `operationReport`, in a closable warning: title and reason per item.
- **Remove from release:** at once on a Draft. On a Scheduled release it asks: "Remove <title>? The schedule is cancelled and the release goes back to Draft. The item returns to the eligible content."

`SkippedReasonText`: `alreadyEligible` "Already in the eligible content", `inOtherRelease` "In another release", `ownSchedule` "Has its own schedule", `notEligible` "No longer eligible", `busy` "Was being changed".

- [ ] **Step 1: Write the failing tests**
  - Add to release: "lists only drafts and scheduled releases"; "adds, closes, reloads the list and offers Open release"; "New release creates, adds and opens it"; "when adding fails after creating, the new release opens with the message"; "a refused add keeps the dialog open and shows the message": `ContentReleases/Release/Busy`; "a release with an active operation cannot be clicked"
  - Add content: "keeps the selection across a search": select `a`, search, select `b` → `["a", "b"]`; "unticking a visible row removes only that one"; "select all adds the visible rows"; "sends all ids in one call"; "Add is disabled with nothing selected"
  - "shows the skipped items with their reasons, and closing hides them"
  - Remove: "a Draft removes without asking"; "a Scheduled release asks, and cancel changes nothing"; "a Running or finished release offers only Open content or no menu"
- [ ] **Step 2: Run them** by file. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add and remove release content in the admin`

### Task 8: Schedule, run now, cancel schedule, delete, clone

**Files:**
- Create `src/admin/presentation/releaseDialogs/`: `abstractions.ts`, `ReleaseDialogsPresenter.ts`, `feature.ts`, `components/ReleaseDialogs.tsx`, `ScheduleDialog.tsx`, `RunNowDialog.tsx`, `CancelScheduleDialog.tsx`, `DeleteReleaseDialog.tsx`, `ReleaseSummary.tsx`
- Modify the row menu of task 5 and the header actions of task 6
- Test: `__tests__/admin/presentation/ReleaseDialogsPresenter.test.ts`, `components/ReleaseDialogs.test.tsx`

**Interfaces:** Produces: `ReleaseDialogsPresenter` with `open(action: ReleaseActionId, releaseId: string)`, `close()`, `confirm(): Promise<ReleaseDialogOutcome>`, `vm.dialog`; `type ReleaseDialogOutcome = { type: "updated"; release: ReleaseDto } | { type: "cloned"; release: ReleaseDto } | { type: "deleted"; finished: boolean } | { type: "refused"; message: string }`. The screens decide where to go. Task 9 adds its dialogs here.

On opening, the presenter reads the release again. For Schedule and Run now it also makes one `listReleaseItems` call with `{ checkSeverity: "warning" }`, limit 100: its counts cover the whole release, and its rows are the warnings.

| Dialog | Content | Buttons |
| --- | --- | --- |
| Schedule "<name>"? | Run time with the zone's short name; early check time and number of people notified, or "The early check is skipped, because its time has passed."; summary | Cancel · Schedule for <time> |
| Run "<name>" now? | "Runs now instead of at <time>." when Scheduled; "The final check runs first. If it fails, nothing runs and the release is a Draft again."; summary | Cancel · Run now |
| Cancel the schedule? | "The release won't run at <time>. It goes back to Draft with its items and run time." | Keep schedule · Cancel schedule |
| Delete "<name>"? | "Its N items go back to the eligible content." | Cancel · Delete release |

Summary: the lines of `ItemCounts`; the steps by name in order; "If items fail: …", only with "Release Content"; the warnings per item, "and N more" above 100. Without "Release Content": "Nothing is published or unpublished."

- Schedule and Run now answer at once with a check or operation in progress; the page then shows the progress. A schedule that fails later appears as the failure report of kind `scheduling` (task 9).
- Clone asks nothing. It opens the new Draft, which shows "Cloning, N of M" and then the items left out, with their reasons.
- Delete goes to the list: "Release deleted", or "Deleting the release…" when the API answers `false`.
- Every refusal closes nothing: the message of `ReleaseErrorText` is shown in the dialog and the release is read again. If the action is no longer offered, the confirm button is disabled.

- [ ] **Step 1: Write the failing tests**
  - "Schedule shows the time in the browser's zone, the counts, the steps and the warnings"; "150 warnings show 100 and 'and 50 more'"
  - "a run time 10 minutes ahead with a 30-minute early check says that the check is skipped"
  - "without Release Content the summary says that nothing is published, and hides If items fail"
  - "Run now on a Scheduled release names the time it replaces"
  - "a run time that is too close shows the text of runTimeTooClose and keeps the dialog open"
  - "the scheduled run starts while the dialog is open": the answer is `ContentReleases/Release/Busy` → message shown, release read again, confirm disabled
  - "clone opens the new release"; "delete with `false` goes to the list and says it is being deleted"
  - "a double click sends one request"
- [ ] **Step 2: Run them** by file. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): schedule, run, delete and clone releases in the admin`

### Task 9: Progress, run history, retry and undo

**Files:**
- Create in `src/admin/presentation/releaseDetail/components/`: `RunProgressBlock.tsx`, `FailureReportAlert.tsx`, `RunResultAlert.tsx`, `RunHistory.tsx`
- Create in `src/admin/presentation/releaseDialogs/components/`: `UndoDialog.tsx`, `RetryDialog.tsx`, `RetryUndoDialog.tsx`, `ChangedItems.tsx`
- Modify `ReleaseDialogsPresenter.ts`, `ReleaseDetailView.tsx`, `ReleaseSettingsReadOnly.tsx`
- Test: `__tests__/admin/presentation/ReleaseUndoDialogs.test.ts`, `components/RunHistory.test.tsx`, `components/RunProgressBlock.test.tsx`, `components/RunAlerts.test.tsx`

**Progress** (4e, design changes 18 and 22): title, `ProgressBar` with "N of M", and one line per step with its state. The same block for run, retry, undo, retry undo, automatic revert, adding, cloning and deleting. While `CurrentRun.isFinalCheck`: "Final check is running. Nothing has been changed yet."

**Alerts:**

| State | Text |
| --- | --- |
| Partially released, failed items | warning: "N items failed. The others are live." with "Show failed" |
| Partially released, a step stopped | warning: "<step> stopped the release: <message>. The content stays live." |
| A step failed with "continue" | warning line: "<step> failed: <message>. The release went on." |
| Reverted | info: "Undone <time> by <user>." With unresolved failures, warning: "N could not be restored." |
| Draft, report `finalCheck` | danger: "The final check failed <time>. Nothing was published." with the error count |
| Draft, report `autoRevert` | danger: "The run failed <time> and everything was put back." and the failed items of that run |
| Draft, report `step` | danger: "<step> stopped the run <time>: <message>. Nothing was published." |
| Draft, report `license` | danger: "The release did not run <time>, because there is no valid license." |
| Draft, report `scheduling` | danger: "The release could not be scheduled: <message>" |
| `operationReport.error` (change E) | danger, closable: "The undo did not start: <message>", "The retry did not start: <message>" |

Without "Release Content", texts about content are left out.

**History** (in the panel, newest first, one `Accordion` item per run): kind and trigger, who, start and end, outcome. Inside, per step: state, time range, error, for "Release Content" the counts and the first 100 failed items ("and N more"), then an automatic revert. The undo record of the release is the top entry.

**Undo** (5b): when the run ended, "Undo is available until <time>" only with a deadline, "N items go back to their state before the run. Failed and skipped items are left alone.", "The undo of these steps runs too, if they have one: …", and the changed items: "Undo overwrites these changes". Shows the first 100 and "and N more". Buttons: Cancel · Undo release.

**Retry** (design change 20): a choice between "Continue from "<step>"" (default; `from: "failure"`) and "Run all steps again" (`from: "start"`), with the note "Items that already succeeded are not changed." and the changed items. Buttons: Cancel · Retry.

**Retry undo**: lists the items with `undoOutcome` `"failed"` that are not dismissed (100 per page, "Load more") and the failed, not dismissed step undos, each with its error and a checkbox. "Dismiss selected" keeps the dialog open with the rest and closes it when nothing is left; "Retry undo" tries all that are left. Note: "Dismissed items stay as they are now."

- [ ] **Step 1: Write the failing tests**
  - Progress: "shows the final check, not the results of the run before"; "shows a waiting step with its time"; "a running undo keeps the Released tag and shows the progress"; "an automatic revert has its own title"
  - Alerts: one test per row; "the report disappears when the release is scheduled"; "a step failure with continue does not hide that the release is Released"
  - History: "groups steps per run, newest first"; "shows 100 of 130 failed items and 'and 30 more'"; "names the user who scheduled a scheduled run"
  - Undo: "lists the changed items and says that they are overwritten"; "with the window off it shows no deadline"; "an undo refused because a target is in a Running release shows the message", once as the answer of the mutation and once as `operationReport.error`: `ContentReleases/Target/Busy`
  - Retry: "names the step it continues from and sends `failure` by default"; "Run all steps again sends `start`"; "a missing step is refused with the message": `ContentReleases/Step/NotAvailable`; "is offered when only a step failed"
  - Retry undo: "dismissing two items and one step sends their ids": `{ linkIds: ["l1", "l2"], stepIds: ["build"] }`; "dismissed ones are not listed"; "closes when nothing is left"
- [ ] **Step 2: Run them** by file. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): show progress and history, retry and undo releases`

### Task 10: Global settings page

**Files:**
- Create `src/admin/presentation/globalSettings/`: `abstractions.ts`, `GlobalSettingsPresenter.ts`, `feature.ts`, `components/GlobalSettingsView.tsx`; modify `ReleasesRoutes.tsx`
- Create `src/admin/domain/UndoWindow.ts`: `static fromMinutes(minutes: number | null)`, `static fromHours(text: string)`, `readonly minutes: number | null`, `readonly hours: string`, `readonly error: string | null`
- Test: `__tests__/admin/domain/UndoWindow.test.ts`, `__tests__/admin/presentation/GlobalSettingsPresenter.test.ts`, `components/GlobalSettingsView.test.tsx`

Copy `background-tasks/src/admin/presentation/BackgroundTaskSettings/` for the screen (`SimpleForm`, `CenteredView`). Fields: `Switch` "Limit how long a release can be undone" and "Hours" (decimals allowed, stored as whole minutes); then "Defaults for new releases": early check, Notify (`UserPicker` of task 6; "Empty: the person who creates the release"), If items fail. Notes: "Applies to runs that start from now on." and "Existing releases do not change."

- [ ] **Step 1: Write the failing tests**
  - `UndoWindow`: 360 → `"6"`; 90 → `"1.5"`; `"0"` and `"abc"` → error; null → no limit
  - "turning the limit off saves `undoWindowMinutes: null`"; "turning it on again suggests 6 hours"
  - "saves only what changed"; "a refused save shows the message and keeps the values": `ContentReleases/Settings/ValidationError`
  - "without Manage releases neither the menu entry nor the page is available"
- [ ] **Step 2: Run them** by file. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the release settings page`

### Task 11: Notification rows

**Needs phase 7 and contract change C.**

**Files:**
- Modify `packages/notifications/src/admin/types.ts` (six types; `path` on `NotificationLink`), `src/admin/features/api/NotificationsGateway.ts` (`path` in the fields), `src/admin/presentation/notifications/components/NotificationItem.tsx`
- Create `packages/notifications/src/admin/domain/ReleaseNotificationStyle.ts`
- Test: `packages/notifications/__tests__/admin/NotificationItem.test.tsx`; its svg stub and alias in `packages/notifications/vitest.config.ts`, as in activity-log

`notifications` must not depend on `content-releases`. A row of the six types shows `title` as its whole first line, without "<actor> did", then the snippet. In place of the avatar it has an icon: red (`error.svg`) for the early check, final check and failed run, grey (`info.svg`) for withdrawn, replaced and eligibility removed. The other five types stay as they are.

Clicking marks it read, closes the panel and opens `link.path` with `RouterGateway.pushState`. Without a path, or for the five release rows when the flag `contentReleases` is off, it only marks it read: the row is an old message, but its screen is not there.

- [ ] **Step 1: Write the failing tests**
  - Table test over the six types: icon tone, first line equal to `title`, and the path that opens: `/content-releases/r1` for five, the content path for `releaseEligibilityRemoved`
  - "without the license a release row is marked read and opens nothing"; "removed eligibility still opens the content"
  - "a mention still shows its actor and opens the entry"
- [ ] **Step 2: Run** `yarn test packages/notifications/__tests__/admin/NotificationItem.test.tsx`. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run it and `packages/notifications/__tests__/admin/notificationsUseCases.test.ts`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(notifications): show release notifications`

### Task 12: Role permissions

**Files:**
- Create `src/admin/domain/ReleasesRoleAccess.ts`, `src/admin/presentation/permissions/ReleasesRolePermissions.tsx`, `SecurityPermissions.tsx`; modify `src/admin/Extension.tsx`
- Test: `__tests__/admin/domain/ReleasesRoleAccess.test.ts`, `__tests__/admin/presentation/components/ReleasesRolePermissions.test.tsx`

A custom element, because the built-in renderer shows an access-scope select per permission and the design has three checkboxes. Copy `app-workflows/src/presentation/permissions/` (`SegmentedControl` and `Checkbox`, `usePermissionValue`).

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

- Group "Content Releases", label "Content Releases access": No access, Full access, Custom. Each checkbox has its text from spec section 10; "Mark content eligible" adds "Also needs the right to publish the content (redirects: to edit them)."
- "Manage releases" ticks and disables "View releases"; only `contentReleases.manage` is written.
- "Custom" with nothing ticked writes no permission and would read back as "No access". The component therefore remembers that Custom was chosen until the form closes.

- [ ] **Step 1: Write the failing tests**
  - "reads and writes each combination": none → `[]`; full → `[{ name: "contentReleases.*" }]`; mark and view → two entries; manage → `[{ name: "contentReleases.manage" }]`
  - "keeps the permissions of other apps, in order"; "a role with `*` is shown as Full access, disabled, and nothing is written"
  - "choosing Custom keeps the checkboxes open with nothing ticked"; "opening a role does not call onChange"
  - "Manage releases ticks and locks View releases; unticking it restores the earlier choice of View"
  - "without the license the group is not registered"
- [ ] **Step 2: Run them** by file. Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the role permissions`

## Done when

- [ ] Screens 2–8 exist with the differences listed in this plan, and every row of spec section 8 is covered by the `ReleaseActions` table test.
- [ ] In a running admin with real data: create a release, add an entry, run it, watch the progress, undo it. Then the same with "Release Content" removed and one fake step, and once with a user who has only "View releases".
- [ ] `yarn test packages/content-releases` and `yarn test packages/notifications` pass with no skipped admin tests; `yarn check -p` passes for both packages.
- [ ] The designer's answers to questions 1, 2, 4, 5 and 7 replace the defaults, or the defaults are confirmed.
