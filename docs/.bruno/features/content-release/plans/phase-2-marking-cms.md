# Content Releases Phase 2: Marking CMS Entries Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a content user mark, replace and withdraw a CMS entry revision, let a release manager see and remove eligible content, and keep link records correct when entries or schedules change.

**Architecture:** The main package owns marking and the guards as use cases that know nothing about entries. `@webiny/content-releases-cms` implements `ReleaseTargetHandler` for entries and adds thin CMS and workflow event handlers that call the guard use cases.

**Tech Stack:** as phase 1, plus `@webiny/api-scheduler`, `@webiny/api-headless-cms-scheduler`, `@webiny/workflows` (the tests of `content-releases-cms` also need `@webiny/workflows-cms`), and in `content-releases-cms` `@webiny/api-aco` for the folder rights.

**Spec:** [spec.md](../spec.md) sections 2, 3, 10. Master plan: [plan.md](../plan.md). Names: [contracts.md](./contracts.md).

## Global Constraints

- All constraints of [phase 1](./phase-1-foundation.md) and the rules in contracts.md, above all "Lock first, then read".
- A target has at most one open link record.
- The action is derived when the target is marked, never chosen: a live revision is unpublished, a draft or unpublished revision is published.
- Rights are checked only when marking and withdrawing.
- Lists, search and filters read link records only, never the CMS.
- Without the license the guards and the schedule refusal let everything through, except for content that is locked: its release is Running, or a retry or undo is changing it (contracts.md, "Content locked by a retry or undo").
- `content-releases` never imports from `content-releases-cms`.

## Review Focus

1. The user saves an entry without changing anything: it is still an update and withdraws the record (task 6).
2. The entry is updated while the release's lock is held by someone else: the save succeeds, the record stays, and the check later reports `editedAfterMarking` (tasks 5 and 6).
3. The marked entry was deleted: "Withdraw" still works (task 3).
4. A user with the publish right but without the write right marks an entry; a user who may only view its folder cannot (task 5).
5. Two users mark different revisions of one entry at the same moment: one record remains and its data belongs to one of them (task 2).

## Not in this phase

Building releases, the readiness check run and the check after a change (phase 3); `apply` and `restore` (phase 4); pages and redirects (phase 6); notifications (phase 7); every button, bar and dialog, and blocking direct publishing in the admin (phase 8). Tests that need a release create one through `ContentReleaseRepository`. Retry and undo come in phase 4; tests that need content locked by one place a marker through `TargetMarkerRepository`.

---

### Task 1: Run scope and events

**Files** (in `packages/content-releases`):
- Create `src/api/features/runScope/ReleaseRunScope/` (copy `workflows/src/api/features/publishRule/ScheduledPublishRun/`)
- Create `src/api/features/marking/events/`: one event class with its handler abstraction per file, for the four events in contracts.md (copy `workflows/src/api/features/review/CancelReview/events.ts`)
- Test: `__tests__/api/runScope/ReleaseRunScope.test.ts`

**Interfaces:** Produces: `ReleaseRunScope`, the four events (approved, D99).

- [ ] **Step 1: Write the failing tests**
  - "is active inside run, for that release only": inside `run("a", …)`, `isActiveFor("a")` is true and `isActiveFor("b")` is false; outside both are false
  - "parallel runs do not see each other", with `Promise.all` and an `await` inside each
  - "is one instance per container": resolved twice → the same object
- [ ] **Step 2: Run it.** Expected: FAIL. **Step 3: Implement. Step 4: Run it.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the run scope and marking events`

### Task 2: Mark and replace

**Files** (in `packages/content-releases`):
- Create `src/api/features/marking/MarkEligible/`, `GetMarkingPreview/`
- Create `src/api/features/check/ApplyItemChange/` with the kinds `replace` and `delete`: reset the token, write in the order of contracts.md rule 3, save the release with `withItemsChanged` and its new counts per action. `check` is the stored one, unchanged: its token is now old, so the release shows "not checked". Phase 3 adds the item check and the other kinds
- Create `__tests__/api/__helpers/FakeTargetHandler.ts`: a `ReleaseTargetHandler` for type `cmsEntry` whose answers a test sets, and which counts calls per method
- Test: `__tests__/api/marking/markEligible.test.ts`, `getMarkingPreview.test.ts`

**Interfaces:**
- Consumes: phase 1 repositories, `ReleaseAccess`, `ReleaseTargetHandlers`.
- Produces: `MarkEligibleUseCase`, `GetMarkingPreviewUseCase`, `ApplyItemChangeUseCase`.

Order of `MarkEligible`:

1. `ensureCanMark`, then `handler.describe(ref)`, then `handler.getOwnSchedules([ref])`; any schedule → `ReleaseTargetHasScheduleError` with its `actionType` in `data` (both kinds: `"publish"`).
2. Read claim and marker with `getManyWithMarkers`. **A marker:** `ReleaseTargetLockedError` with the cause `"retryOrUndo"`, before any write, whatever the claim says and whichever revision is marked (D122). **No claim:** generate the link id, **take the lock of that new link**, `claim`; when it is lost, fail with `ReleaseLinkBusyError`. Save the record, `confirm` the claim; when that fails, delete the record and fail with `ReleaseLinkBusyError`. Only then release the lock. Another marker that finds this claim needs the same lock, so it cannot take an unfinished marking for an orphan.
3. **Claim found:** take the lock of the claimed link, read the link. Missing or finished → take the new link's lock too, `takeOver` instead of `claim`, and continue as in 2, holding both. Open → replace.
4. **Replace:** when the link is in a release, take its lock and read the release. Running → `ReleaseTargetLockedError` with the cause `"run"`; busy (contracts.md, rule 7) → `ReleaseBusyError`. `ApplyItemChange` does the writes. Publish `ReleaseItemReplacedEvent`, and `ReleaseReturnedToDraftEvent` when it was Scheduled.
5. The same revision with the same action and the same `savedOn` changes nothing and publishes nothing: `replaced` is false.

If anything fails after a won claim and before the record is saved, release the claim.

- [ ] **Step 1: Write the failing tests**
  - "creates an eligible record with the display data and the current user": `status` `"eligible"`, `publishingUser.id` is the caller
  - "needs the Mark content eligible permission": only `contentReleases.manage` → `ContentReleases/Release/NotAuthorized`, `describe` not called
  - "passes on the handler's refusal", one case each: `Target/NotAuthorized`, `Target/NotSupported`, `Target/NotReady` with `reason` `"invalid"` and `"notApproved"`
  - "refuses a target with its own schedule": `ContentReleases/Target/HasSchedule`, `data.actionType` as scheduled, no record and no claim remain
  - "ten parallel marks of one target leave one record": the link list has 1 record and the claim names it; at least one call succeeds, every success returns that record's id (a late call finds the same revision marked and changes nothing), and every failure is `ContentReleases/Link/Busy`
  - "a claim whose record is not saved yet is not taken over": a link repository decorator pauses the first `create`; a second mark meanwhile → `ContentReleases/Link/Busy`; after the first finishes there is 1 record and its claim
  - "after a crash between claim and save the target can be marked again once the lock has expired"
  - "a crash after the token change leaves the release not checked": the link's `save` fails during a replacement → new token, stored check not current
  - "takes over a claim without a record", "takes over the claim of a finished record": the finished record is still there
  - "replaces the revision on the same record": same id, new revision, action, user and title; `replaced` true
  - "reports a changed action": unpublish of the live revision replaced by a new draft → `actionChanged` true, `action` `"publish"`; in a release `publishCount` is one higher, `unpublishCount` one lower, `itemCount` the same
  - "keeps its place in a Draft release and resets the check": `releaseId` unchanged, `isReplaced` true, new check token, one `ReleaseItemReplacedEvent`, no `ReleaseReturnedToDraftEvent`
  - "returns a Scheduled release to Draft and keeps the run time": status `"draft"`, both events
  - "is refused while the release is Running": `ContentReleases/Target/Locked`; the record is unchanged
  - "is refused while a retry or undo changes the target" (a placed marker): `ContentReleases/Target/Locked`, `data.cause` `"retryOrUndo"`, message "This content is locked until a retry or undo of its release finishes.", for an unmarked target, an eligible one and one in another Draft release, each with the revision of the marker and with another one; no record, claim or event; works again once the marker is removed
  - "is refused while the release is busy": `ContentReleases/Release/Busy`
  - "marking the same revision again does nothing": `replaced` false, no event
  - "releases every lock, also after a failure": the next call succeeds
  - Preview: "is allowed and names the action"; "is not allowed, with the code as reason" for each refusal above; "names the detail": `reasonDetail` `"invalid"`, `"notApproved"`, `"publishSchedule"`, `"unpublishSchedule"`, one case each, `"publishSchedule"` for a target with both schedules; `"run"` and `"retryOrUndo"` for `Target/Locked`; null for every other reason; "shows what it replaces, with the release name, also for a user who cannot view releases"
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** `GetMarkingPreview` reuses `describe`, `getOwnSchedules`, claim and marker, and writes nothing.
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): mark content eligible for release`

### Task 3: Withdraw and remove eligibility

**Files** (in `packages/content-releases`):
- Create `src/api/features/marking/Withdraw/`, `RemoveEligibility/`
- Test: `__tests__/api/marking/withdraw.test.ts`, `removeEligibility.test.ts`

**Interfaces:** Produces: `WithdrawUseCase`, `RemoveEligibilityUseCase`.

Rights on the target when withdrawing: call `handler.describe(ref)` and refuse only for `ReleaseTargetNotAuthorizedError` and `ReleaseTargetNotSupportedError`. "Not ready" and "not found" do not matter, so invalid or deleted content can still be withdrawn. Contracts fix the order inside `describe` for this. Neither use case reads markers: they change link and release records, not the content (D121).

- [ ] **Step 1: Write the failing tests**
  - Withdraw
    - "deletes an eligible record and frees the target": no record, no claim; marking again works
    - "leaves a Draft release": item index and record gone, `itemCount` one lower, new check token, `ReleaseItemWithdrawnEvent` with `automatic` false
    - "returns a Scheduled release to Draft", with both events and the run time kept
    - "is refused while the release is Running": `ContentReleases/Target/Locked`; the record is unchanged
    - "works while a retry or undo of another release changes the target" (a placed marker), for an eligible item and one in a Draft release; the marker stays
    - "needs the permission and the publish right": two cases, `Release/NotAuthorized` and `Target/NotAuthorized`
    - "works for deleted and for invalid content"
    - "fails for a target that is not marked": `ContentReleases/Link/NotFound`
  - Remove eligibility
    - "needs Manage releases": with only `contentReleases.eligibility` → `Release/NotAuthorized`
    - "does not ask the target handler for rights": `describe` count is 0
    - "deletes the record and publishes EligibilityRemovedEvent with the marked record and the manager"
    - "works while a retry or undo of another release changes the target"
    - "is refused for an item in a release": `ContentReleases/Link/NotEligible` (the manager removes it from the release instead)
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement**, in the write order of contracts.md.
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): withdraw content and remove eligibility`

### Task 4: Guards and the schedule refusal

**Files** (in `packages/content-releases`):
- Create `src/api/features/guards/GuardTargetUpdate/`, `GuardTargetsDelete/`, `WithdrawUpdatedTarget/`, `ResetTargetsCheck/`
- Create `src/api/features/scheduleGuard/RefuseScheduleInReleaseDecorator.ts` and `feature.ts` (copy `workflows-cms/src/api/features/scheduler/RequireApprovedReviewOnSchedulePublishDecorator.ts`, and the module augmentation from `workflows/src/api/features/publishRule/ApprovedReviewPublishRule/abstractions.ts`)
- Modify `src/api/Extension.ts`; add the `@webiny/api-scheduler` dependency
- Test: `__tests__/api/guards/<name>.test.ts`, `__tests__/api/scheduleGuard/refuseSchedule.test.ts` (fake scheduler: create `__tests__/api/__helpers/RecordingScheduleAction.ts`, a copy of `workflows-cms/__tests__/api/__helpers/RecordingScheduleAction.ts`)

**Interfaces:** Produces: the four guard use cases, the decorator.

| Use case | Applies when |
| --- | --- |
| `GuardTargetUpdate` | the target has a marker for `ref.revisionId`, or its open link is for `ref.revisionId` (`isMarkedRevision`) and in a Running release (operation key or record); and the run scope is active for neither of these releases. Checked with and without the license. |
| `GuardTargetsDelete` | one of the targets has a marker or an open link whose release is Running, whatever the revision (D118), so neither the revision in the marker nor `isMarkedRevision` is asked. A marker refuses without another read. Running as for `GuardTargetUpdate`; the run scope is not asked. Checked with and without the license. One `getMany` each for claims with markers, item index, operation keys and releases. One locked target refuses the whole call. |
| `WithdrawUpdatedTarget` | licensed, open link, marked revision, and the run scope is not active for the link's own release. Markers are not read: the undo of release A withdraws a redirect from release B. Same `ApplyItemChange` and events as Withdraw, `automatic` true, no rights check. |
| `ResetTargetsCheck` | licensed; claims of all targets in one `getMany`, links in one, then one token reset per distinct release, in parallel, except the release whose run scope is active. |
| Schedule refusal | the handler maps the namespace to a target with an open link, for both actions and any revision: `ReleaseTargetInReleaseError`. A target with a marker is refused too, with or without an open link: `ReleaseTargetLockedError`. Claim and marker come from one `getManyWithMarkers`. Without the license only when the release is Running or there is a marker. |

- [ ] **Step 1: Write the failing tests**
  - "refuses an update of the marked revision while Running": `ContentReleases/Target/Locked`, with and without the license
  - "allows an update of another revision of the same entry", "allows it in Draft and Scheduled", "allows it inside the run scope of that release, but not of another"
  - "refuses a delete while Running, for the marked revision, another revision and a ref without a revision": `ContentReleases/Target/Locked`, with and without the license; "allows it in Draft and Scheduled, in a finished release that no retry or undo is changing, and for an unmarked target"; "refuses it inside the run scope too"
  - "one locked target of 50 refuses the call"; "1 and 50 targets take the same number of reads": one each of claims with markers, item index, operation keys and releases, and no link record; "an unmarked target takes one key-value read, for update and delete, and so do 50"; "a failed read refuses the update and the delete": `ContentReleases/Release/PersistenceError`
  - Locked by a retry or undo (a marker of `op-1` and release A, link finished, no claim), with and without the license
    - "refuses an update of the revision in the marker, and allows another revision": `ContentReleases/Target/Locked`; "a redirect is always refused"
    - "refuses a delete of any revision, and of 50 targets with one marker among them"
    - "names the cause": `data.cause` `"retryOrUndo"` with its message for a marker, for an update, a delete and a schedule; `"run"` for a Running release, for an update and a delete. A schedule of a target in a Running release stays `ContentReleases/Target/InRelease`
    - "allows the update inside the run scope of release A, but not of another; the delete in neither"; "allows both once the marker is removed or has expired"
    - "a marker without a claim decides without another read, and for a delete any marker does": one `getMany`, no index, operation, release or link read
    - "**the scope of release A passes although the target is in a Running release B**": marker of A, claim of B, operation key `run:op-2` for B
    - "**the scope of Running release B passes although release A has a marker on the target**", for an update; outside both scopes it is refused
    - "a marker for revision 2 does not allow an update of revision 3, which a Running release holds"; the same update passes when that release is a Draft
    - "a mixed call": a delete of one target without a marker, one with a marker and one held by a Running release → refused, and nothing is read after the first call
  - "withdraws after an update of the marked revision", "keeps the record after an update of another revision", "does nothing without the license"
  - "a busy release keeps the record and returns ReleaseBusyError"
  - "resets the check of the release that holds the target": token changed, release record not written, status still `"scheduled"`
  - "resets two releases for two targets with one claims read and one links read" (count the `KeyValueStore.getMany` and `GetEntriesByIds` calls)
  - "an update by another release withdraws the item": a redirect link (fake handler) in release B, updated inside the scope of A → withdrawn from B, B back to Draft, also while A has a marker on it; inside the scope of B → kept
  - "a release that has just started counts as Running although its record still says Scheduled": only the operation key `run:op-1` is set → the update and the delete are refused
  - "a run resets the check of other releases only": inside the scope of A, target in A and target in B → only B's token changes
  - Schedules: "refuses publish and unpublish schedules of any revision": `ContentReleases/Target/InRelease`, nothing reaches the scheduler; "passes targets without an open record", "passes unknown namespaces", "passes without the license"; "refuses without the license while Running"; "refuses a target that a retry or undo changes, also without an open link and without the license": `ContentReleases/Target/Locked`
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement. Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): guard marked content against edits, deletes and schedules`

### Task 5: `content-releases-cms` and its target handler

**Files:**
- Create `packages/content-releases-cms/` with the files of phase 1 task 3, with `@webiny/api-aco` as a dependency (`FolderLevelPermissions`, `canAccessEntryFolder`); `src/ContentReleasesCms.tsx`, `src/api/Extension.ts`
- Create `src/api/features/target/CmsEntryReleaseTargetHandler.ts`, `CmsEntryApproval/` (`abstractions.ts`, `CmsEntryApproval.ts`, `index.ts`; internal to this package), `feature.ts`
- Modify `packages/project-template-base/src/DefaultExtensions.tsx` and `package.json`
- Create `__tests__/__helpers/context.ts`: `createCmsTestHandler` with `SchedulerFeature`, `CmsSchedulerFeature`, `WorkflowsFeature` and `CmsWorkflowsFeature` as in `workflows-cms/__tests__/api/__handler/context.ts` (copy its stand-ins for tasks, mailer, websockets, folders, the notification trigger and the `wb.page` parser too: the workflows features do not work without them) and `api-headless-cms-scheduler/__tests__/__mocks/context/useHandler.ts`, then both content-releases extensions; an option leaves the workflows features out, another replaces `NoopFolderLevelPermissions` by a fake that allows read and refuses write for one folder. Create `testModel.ts` (copy `activity-log/__tests__/api/integration/ArticleTestModel.ts`; `title` required)
- Test: `__tests__/project/extension.test.tsx`, `__tests__/api/target/describe.test.ts`, `check.test.ts`, `liveState.test.ts`, `schedules.test.ts`

**Interfaces:**
- Consumes: `ReleaseTargetHandler`.
- Produces: the handler for `cmsEntry`; `CmsEntryApproval.listNotApproved(p: { modelId: string; revisionIds: string[] }): Promise<Result<string[], ReleaseTargetFailedError>>`.

Decisions:

| Method | Built on |
| --- | --- |
| `describe` | `GetModelUseCase`; private model or `!isPublishingEnabled(model)` → `NotSupported`. `GetRevisionByIdUseCase` as the current user. Right: `AccessControl.canAccessEntry({ model, entry, pw: "p" })`, without `entry` for singletons, as `api-headless-cms-scheduler/src/features/NamespaceHandler/NamespaceHandler.ts` does, and write access to the entry's folder (contracts.md, "`ReleaseTargetHandler`"): `GetRevisionByIdUseCase` checks folder read only. The folder check runs as the current user, outside `withoutAuthorization`, which would let everyone pass. `entry.status === "published"` → `unpublish`. `title` is `entry.values[model.titleFieldId]`, or the entry id when it is empty. `savedOn` is `revisionSavedOn`. |
| Validation | `ValidateEntryUseCase.execute(model, revisionId, { values: entry.values })` inside `withoutAuthorization`: the use case itself asks for the write right, which marking does not require. |
| Approval | `[GetBoundWorkflowUseCase, { optional: true }]` and `[ListReviewsByTargetsUseCase, { optional: true }]`, namespace `cms.<modelId>`. No workflow bound, or no workflows license: nothing is missing. Approved means an active review of that revision with state `approved` or `overridden`. A failed lookup is a failure, never "approved". |
| `check` | grouped by model: `GetEntriesByIdsUseCase` for publish items, `GetLatestEntriesByIdsUseCase` for unpublish items, `GetPublishedEntriesByIdsUseCase` for all, one approval call. `editedAfterMarking` for publish items only, see contracts.md, "`ReleaseTargetHandler`". A model that no longer exists reports `deleted` for its items. |
| `getLiveState` | `GetPublishedEntriesByIdsUseCase` plus `GetEntriesByIdsUseCase` or `GetLatestEntriesByIdsUseCase`, per model. `changedBy` and `changedOn` are `revisionLastPublishedBy` and `revisionLastPublishedOn` of the published entry, which is read anyway (contracts.md, "Who changed it"). The entry-level `lastPublishedBy` is not used: storage copies it to other revisions |
| `getOwnSchedules` | `ListScheduledActionsUseCase` in `withoutAuthorization`, `limit` 10000. One target: `namespace` and `targetId_startsWith: "<entryId>#"`, as `CancelScheduledActionOnEntryDeleteEventHandler.ts`. Several: `namespace_startsWith: "Cms/Entry/"`, matched in memory, so the number of calls does not grow with the items. No scheduler registered: none. |
| `fromSchedule` | `extractModelIdFromNamespace` from `@webiny/api-headless-cms-scheduler/utils/namespace.js`; entry id from `parseIdentifier` |
| `getContentPath` | `/cms/content-entries/<modelId>?id=<revisionId>`, both encoded, as `CmsEntryReviewTargetLink.ts` |
| `apply`, `restore` | `ReleaseTargetNotSupportedError` until phase 4 |

- [ ] **Step 1: Write the failing tests**
  - `describe`: "a draft will be published", "an unpublished revision will be published", "a live revision will be unpublished"; "refuses a user without the publish right" and "… who may only publish their own entries, for someone else's entry"; "allows a user who may publish but not write"; "refuses a viewer of the entry's folder, for a draft and for a live revision": `Target/NotAuthorized`; "allows an editor of the folder, and content in the root folder"; "… with real folders", as `api-headless-cms-aco/__tests__/scheduleEntry.flp.test.ts`; "refuses a model with publishing disabled", "a private model"; "a missing revision and one in the bin are not found"
  - "refuses an invalid draft": a draft with an empty required `title` → `NotReady`, `reason` `"invalid"`; "does not validate a live revision that will be unpublished"
  - With a workflow: "refuses a revision without an approved review" (`reason` `"notApproved"`), "allows an approved one", "asks for no approval when unpublishing"; without the workflows features: "marks without approval"
  - `check`: one test per finding with its exact code and severity: `deleted`, `invalid`, `editedAfterMarking` (stored `targetSavedOn` older), `notApproved`, `rollback` (revision 1 marked, revision 2 live), `alreadyPublished`, `alreadyUnpublished`; "a newer revision than the live one has no finding"
  - "an unpublish item is only checked for existence and being live": entry made invalid and unapproved → no error
  - "50 items of one model need a fixed number of reads": count the calls of the ids use cases for 5 and for 50 items → equal
  - `getLiveState`: live, not live, live in another revision, deleted
  - `getLiveState`, who and when: "names the user who published the live revision, not the one who saved it or marked another"; "publishing it again names the second user"; "so does an entry created as published"; "a change inside `withIdentity` names that identity"; "a user who was deleted since is still named, without a read of users"; "a user without a name gives `changedBy` null and keeps `changedOn`", also when the CMS stored the user without one; "not live and deleted give null for both"; "the number of reads is the same as before" (the test with 5 and 50 items)
  - `getOwnSchedules`: "finds a schedule on another revision of the entry"; "ignores other entries"
  - `getContentPath`: `{ modelId: "article", revisionId: "abc#0002" }` → `"/cms/content-entries/article?id=abc%230002"`
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases-cms): add the CMS entry target handler`

### Task 6: Entry and review event handlers

**Files** (in `packages/content-releases-cms`, one class per file):
- Create `src/api/features/entryGuards/`: `RefuseUpdateWhileLocked.ts` (`EntryBeforeUpdateEventHandler`), `RefuseDeleteWhileLocked.ts` (`EntryBeforeDeleteEventHandler`: trash and permanent), `RefuseRevisionDeleteWhileLocked.ts` (`EntryRevisionBeforeDeleteEventHandler`), `RefuseDeleteMultipleWhileLocked.ts` (`EntryBeforeDeleteMultipleEventHandler`), `WithdrawOnUpdate.ts` (`EntryAfterUpdateEventHandler`), and check resets on `EntryAfterPublish`, `EntryAfterRepublish`, `EntryAfterUnpublish`, `EntryAfterDelete` (bin and permanent), `EntryRevisionAfterDelete`, `EntryAfterDeleteMultiple`, `EntryAfterRestoreFromBin`, and `EntryRevisionAfterCreate` when `entry.status` is `"published"`; `feature.ts`
- Create `src/api/features/reviewGuards/`: resets on `ReviewApproved`, `ReviewOverridden`, `ReviewCancelled`, `ReviewStepRejected`, `ReviewStepRestarted` and `ReviewRequested`, for reviews whose `model` starts with `cms.`; `feature.ts`. The handler abstractions are in `@webiny/workflows/api/features/review/<Name>/index.js`: the folders are `ApproveReviewStep`, `OverrideReview`, `CancelReview`, `RejectReviewStep`, `RestartReviewStep` and `RequestReview` (see `activity-log/src/api/features/captureReviewActivity/`)
- Test: `__tests__/api/guards/entryUpdate.test.ts`, `entryDelete.test.ts`, `entryEvents.test.ts`, `reviewEvents.test.ts`, `schedule.test.ts`

Handlers skip private models. Copy the shape of `workflows-cms/src/api/features/hooks/BlockUpdateWhileInReview.ts`. The before-handler throws the error, which `UpdateEntryUseCase` returns as a failed result. After-handlers never throw: the entry is already saved and a throw would report the save as failed; they log through `Logger`. Moves, revision descriptions and `UpdateEntrySystem` publish other events and are not edits.

The three delete handlers call `GuardTargetsDelete` and throw its error in the same way; the delete use cases of the CMS also return a thrown error as a failed result. The bulk handler passes all `ids` of the event in one call, so one locked entry refuses the whole batch. Deleting the only revision publishes only `EntryBeforeDelete`. `force` does not get around the guard: `ForceDeleteDecorator` acts only on "not found".

- [ ] **Step 1: Write the failing tests**, through the real CMS use cases
  - "updating a marked draft withdraws it"; "so does a save without changes"; "updating another revision does not"
  - "updating a draft in a Scheduled release returns the release to Draft"
  - "while Running the update fails and the entry is unchanged": `error.code` is `ContentReleases/Target/Locked`, the stored title is the old one
  - "while Running the entry cannot be moved to the trash, deleted permanently, also with `force`, or lose a revision, the marked one or another": `ContentReleases/Target/Locked`, everything is still there; "deleting works in Draft and Scheduled, and again when the run has ended"
  - "deleting several entries is refused when one of them is in a Running release": none is deleted
  - "while a retry or undo changes the entry (a placed marker) the same updates and deletes are refused, and another revision can be edited"; "both work again when the marker is gone"
  - "when the release is busy the save succeeds, the record stays and the check reports editedAfterMarking"
  - "publishing another revision directly keeps the item": a publish item of revision 1 with revision 2 published → check reset, then finding `rollback`, not `alreadyPublished`; an unpublish item with another revision published → no `alreadyUnpublished`
  - "publishing the marked revision directly keeps the item": finding `alreadyPublished`
  - "each event resets the check and keeps a Scheduled release Scheduled": table over all event handlers above
  - "a new draft revision does not reset the check"
  - "a cancelled review resets the check"; "reviews of `wb.page` are ignored"
  - "a schedule for a marked entry is refused, and works again after withdrawing", through `SchedulePublishEntryUseCase`
  - "without the license an update leaves the record and passes, and so does a delete; both are refused while Running and while there is a marker"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`; then the existing suites of the changed behaviour: `yarn test packages/api-headless-cms-scheduler`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases-cms): react to entry and review changes`

### Task 7: Eligible list, filters and target state

**Files** (in `packages/content-releases`):
- Modify `ReleaseLinkRepository`: `list`, `listFacets`
- Create `src/api/features/marking/ListEligibleContent/`, `GetEligibleContentFilters/`, `GetTargetsReleaseState/`
- Test: `__tests__/api/marking/listEligibleContent.test.ts`, `filters.test.ts`, `targetsReleaseState.test.ts`, `__tests__/api/performance/eligibleList.test.ts`

Copy from `ReviewRepository.list` and `listReviewedModels`: `ListLatestEntriesUseCase`, `where: { values }`, sorts with the `values_` prefix, and titles sorted by the lower-cased `titleSortKey`. `ReviewRepository.list` returns the listed rows as they are; here they are read again by id with `getMany`, as its `listConfirmed` does, because OpenSearch can list a record that has changed since. Rows that are no longer eligible are dropped, so a page can be shorter than `limit`. An empty `_in` list throws on OpenSearch: leave the filter out.

- [ ] **Step 1: Write the failing tests**
  - "lists only records that are not in a release and not finished"
  - one test per filter: title search (case-insensitive, part of the title), one type, two types, two model ids, action, two users, marked from and to (both inclusive); "filters combine"; "an empty list filters nothing"
  - "sorts by marked time, newest first by default, and by title without regard to case"
  - "pages with a cursor": 5 records, `limit` 2
  - "needs View or Manage releases"; "Mark content eligible alone is refused"
  - "never calls the target handler except for the content path": all counts 0
  - Filters: "returns each model and user once with its name"; "a renamed user appears once"; "a user with a name of 300 characters is listed, shortened" (matters on OpenSearch); "ignores records in releases"
  - Target state: "returns a state for every target in the order asked, null for unmarked ones"; "includes release name, status and run time, also for a user who cannot view releases"; "includes the publishing user's id and name and the marked time"; "the action is null in a release without Release Content"; "canViewRelease follows the permission"; "refuses an anonymous identity"; "`lock` names the release and revision of a retry or undo" (a placed marker), for an unmarked target, an eligible one and one in another release, whose own fields stay as they are; "`lock` is null while a release is only Running"; "100 targets take one read of claims with markers, one of links and one of releases", also with locks: the releases of links and markers are read together; "101 targets are refused": `ContentReleases/Release/ValidationError`
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Measure.** `eligibleList.test.ts` runs only with `CONTENT_RELEASES_PERF=1` (`describe.skipIf`): it creates 10,000 link records, 500 of them eligible, and prints the time of the first page, a filtered page and the filters. Run it with `yarn test`. The local DynamoDB emulator is not AWS, so also run it against a deployed project before phase 9. Write the numbers here. **If a page takes over 3 seconds, stop and report**; the master plan names this as risk 1 and has no fallback.
- [ ] **Step 6: Commit** `feat(content-releases): list eligible content`

### Task 8: GraphQL

**Files** (in `packages/content-releases`):
- Modify `src/api/graphql/ContentReleasesSchema.ts`; create `ReleaseLinkToGraphQLMapper.ts`, `TargetInputToRefMapper.ts`
- Test: `packages/content-releases/__tests__/api/graphql/marking.test.ts`; `packages/content-releases-cms/__tests__/api/graphql/marking.test.ts` (one pass with real entries)

**Interfaces:** Produces: the phase 2 operations of contracts.md.

- [ ] **Step 1: Write the failing tests**
  - "marks, shows in the list with its content path, and withdraws", with a real entry
  - "an unknown target type is a validation error, not an exception"
  - "each operation returns its use case's error code": `markEligible` without rights, `removeEligibility` without Manage
  - "a missing revisionId for an entry is a validation error"
  - "a target id with a revision suffix is the same target": `markEligible` with `targetId` `"abc#0002"`, then `withdraw` with `"abc"` → no record and no claim remain; an empty `targetId` is a validation error (`parseIdentifier` throws)
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement**, one use case per resolver.
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the marking GraphQL API`

## Known limits

- Marking and scheduling the same target in the same moment can both succeed: scheduled actions are entries, and finding those of any revision needs a list, which OpenSearch fills with a delay. The release then runs, and the leftover schedule runs too. The check has no finding for this.
- CMS reads on DynamoDB are eventually consistent, so a lock does not guarantee that a write of another process milliseconds earlier is visible in a release or link record. One effect: a marker can read a link that was saved moments ago as missing, take over its claim and leave two open records, the older one without a claim. The locks make this need two calls within the replication delay of DynamoDB, right after one another. Claims, tokens, locks, operation keys and markers are not affected (contracts.md, "Consistent reads").
- "Delete model and entries" stops at the first entry that is locked by a run, retry or undo. Entries deleted before it are gone, and the model stays marked as being deleted until the user cancels the deletion and starts it again.
- A delete that passed the guard just before the run started can still finish after the final check. The item then fails as not found.

## Done when

- [ ] The rules of spec sections 2 and 3 that concern the API pass for entries, on all four storage presets, with no skipped tests except the performance one.
- [ ] `yarn check -p` passes for both packages; the measured list times are written in task 7.
