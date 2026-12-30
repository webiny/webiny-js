# Content Releases: master implementation plan

Status: **approved** (2026-12-23). Each phase plan in [plans/](./plans/) is approved separately before its code is written.

**Goal:** build Content Releases as described in the spec, for CMS entries, WB pages and WB redirects.

**Spec:** [spec.md](./spec.md). Decisions behind it: [decisions.md](./decisions.md).

This plan fixes the packages, interfaces, GraphQL API, routes and order of work. Each phase has its own task-by-task plan in [plans/](./plans/), test first. Names and signatures shared between phases are in [plans/contracts.md](./plans/contracts.md).

## Global constraints

- Existing admin-ui and app-admin components only.
- No storage or network calls inside loops, except in background tasks that must change records one at a time (runs, clones, deletes and large adds).
- No code reads all content across models. Lists read link records only.
- Times are stored in UTC.
- Use cases return `Result`; GraphQL resolvers call one use case and hold no logic.
- New abstractions need approval. Approved so far: `ReleaseTargetHandler` (D97), `ReleaseRunScope` and four events (D99). Still to be approved: see [contracts.md](./plans/contracts.md), "Needs approval".

## Packages

**New:** three packages, each with `src/api`, `src/admin` and `src/shared`.

| Package | Contains |
| --- | --- |
| `@webiny/content-releases` | Releases, eligible list, check, runs, undo, scheduling, the events that notifications are sent from, settings, permissions, the "Releases" screens, and shared UI for the providers: "Mark eligible" and "Withdraw" dialogs, release bar, Release cell |
| `@webiny/content-releases-cms` | CMS entries: target handler, guards on entry changes, editor and list actions |
| `@webiny/content-releases-wb` | WB pages and redirects: two target handlers, their guards, editor and list actions |

- The providers also handle workflow review events for their own content and fill the slot in the schedule dialog.
- The main package collects all registered `ReleaseTargetHandler` implementations, so the order of the extensions does not matter.
- The providers depend on the main package, never the other way round. The main package uses `api-headless-cms` only to store its own records.
- All three are added in `project-template-base/src/DefaultExtensions.tsx`, as `activity-log` and `notifications` are. Admin and API code always ship; the license flag switches them on at runtime.

**Changed:**

| Package | Change |
| --- | --- |
| `wcp`, `feature-flags`, `api-core`, `app-admin`, `project` | New license-governed flag `contentReleases`. The license server must send it too (outside this repo). |
| `api-core` and its storage packages | On `KeyValueStore`: a batched `getMany(keys)`, and a `consistent` read option for `get` and `getMany`, because DynamoDB reads can otherwise return an older value. |
| `api-headless-cms` | Internal `skipValidation` option on `PublishEntryUseCase` and `CreatePublishEntryDataFactory`. |
| `api-website-builder` | The same option on `PublishPageUseCase` and its repository. |
| `workflows` | A restore scope that lets `ApprovedReviewPublishRule` pass, built like `ScheduledPublishRun`. |
| `app-website-builder` | Two slots in the redirect edit dialog: around the form and on the left of the footer. The row actions of the redirect list become decoratable, as those of the page list are. One composed read-only source in the page editor. |
| `webiny` | The public export `webiny/api/content-releases` with `ReleaseStep` and its types. |
| `app-scheduler` | A slot in the shared schedule dialog, filled by the providers with the "in a release" state. The package itself cannot depend on an extension. |
| `notifications`, `notifications-integrations` | Six notification types and a click target per type. `notifications-integrations` sends them, in-app and by email, from the events of the main package, as it does for workflows. |

## API design

### `ReleaseTargetHandler`

One contract, defined in the main package, with three implementations: CMS entry in `content-releases-cms`, WB page and WB redirect in `content-releases-wb`. Everything that differs between the target types sits behind it, so marking, checking, running, undoing and the schedule rules have no `if (type === …)` branches. `apply` and `restore` turn thrown errors into a failed `Result`, because some publish use cases throw.

```ts
type ReleaseTargetType = "cmsEntry" | "wbPage" | "wbRedirect";
type ReleaseAction = "publish" | "unpublish";

interface ReleaseTargetRef {
    type: ReleaseTargetType;
    targetId: string;           // entry, page or redirect id, without a revision
    revisionId: string | null;  // null for redirects
    modelId: string | null;     // CMS entries only
}

interface IReleaseTargetHandler {
    readonly type: ReleaseTargetType;
    /** Can the current user mark it? Returns the display data and derived action to store. */
    describe(ref: ReleaseTargetRef): Promise<Result<ReleaseTargetDescription, ReleaseTargetError>>;
    /** Batched. Findings for the readiness check. */
    check(items: ReleaseLink[]): Promise<Result<ReleaseFinding[], ReleaseTargetError>>;
    /** Batched. What is live now, and who made it so where the CMS knows it, for skipping, saving state, undo and the previews. */
    getLiveState(refs: ReleaseTargetRef[]): Promise<Result<ReleaseLiveState[], ReleaseTargetError>>;
    /** Batched. Publish or unpublish schedules the targets already have. */
    getOwnSchedules(refs: ReleaseTargetRef[]): Promise<Result<OwnSchedule[], ReleaseTargetError>>;
    /** Maps a scheduler job to a target; null when the namespace belongs to another handler. */
    fromSchedule(namespace: string, scheduledTargetId: string): ReleaseTargetRef | null;
    /** Admin path of the content, for "Open content", notifications and emails. */
    getContentPath(ref: ReleaseTargetRef): string;
    apply(item: ReleaseLink): Promise<Result<void, ReleaseTargetError>>;
    /** Puts back a saved live state, without validation and approval. */
    restore(ref: ReleaseTargetRef, state: ReleaseSavedState): Promise<Result<void, ReleaseTargetError>>;
}
```

### Domain and storage

- `ContentRelease` and `ReleaseLink` are entity classes that own their rules, such as allowed status changes and the undo deadline. They are stored in two private CMS models. Settings are one fixed record, copied from the workflows settings feature.
- **CMS lists are for screens only.** On DynamoDB without OpenSearch, a list loads every record of the model. With OpenSearch, it can miss a record written a moment ago. Guards, checks and runs therefore never list link records or content. The one exception is finding a target's own schedules, which are stored per revision and need a list of the schedule model. Instead:
  - `KeyValueStore` holds one **claim** per open target. Its value is the link record id.
  - Each release has a `KeyValueStore` collection with its link record ids. On DynamoDB, a collection can also miss a very recent write, so the number of ids is compared with the item count on the release and read again if it differs.
  - Records are then loaded by id, in batches.
- **One open link per target:** the claim is written only if none exists. After saving the link record, marking confirms that it still holds the claim, and deletes the record if not. A claim whose record is missing or finished can be taken over.
- **One operation per release:** run, retry, undo, schedule, cancel schedule, settings changes, and adding, removing, replacing or withdrawing items take the release's lock with a conditional write.
  - The lock has an owner token and an expiry that the owner renews, like `KeyValueTaskClaim`. The expiry is longer than the slowest single item.
  - A busy lock means the operation is refused, not queued. This decides between a withdrawal and a starting run.
  - Background operations (run, retry, undo, clone, delete, large adds) are also stored on the release as its active operation. After an expired lock is taken over, only that unfinished operation may continue, and the watchdog resumes it. Interrupted changes to a single item need no resuming; the record order below covers them.
- **Operation key:** CMS records cannot be read with strong consistency, so an active run, retry or undo is also written to `KeyValueStore`, before the release record. A release counts as busy if either one says so.
- **Undo and retry against other releases:** a finished release no longer holds claims on its targets. Undo and retry therefore first write an expiring marker per target, and then check whether one of the targets is in a Running release. A starting run does the reverse: it becomes Running first, then reads the markers with `getMany` in its final check, and fails if it finds one. Both checks use strongly consistent reads, so at least one always sees the other. A marker is written only if none exists, or if it is left over from an earlier operation of the same release. It has an owner, is renewed like the lock and is removed at the end. A resumed undo or retry repeats both steps.
- **Content lock during a retry or undo (D120):** the same markers lock the content, by the rules of a Running release. A marker therefore also holds the release and the marked revision. It refuses what changes the content or depends on its live state, not withdrawing or removing the target from another release (D121). No revision of it can be marked until the operation ends (D122). The admin gives this lock its own reason and release bar, next to the bar of another release that holds the content. Guards read claim and marker of a target in one `getMany`, so unmarked content costs no extra call. A retry that reverts marks the items it puts back before it touches them, because its release is not Running.
- **The link record decides** which release an item belongs to. The collection is written before the record when adding, and after it when removing. Collection entries whose record disagrees are ignored.
- **Edited after marking:** the link record stores when the marked revision was last saved. The check, and the run right before each item, report an error if that time has changed. This catches edits that the automatic withdrawal missed, for example because the lock was busy. The run updates the stored time after its own change, and a resumed run looks at the live state first, because turning a redirect on or off also changes when it was saved.
- Cloning, deleting and adding many items run in a background task.
- Filter options for models and users come from `GetUniqueFieldValuesUseCase` on the link model.

### `ReleaseStep` (new abstraction, chosen by the owner in D100–D106)

Defined in the main package. "Release Content" is its first implementation; projects add others by registering one. The main package collects them like the target handlers.

```ts
type ReleaseStepResult =
    /** `state` is passed to `undo`, for example the id of the build. */
    | { type: "done"; state?: Record<string, unknown> }
    /** More work left; call again with this state, without a delay. */
    | { type: "continue"; state: Record<string, unknown> }
    /** Not finished; call again with this state after the delay. */
    | { type: "wait"; seconds: number; state?: Record<string, unknown> }
    | { type: "failed"; decision: "continue" | "stop" | "revert"; message: string };

interface IReleaseStep {
    readonly id: string;
    readonly label: string;
    readonly description?: string;
    /** After this long without finishing, the step has failed with "stop". "Release Content" is exempt by its id. */
    readonly timeLimitInMinutes: number;
    execute(context: ReleaseStepContext): Promise<ReleaseStepResult>;
    undo?(context: ReleaseStepContext): Promise<ReleaseStepResult>;
}

interface ReleaseStepContext {
    release: { id: string; name: string };
    runId: string;
    /** State from the last call; in `undo`, first the state from "done". Null when there is none. */
    state: Record<string, unknown> | null;
    /** Latest result and state of this step, from the run being retried or an earlier retry of it; null on a first run, or when the step did not run before. The step decides what to repeat. */
    previous: { result: ReleaseStepResult["type"]; state: Record<string, unknown> | null } | null;
    /** `after` is a link id: a step that needs several calls continues from there. The items, in batches, with target, action and result so far. */
    items(params?: { after?: string }): AsyncIterable<ReleaseStepItem[]>;
    isCloseToTimeout(): boolean;
}
```

- A step can be called twice for the same work after a crash, so it must cope with a repeat.
- A thrown error, a passed time limit, and a watchdog that gives up all count as failed with "stop". For "Release Content", giving up means that its unfinished items count as failed, and then "If items fail" applies.
- "Release Content" reports no decision of its own. Its outcome follows from the item results and "If items fail".
- An item's action is null in the context when "Release Content" is not in the list.
- **Waiting:** before a wait, the lock and the watchdog are extended past the end of the wait; undo markers are extended once per step, for its whole time limit, as `InProcessBackgroundTaskHandler` does for its claim. Each poll counts as progress. Otherwise the watchdog would start a second task.
- A task stops with an error after 50 iterations by default. The run task sets a much higher limit and a minimum wait, and fails the step if the limit is still reached.
- The time limit is required, because a hung build would otherwise keep the release Running and its items locked forever.

### Runs

- One background task handles run, retry, undo and automatic revert. It goes through the steps in order and saves which step it is in. It checks the time limit between items and continues in a new iteration.
- For each item it saves the live state, applies the change, reads the live state again and saves the result. A retry keeps the live state already saved by the run it repeats. Undo uses each step's latest state across the run and its retries.
- Everything runs without authorization, inside `IdentityContext.withIdentity`: items in the name of their marking user, steps in the name of the user who started or scheduled the run, or started the retry or undo.
- An `AsyncLocalStorage` scope with the release id marks the run's own changes, like `ScheduledPublishRun` in workflows. The scope lives in the main package, and the providers' guards read it. Guards ignore these changes for that release only, so undoing release A still resets the check of release B. For a redirect it withdraws the item from release B instead, because turning a redirect on or off is an update.
- **Recovery:** background tasks on AWS have no recovery. Each iteration therefore arms a one-time "watchdog" schedule, with the attempt number in its target id, because the scheduler deletes a job after it ran. If it fires while the release is busy and has made no progress, the task starts again, and gives up after 3 attempts. On standalone, tasks also recover themselves, so the runner checks that it still holds the lock before each item.
- **Checks:** after an edit, only the changed items are checked again, in the request. Full checks run in a background task, because a request ends after 30 seconds and a release has no item limit. "Run now" and "Schedule" show the check as in progress, and the task itself continues with the run or the scheduling when it passes. If the run time has become too close by then, scheduling fails with that reason. A check result is saved only if the release has not changed since the check began.

### Scheduling

- Three scheduler namespaces: `ContentRelease/Run`, `ContentRelease/EarlyCheck` and `ContentRelease/Watchdog`. One job exists per namespace, action and target, so they must be separate. The job id also contains the time the job is due, so a leftover job of an old run time cannot affect the new one. They all use the action type `publish`, so the closed type list stays as it is.
- The handlers are registered without the license check and check it when they run. Otherwise a due release on an expired license would fail silently instead of returning to Draft.
- When a due run cannot be started 10 times in a row because of system errors, about 15 minutes, the run job gives up: the release returns to Draft with a failure report and the recipients are notified (D126). If that fails too, the job repeats it up to 5 times; after that the error is recorded and the release stays Scheduled.
- Release jobs are scheduled and cancelled inside `withoutAuthorization`, after the use case has checked "Manage releases". The namespace handlers refuse them when authorization is on, so the generic scheduler API cannot create release jobs.
- A decorator on `ScheduleActionUseCase` refuses schedules for targets with an open link record.

### Guards on content changes

| Event | Effect on the open link record |
| --- | --- |
| Before update | Refused while the release is Running, or while a retry or undo of a finished release changes the target (D120), for the marked revision or redirect. |
| Before trash, delete, revision delete and bulk delete | Refused in the same cases, for the whole target and each of its revisions (D118). |
| After update | Record withdrawn, for the marked revision or redirect. |
| After publish, republish, unpublish, create as published, delete, revision delete, trash, restore from trash; review changed | Check result reset to "not checked". |

The own changes of a run, retry or undo are ignored for their own release, except in the row for deletes: none of them deletes content, so a delete is always refused. While a retry or undo changes a target, it cannot be marked or scheduled on its own either (D121). It can still be withdrawn, and added to, removed from, checked and scheduled in another release; only the final check of that release fails.

**Without a license**, the guards and the schedule refusal let everything through, so content is never stuck behind a hidden feature. Only content that a run, retry or undo is working on keeps its protection. Models and run handlers stay registered. `workflows` registers nothing without its own license, so its review lookups and restore scope are optional dependencies.

### GraphQL

Namespace `contentReleases`, following the existing `data` / `error` / `meta` response shape.

| Queries | Purpose |
| --- | --- |
| `getRelease(id)`, `listReleases(where, sort, limit, after)` | Detail and list |
| `listReleaseItems(releaseId, where, limit, after)` | Items with check or run result, and counts per filter |
| `listEligibleContent(where, sort, limit, after)` | Eligible list and picker |
| `getEligibleContentFilters` | Models and users for the filters |
| `getTargetsReleaseState(targets)` | Batched state for the editors, list columns and schedule dialog |
| `getUndoPreview(id)`, `getRetryPreview(id)` | Items changed since the run: what changed, the live revision, and who did it and when where it is known (D123) |
| `listUsers(search, ids)` | Names for the "Notify" field; release managers may not be allowed to list users |
| `getSettings` | Global settings, with the default steps |
| `getAvailableSteps` | Steps that can be added to a release |

| Mutations | Permission |
| --- | --- |
| `markEligible(target)`, `withdraw(target)` | Mark content eligible, plus rights on the target |
| `removeEligibility(linkId)` | Manage releases |
| `createRelease`, `updateRelease`, `deleteRelease`, `cloneRelease` | Manage releases |
| `addItems(releaseId, linkIds)`, `removeItem(releaseId, linkId)` | Manage releases |
| `checkRelease`, `scheduleRelease`, `cancelSchedule`, `runRelease` | Manage releases |
| `retryRelease(id, from: "failure" \| "start")`, `undoRelease`, `retryUndo`, `dismissUndoFailures`, `dismissFailureReport` | Manage releases |
| `updateSettings`, with the default steps | Manage releases |

Progress is shown by polling `getRelease` every few seconds while a run is active.

## Admin design

| Route | Screen |
| --- | --- |
| `/content-releases` | Release list (3) |
| `/content-releases/eligible` | Eligible content (2) |
| `/content-releases/:id` | Release detail (4a–4m) |
| `/content-releases/settings` | Global settings (8b), third entry under "Releases" |

- The "Releases" menu goes right after Website Builder. The design places it before "Publishing workflows", but that top-level menu does not exist in the code.
- **CMS and WB pages:** menu item, bar above the form, read-only form, row action and column all use existing extension points, as the workflows and scheduler packages do.
- **WB redirects:** the list has extension points; the edit dialog needs the two new slots, and the row actions "Edit" and "Delete" become decoratable, as those of entries and pages are, so that they can be disabled.
- The multi-select user filter is composed from the existing `MultiSelect`.

## Order of work

| Phase | Delivers | Done when |
| --- | --- | --- |
| 1. Foundation | Main package, license flag, permissions, models, settings, conditional-write guards, `getMany` | Flag off hides the API; two parallel claims on one target give one winner; an orphaned claim is taken over |
| 2. Marking (CMS entries) | `content-releases-cms` with its target handler, mark, withdraw, replace, eligible list, guards on updates, deletes and schedules | Rules of spec sections 2 and 3 pass for entries |
| 3. Releases | Create, edit, items, step list, clone, delete, readiness check | Rules of spec sections 4 and 5 pass; GraphQL API is stable for the admin |
| 4. Runs | Steps with "Release Content" as the first one, "Run now" with the final check, both failure modes, retry, undo, recovery with the watchdog, publishing without checks for restores | The run and undo rules of spec sections 6 and 7 pass, including a task killed between two items |
| 5. Scheduling | Schedule, cancel, early check, the scheduled run, license expiry | A scheduled release runs, and one that fails its final check or cannot be started returns to Draft |
| 6. Pages and redirects | `content-releases-wb` with the other two target handlers and their guards | The tests of phases 2–5 pass for all three types |
| 7. Notifications | Six events, in-app and by email | Each event reaches the right people with the right link |
| 8. Admin: content side | Mark and withdraw in editors and lists, release bar, read-only form, schedule dialog, direct and bulk publish blocked for marked content, editing and deleting blocked while Running and during a retry or undo | Screens 1a–1j, 5e |
| 9. Admin: Releases | Lists, detail, dialogs, picker, progress, settings, role permissions, notification links | Screens 2–8 |
| 10. Finish | End-to-end tests, performance check, docs | See the risks below |

Phase 8 can start with CMS entries after phase 3, and adds pages and redirects after phase 6. Phase 9 can start after phase 5 and the first two tasks of phase 8; its notification links need phase 7. Phases 8 and 9 ship together, because the editors link to the release screen.

API tests run on all four storage presets: DynamoDB, DynamoDB with OpenSearch, SQL and Postgres ([contracts.md](./plans/contracts.md), "Tests").

**Do not ship phase 3 without phase 4.** On AWS, an interrupted add, delete or clone stays unfinished until the watchdog of phase 4 exists.

## Risks

1. **List speed on DynamoDB without OpenSearch.** Finished link records are kept, so the link model keeps growing, and this storage loads the whole model for every list. This affects only the list screens. Phase 2 measures the eligible list with 10,000 records before building on it.
2. **Restore without validation and approval** changes shared publish code in three packages. It must stay internal: no GraphQL input may reach it.
3. **Two locks on one editor.** Workflows and releases both make forms read-only. Neither may unlock what the other locked.
4. **Shared packages** (scheduler dialog, notifications, redirect dialog) affect existing features, so their current tests must keep passing.
5. **Not checked yet:** SQL storage publish paths, and the email templates beyond the workflows transport.

## Review focus

Cases most likely to hurt a user, each pinned by a test in the named phase:

1. The process dies between publishing an item and saving its result; undo must still restore it (phase 4).
2. "Run now" is clicked at the moment the scheduled run starts; only one run happens (phase 5).
3. A content user withdraws an item while the run starts; it either runs or is withdrawn, never both (phase 4).
4. A page is moved to the trash while it is in a Draft or Scheduled release; the check reports it as deleted (phase 6).
5. The marking user was deleted before the run; the item still runs and shows their name (phase 4).
