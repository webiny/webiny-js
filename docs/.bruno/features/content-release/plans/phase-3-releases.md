# Content Releases Phase 3: Releases Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a release manager create, edit, fill, check, clone and delete releases through a GraphQL API that is stable enough for the admin.

**Architecture:** Requests change one item at a time under the release's lock and check only that item. Everything that touches many items (adding several, deleting, cloning, the full check) is a background task. Whether a stored check still counts is decided by its token, so events outside the release can reset it without the lock.

**Tech Stack:** as phase 2, plus `TaskDefinition`, `TaskHandler` and `TaskService` from `@webiny/api-core/features/task` (`@webiny/background-tasks` for the controller types).

**Spec:** [spec.md](../spec.md) sections 4, 5, 8 (editing, delete, clone). Master plan: [plan.md](../plan.md). Names: [contracts.md](./contracts.md).

## Global Constraints

- All constraints of [phase 1](./phase-1-foundation.md) and [phase 2](./phase-2-marking-cms.md), and the rules in contracts.md.
- No storage or network calls inside loops, except in background tasks. So a request adds exactly one item; adding two or more is always a task.
- There is no item limit per release.
- A run consists of ordered steps. Each release has its own list; there is no order in code. At least one step is required, and each step can be used once per release.
- Without "Release Content" nothing is published or unpublished, the release shows its items without an action, and it may have no items.
- Errors block "Schedule" and "Run now". Warnings do not. References and the publishing user's current rights are not checked.
- Everything here needs "Manage releases", except reading, which needs "View releases" or "Manage releases".
- A task never holds a CMS record across a lock: it reads release and link records only after their lock is held.

## Review Focus

1. An outside event resets the check while a full check is finishing: the old result must not become valid (task 2).
2. The background task is killed halfway through adding, deleting or cloning, and runs again (tasks 4 and 5).
3. Two managers add the same eligible item to two releases at the same moment (task 3).
4. The last item is removed: the release shows "not checked", not "passed" (task 2).
5. An item is withdrawn while the full check reads the items (task 2).

## Not in this phase

Scheduling, cancelling and the scheduler jobs (phase 5): here a release becomes Scheduled only in tests, through the repository. Runs, retry, undo, `runs`, `undoDeadline`, the watchdog (phase 4): finished releases are seeded in tests. Until phase 4 an interrupted task is resumed only where the background-task runtime does it itself (standalone); on AWS the release stays busy. Do not release phase 3 without phase 4.

---

### Task 1: Create, edit and read a release

**Files** (all tasks work in `packages/content-releases` unless noted):
- Create `src/api/features/releases/CreateRelease/`, `UpdateRelease/`, `GetRelease/`, `ListReleases/`
- Create `src/api/domain/ReleaseSteps.ts`, `src/api/features/steps/ReleaseStep/` (abstraction), `src/api/features/steps/ReleaseContent/ReleaseContentStep.ts`, `src/api/features/steps/GetAvailableSteps/`
- Create `__tests__/api/__helpers/FakeStep.ts`: a step with a given id and label
- Modify `ContentReleaseRepository`: `list`; `src/api/features/settings/UpdateReleaseSettings/` (the rule for unknown steps)
- Test: `__tests__/api/releases/createRelease.test.ts`, `updateRelease.test.ts`, `listReleases.test.ts`, `__tests__/api/steps/availableSteps.test.ts`; extend `__tests__/api/settings/settings.test.ts`

**Interfaces:**
- Consumes: phase 1 domain, repositories and settings; `ReleaseReturnedToDraftEvent` (phase 2).
- Waits for the owner's approval of `ReleaseStep` (contracts.md, "Needs approval").
- Produces: the four use cases; `ReleaseView`; `ReleaseStep` (re-exports `ReleaseStepResult` of phase 1), `ReleaseSteps`, `GetAvailableStepsUseCase`.

Decisions:
- Defaults come from the settings record, the steps in order included (D116). No default recipients there means the current user (spec section 4, "Notify").
- `ReleaseContentStep` is registered now, with its own internal token, its id, label "Release Content", description and `timeLimitInMinutes: 0` (ignored for this id). Its `execute` throws until phase 4; nothing calls it in this phase.
- Create and update refuse a step id that is not registered, with `ReleaseStepNotAvailableError`. On create this applies only to steps the caller gave: a default step that is no longer available is copied, and the check reports it, so that a missing build step is noticed (D116). On update this applies only to steps that are new in the list: a release that already holds a step whose package was removed can still be renamed or reordered, and the check reports the step. `UpdateReleaseSettings` has the same rule as update for the default steps.
- `create` first stores a check token, then the release. `ContentRelease.create` gets the token and `ReleaseSteps.findUnavailable(steps)`, from which it builds `ReadinessCheck.empty`.
- `UpdateRelease` takes the release lock for every change, also for the name alone, because a run saves the same record. It reads, applies `updateSettings`, resets the token when `resetsCheck`, saves, and publishes `ReleaseReturnedToDraftEvent` when `returnedToDraft`. Restarting the check is added in task 2.

- [ ] **Step 1: Write the failing tests**
  - "a name is enough": status `"draft"`, early check 30, `onFailure` `"keep"`, recipients are the current user, `steps` `["releaseContent"]`, `itemCount` 0, `checkStatus` `"notChecked"`
  - "uses the global defaults": settings with 60, `["user-2"]`, `"revert"` and the steps `["build", "releaseContent"]` → the release has them, the steps in this order; "changing the defaults later does not change the release", its steps included
  - "given values win over the defaults"; "an explicitly empty recipient list stays empty"
  - "rejects an empty name", "accepts a run time in the past"
  - Update of a Scheduled release: name, recipients and onFailure keep `"scheduled"` and the check token; run time, early check and steps give `"draft"`, a new token, the event, and the new run time
  - Steps: "a new release starts with the default steps"; "an unavailable default step is copied and the check reports it": it is in `unavailableStepIds`; without "Release Content" `checkStatus` is `"failed"`, with it `"notChecked"` until the release has an item, then `"failed"`; "adds, removes and reorders steps"; "Release Content can be removed, also when the release has items": the items stay; "an empty list and a repeated step are refused": `ContentReleases/Release/ValidationError`; "a given unknown step is refused": `ContentReleases/Step/NotAvailable`; "a step whose package was removed can stay, be moved and be removed, but not be added again"
  - Global settings: "an unknown step is refused as a new default": `ContentReleases/Step/NotAvailable`; "a default step whose package was removed can stay, be moved and be removed, but not be added again"
  - `getAvailableSteps`: "lists Release Content and every registered step with label and description"; "two steps with one id are listed once"; "a step cannot replace Release Content": three fakes with the id `releaseContent`, one registered before the main extension, one after it, and one with `registerInstance` → the list has one entry, the built-in one; "needs Manage releases"
  - "a finished and a Running release cannot be edited": `ContentReleases/Release/NotEditable`, for the Running one also while its operation key is set (contracts.md, rule 7)
  - "a locked release is refused": `ContentReleases/Release/Busy`; "so is one with an active operation"
  - "needs Manage releases" for create and update; "View releases can read"
  - List: "filters by two statuses", "searches the name without regard to case", "sorts by creation, name and run time", "pages with a cursor", "reads the check tokens of a page with one call"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.** The list copies the primary re-read of `ReleaseLinkRepository.list`.
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): create, edit and list releases`

### Task 2: Readiness check

**Files:**
- Create `src/api/features/check/CheckItems/`, `StartFullCheck/`, `CheckRelease/`; extend `ApplyItemChange/` from phase 2
- Create `src/api/features/tasks/CheckReleaseTask.ts` and `feature.ts` (copy the structure of `activity-log/src/api/features/purgeActivity/PurgeActivityRecordsTask.ts`)
- Modify `UpdateRelease` (start a full check when `resetsCheck`)
- Create `__tests__/api/__helpers/RecordingTaskService.ts` and `FakeTaskController.ts` (copy `packages/activity-log/__tests__/api/integration/RecordingTaskService.ts` and `packages/activity-log/__tests__/api/support/FakeTaskController.ts`). `RecordingTaskService` also records `delay`
- Test: `__tests__/api/check/checkItems.test.ts`, `applyItemChange.test.ts`, `checkReleaseTask.test.ts`; extend `markEligible.test.ts` and `withdraw.test.ts`

**Interfaces:**
- Produces: `CheckItemsUseCase` (phases 4 and 5 use it for the final check), `ApplyItemChangeUseCase`, `StartFullCheckUseCase`, `CheckReleaseUseCase`, task `contentReleasesCheckRelease`.

`CheckItems` groups the links by handler, calls `check` once per handler, and adds the `replaced` finding for links with `isReplaced`. A failing handler fails the check; it is never read as "no findings". Without "Release Content" only the finding `deleted` is kept, because nothing will be published; the handlers need no second method for it.

Unavailable steps are found with `ReleaseSteps.findUnavailable(release.steps)`, in memory, whenever a check is saved. A deployment that removes a step does not reset stored checks; the check before scheduling and the final check find it.

`ApplyItemChange` runs under the release lock:

1. Read the token T0 and note whether the stored check is current for it. Write T1 with `replace(releaseId, T0)`; `null` means an outside change came first: `reset`, and treat the stored check as not current. All this happens before the first write.
2. When the stored check was current and the item stays in the release, check that item alone. A failed check call counts as "not current".
3. Write in the order of contracts.md rule 3, the link together with its new check. The count of the item's action changes by +1 or −1; a replacement that changes the action moves the item from one count to the other.
4. Stored check was current: save the release with `check.withItemChange({ previous, next, unavailableStepIds, token: T1, now })`, then read the token once more; if it is no longer T1, call `StartFullCheck`. Otherwise save the release and call `StartFullCheck`.

`StartFullCheck` resets the token, saves `ReadinessCheck.started(token)`, and triggers the task. `TaskService` is an optional dependency, because event handlers resolve this class while an entry is saved (see `ActivityPurgeScheduler.ts`); without it, or when the trigger fails, it saves `ReadinessCheck.stopped` and logs the error, so the screen does not show a check in progress. The task is triggered with `TASK_START_DELAY_SECONDS`, which gives DynamoDB time to show the change that caused the check. It also starts for a release whose counts are 0: a crash during the first add leaves an item in the release while the counts say it is empty, and only the task corrects that. A release that really has no items ends as "not checked" with "Release Content", and with the result of its steps without it.

One iteration of the task saves the results of the previous pass and checks the next one:

1. **Save**, when `input.results` is not empty: take the release lock (busy: wait, see contracts.md). Read the token; if it is not the task's own, stop. Load the links of the results. Skip a link that is missing, is in another release or has another `revisionId`; save the others with `link.withCheck(…)`. Save the release with `withProgress(now)`. Release the lock.
2. **Check:** take the next `CHECK_PASS_SIZE` ids from the item index, load the links, drop those of another release, call `CheckItems`, and `continue` with the results, counts and cursor in the input.
3. **Finish**, after the last pass was saved, under the same lock: save `ReadinessCheck.completed`.

Why this is safe: a link in a release changes only under that release's lock and after its token changed. An unchanged token under the lock therefore means that no link has changed since the task started. The save happens in a later iteration than the check on purpose: each iteration has its own container, so the links are read again from storage and not from the DataLoader that the check filled.

`itemCount` is compared with the number of links seen. More seen: correct it at once. Fewer: start over after 2 seconds, at most 3 times, then accept what was seen, correct it and log a warning. The task counts the links per action (`seen`), so a correction sets `publishCount` and `unpublishCount`, also when only the split between them is wrong. This covers the delayed DynamoDB index, a stale release record during quick changes, and a crash between two writes.

When the task fails, is aborted or reaches its maximum iterations (`onError`, `onAbort`, `onMaxIterations`), it saves `ReadinessCheck.stopped` if the token is still its own and the lock is free. If it cannot, `isInProgress` ends by itself after 15 minutes without progress.

- [ ] **Step 1: Write the failing tests**
  - `CheckItems`: "returns a result for every link, ok without findings"; "adds an info finding to a replaced item"; "an error and a warning give severity error with both findings"; "a failing handler fails the call"; "calls each handler once for 200 items"; "without Release Content an invalid, unapproved item is ok and a deleted one is an error"
  - `ApplyItemChange`
    - "checks only the changed item": 10 items, one change → `check` was called with 1 link
    - "adds, replaces and removes an item's counts": errors 0 → 1 → 0
    - "keeps the counts per action": 2 publish and 1 unpublish; add an unpublish item, remove a publish item, replace an unpublish item by a publish one → 2 and 1
    - "starts a full check when the stored check was not current"
    - "starts a full check when an outside change arrives during the item check": the fake handler resets the token inside `check` → status `"notChecked"`, one task triggered
    - "changes the token before the first write": record the order of writes for all four kinds
    - "a crash after any single write leaves the check notChecked": fail each write in turn; a Scheduled release never has `checkStatus` `"passed"` afterwards
    - "removing the last item gives notChecked"
    - "a crash during the first add": the save of the release fails after the link was saved → `itemCount` 0 with one item in the index; `checkRelease` sets it to 1 and checks the item. The same, but the item is removed first → `itemCount` 0, not −1
    - "returns a Scheduled release to Draft with one ReleaseReturnedToDraftEvent"
  - Task
    - "checks 450 items in three passes and stores the counts"
    - "saves a pass in the next iteration, not in its own": after the first `continue` no link has a check
    - "a link that changes while it is checked keeps the change": inside the fake handler's `check`, one link is replaced and one withdrawn → the replacement keeps its revision, title and user, the withdrawn record stays deleted, no old result is stored
    - "does not save a result when the token changed": the release still has the newer check
    - "waits for a busy release": returns `continue` after 30 seconds with the same input; "finishes after a crashed owner's lock expired, within its maximum iterations"
    - "starts over when items are missing, then corrects the count after 3 attempts"; "corrects a count that is too low at once"; "corrects a wrong split between publish and unpublish"
    - "a failed trigger, a task error and the maximum iterations leave the check stopped": `checkInProgress` false; "a check without progress for 15 minutes is no longer in progress"
  - `CheckRelease`: "needs Manage releases"; "is in progress until the task finishes"; "passes with warnings, fails with one error"; "is refused for a finished release": `ContentReleases/Release/InvalidStatus`; "an empty release starts the task and stays notChecked"; "without Release Content an empty release passes"; "a step that is not registered fails the check and is named in `unavailableStepIds`"; "removing Release Content starts a new check, which clears the errors that only matter for publishing"
  - "an entry update that withdraws an item works without a TaskService"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`, and the phase 2 tests of both packages again. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): check releases for readiness`

### Task 3: Add and remove one item

**Files:**
- Create `src/api/features/releases/AddItems/`, `RemoveItem/`
- Test: `__tests__/api/releases/addItem.test.ts`, `removeItem.test.ts`

**Interfaces:**
- Consumes: `ApplyItemChangeUseCase`.
- Produces: `AddItemsUseCase` (one item here, several in task 4), `RemoveItemUseCase`.

Locks: link, then release. `ApplyItemChange` does the writes.

- [ ] **Step 1: Write the failing tests**
  - "an added item leaves the eligible list and is in the release": link `"inRelease"`, `itemCount` 1, listed in the index, its check is stored
  - "adding to a Scheduled release returns it to Draft and keeps the run time"
  - "a Running and a finished release accept no items": `ContentReleases/Release/NotEditable`
  - "an item that is already in a release is refused": `ContentReleases/Link/NotEligible`
  - "content that a retry or undo of another release changes can still be added and removed" (a placed marker; contracts.md, "Content locked by a retry or undo"): the item check has no finding for it
  - "two releases adding one item at the same moment give one owner": exactly one call succeeds; the link's `releaseId`, the index and both `itemCount`s agree
  - "keeps the action from when it was marked": the revision went live after marking → action still `"publish"`, check has the warning `alreadyPublished`
  - "a removed item is eligible again, with its action and publishing user": `isReplaced` and check cleared, claim still there
  - "removing from a Scheduled release returns it to Draft"; "removing while Running is refused"
  - "removing an item of another release is refused": `ContentReleases/Link/NotFound`
  - "an empty list of ids is refused": `ContentReleases/Release/ValidationError`
  - "a repeated id counts once"
  - "both need Manage releases, and no right on the content"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add and remove release items`

### Task 4: Add several items, and delete a release

**Files:**
- Modify `AddItems`; create `src/api/features/releases/DeleteRelease/`
- Create `src/api/features/tasks/AddItemsTask.ts`, `DeleteReleaseTask.ts`
- Test: `__tests__/api/releases/addSeveralItems.test.ts`, `deleteRelease.test.ts`

**Interfaces:** Produces: tasks `contentReleasesAddItems`, `contentReleasesDeleteRelease`; `DeleteReleaseUseCase`.

Shared shape of the operation tasks (also task 5):

1. The use case takes the release lock, reads, calls `startOperation`, writes the operation key (`false` → `ReleaseBusyError`), resets the check token, saves, releases the lock, triggers the task. If the trigger fails, or there is no `TaskService`, it takes the operation back and returns the error.
2. Each iteration takes the release lock with `TASK_LOCK_TTL_MS`; busy → wait as contracts.md says. It reads the release and stops as done when `activeOperation.id` is not its `operationId`, after removing its own operation key.
3. Per item it renews the lock, takes the link's lock (release before link: the exception in contracts.md rule 2; busy: up to 3 tries, then `skipped` with `"busy"`), changes the item, and releases the link's lock. A failed renewal ends the iteration. Every `continue` waits at least `TASK_CONTINUE_MIN_SECONDS`, and a saved release or link is not read again in the same iteration (contracts.md, "Reads after a save"); this holds for the check task too.
4. At the end: `finishOperation(operationId, report)`, save, delete the operation key, then release the lock.

`AddItems` with two or more ids returns a Scheduled release to Draft when it starts, does not check items one by one, saves the counts per action with its progress, and calls `StartFullCheck` once at the end, which corrects them if a crash left them wrong. Items that are no longer eligible are skipped and reported, not an error. An item that is already in this release was added by an earlier attempt: it counts as done, not as skipped. `total` and `done` of all three operations: contracts.md, "Progress".

`DeleteRelease` without items deletes the record at once and returns `deleted: true`. "Without items" means that the counts are 0 **and** the first page of the item index is empty: after a crash during an add the counts can be 0 although an item is in the release, and deleting only the record would leave that item in no release and not eligible. With items the task returns each to the eligible list, then deletes the release record and its check token.

- [ ] **Step 1: Write the failing tests**
  - "two items start a task and the release shows the operation": `activeOperation` `{ type: "addItems", done: 0, total: 2 }`, one triggered task
  - "the task adds all items, updates itemCount and starts one full check"
  - "items that are no longer eligible are skipped and reported": `operationReport.skipped[0].reason` is `"notEligible"`
  - "other changes are refused while the task is open": update, add, remove, delete, withdraw → `ContentReleases/Release/Busy`
  - "running the task again after it stopped halfway adds nothing twice": stop after 3 of 5 items by throwing in the link repository, let the lock expire, run again → 5 items, `itemCount` 5, `done` never above 5, nothing in `skipped`
  - "a change right after the start is refused although the release record is still the old one": only the operation key is set → `ContentReleases/Release/Busy`
  - "a task with an old operation id changes nothing"
  - "every task is triggered with a delay of 2 seconds and never continues with less": table over check, add, delete and clone
  - "a failed trigger leaves the release usable"
  - Delete: "only a Draft can be deleted": the other five statuses → `ContentReleases/Release/InvalidStatus`
  - "an empty Draft is deleted at once"; "the items of a deleted release are eligible again and can be added elsewhere"
  - "a Draft whose counts are 0 but whose index has an item is deleted by the task", and the item is eligible again
  - "deleting continues after it stopped halfway"
  - "needs Manage releases"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add several items and delete releases in the background`

### Task 5: Clone

**Files:**
- Create `src/api/features/releases/CloneRelease/`, `src/api/features/tasks/CloneReleaseTask.ts`
- Modify `ReleaseLink` (`cloneInto`), `ContentRelease` (`cloneOf`)
- Test: `__tests__/api/domain/clone.test.ts`, `__tests__/api/releases/cloneRelease.test.ts`

**Interfaces:** Produces: `CloneReleaseUseCase`, task `contentReleasesCloneRelease`.

Decisions:
- The operation is stored on the new release; the source is only read.
- The clone has the same name, run time, early check, recipients, "If items fail" and steps in the same order, and `clonedFromId`. A step that is no longer available is copied too; the check reports it. The creator is the current user. A run time in the past is kept (spec section 4: it only has to be in the future to schedule).
- Steps of 50 items: read the links, `getOwnSchedules` and `getLiveState` once per handler, the claims with one `getMany`. Then per item, as in `MarkEligible`: lock the new link, claim or take over (with the claimed link's lock), index and create the link, confirm, release the locks. A lost claim or a failed confirm deletes the record and reports the item as `"alreadyEligible"` or `"inOtherRelease"`.
- `targetSavedOn` of a cloned item comes from the live state, not from the old record. The clone pins the content as it is now; otherwise every redirect that was switched since would report `editedAfterMarking`. It stays null for deleted content, which the check reports as `deleted`.
- A claim that already belongs to a link of this new release means an earlier attempt did it: count it as done.
- At the end one full check starts. The counts per action are saved with the progress, as in task 4.

- [ ] **Step 1: Write the failing tests**
  - "clones Released, Partially released and Reverted, not Draft, Scheduled or Running": `ContentReleases/Release/InvalidStatus`
  - "copies the settings and the steps in order, and records the source"; "copies a step that is no longer available, and the check fails"
  - "each item keeps its action and publishing user, with a new id": status `"inRelease"`; `check`, `run`, `runOutcome` and `undoOutcome` are null and `isReplaced` is false although the source has them; the source's records are unchanged
  - "keeps the original action although the content is already in that state": published item → action `"publish"`, finding `alreadyPublished`
  - "leaves out and lists": already eligible → `"alreadyEligible"`, in another open release → `"inOtherRelease"`, own schedule → `"ownSchedule"`; the title is in the report
  - "an item of deleted content is cloned and the check reports deleted"
  - "a redirect switched since the run has no editedAfterMarking finding" (fake handler of type `wbRedirect`)
  - "running the task again after it stopped halfway creates no second record"
  - "marking the same target during the clone gives one open record"
  - "120 items take three schedule lookups"
  - "needs Manage releases"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): clone finished releases`

### Task 6: Release items and the GraphQL API

**Files:**
- Modify `ReleaseLinkRepository`: `countBy`; create `src/api/features/releases/ListReleaseItems/`
- Modify `src/api/graphql/ContentReleasesSchema.ts`; `ReleaseSettingsToGraphQLMapper.ts` (`steps`); create `ReleaseViewToGraphQLMapper.ts`, `ReleaseStepToGraphQLMapper.ts`
- Test: `__tests__/api/releases/listReleaseItems.test.ts`, `__tests__/api/graphql/releases.test.ts`, `packages/content-releases-cms/__tests__/api/graphql/releases.test.ts`

**Interfaces:** Produces: `ListReleaseItemsUseCase` and all phase 3 operations of contracts.md. The admin phases build on this schema: a later change needs contracts.md changed first.

`totalCount` of a list covers one filter per call. The counts per group therefore come from `GetUniqueFieldValuesUseCase`, whose values carry a count (`CmsEntryUniqueValue`): four calls in parallel with `where: { latest: true, values: { releaseId } }`, for `actionAndType`, `checkSeverity`, `runOutcome` and `undoOutcome`.

- [ ] **Step 1: Write the failing tests**
  - "lists only the items of the release"; one test per filter: search, type, action, check severity, run outcome, undo outcome (seed links with stored outcomes); "pages with a cursor"
  - "counts cover the whole release, not the page or the filter": 3 publish and 2 unpublish entries, `limit` 1 → `{ "publish:cmsEntry": 3, "unpublish:cmsEntry": 2 }`
  - "without Release Content the items have no action and are counted by type": `{ "cmsEntry": 5 }`; "adding the step again shows the original actions"
  - "counts the undo outcomes": 1 failed and 2 restored → `{ "failed": 1, "restored": 2 }`; "items without an outcome are not counted"
  - "an item whose check was reset still shows its last findings, while the release says notChecked"
  - "a content path comes from the handler"
  - GraphQL, with real entries: "create, mark, add, check, fix and remove": an entry made invalid through storage gives `check.status` `"failed"` with finding `invalid`; after removing it `"notChecked"` or `"passed"` as the remaining items decide
  - "steps": create with two steps, reorder, read them back with label and `available`; `getAvailableSteps`
  - "default steps": `updateSettings` with two step ids, `getSettings` returns them in order with label and `available`, false for one that is no longer registered
  - "every operation returns the error code of its use case": one unauthorized call per operation → `ContentReleases/Release/NotAuthorized`
  - "the release list shows publish and unpublish counts without another request" (count the storage calls for 1 and for 50 releases → equal); "without Release Content both are null and `itemCount` stays"
  - "without the license none of the operations exist"
  - "limit defaults to 50 and is capped at 100"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement**, one use case per resolver.
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the releases GraphQL API`

## Done when

- [ ] The rules of spec sections 4 and 5 pass on all four storage presets, with no skipped tests. The rules about scheduling and running that those sections mention are tested in phases 4 and 5.
- [ ] The GraphQL schema matches contracts.md, field by field.
- [ ] `yarn check -p` passes for both packages.
