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
- Modify `ContentReleaseRepository`: `list`
- Test: `__tests__/api/releases/createRelease.test.ts`, `updateRelease.test.ts`, `listReleases.test.ts`

**Interfaces:**
- Consumes: phase 1 domain, repositories and settings; `ReleaseReturnedToDraftEvent` (phase 2).
- Produces: the four use cases; `ReleaseView`.

Decisions:
- Defaults come from the settings record. No default recipients there means the current user (spec section 4, "Notify").
- `create` first stores a check token, then the release with `ReadinessCheck.empty(token)`.
- `UpdateRelease` takes the release lock for every change, also for the name alone, because a run saves the same record. It reads, applies `updateSettings`, resets the token when `resetsCheck`, saves, and publishes `ReleaseReturnedToDraftEvent` when `returnedToDraft`. Restarting the check is added in task 2.

- [ ] **Step 1: Write the failing tests**
  - "a name is enough": status `"draft"`, early check 30, `onFailure` `"keep"`, recipients are the current user, `itemCount` 0, `checkStatus` `"notChecked"`
  - "uses the global defaults": settings with 60, `["user-2"]`, `"revert"` → the release has them; "changing the defaults later does not change the release"
  - "given values win over the defaults"; "an explicitly empty recipient list stays empty"
  - "rejects an empty name", "accepts a run time in the past"
  - Update of a Scheduled release: name, recipients and onFailure keep `"scheduled"` and the check token; run time and early check give `"draft"`, a new token, the event, and the new run time
  - "a finished and a Running release cannot be edited": `ContentReleases/Release/NotEditable`
  - "a locked release is refused": `ContentReleases/Release/Busy`; "so is one with an active operation"
  - "needs Manage releases" for create and update; "View releases can read"
  - List: "filters by two statuses", "searches the name without regard to case", "sorts by creation, name and run time", "pages with a cursor", "reads the check tokens of a page with one call"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.** The list copies the primary re-read of `ReleaseLinkRepository.list`.
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): create, edit and list releases`

### Task 2: Readiness check

**Files:**
- Create `src/api/features/check/CheckItems/`, `ApplyItemChange/`, `StartFullCheck/`, `CheckRelease/`
- Create `src/api/features/tasks/CheckReleaseTask.ts` and `feature.ts` (copy the structure of `activity-log/src/api/features/purgeActivity/PurgeActivityRecordsTask.ts`)
- Modify `UpdateRelease` (start a full check when `resetsCheck` and there are items), and `MarkEligible`, `Withdraw` and `WithdrawUpdatedTarget` from phase 2: they call `ApplyItemChange` instead of resetting the token themselves
- Create `__tests__/api/__helpers/RecordingTaskService.ts` and `FakeTaskController.ts` (copy from `packages/activity-log/__tests__/api/`)
- Test: `__tests__/api/check/checkItems.test.ts`, `applyItemChange.test.ts`, `checkReleaseTask.test.ts`; extend `markEligible.test.ts` and `withdraw.test.ts`

**Interfaces:**
- Produces: `CheckItemsUseCase` (phases 4 and 5 use it for the final check), `ApplyItemChangeUseCase`, `StartFullCheckUseCase`, `CheckReleaseUseCase`, task `contentReleasesCheckRelease`.

`CheckItems` groups the links by handler, calls `check` once per handler, and adds the `replaced` finding for links with `isReplaced`. A failing handler fails the check; it is never read as "no findings".

`ApplyItemChange` runs under the release lock:

1. Read the current token T0. `itemCount` changes by +1 (no `previous`), −1 (no `next`) or 0.
2. The stored check is not current for T0: save the release and call `StartFullCheck`.
3. Otherwise check `next` alone, `saveCheck` it, and `replace(releaseId, T0)`. `null` means something outside changed meanwhile: `StartFullCheck`. Else save the release with `withItemsChanged({ itemCount, check: check.withItemChange(previous?.check, next?.check, T1, now) })`.

`StartFullCheck` resets the token, saves `ReadinessCheck.started(token)`, and triggers the task. `TaskService` is an optional dependency, because event handlers resolve this class while an entry is saved (see `ActivityPurgeScheduler.ts`); without it, or when the trigger fails, the check stays "not checked" and the error is logged. A release without items starts no task and gets an empty check.

The task takes 50 link ids per step from the item index, loads the links, ignores those whose `releaseId` differs, checks them, saves each result, and continues with a cursor when time runs out. At the end it takes the release lock (busy: `continue(input, { seconds: 5 })`), reads the release, and saves `ReadinessCheck.completed` only if the token is still its own. If it saw fewer links than `itemCount`, it starts over after 2 seconds, at most 3 times, then accepts what it saw, corrects `itemCount` and logs a warning. This covers the delayed DynamoDB index and an earlier crash between two writes.

- [ ] **Step 1: Write the failing tests**
  - `CheckItems`: "returns a result for every link, ok without findings"; "adds an info finding to a replaced item"; "an error and a warning give severity error with both findings"; "a failing handler fails the call"; "calls each handler once for 200 items"
  - `ApplyItemChange`
    - "checks only the changed item": 10 items, one change → `check` was called with 1 link
    - "adds, replaces and removes an item's counts": errors 0 → 1 → 0
    - "starts a full check when the stored check was not current"
    - "starts a full check when an outside change arrives during the item check": the fake handler resets the token inside `check` → status `"notChecked"`, one task triggered
    - "removing the last item gives notChecked"
    - "returns a Scheduled release to Draft with one ReleaseReturnedToDraftEvent"
  - Task
    - "checks 120 items in three steps and stores the counts"
    - "stops near the timeout and continues with the cursor and the counts so far"
    - "does not save a result when the token changed": the release still has the newer check
    - "an item withdrawn meanwhile is skipped and does not come back": `saveCheck` on the deleted record is ignored
    - "waits for a busy release": returns `continue` after 5 seconds with the same counts
    - "starts over when items are missing, then corrects the count after 3 attempts"
  - `CheckRelease`: "needs Manage releases"; "is in progress until the task finishes"; "passes with warnings, fails with one error"; "is refused for a finished release": `ContentReleases/Release/InvalidStatus`; "an empty release stays notChecked and starts no task"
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

Locks: link, then release. Write order: contracts.md, rule 3.

- [ ] **Step 1: Write the failing tests**
  - "an added item leaves the eligible list and is in the release": link `"inRelease"`, `itemCount` 1, listed in the index, its check is stored
  - "adding to a Scheduled release returns it to Draft and keeps the run time"
  - "a Running and a finished release accept no items": `ContentReleases/Release/NotEditable`
  - "an item that is already in a release is refused": `ContentReleases/Link/NotEligible`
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

1. The use case takes the release lock, reads, calls `startOperation`, writes the operation key, saves, releases the lock, triggers the task. If the trigger fails, or there is no `TaskService`, it takes the operation back and returns the error.
2. Each iteration takes the release lock with `TASK_LOCK_TTL_MS`; busy → `continue(input, { seconds: 5 })`. It reads the release and stops as done when `activeOperation.id` is not its `operationId`, after removing its own operation key.
3. Per item it renews the lock, takes the link's lock (busy: up to 3 tries, then `skipped` with `"busy"`), changes the item, and releases the link's lock. A failed renewal ends the iteration.
4. At the end: `finishOperation(operationId, report)`, save, delete the operation key, then release the lock.

`AddItems` with two or more ids returns a Scheduled release to Draft when it starts, does not check items one by one, and calls `StartFullCheck` once at the end. Items that are no longer eligible are skipped and reported, not an error.

`DeleteRelease` without items deletes the record at once and returns `deleted: true`. With items the task returns each to the eligible list, then deletes the release record and its check token.

- [ ] **Step 1: Write the failing tests**
  - "two items start a task and the release shows the operation": `activeOperation` `{ type: "addItems", done: 0, total: 2 }`, one triggered task
  - "the task adds all items, updates itemCount and starts one full check"
  - "items that are no longer eligible are skipped and reported": `operationReport.skipped[0].reason` is `"notEligible"`
  - "other changes are refused while the task is open": update, add, remove, delete, withdraw → `ContentReleases/Release/Busy`
  - "running the task again after it stopped halfway adds nothing twice": stop after 3 of 5 items by throwing in the link repository, let the lock expire, run again → 5 items, `itemCount` 5
  - "a change right after the start is refused although the release record is still the old one": only the operation key is set → `ContentReleases/Release/Busy`
  - "a task with an old operation id changes nothing"
  - "a failed trigger leaves the release usable"
  - Delete: "only a Draft can be deleted": the other five statuses → `ContentReleases/Release/InvalidStatus`
  - "an empty Draft is deleted at once"; "the items of a deleted release are eligible again and can be added elsewhere"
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
- The clone has the same name, run time, early check, recipients and "If items fail", and `clonedFromId`. The creator is the current user. A run time in the past is kept (spec section 4: it only has to be in the future to schedule).
- Steps of 50 items: read the links, `getOwnSchedules` and `getLiveState` once per handler, the claims with one `getMany`. Then per item: claim or take over, create the link, index it.
- `targetSavedOn` of a cloned item comes from the live state, not from the old record. The clone pins the content as it is now; otherwise every redirect that was switched since would report `editedAfterMarking`. It stays null for deleted content, which the check reports as `deleted`.
- A claim that already belongs to a link of this new release means an earlier attempt did it: count it as done.
- At the end one full check starts.

- [ ] **Step 1: Write the failing tests**
  - "clones Released, Partially released and Reverted, not Draft, Scheduled or Running": `ContentReleases/Release/InvalidStatus`
  - "copies the settings and records the source"
  - "each item keeps its action and publishing user, with a new id": the source's records are unchanged
  - "keeps the original action although the content is already in that state": published item → action `"publish"`, finding `alreadyPublished`
  - "leaves out and lists": already eligible → `"alreadyEligible"`, in another open release → `"inOtherRelease"`, own schedule → `"ownSchedule"`; the title is in the report
  - "an item of deleted content is cloned and the check reports deleted"
  - "a redirect switched since the run has no editedAfterMarking finding" (fake handler of type `wbRedirect`)
  - "running the task again after it stopped halfway creates no second record"
  - "120 items take three schedule lookups"
  - "needs Manage releases"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): clone finished releases`

### Task 6: Release items and the GraphQL API

**Files:**
- Modify `ReleaseLinkRepository`: `countBy`; create `src/api/features/releases/ListReleaseItems/`
- Modify `src/api/graphql/ContentReleasesSchema.ts`; create `ReleaseViewToGraphQLMapper.ts`
- Test: `__tests__/api/releases/listReleaseItems.test.ts`, `__tests__/api/graphql/releases.test.ts`, `packages/content-releases-cms/__tests__/api/graphql/releases.test.ts`

**Interfaces:** Produces: `ListReleaseItemsUseCase` and all phase 3 operations of contracts.md. The admin phases build on this schema: a later change needs contracts.md changed first.

CMS lists return no total, so the counts come from `GetUniqueFieldValuesUseCase`, whose values carry a count (`CmsEntryUniqueValue`): three calls in parallel with `where: { latest: true, values: { releaseId } }`, for `actionAndType`, `checkSeverity` and `runOutcome`.

- [ ] **Step 1: Write the failing tests**
  - "lists only the items of the release"; one test per filter: search, type, action, check severity, run outcome; "pages with a cursor"
  - "counts cover the whole release, not the page or the filter": 3 publish and 2 unpublish entries, `limit` 1 → `{ "publish:cmsEntry": 3, "unpublish:cmsEntry": 2 }`
  - "an item whose check was reset still shows its last findings, while the release says notChecked"
  - "a content path comes from the handler"
  - GraphQL, with real entries: "create, mark, add, check, fix and remove": an entry made invalid through storage gives `check.status` `"failed"` with finding `invalid`; after removing it `"notChecked"` or `"passed"` as the remaining items decide
  - "every operation returns the error code of its use case": one unauthorized call per operation → `ContentReleases/Release/NotAuthorized`
  - "without the license none of the operations exist"
  - "limit defaults to 50 and is capped at 100"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement**, one use case per resolver.
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the releases GraphQL API`

## Done when

- [ ] The rules of spec sections 4 and 5 pass on both storage presets, with no skipped tests. The rules about scheduling and running that those sections mention are tested in phases 4 and 5.
- [ ] The GraphQL schema matches contracts.md, field by field.
- [ ] `yarn check -p` passes for both packages.
