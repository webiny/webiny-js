# Content Releases: contracts

The single source of names for the phase plans. A phase plan refers to a name here and does not repeat it. If the code has to differ, change this file in the same commit.

Sources: [spec.md](../spec.md), [plan.md](../plan.md), [decisions.md](../decisions.md). "Phase" says which phase creates the item. Everything marked phase 1–3 exists before phase 4 starts.

## Approved abstractions

Public tokens besides use cases and repositories: `ReleaseTargetHandler` (D97, D98), `ReleaseRunScope`, and the handlers of the four events `ReleaseItemWithdrawn`, `ReleaseItemReplaced`, `EligibilityRemoved` and `ReleaseReturnedToDraft` (D99). Projects get only `ReleaseStep` and its types (approval below), through `webiny/api/content-releases` (D112, see "Changes to other packages used later").

**Needs approval** before phase 3: `ReleaseStep` and its public export. The owner has approved how steps work (D100–D112, D114), but has not confirmed the abstraction itself. Before phases 4 and 5: the handlers of `ReleaseEarlyCheckFailedEvent`, `ReleaseFinalCheckFailedEvent` and `ReleaseRunFailedEvent` (see "Events"). Phase 7 sends the other three of its six notifications from them. Also `RestorePublishRun` in `workflows` (see "Changes to other packages used later"): plan.md describes it, but no decision approves it by name. Before phase 8: the names of the six admin extension points in `app-website-builder` and `app-scheduler` (same section); plan.md asks for the slots and the decoratable row actions only.

**Internal tokens**, not exported from any documented entry: `ReleaseContentStep`, the engine classes and `OperationWatchdog` (phase 4), `ReleaseJobs` (phase 5), all named `"ContentReleases/<Name>"`, and `"NotificationsIntegrations/ReleaseNotifier"` (phase 7). They exist because the container only builds registered classes.

## Rules every task follows

1. **Lock first, then read.** `GetEntriesByIds` and `GetRevisionById` on DynamoDB go through a DataLoader that lives as long as the container (`api-headless-cms-ddb/src/operations/entry/dataLoader/getRevisionById.ts`), so a second read of the same record in one request or task iteration can return the first answer. Read a release or link record only after its lock is held. The id needed for the lock comes from the arguments or the claim.
2. **What takes the release lock:** run, retry, undo, schedule, cancel schedule, changes to the release's own settings, dismissing a failure report or failed undos, starting or saving a full check, clone, delete, and adding, removing, replacing or withdrawing items. Reads, check resets and the global settings do not. **Lock order:** link, then release. **Exception:** a background task that adds, removes or clones many items holds its release's lock and then takes one link lock at a time. Both orders are safe together because acquiring never waits, so nothing can deadlock. A busy lock fails with `ContentReleases/Release/Busy` or `ContentReleases/Link/Busy`. Release in `finally`, in reverse order.
3. **Write order.** The check token of the release changes **before the first write**, so a crash in between leaves the check "not checked", never "passed". Then: adding to a release: item index, link record, release. Leaving a release: link record, item index, release. Deleting a link: link record, item index, claim, release.
4. Private models need no `withoutAuthorization`: access control allows every identity on them (`activity-log/src/api/features/activityRecords/AppendActivityRecord/AppendActivityRecordRepository.ts`).
5. Release and link records are single-revision entries: stored revision is always `createIdentifier({ id, version: 1 })`, as in `workflows/src/api/features/review/shared/ReviewRepository.ts`.
6. Publish events only after all writes succeeded and the locks are released.
7. **Busy check.** After taking the release lock, the release is busy when `ReleaseOperationRepository` has an entry for it or `ContentRelease.isBusy()` says so (see "Consistent reads"). The status is judged first: a release whose record says Running or finished gives the status error of that use case. `ReleaseBusyError` is for a release whose status would allow the change.

## Packages and paths

`packages/content-releases` (phase 1), `packages/content-releases-cms` (phase 2), `packages/content-releases-wb` (phase 6). Imports between packages use the full path, for example `@webiny/content-releases/api/features/targets/ReleaseTargetHandler/index.js`.

```
packages/content-releases/src/
  ContentReleases.tsx, index.ts
  shared/constants.ts                 enums below, shared with the admin
  api/Extension.ts
  api/domain/                         entities, value objects, errors, model definitions, types.ts
  api/features/permissions/
  api/features/targets/ReleaseTargetHandler/
  api/features/storage/<Repository>/  the repositories below
  api/features/settings/<UseCase>/
  api/features/marking/<UseCase>/     phase 2
  api/features/guards/<UseCase>/      phase 2
  api/features/runScope/ReleaseRunScope/   phase 2
  api/features/scheduleGuard/         phase 2, the ScheduleActionUseCase decorator
  api/features/releases/<UseCase>/    phase 3
  api/features/check/<UseCase>/       phase 3
  api/features/tasks/                 phase 3
  api/features/steps/ReleaseStep/, ReleaseContent/, GetAvailableSteps/   phase 3
  api/features/runs/<UseCase>/        phase 4, with engine/, watchdog/ and events/
  api/features/scheduling/ReleaseNamespaceHandler.ts   phase 4, for all three release namespaces
  api/features/scheduling/<UseCase>/  phase 5, with ReleaseJobs/, events/ and the two job handlers
  api/graphql/ContentReleasesSchema.ts and one mapper class per type
  admin/                              phases 8 and 9, see "Admin"
```

Each feature folder has `abstractions.ts`, `<Name>UseCase.ts` or `<Name>Repository.ts`, `feature.ts`, and an `index.ts` that exports abstractions only.

## Shared values (`shared/constants.ts`)

```ts
type ReleaseTargetType = "cmsEntry" | "wbPage" | "wbRedirect";
type ReleaseAction = "publish" | "unpublish";
type ReleaseStatus = "draft" | "scheduled" | "running" | "released" | "partiallyReleased" | "reverted";
type ReleaseLinkStatus = "eligible" | "inRelease" | "finished";
type ReleaseOnFailure = "keep" | "revert";
type ReleaseEarlyCheckMinutes = 15 | 30 | 60 | 240;
type ReleaseUndoWindowMinutes = 60 | 360 | 1440 | 10080;               // 1 hour, 6 hours, 24 hours, 7 days
type ReleaseCheckStatus = "passed" | "failed" | "notChecked";
type ReleaseFindingSeverity = "error" | "warning" | "info";
type ReleaseFindingCode =
    | "deleted" | "invalid" | "editedAfterMarking" | "notApproved" | "rollback" | "alreadyPublished" | "alreadyUnpublished"
    | "replaced" | "changingElsewhere" | "stepUnavailable";                // table below
type ReleaseItemOutcome = "succeeded" | "skipped" | "failed";          // written from phase 4
type ReleaseUndoOutcome = "restored" | "unchanged" | "failed";           // written from phase 4
type ReleaseOperationType =
    "run" | "retry" | "undo" | "retryUndo" | "clone" | "delete" | "addItems";   // an automatic revert is part of its "run" or "retry"
```

| Constant | Value |
| --- | --- |
| `CONTENT_RELEASES_FLAG` | `"contentReleases"` |
| `RELEASE_MODEL_ID` | `"wbyContentRelease"` |
| `RELEASE_LINK_MODEL_ID` | `"wbyContentReleaseLink"` |
| `RELEASE_SETTINGS_MODEL_ID` | `"wbyContentReleaseSettings"` |
| `RELEASE_SETTINGS_ENTRY_ID` | `"content-releases-settings"` |
| `DEFAULT_UNDO_WINDOW_MINUTES` | `360` |
| `DEFAULT_EARLY_CHECK_MINUTES` | `30` |
| `REQUEST_LOCK_TTL_MS` | `60_000` |
| `TASK_LOCK_TTL_MS` | `300_000` |
| `CHECK_STALLED_AFTER_MS` | `900_000` |
| `CHECK_PASS_SIZE` | `200` |
| `TASK_BUSY_WAIT_SECONDS` | `30` |
| `TASK_MAX_ITERATIONS` | `500` |
| `OPERATION_KEY_TTL_MS` | `300_000` |
| `TARGET_MARKER_TTL_MS` | `1_800_000` |
| `LOCK_RENEW_EVERY_MS` | `60_000` |
| `RELEASE_CONTENT_STEP_ID` | `"releaseContent"` |
| `RUN_TASK_MAX_ITERATIONS` | `1500` |
| `RUN_TASK_STEP_ITERATIONS` | `1400` |
| `MIN_STEP_WAIT_SECONDS` | `15` |
| `TASK_START_DELAY_SECONDS`, `TASK_CONTINUE_MIN_SECONDS` | `2`, `2`: see "Background tasks" |
| `RUN_JOB_MAX_ATTEMPTS`, `RUN_JOB_MAX_REJECT_ATTEMPTS` | `10`, `5`: see "Scheduler jobs" (phase 5) |
| `MAX_RECIPIENTS` | `100`, per release and in the global settings |

`ReleaseFindingCode`, used as `ReleaseFinding.code`:

| Code | Severity | Reported by |
| --- | --- | --- |
| `deleted` | error | handler |
| `invalid` | error | handler |
| `editedAfterMarking` | error | handler; for publish items, and for redirects with both actions |
| `notApproved` | error | handler |
| `rollback` | warning | handler |
| `alreadyPublished`, `alreadyUnpublished` | warning | handler |
| `replaced` | info | main package, from `ReleaseLink.isReplaced` |
| `changingElsewhere` | error | main package, final check only (phase 4): another release's undo or retry holds a marker on the target |
| `stepUnavailable` | error | main package, for the release and not for an item: a step in the list is not registered |

Scheduler namespaces, also in `shared/constants.ts`:

| Constant | Value |
| --- | --- |
| `RELEASE_RUN_NAMESPACE` | `ContentRelease/Run` |
| `RELEASE_EARLY_CHECK_NAMESPACE` | `ContentRelease/EarlyCheck` |
| `RELEASE_WATCHDOG_NAMESPACE` | `ContentRelease/Watchdog` |

## `ReleaseTargetHandler` (phase 1)

`api/features/targets/ReleaseTargetHandler/abstractions.ts`, token name `"ContentReleases/ReleaseTargetHandler"`. The interface and `ReleaseTargetRef` are exactly those in plan.md ("API design"), including `getContentPath(ref)`. `ReleaseTargetRef` and the types below are in `api/domain/types.ts`:

```ts
interface ReleaseTargetDescription {
    ref: ReleaseTargetRef;              // normalised: revisionId filled in for entries and pages
    action: ReleaseAction;
    title: string;
    modelName: string | null;
    path: string | null;                // pages and redirects
    revisionNumber: number | null;
    savedOn: string;                    // ISO UTC, when the marked revision or redirect was last saved
}
interface ReleaseFinding { linkId: string; code: ReleaseFindingCode; severity: ReleaseFindingSeverity; message: string }
interface ReleaseLiveState {
    targetKey: string;
    exists: boolean;
    isLive: boolean;                    // redirects: enabled
    liveRevisionId: string | null;      // null for redirects
    savedOn: string | null;             // save time of ref.revisionId, or of the redirect
    changedBy: PublishingUser | null;   // entries, pages: who published the live revision last; redirects: who saved it last, on or off
    changedOn: string | null;           // ISO UTC, when that was. Each is null when not known; both are null for an entry or page that is not live, and for deleted content
}
type ReleaseSavedState = Omit<ReleaseLiveState, "changedBy" | "changedOn">;   // what the link record stores
interface OwnSchedule { targetKey: string; actionType: ReleaseAction; scheduledFor: string }
```

- `targetId` never contains a revision. `TargetInputToRefMapper` (phase 2) removes a revision suffix with `parseIdentifier` before it builds the ref, for every type: redirect ids in the Website Builder API are `<id>#0001`, and both forms must give the same target key.
- **The right on the target includes its folder.** The publish right (redirects: the edit right) counts only with write access to the folder of the content, as for publishing and updating it directly: the read use cases check folder read only, and the run never checks again. Each handler injects `FolderLevelPermissions` and, when `canUseFolderLevelPermissions()`, calls `canAccessEntryFolder(flp, entry.location?.folderId, "w")` from `@webiny/api-aco/features/cms/decorators/canAccessEntryFolder.js` as the current user, outside `withoutAuthorization`; copy `api-headless-cms-aco/src/features/ScheduleEntryFolderGuard/ScheduleEntryFolderGuard.ts`. Refused: `ReleaseTargetNotAuthorizedError`.
- `describe` checks in this order and returns the first failure: exists, publish right (redirects: edit right) with write access to the folder, supported model, then for a publish action only: valid, approved. Withdrawing relies on this order (see `WithdrawUseCase`).
- `check`, `getLiveState`, `getOwnSchedules`, `apply` and `restore` do not check the current user's rights; the handler wraps its own reads in `withoutAuthorization`.
- `check`, `getLiveState` and `getOwnSchedules` make a fixed number of calls per model, never one per item. Validation is the exception: it is per publish item.
- The message of `editedAfterMarking` is the same in every handler: "Edited after it was marked. Withdraw it and mark it eligible again."
- **Who changed it** (D123). `changedBy` and `changedOn` come from the records that `getLiveState` reads anyway: `revisionLastPublishedBy` and `revisionLastPublishedOn` of the published entry or page, `revisionSavedBy` and `revisionSavedOn` of the redirect. Publishing, republishing and creating as published all set the first two; unpublishing stores no user or time. The trash has its own fields (`revisionDeletedBy`), but the reads by id leave trashed content out. The user of a restore (`revisionRestoredBy`) is not used. The user is a copy inside the entry (id, type, name), so a user who was deleted or renamed since still shows with the name from then, and no user is read. It is null when the CMS stored none or one without a name; each handler checks this, because the API returns the name as a required field. A run, retry or undo publishes as the publishing user of the item, so a change made by another release names that user.
- `check` results are findings only; an item with no finding has none in the array.
- What `apply` skips (phase 4): a publish item only when its own revision is live (`liveRevisionId === ref.revisionId`), an unpublish item only when nothing is live. If another revision was published directly, a publish item replaces it and an unpublish item takes it offline (spec section 2).
- `editedAfterMarking` compares `savedOn` with `targetSavedOn`. Entries and pages report it for publish items only, because an unpublish item takes whichever revision is live. Redirects report it for both actions (D112). The run applies the same rule right before each item. Switching a redirect changes its save time, and the read after it can still return the old one, so the redirect handler remembers the `savedOn` of its own writes (phase 6).
- `apply` and `restore` run in `withoutAuthorization` themselves and keep the caller's identity. They turn thrown and returned errors into the same codes in every handler: content not found → `ReleaseTargetNotFoundError`; `Workflows/Review/PublishBlocked` → `ReleaseTargetNotReadyError` `"notApproved"`; failed validation → the same with `"invalid"`; everything else → `ReleaseTargetFailedError` with the original message, and the original code in `data.code`. For pages a failed validation ends in the last group, because `PublishPageRepository` replaces the code (`PagePersistenceError`).
- `apply` and `restore` are declared in phase 1 and implemented in phase 4 for entries and in phase 6 for pages and redirects. Until then they return `ReleaseTargetNotSupportedError`.

The main package injects `[ReleaseTargetHandler, { multiple: true }]` and wraps the array in the domain class `ReleaseTargetHandlers`:

```ts
class ReleaseTargetHandlers {
    constructor(handlers: ReleaseTargetHandler.Interface[]);
    get(type: ReleaseTargetType): Result<ReleaseTargetHandler.Interface, ReleaseTargetNotSupportedError>;
    fromSchedule(namespace: string, scheduledTargetId: string): ReleaseTargetRef | null;
    groupByHandler<T extends { type: ReleaseTargetType }>(items: T[]): Map<ReleaseTargetHandler.Interface, T[]>;
}
```

`ReleaseTargetError = ReleaseTargetNotFoundError | ReleaseTargetNotAuthorizedError | ReleaseTargetNotSupportedError | ReleaseTargetNotReadyError | ReleaseTargetFailedError`.

## Domain classes (phase 1 unless noted)

All are immutable: a change returns a new instance. No setters, no exported functions in `domain/`.

```ts
class TargetKey { static from(ref: Pick<ReleaseTargetRef, "type" | "targetId">): TargetKey; readonly value: string } // "cmsEntry:abc123"
class TargetMarker {                                                    // the value of a marker; an entry id may contain ":", so `parse` splits at the first two only
    static of(p: { operationId: string; releaseId: string; revisionId: string | null }): TargetMarker;
    static parse(value: string): TargetMarker | null;
    toString(): string;
    readonly operationId: string; readonly releaseId: string; readonly revisionId: string | null;
}

interface PublishingUser { id: string; type: string; displayName: string }
// ReleaseLinkDto, ContentReleaseDto: plain objects with the fields of "Models", dates as ISO strings. ItemCheckDto, ReadinessCheckDto: below

class ReleaseLink {
    static mark(p: { id: string; target: ReleaseTargetDescription; user: PublishingUser; now: Date }): ReleaseLink;
    static fromStored(dto: ReleaseLinkDto): ReleaseLink;
    toDto(): ReleaseLinkDto;
    // read-only: every field of ReleaseLinkDto, plus
    get ref(): ReleaseTargetRef; get targetKey(): TargetKey;
    get runOrder(): number;                         // 0–5: entry publish, entry unpublish, page publish, …, redirect unpublish
    isOpen(): boolean;                              // status is not "finished"
    isInRelease(releaseId?: string): boolean;
    isMarkedRevision(revisionId: string | null): boolean;
    replace(p: { target: ReleaseTargetDescription; user: PublishingUser; now: Date }): ReleaseLink;
    addTo(releaseId: string): Result<ReleaseLink, ReleaseLinkNotEligibleError>;
    removeFromRelease(): ReleaseLink;               // status "eligible"; clears releaseId, check, isReplaced, run, runOutcome and undoOutcome
    withCheck(check: ItemCheck): ReleaseLink;
    prepareForRun(check: ItemCheck): ReleaseLink;   // phase 4, final check only: withCheck, and clears run, runOutcome and undoOutcome
    withSavedOn(savedOn: string): ReleaseLink;      // used by the run after its own change
    cloneInto(p: { id: string; releaseId: string; savedOn: string | null }): ReleaseLink; // phase 3; status "inRelease"; clears check, isReplaced, run, runOutcome and undoOutcome
}

class ItemCheck {
    static of(findings: ReleaseFinding[], now: Date): ItemCheck;
    static fromStored(dto: ItemCheckDto): ItemCheck; toDto(): ItemCheckDto;
    readonly severity: ReleaseFindingSeverity | "ok";   // the worst finding
    readonly findings: ReleaseFinding[]; readonly checkedOn: string;
}

class ReadinessCheck {
    static empty(token: string, unavailableStepIds: string[], now: Date): ReadinessCheck;   // completed, all counts 0
    static started(token: string, now: Date): ReadinessCheck;
    static completed(token: string, result: CheckResult, now: Date): ReadinessCheck;
    static stopped(token: string, now: Date): ReadinessCheck;           // could not run or failed: "notChecked", not in progress
    static fromStored(dto: ReadinessCheckDto): ReadinessCheck; toDto(): ReadinessCheckDto;
    // read-only: every field of ReadinessCheckDto
    withProgress(now: Date): ReadinessCheck;                            // after each saved pass
    isCurrent(currentToken: string | null): boolean;                    // completed and token equal
    isInProgress(currentToken: string | null, now: Date): boolean;      // started, token equal, last progress under CHECK_STALLED_AFTER_MS ago
    status(currentToken: string | null, isEmpty: boolean): ReleaseCheckStatus;  // isEmpty: "notChecked"; failed with an error or an unavailable step
    withItemChange(p: { previous: ItemCheck | null; next: ItemCheck | null; unavailableStepIds: string[]; token: string; now: Date }): ReadinessCheck;
}
interface ItemCheckDto { severity: ReleaseFindingSeverity | "ok"; findings: ReleaseFinding[]; checkedOn: string }
interface ReadinessCheckDto {
    token: string; startedOn: string; progressOn: string;
    checkedOn: string | null;                                           // when it completed; null while it runs and after it was stopped
    stopped: boolean; counts: CheckCounts; unavailableStepIds: string[];
}
interface CheckCounts { errors: number; warnings: number; infos: number }   // items by worst severity
interface CheckResult { counts: CheckCounts; unavailableStepIds: string[] }

class ContentRelease {
    static create(p: { id: string; settings: ReleaseSettingsInput; creator: PublishingUser; checkToken: string; unavailableStepIds: string[]; now: Date }): Result<ContentRelease, ReleaseValidationError>;
    static cloneOf(p: { id: string; source: ContentRelease; creator: PublishingUser; checkToken: string; unavailableStepIds: string[]; now: Date }): Result<ContentRelease, ReleaseStatusError>; // phase 3
    static fromStored(dto: ContentReleaseDto): ContentRelease;
    toDto(): ContentReleaseDto;
    // read-only: every field of ContentReleaseDto
    canEdit(): boolean; canDelete(): boolean; canClone(): boolean;      // table in spec section 8
    canUndo(now: Date): boolean;                                        // released or partiallyReleased, undoDeadline null or later, and "Release Content" or a step with an undo ran
    canRetry(now: Date): boolean;                                       // partiallyReleased, undoDeadline null or later
    releasesContent(): boolean;                                         // "Release Content" is in the step list
    get itemCount(): number;                                            // counts.publish + counts.unpublish, not stored
    isEmpty(): boolean;                                                 // needs items and has none: releasesContent() and itemCount is 0
    isRunning(): boolean;
    isBusy(operationId?: string): boolean;                              // has an active operation other than this one
    updateSettings(p: Partial<ReleaseSettingsInput>): Result<ReleaseSettingsChange, ReleaseValidationError | ReleaseNotEditableError>;
    withItemsChanged(p: { counts: ItemActionCounts; check: ReadinessCheck }): ContentRelease;  // a scheduled release becomes draft; runAt is kept; no count goes below 0
    withItemCounts(counts: ItemActionCounts): ContentRelease;           // correction by a full check; changes nothing else
    withCheck(check: ReadinessCheck): ContentRelease;
    startOperation(op: ReleaseOperation): Result<ContentRelease, ReleaseBusyError>;   // clears operationReport
    withOperationProgress(operationId: string, p: { done: number; total?: number; now: Date; stepId?: string | null; waitingUntil?: string | null }): ContentRelease;   // sets progressOn; a missing field stays
    finishOperation(operationId: string, report: ReleaseOperationReport | null): ContentRelease;   // startOperation cleared the stored report, so one that is there now is a scheduling failure from meanwhile. null keeps it; a report with skipped items adds only its `skipped` to it, so type, createdOn, error and scheduling stay (phase 5); a report with an error replaces it (phase 4: an add or clone that gave up)
    clearOperationReport(): ContentRelease;                             // phase 5, when "Schedule" starts its check
}
interface ItemActionCounts { publish: number; unpublish: number }          // by the action stored on the links
interface ReleaseSettingsInput {
    name: string; runAt: string | null; earlyCheckMinutes: ReleaseEarlyCheckMinutes;
    recipientIds: string[];                                             // each once, at most MAX_RECIPIENTS, else a validation error
    onFailure: ReleaseOnFailure;
    steps: string[];                                                    // at least one, each once; a new release gets the default steps of the global settings
}
interface ReleaseSettingsChange { release: ContentRelease; returnedToDraft: boolean; resetsCheck: boolean }
interface ReleaseOperation {
    id: string; type: ReleaseOperationType; startedOn: string; total: number; done: number; input: Record<string, unknown>;   // total and done: see "Progress" under "GraphQL"
    attempt: number; progressOn: string; stepId: string | null; waitingUntil: string | null;   // last two: runs only
}
type SchedulingFailureReason = "checkFailed" | "runTimeTooClose" | "changed" | "checkNotCompleted" | "empty" | "schedulerFailed";   // phase 5
interface SchedulingFailure { reason: SchedulingFailureReason; errors: number }   // errors: of the failed check, unavailable steps included; 0 for the other reasons
interface ReleaseOperationReport { type: ReleaseOperationType | "schedule"; createdOn: string; skipped: SkippedItem[]; error: ReleaseItemError | null; scheduling: SchedulingFailure | null }   // scheduling: set for the type "schedule" with an error, else null.   // error: a retry or undo that was refused in the background, an add or clone that gave up (phase 4), or a "Schedule" that failed (phase 5)
interface SkippedItem { title: string; targetType: ReleaseTargetType; reason: "alreadyEligible" | "inOtherRelease" | "ownSchedule" | "notEligible" | "busy" }

class ReleaseSettings {
    static defaults(): ReleaseSettings; static fromStored(dto: ReleaseSettingsDto): ReleaseSettings;
    update(input: Partial<ReleaseSettingsDto>): Result<ReleaseSettings, ReleaseSettingsValidationError>;
    toDto(): ReleaseSettingsDto;
}
interface ReleaseSettingsDto {
    undoWindowMinutes: ReleaseUndoWindowMinutes | null;                 // null: off
    earlyCheckMinutes: ReleaseEarlyCheckMinutes; recipientIds: string[]; onFailure: ReleaseOnFailure;   // recipients: rule of ReleaseSettingsInput
    steps: string[];                                                    // the default steps of new releases, in order; at least one, each once; initially [RELEASE_CONTENT_STEP_ID]
}

class FilterFacet { static of(p: { id: string; label: string }): FilterFacet; static parse(value: string): FilterFacet | null; toString(): string; readonly id: string; readonly label: string }

class ReleaseAccess {                                                   // wraps the permissions, no token
    constructor(permissions: ContentReleasesPermissions.Interface);
    ensureCanMark(): Promise<Result<void, ReleaseNotAuthorizedError>>;
    ensureCanView(): Promise<Result<void, ReleaseNotAuthorizedError>>;  // "view" or "manage"
    ensureCanManage(): Promise<Result<void, ReleaseNotAuthorizedError>>;
}
```

**Item counts.** The release stores how many items it publishes and unpublishes, so the release list shows both without a request per row (D112). Whoever changes the items under the release lock saves the counts with the release: `ApplyItemChange` (a replacement can move one item from one count to the other), and the add and clone tasks. Every full check and final check counts the links it sees per action and corrects the stored counts. They are kept without "Release Content" too, so adding the step again brings them back.

`FilterFacet` exists because `GetUniqueFieldValuesUseCase` returns the values of one field, and the filters need an id with its name. It is stored as JSON text in the two facet fields. `FilterFacet.of` shortens the label, ending in "…", until the JSON text has at most 255 characters: on OpenSearch unique values come from the `.keyword` field, which leaves out longer texts (`api-opensearch/src/indexConfiguration/base.ts`, `ignore_above: 256`), so the model or user would be missing in the filter. The full name stays in `modelName` and `publishingUserName`.

## Permissions (phase 1)

`api/domain/permissionsSchema.ts`: `CONTENT_RELEASES_PERMISSIONS_SCHEMA`, prefix `contentReleases`, `fullAccess: true`, each entity with `scopes: ["full"]`. Token `ContentReleasesPermissions`.

| Entity | Permission name |
| --- | --- |
| `eligibility` | `contentReleases.eligibility` (Mark content eligible) |
| `view` | `contentReleases.view` (View releases) |
| `manage` | `contentReleases.manage` (Manage releases) |
| full access | `contentReleases.*` |

## Models

All use `builder.private({ …, lifecycleEvents: false })`, so writes publish no CMS events. Date-times are `datetime().withTimezone()`, always written as ISO UTC.

**`wbyContentRelease`**

| Fields | Type |
| --- | --- |
| `name`, `nameSortKey`, `status`, `onFailure`, `clonedFromId` | text |
| `runAt`, `undoDeadline` | datetime |
| `earlyCheckMinutes`, `publishCount`, `unpublishCount` | number |
| `recipientIds`, `steps` | text list, `steps` in order |
| `creator`, `scheduledBy` | object `{ id, type, displayName }` (`createdBy` is reserved); `scheduledBy` is null unless Scheduled or run by the scheduler |
| `check`, `activeOperation`, `operationReport`, `runs`, `undo`, `failureReport` | json |

`runs`, `undo`, `undoDeadline` and `failureReport` are null or `[]` until phase 4 writes them (see "Runs, undo and scheduling").

**`wbyContentReleaseLink`**

| Fields | Type |
| --- | --- |
| `targetType`, `targetId`, `targetKey`, `revisionId`, `modelId`, `modelName`, `title`, `titleSortKey`, `path` | text |
| `revisionNumber` | number |
| `publishingUserId`, `publishingUserType`, `publishingUserName` | text |
| `modelFacet`, `publishingUserFacet` | text |
| `markedOn`, `targetSavedOn` | datetime |
| `action`, `actionAndType` (`"publish:cmsEntry"`), `status`, `releaseId` | text |
| `isReplaced` | boolean |
| `checkSeverity` (`"ok"`, `"error"`, …; null when unchecked), `runOutcome`, `undoOutcome` (`"restored"`, `"unchanged"`, `"failed"`; null before an undo) | text |
| `check`, `run` | json |

**`wbyContentReleaseSettings`**: `undoWindowMinutes` (number), `undoWindowOff` (boolean), `earlyCheckMinutes` (number), `recipientIds` (text list), `onFailure` (text), `steps` (text list, in order).

## KeyValueStore (phase 1)

Tenant-scoped `KeyValueStore`. Values are scalars, because a conditional write compares scalars only.

| Key | Value | Collection | Expires |
| --- | --- | --- | --- |
| `contentReleases/claim/<targetKey>` | link id | – | no |
| `contentReleases/lock/release/<releaseId>` | owner token | – | yes |
| `contentReleases/lock/link/<linkId>` | owner token | – | yes |
| `contentReleases/item/<linkId>` | release id | `contentReleases/items/<releaseId>` | no |
| `contentReleases/checkToken/<releaseId>` | random token | – | no |
| `contentReleases/operation/<releaseId>` | `<type>:<operationId>` | – | `OPERATION_KEY_TTL_MS`, never renewed |
| `contentReleases/marker/<targetKey>` | `<operationId>:<releaseId>:<revisionId>` of the undo or retry (`TargetMarker`); the revision is empty for redirects | – | `TARGET_MARKER_TTL_MS` or longer, renewed |

- A key is in one collection only, so a link can be indexed under one release at a time. Removing it is conditional on the value, so a late remove cannot take the link out of its new release.
- The **check token** is how a check is reset without the release's lock. A stored check counts only while its token equals this one. Resetting writes a new token.
- The item index stays after a release has finished; clone, undo and the item counts read it.
- On DynamoDB the collection is a GSI1 query, which is always eventually consistent. Bulk readers compare what they found with `ContentRelease.itemCount` and read again when items are missing (phase 3, task 2).

### Read API

New in phase 1: `getMany`, and a `consistent` option (default `false`) on `get` and `getMany`, on `KeyValueStore`, `GlobalKeyValueStore`, `KeyValueStoreRepository` and `KeyValueStorageOperations`:

```ts
// KeyValueStore. Missing and expired keys are left out; duplicates are read once.
get<T = unknown>(key: string, options?: { consistent?: boolean }): Promise<Result<T, KeyValueStoreRepository.Error>>;
getMany<T = unknown>(keys: string[], options?: { consistent?: boolean }): Promise<Result<Map<string, T>, KeyValueStoreRepository.Error>>;
// GlobalKeyValueStore: `get` gains the same option next to `scope`
getMany<T = unknown>(keys: string[], options?: { scope?: string; consistent?: boolean }): Promise<Result<Map<string, T>, …>>;
// Repository and storage operations: `get(key, scope, options?)` likewise
getMany<T = unknown>(keys: string[], scope: string, options?: { consistent?: boolean }): Promise<Result<Map<string, T>, …>>;
getMany(keys: string[], scope: string, options?: { consistent?: boolean }): Promise<IKeyValueRecord[]>;
```

On DynamoDB the option sets `ConsistentRead`; without it a read can return an older value (`api-core-ddb/src/keyValueStore/KeyValueStoreStorageOperations.ts`, `get`). SQL reads are already consistent and accept the option without effect.

### Consistent reads

| State | How it is read |
| --- | --- |
| Claims, check tokens, operation keys, target markers, `item/<linkId>` | always `getMany` with `consistent: true`, inside their repositories |
| Locks, and confirming a claim | never read: a conditional write decides |
| Item collection of a release | cannot be consistent; compared with `itemCount` |
| Release and link records | CMS entries, eventually consistent on DynamoDB, with no option to change that |

Two facts on the release record must not be missed, so the **operation key** repeats them: that an operation is active, and that the release is Running (type `run`).

- Starting an operation writes the key first, then the release record. Finishing saves the record first, then deletes the key.
- A reader treats the state as present when **either** the key or the record shows it. A fresh start is seen through the key; an old one through the record, which is why the key may expire. A crash cannot leave a release blocked by the key alone for longer than its lifetime.
- During an automatic revert of a run the key stays `run` and the status Running.
- A stale release record cannot make an old check look valid: every change that affects the check writes a new token, and tokens are read consistently.

### Undo and retry against a starting run

A finished release holds no claims, so undo, retry undo and retry announce themselves with a marker per target. Each side writes first and reads second, so at least one sees the other.

| Undo, retry undo, retry | Starting run |
| --- | --- |
| 1. Place a marker on every target it will change | 1. Write the operation key `run:<id>`, save the release as Running |
| 2. Read claims → `item/<linkId>` → operation keys and release records | 2. In the final check, read the markers of all its targets |
| 3. One is Running: remove its own markers, refuse with `ReleaseTargetBusyError` | 3. A marker found: finding `changingElsewhere`, the final check fails |

- A marker is written only if none exists. Its value names the owner, which is the operation with its release, and the marked revision (`link.ref`). A marker of another **release** refuses the undo or retry too. A marker of the **same** release can only be left over from an earlier operation that died between its last save and removing its markers: the release lock allows one operation at a time, and the new one holds it. The new operation takes such a marker over with a write on the condition that the value is still the old one, so a leftover never blocks the next retry, undo or retry undo of its own release. For another release it is a marker like any other until it expires.
- The owner renews its markers (see "Lock, markers, watchdog and limits") and removes them all at the end, also on failure. After a crash they expire. Only a task that holds the release lock places, renews, takes over or removes markers; it asks `LockRenewal.isHeld()` before every single write, because a process that was frozen can wake up after a newer attempt has started.
- A resumed undo or retry repeats steps 1 to 3 before it touches an item: it renews the markers it still owns and places the ones that expired, for the items still to change. Items already done are not locked again.
- An operation that goes on without a blocked item (resumed, in a later iteration, or a retry that reverts) removes its own marker from that target when the target is in a Running release, because it will not change it.
- **Known limit.** Steps 1 to 3 run again in each iteration before its first item is changed. When release B starts its run in between, and is still in its final check at that moment, the undo of A gives up the shared items that are not done yet: they fail with `ContentReleases/Target/Busy` and stay for "Retry undo", or for another retry. B's final check can fail as well. Nothing is changed by both. This needs an undo or retry that lasts longer than one iteration, for example a retry that waits for a step before "Release Content".
- Markers are placed only when content will change: not for an undo of a run without "Release Content", and not for a retry that starts after it.
- The automatic revert of a **run** needs no markers: its release is still Running and holds the claims. The revert of a **retry** does: its release is not Running, and the retry has marked only the failed items, or none when it started after "Release Content". After `beginRevert` is saved and before the first item is put back, the task does steps 1 and 2 for every item the revert will put back, and removes its markers from those in a Running release. Nothing can be refused any more at that point: blocked items count as a failed undo with `ContentReleases/Target/Busy`, and "Retry undo" covers them.

Phase 1 creates the storage. Phase 4 owns both flows.

### Content locked by a retry or undo (D120, D121)

The marker of a target is also its lock. A target is **locked** while its release is Running, or while it has a marker. There is no other store and no flag on the records. The lock refuses what changes the content or depends on its live state, and allows what changes only release and link records (D121).

| Operation | Locked items |
| --- | --- |
| retry | those it will handle: failed, or without an outcome |
| automatic revert of a retry | in addition, those it puts back |
| undo | those the run changed |
| retry undo | those still to restore: failed and not dismissed |
| any of them without "Release Content" | none |

What a marker does to others, with and without the license:

| Caller | Marker on the target |
| --- | --- |
| `GuardTargetUpdate` | refused for the revision in the marker, outside the run scope |
| `GuardTargetsDelete` | refused for every revision |
| `MarkEligible`, `GetMarkingPreview` | refused for every revision, not only the one in the marker, also when the open link of the target is eligible or in another release (D122): marking derives the action from the live state, which the operation is changing |
| Schedule of the target on its own | refused, also without an open link |
| `Withdraw`, `RemoveEligibility`, `AddItems`, `RemoveItem`, `CloneRelease`, "Schedule" and "Check release" of another release | allowed, without reading markers. They change release and link records, not the content, which stays locked. The change of the content resets the check of that release as usual |
| Final check of another release | fails with `changingElsewhere`, as above. "Run now" is therefore accepted and ends as a Draft with a report |
| `WithdrawUpdatedTarget`, `ResetTargetsCheck` | ignored: they follow a change that has already happened, also one made by the retry or undo itself |

- Every refusal is `ReleaseTargetLockedError` with `data.cause` `"retryOrUndo"`. When the claim of a Running release decides instead, the cause is `"run"`; only a schedule is then refused with `ReleaseTargetInReleaseError`, as for every open link.
- **Marker and claim.** `TargetClaimRepository.getManyWithMarkers` returns both in one key-value read. An **update** passes inside the run scope of a release that locks the target: the one in its marker, or the Running one that holds its claim. Both are needed. The undo of release A must switch a redirect whose other release B is Running only until its final check fails. And an undo that is about to be refused holds its markers until it has read the claims, while B, past its final check, must still switch the redirect. Outside these scopes a marker for the revision refuses. A marker for another revision does not decide; the claim is then judged as if there were no marker. A marker without a claim needs no other read.
- A **delete** is refused by any marker, without another read and also inside a run scope, because no operation deletes content.
- The lock lasts until the operation ends. Markers of items that are already done are renewed with the others, also while later steps or step undos run. The operation removes them at every end: finished, refused at the start, or given up.
- **Known limits.** Content is not locked between the click and the moment when the task has placed the marker of that item: at least `TASK_START_DELAY_SECONDS`, longer for a large release, because each marker is one write. In a retry that reverts, the items that had succeeded are locked only from the start of the revert. A change in that moment is treated like one made before the click. After a crash the lock lasts until the marker expires: `TARGET_MARKER_TTL_MS` (30 minutes) after its last renewal, or that much after the end of the time limit of a step that was being called, 2.5 hours for a limit of 2 hours. The watchdog usually resumes earlier and renews it. When it resumes later, the content is unlocked in between, and then only the items still to do are locked again.
- An own schedule that already exists stays. For an entry or page it runs, because publishing is not guarded; the operation overwrites it when that item is still to do. For a redirect the scheduled switch is an update and is refused; the schedule keeps the error and may not run again by itself.

## Repositories (phase 1)

Token names are `"ContentReleases/<Name>"`. All return `Result` with `ReleasePersistenceError` unless noted.

```ts
interface IContentReleaseRepository {
    get(id: string): Promise<Result<ContentRelease, ReleaseNotFoundError | ReleasePersistenceError>>;
    getMany(ids: string[]): Promise<Result<ContentRelease[], ReleasePersistenceError>>;
    list(p: ListReleasesParams): Promise<Result<Page<ContentRelease>, ReleasePersistenceError>>;   // phase 3
    create(release: ContentRelease): Promise<Result<void, ReleasePersistenceError>>;
    save(release: ContentRelease): Promise<Result<void, ReleaseNotFoundError | ReleasePersistenceError>>;
    delete(id: string): Promise<Result<void, ReleasePersistenceError>>;
}
interface IReleaseLinkRepository {
    get(id: string): Promise<Result<ReleaseLink, ReleaseLinkNotFoundError | ReleasePersistenceError>>;
    getMany(ids: string[]): Promise<Result<ReleaseLink[], ReleasePersistenceError>>;               // order of ids; missing left out
    list(p: ListLinksParams): Promise<Result<Page<ReleaseLink>, ReleasePersistenceError>>;         // phase 2
    listFacets(where: LinkFacetWhere): Promise<Result<LinkFacets, ReleasePersistenceError>>;       // phase 2
    countBy(releaseId: string, field: "actionAndType" | "checkSeverity" | "runOutcome" | "undoOutcome"): Promise<Result<Map<string, number>, ReleasePersistenceError>>; // phase 3
    create(link: ReleaseLink): Promise<Result<void, ReleasePersistenceError>>;
    save(link: ReleaseLink): Promise<Result<void, ReleaseLinkNotFoundError | ReleasePersistenceError>>; // writes the whole record, see below
    delete(id: string): Promise<Result<void, ReleasePersistenceError>>;                            // missing is ok
}
interface IReleaseSettingsRepository { get(): …<ReleaseSettings>; save(s: ReleaseSettings): …<ReleaseSettings> }
interface ITargetClaimRepository {
    getMany(keys: TargetKey[]): Promise<Result<Map<string, string>, ReleasePersistenceError>>;     // targetKey -> linkId
    getManyWithMarkers(keys: TargetKey[]): Promise<Result<Map<string, TargetHold>, ReleasePersistenceError>>;   // targetKey -> hold; one `KeyValueStore.getMany` with both keys of each target; a target with neither is left out
    claim(key: TargetKey, linkId: string): Promise<Result<boolean, ReleasePersistenceError>>;      // false: someone holds it
    takeOver(key: TargetKey, fromLinkId: string, linkId: string): Promise<Result<boolean, ReleasePersistenceError>>;
    confirm(key: TargetKey, linkId: string): Promise<Result<boolean, ReleasePersistenceError>>;    // conditional write, not a read
    release(key: TargetKey, linkId: string): Promise<Result<void, ReleasePersistenceError>>;       // not ours: ok
}
interface IOperationLockRepository {
    acquire(key: LockKey, ttlMs: number): Promise<Result<string | null, ReleasePersistenceError>>; // owner token, null when busy
    renew(key: LockKey, owner: string, ttlMs: number): Promise<Result<boolean, ReleasePersistenceError>>;
    release(key: LockKey, owner: string): Promise<Result<void, ReleasePersistenceError>>;
}   // LockKey: domain class with static release(id) and static link(id)
interface IReleaseItemIndexRepository {
    add(releaseId: string, linkId: string): Promise<Result<void, ReleasePersistenceError>>;
    remove(releaseId: string, linkId: string): Promise<Result<void, ReleasePersistenceError>>;
    getMany(linkIds: string[]): Promise<Result<Map<string, string>, ReleasePersistenceError>>;       // linkId -> releaseId
    list(releaseId: string, p: { limit: number; cursor?: string }): Promise<Result<{ linkIds: string[]; cursor: string | null }, ReleasePersistenceError>>;
}
interface ICheckTokenRepository {
    getMany(releaseIds: string[]): Promise<Result<Map<string, string>, ReleasePersistenceError>>;
    reset(releaseId: string): Promise<Result<string, ReleasePersistenceError>>;                    // returns the new token
    replace(releaseId: string, expected: string): Promise<Result<string | null, ReleasePersistenceError>>; // null: changed meanwhile
    delete(releaseId: string): Promise<Result<void, ReleasePersistenceError>>;
}
interface IReleaseOperationRepository {
    start(releaseId: string, op: Pick<ReleaseOperation, "id" | "type">): Promise<Result<boolean, ReleasePersistenceError>>; // written only if absent; false: another operation; true again for its own
    getMany(releaseIds: string[]): Promise<Result<Map<string, Pick<ReleaseOperation, "id" | "type">>, ReleasePersistenceError>>;
    finish(releaseId: string, op: Pick<ReleaseOperation, "id" | "type">): Promise<Result<void, ReleasePersistenceError>>; // not this one: ok
}
interface TargetHold { linkId: string | null; marker: TargetMarker | null }
interface MarkerOwner { operationId: string; releaseId: string }
interface ITargetMarkerRepository {                                                               // the revision in the marker comes from the ref
    place(refs: ReleaseTargetRef[], owner: MarkerOwner, ttlMs: number): Promise<Result<TargetKey[], ReleasePersistenceError>>; // writes free ones and takes over those of an earlier operation of the same release, each with a conditional write; returns those another release holds
    renew(refs: ReleaseTargetRef[], owner: MarkerOwner, ttlMs: number): Promise<Result<TargetKey[], ReleasePersistenceError>>; // returns those no longer held
    getMany(keys: TargetKey[]): Promise<Result<Map<string, TargetMarker>, ReleasePersistenceError>>;
    remove(refs: ReleaseTargetRef[], owner: MarkerOwner): Promise<Result<void, ReleasePersistenceError>>; // not ours: ok
}   // one write per target, so only in background tasks. `place` accepts a marker it already owns. The link of a finished release never changes its revision, so its ref always gives the same value.
interface ListLinksParams extends Omit<ListEligibleParams, "where"> { where: ListEligibleParams["where"] & Partial<ListReleaseItemsParams["where"]> & { status?: ReleaseLinkStatus; releaseId?: string } }
interface LinkFacetWhere { status: ReleaseLinkStatus }
interface Page<T> { items: T[]; cursor: string | null; hasMoreItems: boolean; totalCount: number } // from CmsEntryMeta; Postgres may cap it
```

**No partial writes.** `UpdateEntryUseCase` reads the entry, merges the input and stores the whole record without a condition, so a save with old data undoes someone else's change. Every write to a release, or to a link that is in one, therefore needs that release's lock; a link in no release needs its own lock.

## Use cases

Token names `"ContentReleases/<Name>"`. "Right" is checked by the use case. "Internal" ones check nothing and are not in GraphQL.

| Use case | `execute` | Right | Phase |
| --- | --- | --- | --- |
| `GetReleaseSettingsUseCase` | `() → ReleaseSettings` | manage | 1 |
| `UpdateReleaseSettingsUseCase` | `(input: Partial<ReleaseSettingsDto>) → ReleaseSettings`; from phase 3 a step that is new in the list and not registered → `ReleaseStepNotAvailableError` | manage | 1, extended in 3 |
| `MarkEligibleUseCase` | `(ref: ReleaseTargetRef) → MarkEligibleResult` | eligibility + target | 2 |
| `GetMarkingPreviewUseCase` | `(ref: ReleaseTargetRef) → MarkingPreview` | eligibility | 2 |
| `WithdrawUseCase` | `(ref: ReleaseTargetRef) → void` | eligibility + target | 2 |
| `RemoveEligibilityUseCase` | `(linkId: string) → void` | manage | 2 |
| `ListEligibleContentUseCase` | `(p: ListEligibleParams) → Page<LinkWithPath>` | view | 2 |
| `GetEligibleContentFiltersUseCase` | `() → LinkFacets` | view | 2 |
| `GetTargetsReleaseStateUseCase` | `(refs: ReleaseTargetRef[]) → TargetReleaseState[]`, at most 100 | not anonymous | 2 |
| `GuardTargetUpdateUseCase` | `(ref: ReleaseTargetRef) → void`, fails with `ReleaseTargetLockedError` | internal | 2 |
| `GuardTargetsDeleteUseCase` | `(refs: ReleaseTargetRef[]) → void`, fails with `ReleaseTargetLockedError` when one of the targets is locked, whatever the revision in its ref; both guards: see "The two guards" | internal | 2 |
| `WithdrawUpdatedTargetUseCase` | `(ref: ReleaseTargetRef) → void` | internal | 2 |
| `ResetTargetsCheckUseCase` | `(p: { type: ReleaseTargetType; targetIds: string[] }) → void` | internal | 2 |
| `CreateReleaseUseCase` | `(input: Partial<ReleaseSettingsInput> & { name: string }) → ReleaseView`; refuses a step that is not registered only when the caller gave the steps, never for default steps | manage | 3 |
| `UpdateReleaseUseCase` | `(id, input: Partial<ReleaseSettingsInput>) → ReleaseView` | manage | 3 |
| `GetReleaseUseCase` | `(id) → ReleaseView` | view | 3 |
| `ListReleasesUseCase` | `(p: ListReleasesParams) → Page<ReleaseView>` | view | 3 |
| `ListReleaseItemsUseCase` | `(p: ListReleaseItemsParams) → { page: Page<LinkWithPath>; counts: ReleaseItemCounts; dismissedLinkIds: string[] }`; the last one from phase 4, for `undoDismissed` | view | 3 |
| `AddItemsUseCase` | `(releaseId, linkIds: string[]) → ReleaseView` | manage | 3 |
| `RemoveItemUseCase` | `(releaseId, linkId) → ReleaseView` | manage | 3 |
| `DeleteReleaseUseCase` | `(id) → { deleted: boolean }`, false: a task is deleting it | manage | 3 |
| `CloneReleaseUseCase` | `(id) → ReleaseView` of the new Draft | manage | 3 |
| `CheckReleaseUseCase` | `(id) → ReleaseView`, starts a full check | manage | 3 |
| `GetAvailableStepsUseCase` | `() → AvailableStep[]` | manage | 3 |
| `CheckItemsUseCase` | `(p: { links: ReleaseLink[]; releasesContent: boolean }) → Map<string, ItemCheck>`, stores nothing | internal | 3 |
| `ApplyItemChangeUseCase` | `(p: ItemChange) → ContentRelease`, needs the release and link locks; does all writes of rule 3 and saves the release | internal | 2, extended in 3 |
| `StartFullCheckUseCase` | `(release: ContentRelease, then?: CheckFollowUp) → ContentRelease`, needs the release lock, saves the release. `then` from phase 5. It always starts the task, also when the counts say that the release is empty: after a crash during the first add they are wrong, and only the task corrects them | internal | 3 |
| `RunReleaseUseCase` | `(id) → ReleaseView`; calls `StartReleaseRun` with trigger `manual` and the current user | manage | 4 |
| `StartReleaseRunUseCase` | `(p: { releaseId: string; trigger: "manual" \| "schedule"; startedBy: PublishingUser; dueAt: number \| null }) → ContentRelease`; `dueAt` is the due time of the run job in epoch seconds, null for `manual` | internal | 4, called by the run job of 5 |
| `RetryReleaseUseCase` | `(id, from: "failure" \| "start") → ReleaseView` | manage | 4 |
| `UndoReleaseUseCase`, `RetryUndoUseCase` | `(id) → ReleaseView` | manage | 4 |
| `DismissUndoFailuresUseCase` | `(id, p: { linkIds: string[]; stepIds: string[] }) → ReleaseView` | manage | 4 |
| `DismissFailureReportUseCase` | `(id, createdOn: string) → ReleaseView`; takes the release lock and does the busy check. When the stored report has another `createdOn`, nothing changes, so an old page cannot remove a newer report | manage | 4 |
| `GetRetryPreviewUseCase`, `GetUndoPreviewUseCase` | `(id) → ChangePreview`; `ReleaseStatusError` when `canRetry` or `canUndo` is false | manage | 4 |
| `ResumeOperationUseCase` | `(p: { releaseId: string; operationId: string; attempt: number; watch: number }) → void` | internal | 4, called by the watchdog job |
| `ScheduleReleaseUseCase` | `(id) → ReleaseView`; starts a full check with the follow-up `schedule` | manage | 5 |
| `CancelScheduleUseCase` | `(id) → ReleaseView` | manage | 5 |
| `RejectUnstartedRunUseCase` | `(p: { releaseId: string; dueAt: number }) → void`; see "Scheduler jobs" | internal | 5, called by the run job when it gives up |
| `HandleCheckFollowUpUseCase` | `(p: { release: ContentRelease; followUp: CheckFollowUp }) → { release: ContentRelease; earlyCheckFailed: CheckResult \| null }`, needs the release lock. The check task publishes `ReleaseEarlyCheckFailedEvent` when `earlyCheckFailed` is set, after it has released the lock | internal | 5, called by the check task when the check has completed |
| `ListReleaseUsersUseCase` | `(p: { search?: string; ids?: string[]; limit?: number }) → ReleaseUser[]`; at most 100 ids, `ids` ignores `search` and `limit`, a deleted user is left out | view | 9 |

All return `Promise<Result<…, …Error>>`.

```ts
interface MarkEligibleResult { link: ReleaseLink; replaced: boolean; actionChanged: boolean }
interface MarkingPreview {
    canMark: boolean; reason: string | null;                     // an error code from the table below
    reasonDetail: "invalid" | "notApproved" | "publishSchedule" | "unpublishSchedule" | "run" | "retryOrUndo" | null;   // set for `NotReady`, `HasSchedule` and `Target/Locked` (its `data.cause`) only; with both schedules "publishSchedule"
    action: ReleaseAction | null;
    replaces: { revisionNumber: number | null; action: ReleaseAction; releaseName: string | null } | null; // name: null when in no release
}
interface LinkWithPath { link: ReleaseLink; contentPath: string }
interface AvailableStep { id: string; label: string; description: string | null }
type ReleaseItemChange = "published" | "unpublished" | "deleted" | "restored";   // see "What changed" under "Types"
interface ChangedItem extends LinkWithPath { live: ReleaseLiveState; change: ReleaseItemChange }
interface ChangePreview { total: number; changed: ChangedItem[]; changedCount: number }   // total: items the operation will change; changedCount: those of them changed since the run, compared as described under "Types"; changed: the first 100
interface ReleaseUser { id: string; displayName: string }
interface LinkFacets { models: { id: string; label: string }[]; users: { id: string; label: string }[] }
interface ListEligibleParams {
    where: { search?: string; types?: ReleaseTargetType[]; modelIds?: string[]; action?: ReleaseAction; publishingUserIds?: string[]; markedFrom?: string; markedTo?: string };
    sort: "markedOn_DESC" | "markedOn_ASC" | "title_ASC" | "title_DESC"; limit: number; after: string | null;
}
interface TargetReleaseState {
    ref: ReleaseTargetRef; linkId: string | null; markedRevisionId: string | null; markedRevisionNumber: number | null;
    action: ReleaseAction | null; canViewRelease: boolean;
    publishingUser: { id: string; displayName: string } | null; markedOn: string | null;   // for the release bar
    release: { id: string; name: string; status: ReleaseStatus; runAt: string | null } | null;
    lock: { revisionId: string | null; releaseId: string; releaseName: string } | null;    // a retry or undo of this finished release is changing the target (its marker); null while a release is only Running, which `release` shows. Independent of the open link, which can be missing or in another release: then `release` and the fields of the link describe that one, so the two release bars of 1e need no other request. `canViewRelease` counts for both names
}
interface ReleaseView { release: ContentRelease; checkStatus: ReleaseCheckStatus; checkInProgress: boolean }
interface ListReleasesParams { where: { search?: string; statuses?: ReleaseStatus[] }; sort: "createdOn_DESC" | "createdOn_ASC" | "name_ASC" | "name_DESC" | "runAt_ASC" | "runAt_DESC"; limit: number; after: string | null }
interface ListReleaseItemsParams { releaseId: string; where: { search?: string; type?: ReleaseTargetType; action?: ReleaseAction; checkSeverity?: ReleaseFindingSeverity | "ok"; runOutcome?: ReleaseItemOutcome; undoOutcome?: ReleaseUndoOutcome }; limit: number; after: string | null }
interface ReleaseItemCounts { byActionAndType: Record<string, number>; byCheckSeverity: Record<string, number>; byRunOutcome: Record<string, number>; byUndoOutcome: Record<string, number> }
type ItemChange = { release: ContentRelease } & (
    | { kind: "add"; link: ReleaseLink }                              // phase 3
    | { kind: "replace"; previous: ReleaseLink; link: ReleaseLink }
    | { kind: "remove"; previous: ReleaseLink; link: ReleaseLink }    // phase 3; link is eligible again
    | { kind: "delete"; previous: ReleaseLink }                       // withdrawn; also releases the claim
);
```

Filters combine with "and". An empty list filters nothing. A model filter therefore leaves only entries, whatever `types` says.

`StartReleaseRun` is the only way into a run. It takes the release lock, judges the status, does the busy check (rule 7), checks the license, calls `startRun`, writes the operation key, arms the watchdog, saves, releases the lock and triggers `contentReleasesRun`. With trigger `schedule` it first checks, under the lock and before the busy check, that the release is Scheduled (else `ReleaseStatusError`) and that `dueAt` is the release's current `runAt` (else `ReleaseNotReadyError` with `data.reason` `"otherRunTime"`). The job handler cannot check this: a read before the lock breaks rule 1. Without a valid license it saves `rejectRun` with a report of kind `license` instead and publishes `ReleaseRunFailedEvent`; only the scheduler can get there, because the GraphQL API does not exist without the license. "Run now" on a Scheduled release leaves its scheduler jobs in place: they do nothing for a release that is not Scheduled or has another run time, and the scheduler deletes them after they ran.

**The two guards.** Both refuse while the target is locked, by the Running release that holds it or by the marker of a retry or undo (D120), with and without the license. `GuardTargetUpdate` passes inside the run scope of a release that locks the target; `GuardTargetsDelete` has no such exception, because no run, retry or undo deletes content. `GuardTargetUpdate` applies to the marked revision, `GuardTargetsDelete` to the whole target (D118): it ignores `revisionId`. It takes several targets, because the CMS deletes up to 50 entries at once.

- First both read claims and markers with one `getManyWithMarkers`. The marker carries the marked revision, because a finished release has no claim that leads to its link. For a delete any marker refuses at once. For an update a marker without a claim decides alone, and so does one whose run scope is active; see "Content locked by a retry or undo".
- For the other targets with a claim follow the release ids from the item index, then the operation keys and the releases: one read each, however many targets there are. `GuardTargetsDelete` reads no link records, because they can be stale on DynamoDB. `GuardTargetUpdate` also reads the link, for the marked revision.
- A target with neither costs one read, and so does a call with 50 of them: 100 keys, one batch on DynamoDB.
- When a read of a guard fails, the guard returns that error and the change is refused, as the review guards do.

`ResumeOperation` starts the operation's task again from `ReleaseOperation.input`, which holds the first task input, also for clone, delete and adding items.

Without "Release Content" an item has no action (D104): `ContentReleaseItem.action` and `TargetReleaseState.action` are null, and `byActionAndType` counts by type alone (`"cmsEntry"`). The link record keeps its action, so adding the step again brings it back.

The release name is shown to every user who can see the state of the content (D49, D60). Only the link to the release needs "View releases"; that is what `canViewRelease` is for.

## Run scope (phase 2)

Token `"ContentReleases/ReleaseRunScope"`, registered `.inSingletonScope()`, copied from `workflows/src/api/features/publishRule/ScheduledPublishRun/`:

```ts
interface IReleaseRunScope { run<T>(releaseId: string, fn: () => Promise<T>): Promise<T>; isActiveFor(releaseId: string): boolean }
```

`GuardTargetUpdate` ignores a change only when the scope is active for a release that locks the target: the one in its marker, or the Running one that holds its claim. A run, retry or undo never deletes content, so `GuardTargetsDelete` does not ask the scope; a delete by a step is refused like any other. An undo or retry of release A therefore still affects release B: for entries and pages it resets B's check; for a redirect it withdraws the item from B, because turning a redirect on or off is an update.

## Events (published through `EventPublisher`)

| Class / `eventType` | Payload | Phase |
| --- | --- | --- |
| `ReleaseItemWithdrawnEvent` / `ContentReleases/Release/ItemWithdrawn` | `{ release: ContentRelease; link: ReleaseLink; actor: PublishingUser; automatic: boolean }` | 2 |
| `ReleaseItemReplacedEvent` / `ContentReleases/Release/ItemReplaced` | `{ release; previous: ReleaseLink; link: ReleaseLink; actor }` | 2 |
| `EligibilityRemovedEvent` / `ContentReleases/Link/EligibilityRemoved` | `{ link: ReleaseLink; actor }` | 2 |
| `ReleaseReturnedToDraftEvent` / `ContentReleases/Release/ReturnedToDraft` | `{ release: ContentRelease }`, only when it was Scheduled | 2 |
| `ReleaseEarlyCheckFailedEvent` / `ContentReleases/Release/EarlyCheckFailed` (**needs approval**) | `{ release: ContentRelease; result: CheckResult }` | 5 |
| `ReleaseFinalCheckFailedEvent` / `ContentReleases/Release/FinalCheckFailed` (**needs approval**) | `{ release: ContentRelease; report: ReleaseFailureReport }` | 4 |
| `ReleaseRunFailedEvent` / `ContentReleases/Release/RunFailed` (**needs approval**) | `{ release: ContentRelease; run: ReleaseRun \| null; reason: "failedItems" \| "stepStopped" \| "reverted" \| "license" \| "notStarted" }`; published at most once per run or retry; when several reasons apply: `reverted` before `stepStopped` before `failedItems`; `run` is null for `"license"` and `"notStarted"`, which are always alone | 4; phase 5 publishes `"notStarted"` |

## Runs, undo and scheduling (phases 4 and 5)

Types and signatures are fixed here so the later plans can be written side by side. Phases 1–3 store the fields but do not use them. Phase 1 declares the types below in `api/domain/types.ts`, because the DTOs and `canUndo` need them; phase 4 adds the behaviour.

### Release steps

`ReleaseStep` and its types are exactly those in plan.md ("`ReleaseStep`"). `ReleaseStepResult` is declared in `api/domain/types.ts` in phase 1, because `ReleaseRunStep` uses it; `ReleaseStep/abstractions.ts` re-exports it. Token `"ContentReleases/ReleaseStep"`, in `api/features/steps/ReleaseStep/abstractions.ts` (phase 3). `ReleaseStepItem` is not defined there:

```ts
interface ReleaseStepItem {
    id: string; target: ReleaseTargetRef; title: string; contentPath: string;
    action: ReleaseAction | null;                 // null when "Release Content" is not in the list
    outcome: ReleaseItemOutcome | null;           // null before "Release Content" has handled it
    undoOutcome: ReleaseUndoOutcome | null;       // set while steps are undone
}
```

**Collecting.** Use cases inject `[ReleaseStep, { multiple: true }]` and wrap it in a domain class, like the target handlers. The built-in step comes from its own token, `ReleaseContentStep` (`"ContentReleases/ReleaseContentStep"`, internal: not exported from any `index.ts`), and any other step with the id `releaseContent` is ignored. The order of the array would not protect it: the container resolves its parent first, then registered instances, then classes in registration order. Among other steps with the same id the first one resolved counts.

```ts
class ReleaseSteps {                              // phase 3
    constructor(releaseContent: ReleaseContentStep.Interface, steps: ReleaseStep.Interface[]);
    list(): ReleaseStep.Interface[];              // "Release Content" first
    get(id: string): Result<ReleaseStep.Interface, ReleaseStepNotAvailableError>;
    findUnavailable(ids: string[]): string[];
}
```

**On the release.** `ContentRelease.steps` is an ordered list of step ids. Labels come from the registered steps; a run saves the label it used. `RELEASE_CONTENT_STEP_ID` is a constant from phase 1. Phase 3 registers `ReleaseContentStep` with its id and label, `timeLimitInMinutes: 0`, which is ignored for this id, and an `execute` that throws; nothing calls it before phase 4, which writes its body. No code needs a special case for a step that is known but not registered.

**Calling a step** (phase 4). For each step the run task:

1. saves `status: "running"` and `startedOn`, before the first call only;
2. calls `execute` with the saved state;
3. saves the answer: state, status, and for a failure the decision and message;
4. for `continue`: calls again, in this iteration if there is time, else in the next, which starts at least `TASK_CONTINUE_MIN_SECONDS` later;
5. for `wait`: extends lock and watchdog (the markers already last for the whole time limit), and ends the iteration.

The answer of "Release Content" carries a `ReleaseContentResult` as its state. It is stored in `content`, `state` stays null, and the 10,000-byte limit does not apply to it.

A call still running 60 seconds before its iteration ends fails with `stop`; otherwise a hung call on standalone would hold the lock forever. "Release Content" is exempt, because it stops by itself.

A crash between 2 and 3 repeats the call with the same state. The state is saved before anything else, so the id of a started build is not lost by a crash after 3.

| Answer | Step status | Then |
| --- | --- | --- |
| `done` | `succeeded` | next step |
| `failed`, continue | `failed` | next step; shown as a warning, does not affect the final status |
| `failed`, stop | `failed` | see "How a run ends" |
| `failed`, revert | `failed` | content is put back, then the undos |
| throws, over its time limit, too many iterations, watchdog gave up, invalid answer, no longer registered when reached or called again | `failed`, decision `stop` | as stop |

- "Release Content" gives no decision. With failed items its status is `succeeded` with `content.counts.failed > 0` and the next steps run ("Keep what succeeded"), or the run reverts ("Revert everything").
- The state must be JSON of at most 10,000 bytes, because it is stored in the release record; otherwise the answer is invalid.
- The time limit does not apply to "Release Content". It counts from `startedOn`, waits included. A wait is cut to the time that is left, and the step is called once more at the end of it.
- `items({ after })` returns the items after that link id, in batches of `CHECK_PASS_SIZE`, ordered by link id as the item index is. A step that needs several calls keeps the last link id in its state.
- **Giving up** on "Release Content" follows "If items fail", see "Lock, markers, watchdog and limits".
- **Scope:** only "Release Content" and putting content back run inside `ReleaseRunScope`. Other steps run outside it, so locked items stay protected from them too, also during a retry or undo: an update of a marked item is refused, and so is deleting an item, as for everyone else.
- **Identity:** a step and its undo run inside `withIdentity` of `run.startedBy`, or of `undo.startedBy` for an undo: the user who started or scheduled the run, or started the retry or undo. An `AuthenticatedIdentity` is built from the stored id, type and name, as `ExecuteScheduledActionUseCase` does. Authorization is off, as in every background task.

**How a run ends**

| Situation | Run | Retry |
| --- | --- | --- |
| no failed item, no stopped step | Released | Released |
| failed items, all steps ran | Partially released | Partially released |
| stop, and "Release Content" was still ahead | Draft, report of kind `step` | Partially released |
| stop otherwise | Partially released | Partially released |
| revert | Draft, or Reverted when content could not be put back | Reverted |

**Retry.** `from: "failure"` starts at the first step that stopped or has failed items, `from: "start"` at the first step. What counts is the latest result of each step across the run and its retries (`latestSteps()`), not the result in the original run: when retry 1 fixes step 1 and stops at step 2, retry 2 starts at step 2. When the first step is the starting point, both values do the same. The API keeps both; the admin then offers no choice and sends `failure` (D119). The new run entry lists all steps of the original run; those before the starting point have the status `notRun`. `previous` is the step's latest result across the run and its retries, or null when it never ran. The retry is refused with `ReleaseStepNotAvailableError` when a step from the starting point on is not registered. "Release Content" keeps `previousState` of the original run and handles only items with the outcome `failed`, or none yet.

**Undo.** First the content is put back, if "Release Content" ran. Then `undo` is called for each step that ran and defines one, in the order of the step list saved with the run, with the step's latest state across the run and its retries. "Ran" means it was started, also when it failed. A `failed` answer is recorded and the next undo runs; its decision is ignored. A step that had an undo when it ran but is no longer registered counts as a failed undo. The time limit applies again, counted from the start of the undo.

### Lock, markers, watchdog and limits

- The run task takes the lock in its first iteration and keeps it to the end of the operation. The owner token travels in the task input. During an iteration, also inside one long step call, a timer renews it every `LOCK_RENEW_EVERY_MS`, like `ClaimRenewal` in `background-tasks-standalone`. When a renewal finds the lock lost, `isCloseToTimeout()` answers true and the iteration saves nothing more. At the end of an iteration it is extended to the length of the wait plus `TASK_LOCK_TTL_MS`. Before that extension the timer is stopped and a running renewal awaited (`ClaimRenewal.stop()` does not await). Otherwise it can cut the lock to 300 seconds during a wait.
- **Only one task works.** `ReleaseOperation.attempt` starts at 1; the watchdog raises it when it starts a new task, after the old lock has expired. A task whose input has another attempt stops.
- Markers (undo and retry) are written rarely, because a release can have thousands of targets and each marker is one write. They are renewed in each iteration before its first item is applied or put back, for `TARGET_MARKER_TTL_MS`, which is longer than an iteration. Before any other step, or its undo, is called for the first time, they are renewed once until the end of its time limit plus `TARGET_MARKER_TTL_MS`. This comes before `startedOn` is saved, so a crash between the two repeats it. An iteration that only goes on with such a step does not renew them, because the default lifetime would cut the longer one. All renewals include the markers of items that are already done, so the content stays locked until the operation ends (D120). At every end the task reads the markers of all items of the release in batches and removes those it owns; it does not derive them from the outcomes, which have changed by then.
- Each iteration sets `progressOn` and schedules the watchdog for the end of the wait plus 20 minutes (one iteration can take 15 on AWS). It always uses the target id with `watch` 0, so rescheduling moves the existing job. A watchdog that fires cannot take the moved job with it, because it arms `watch` + 1 before it returns.
- Every use case that starts an operation schedules watch 0 before saving the release, and `ResumeOperation` schedules the watchdog of the raised attempt (next point), with the same time as `progressOn`. Otherwise a crash after the save, or a task that never starts, leaves an operation that is never resumed. Phase 4 adds this to the phase 3 use cases.
- **When the watchdog fires**, it does nothing if its operation is no longer active, or its attempt is **lower** than the stored one. (A resumed attempt arms its watchdog before it saves the raised number.) If the lock is held or `progressOn` is newer than 20 minutes, it schedules itself again with `watch` + 1: the scheduler deletes a job after its handler returns, so the same id would be lost. Otherwise it calls `ResumeOperation`, which takes the free lock, raises `attempt` and starts a new task. It arms the raised attempt with `watch` 0, or with `watch` + 1 of the job that fired when that job already has this attempt (its save was lost): the scheduler deletes the fired job after its handler returns, and the same id would go with it. After 3 attempts it gives up.
- **Giving up.** A run task with attempt 4 or higher only finishes. It calls no step, `apply` or `restore`, and reads live states only.
  - During the final check: the run is rejected.
  - During "Release Content": an item that was started is settled by its live state, and every other unfinished item counts as failed. Then "If items fail" applies: with "keep" the step fails with "stop"; with "revert" every item the run has changed counts as a failed undo, so the release ends as Reverted with "Retry undo", or as Draft when nothing had been changed.
  - During another step: that step fails with "stop".
  - During an undo or revert: items the run changed that have no result yet, and unfinished step undos, count as failed.
  - Add, delete and clone have no such mode: instead of a 4th attempt `ResumeOperation` finishes the operation, starts a full check and deletes the operation key. For add and clone it stores an `operationReport` with the operation's type and a `ReleaseOperationInterruptedError` as `error`, so the user learns that the release is incomplete. `skipped` is empty: that list was in the input of the dead task.
- The run task has `maxIterations = RUN_TASK_MAX_ITERATIONS`. AWS Step Functions stops an execution after 25,000 history events (AWS quota, not visible in this repo); one iteration takes about 10, plus 2 for its wait, so 1,500 iterations stay below 20,000. From `RUN_TASK_STEP_ITERATIONS` on, a waiting step fails with "stop", which leaves iterations to finish the release.
- A wait lasts at least 15 seconds, and at least a 300th of the step's time limit, so one step waits at most 300 times.

### Types

```ts
interface ReleaseRun {
    id: string;                                   // the operation id
    kind: "run" | "retry"; retryOf: string | null;
    trigger: "manual" | "schedule"; startedBy: PublishingUser;   // scheduled run: who scheduled it
    startedOn: string; finishedOn: string | null;
    undoWindowMinutes: ReleaseUndoWindowMinutes | null;   // the setting at the start; null: no limit
    outcome: "running" | "succeeded" | "partial" | "stopped" | "reverted" | "revertFailed";   // stopped: back to Draft
    from: "failure" | "start" | null;             // retry only
    steps: ReleaseRunStep[];                      // the step list at the start, in order
    undo: ReleaseUndo | null;                     // automatic revert of this run, from its start
}
interface ReleaseRunStep {
    id: string; label: string; hasUndo: boolean;  // as registered when the run started
    startedOn: string | null; finishedOn: string | null;
    status: "pending" | "running" | "waiting" | "succeeded" | "failed" | "notRun";   // notRun: the run ended before it, or the retry started after it
    lastResult: ReleaseStepResult["type"] | null; state: Record<string, unknown> | null;
    decision: "continue" | "stop" | "revert" | null; error: ReleaseItemError | null;
    content: ReleaseContentResult | null;         // only for "releaseContent"
}
interface ReleaseContentResult {
    total: number;                                // items of the release when the step ran; what is missing in the counts was not processed. Stored, because a Draft can be edited after the run
    counts: { succeeded: number; skipped: number; failed: number };
    failedItems: { linkId: string; title: string; targetType: ReleaseTargetType; error: ReleaseItemError }[]; // first 100
}
interface ReleaseItemError { code: string; message: string }
interface ReleaseItemRun {                        // ReleaseLink.run
    runId: string;
    previousState: ReleaseSavedState;             // saved before the change; a retry keeps the first one
    outcome: ReleaseItemOutcome | null;           // null: started, result not saved yet
    error: ReleaseItemError | null; warning: ReleaseItemError | null;   // warning: live, but an error was reported
    resultState: ReleaseSavedState | null; finishedOn: string | null;
    undo: { operationId: string; outcome: ReleaseUndoOutcome; error: ReleaseItemError | null; finishedOn: string } | null;
}
interface ReleaseUndo {
    operationId: string; startedOn: string; finishedOn: string | null;
    startedBy: PublishingUser;                    // automatic revert: startedBy of the run
    steps: ReleaseStepUndo[];
    dismissedStepIds: string[];
    counts: { restored: number; unchanged: number; failed: number };  // failed: every link whose undo outcome is still "failed", dismissed ones included
    dismissedLinkIds: string[];                   // one write per dismissal, whatever the number of items
}
interface ReleaseStepUndo {
    id: string; label: string; status: "pending" | "running" | "waiting" | "succeeded" | "failed";
    startedOn: string | null; finishedOn: string | null; state: Record<string, unknown> | null; error: ReleaseItemError | null;
}
interface ReleaseFailureReport {
    kind: "finalCheck" | "autoRevert" | "license" | "step" | "notStarted"; createdOn: string; stepId: string | null;
    runId: string | null; check: CheckResult | null; error: ReleaseItemError | null;
    // finalCheck: `check` when the check found errors, else null with `error`, for example when it could not be completed
    // stepId: the step that stopped or reverted the run ("releaseContent" when failed items did); null for finalCheck, license and notStarted. error: the message of that step; null for "releaseContent"
    // notStarted: `error` is always `ReleaseRunNotStartedError` with its fixed message, never the storage error; runId and check are null, as for license
    items: ReleaseContentResult["failedItems"];   // finalCheck only: the first 100 items with an error, each with its first error finding. Else []: the failed items of an automatic revert are in the run runId
    itemCount: number;                            // exact for finalCheck, else 0
}
```

A failure report stays on the release while it is Scheduled and after the schedule is cancelled. The next run start or a dismissal removes it (D115, D117). The admin shows it only while the release is a Draft. A "Schedule" that fails is not a failed run: it is stored as `operationReport` and leaves the failure report alone.

**Comparing live states.** "Changed since the run" (the previews) and "back in its previous state" (undo and revert) never look at `savedOn`. The previews compare `exists`, `isLive` and `liveRevisionId`, undo and revert only the last two. A redirect whose path was edited after the run is therefore not listed as changed: undo writes only `isEnabled` and keeps the new path. `changedBy` and `changedOn` never count either: publishing the live revision again is no change.

**Stored without the user.** `previousState` and `resultState` are `ReleaseSavedState`: `beginChange` and `finishChange` take a `ReleaseLiveState` and copy only its other five fields. The previews need the user of the current state, which they have just read; the user of an old one is shown nowhere, and a user name would stay in the link records of every finished release.

**What changed** (D123). `ChangedItem.change` compares the state just read (`live`) with the saved one (`resultState`, or `previousState` when there is no result). The server decides, because only it has both. The first row that matches:

| `change` | When |
| --- | --- |
| `published` | live now, and before nothing or another revision was live. When before the content was missing and nothing was live, only if `changedOn` is later than the `finishedOn` of the item's run |
| `deleted` | there before, missing now: in the trash, deleted, or only the marked revision of a publish item was deleted |
| `restored` | missing before, and now there or live. Content from the trash keeps its live revision, whose publishing time is then from before the run. A new revision can also get the number of a deleted one that was the latest |
| `unpublished` | none of the above: something was live before, and nothing is now. It was unpublished, or its live revision was deleted |

"Missing" is `exists`, which for a publish item of an entry or page means the marked revision: another one can be live while it is missing. The codes are the same for every type, so the main package has no branch by type. For a redirect the admin shows `published` as turned on and `unpublished` as turned off.

`ReleaseOperation.input` holds the first task input. For run, retry, undo and retry undo it also holds `startedBy: PublishingUser`, and for a run `trigger` and `undoWindowMinutes`. `beginRun`, `startRetry` and `startUndo` read them from there; the task ignores them.

The run history keeps at most 100 failed items per step, because it is one JSON field of one record; `counts.failed` is exact, and the link records hold every item's error of the latest run.

### Transitions on `ContentRelease`

Each returns `Result<ContentRelease, ReleaseStatusError | …>` and refuses every status not listed.

| Method | From → to | Notes |
| --- | --- | --- |
| `schedule(p: { currentToken: string; scheduledBy: PublishingUser; now: Date })` | draft → scheduled | `ReleaseNotReadyError` with `data.reason` `"checkNotPassed"`, `"empty"` (`isEmpty()`: only with "Release Content") or `"runTimeTooClose"` (no run time, or under 65 seconds ahead, `SCHEDULE_MIN_FUTURE_SECONDS`); clears `operationReport` and keeps `failureReport` |
| `recordSchedulingFailure(p: { failure: SchedulingFailure; error: ReleaseItemError; now: Date })` | draft | stores an `operationReport` of type `"schedule"` with `failure` as its `scheduling`, because several reasons share one error code, and keeps the `skipped` items of the stored report: the check failed, the release changed, or the run time became too close while the check ran. `failureReport` stays |
| `cancelSchedule()` | scheduled → draft | keeps items, run time and `failureReport` |
| `startRun(p: { operation: ReleaseOperation })` | draft, scheduled → running | `ReleaseNotReadyError` `"empty"`; clears `failureReport` |
| `rejectRun(p: { report: ReleaseFailureReport })` | scheduled, running → draft | final check failed (from running) or no license, or the run could not be started (`notStarted`; both from scheduled); nothing is added to `runs`. Clears `scheduledBy` and keeps the run time; links and claims stay as they are |
| `beginRun(p: { run: ReleaseRun })` | running | after the final check passed: appends the run, and clears the step states of all earlier runs, in `steps` and in `undo` |
| `beginRevert(p: { runId: string; undo: ReleaseUndo; total: number })` | running; partiallyReleased during a retry | before the first item is put back. Stores the unfinished `undo` in the run, or on the release during a retry, so a resumed task continues reverting instead of running steps. Sets `activeOperation.done` to 0 and its `total` to the number of items that go back |
| `finishRun(p: { runId: string; now: Date })` | running → released, partiallyReleased, draft | follows "How a run ends" from the saved step results; sets `undoDeadline`, or for draft a `failureReport` of kind `step`; steps that never started get the status `notRun` |
| `finishRevert(p: { runId: string; undo: ReleaseUndo; report: ReleaseFailureReport; now: Date })` | running → draft, or reverted when `undo.counts.failed > 0` | "Revert everything", or a step decided `revert`. Always stored in `run.undo`; on the release only when it ends as reverted, for "Retry undo". A failed step undo alone still ends as draft. Steps that never started get `notRun` |
| `startRetry(p: { operation; from: "failure" \| "start"; now })`, `startUndo(p: { operation; now })` | partiallyReleased; released, partiallyReleased | `canRetry` / `canUndo`; the status stays. `startRetry` appends a run and clears no step states. `startUndo` creates `undo` on the release with `finishedOn: null`, all counts 0, and a `pending` entry for each step to undo |
| `finishRetry(p: { runId: string; now })` | partiallyReleased → released, partiallyReleased | "How a run ends"; `undoDeadline` unchanged; steps that never started get the status `notRun`. `startRetry` has appended the run. A `revert` in a retry ends with `finishUndo` instead |
| `finishUndo(p: { undo: ReleaseUndo; now })` | released, partiallyReleased → reverted; reverted → reverted | the second ends a retry undo and keeps the stored `dismissedLinkIds` and `dismissedStepIds`. Closes the run entry of a retry that reverted, with the outcome `reverted` or `revertFailed`; its steps that never started get `notRun` |
| `startRetryUndo(p: { operation })` | reverted with unresolved items or steps | no deadline. Sets the new `operationId` and `finishedOn: null` on `undo`, and resets the failed, not dismissed step entries to `pending` without a state. Links still to do are the failed, not dismissed ones whose `run.undo.operationId` is another operation |
| `dismissUndoFailures(p: { linkIds: string[]; stepIds: string[] })` | reverted | `stepIds` must have a failed undo. Ignores repeated and already dismissed ids. The use case first loads the links and refuses with `ReleaseValidationError` when one is not in this release or its `undoOutcome` is not `"failed"` |
| `dismissFailureReport(p: { createdOn: string })` | draft | removes the `failureReport` with this `createdOn`, compared as a point in time. No report or another one: nothing changes. Changes neither the check nor its token, and not `runs` |
| `resumeOperation(p: { operationId: string; now: Date })` | any status with that active operation | raises `attempt` by 1 and sets `progressOn` |
| `refuseOperation(p: { operationId: string; error: ReleaseItemError; now: Date })` | released, partiallyReleased, reverted; the status stays | a target is in a Running release or marked, before anything was changed. Takes back what `startRetry`, `startUndo` or `startRetryUndo` added, and stores an `operationReport` with the operation's type, no skipped items and the error. Only the task places markers, so the refusal comes after the use case has answered |
| `unresolvedUndoCount: number` | – | failed links (`undo.counts.failed`) minus dismissed ones, plus failed step undos minus dismissed ones. A retry undo skips dismissed links and steps and counts `failed` again over all links, so both numbers cover the same links |
| `saveStep(p: { runId: string; step: ReleaseRunStep })`, `saveStepUndo(p: { step: ReleaseStepUndo })` | running; finished during a retry or undo | the writes of "Calling a step". `saveStepUndo` writes into the unfinished `undo`, wherever `startUndo`, `startRetryUndo` or `beginRevert` put it |
| `latestSteps(): ReleaseRunStep[]` | – | per step of the last run, its latest entry that ran, across that run and its retries; used by undo, by `previous` and for the starting point of a retry |

**Step states and the 400 KB limit of a DynamoDB item.** States are kept only for the last run and its retries. `beginRun` clears those of all runs before it. A retry must not clear any, because undo and `previous` need the latest state of each step across that run and all its retries. `finishRetry` clears a step's state when a later entry of that step has one. `failedItems` are kept for the latest 10 runs; older ones keep counts. Error messages are cut to 500 characters.

All `start…` methods also set `activeOperation` and clear `operationReport`; all `finish…` methods, `rejectRun` and `refuseOperation` clear `activeOperation`. `undoDeadline` is the end of the run plus the window stored at its start, so a later settings change and the length of the run do not shorten it (D105). The end of the run is the end of its last step. It is computed from `run.undoWindowMinutes`; null stays null.

`ReleaseLink` gains `beginChange(p: { runId; previousState })`, `finishChange(p: { outcome; error; warning; resultState; now })` (also sets `targetSavedOn` from `resultState.savedOn`), `finish()` (status `finished`) and `withUndoResult(undo)`, which also sets the `undoOutcome` field. `beginChange` clears it. A run that ends in released, partiallyReleased or reverted finishes its links and releases their claims, also without "Release Content"; their `run` and `runOutcome` stay null then. This happens before `finishRun`, one link at a time, and can be repeated after a crash. A run that ends in draft keeps links and claims. With `run` null, `withUndoResult` sets only `undoOutcome`.

### Final check inside a run

The run task holds the release lock (see "Lock, markers, watchdog and limits"), and the release is also busy through its active operation, so nothing else can change it or its links. The task does the final check itself and does not start `contentReleasesCheckRelease`, which would find the release busy.

1. After `startRun` it resets the token to T and saves `ReadinessCheck.started(T)`.
2. It checks the items in passes with `CheckItemsUseCase`, adds `changingElsewhere` from the markers and the unavailable steps, and saves `link.prepareForRun(…)` itself. This clears the results of an earlier run that ended as Draft; otherwise an item that the new run never reaches would keep them, and a revert would put back a state from before the earlier run. Only the final check does this. A retry has none, and needs the results. If the check fails or crashes halfway, nothing is lost: the earlier run has already put its content back, and its results stay in `runs`. The lock and the active operation keep every link of the release unchanged between reading and saving.
3. It saves `ReadinessCheck.completed(T, result, now)`. An error or an unavailable step → `rejectRun` and `ReleaseFinalCheckFailedEvent`; otherwise `beginRun`.
4. An outside event during the check changes the token. The stored result then shows as "not checked", and the run continues: each item is verified again right before it is changed.

### Scheduler jobs

| Namespace | `targetId` | Fires |
| --- | --- | --- |
| `ContentRelease/Run` | `<releaseId>:<dueAt>:<attempt>` | at `runAt` |
| `ContentRelease/EarlyCheck` | the same form | `earlyCheckMinutes` before `runAt` |
| `ContentRelease/Watchdog` | `<releaseId>:<operationId>:<attempt>:<watch>` | 20 minutes after the end of the iteration or wait |

Action type `publish` for all. `ReleaseNamespaceHandler` refuses to schedule or cancel any of them while authorization is on, so the generic scheduler API cannot.

**Run and early check jobs belong to one due time.** `dueAt` is in whole epoch seconds: `runAt` for the run, `runAt` minus `earlyCheckMinutes` for the early check, also when that job is scheduled a little later. `attempt` is 0, and higher for a repeated start. Reasons:

- The scheduler deletes a job's record after its handler returned, and writes to it after its handler threw. With one id for the old and the new schedule, a late job would delete or damage the record of the new one, and nothing would run at the new time.
- On standalone a failed job blocks its due time for 24 hours (`RunScheduledActionOnceDecorator.ts`).

Rules:

- A job does nothing and **returns** when the release is not Scheduled or its current due time is another one. Leftover jobs are therefore harmless.
- A job that meets a busy release creates a job with the same `dueAt` and the next `attempt`, 90 seconds ahead (`ReleaseJobs.repeat`). Only when that fails does it throw, so that the failure is recorded and AWS tries again.
- **Giving up** (D126). A run job tries to start the run `RUN_JOB_MAX_ATTEMPTS` times: `attempt` 0 to 9, about 15 minutes. When the last one fails too, it calls `RejectUnstartedRun`, which takes the release lock, reads the release and saves `rejectRun` with a report of kind `notStarted`. After it has released the lock, it publishes `ReleaseRunFailedEvent` with the reason `notStarted` and `run` null. As after a missing license, items keep their links and claims, no `ReleaseReturnedToDraftEvent` is published, and a leftover job does nothing.
  - Checked under the lock, in this order: Scheduled, else `ReleaseStatusError`; `dueAt` is the current `runAt`, else `ReleaseNotReadyError` `"otherRunTime"`; not busy, else `ReleaseBusyError`. So a release that was changed, rescheduled or started meanwhile is not touched. The attempt needs no check: a new schedule is always in the future, so it never has the `dueAt` of a job that gives up.
  - Lock or release busy, or any other failure: the job repeats itself, at most `RUN_JOB_MAX_REJECT_ATTEMPTS` times. A job with `attempt` 10 or higher only calls `RejectUnstartedRun` and never starts the run.
  - When the last of these fails too, or a repeat cannot be created, the job throws: the error is recorded on it, AWS tries it again, and standalone after 24 hours. When that fails as well, the release stays Scheduled (known limit): on AWS without a job, on standalone with a job that is tried again every 24 hours. On AWS this can happen minutes after the run time, already at `attempt` 0, when the database or the scheduler is down for longer than Lambda's own retries.
- `ReleaseReturnedToDraftEvent` cancels every run and early check job of the release. They are found with one `ListScheduledActionsUseCase` call, `namespace_startsWith` `ContentRelease/` and `targetId_startsWith` `<releaseId>:`, leaving out the watchdog jobs, because the release no longer knows its earlier run time. A list can miss a new job; that job is then a leftover.

The watchdog does nothing when its operation is no longer the active one.

### GraphQL

| Operation | `data` | Phase |
| --- | --- | --- |
| `runRelease(id)`, `retryRelease(id, from)`, `undoRelease(id)`, `retryUndo(id)` | `ContentRelease`, with the active operation | 4 |
| `dismissUndoFailures(id, linkIds, stepIds)` | `ContentRelease` | 4 |
| `dismissFailureReport(id, createdOn: DateTime!)`; the resolver passes `createdOn.toISOString()` | `ContentRelease` | 4 |
| `getRetryPreview(id)`, `getUndoPreview(id)` | `ContentReleaseChangePreview`: per changed item what changed, the live revision, by whom and when | 4 |
| `scheduleRelease(id)`, `cancelSchedule(id)` | `ContentRelease` | 5 |

```graphql
enum ContentReleaseRetryFrom { failure start }
type ContentReleaseItemError { code: String!  message: String! }
type ContentReleaseItemRun { runId: ID!  outcome: String  error: ContentReleaseItemError  warning: ContentReleaseItemError  finishedOn: DateTime  undoOutcome: String  undoError: ContentReleaseItemError  undoDismissed: Boolean! }
type ContentReleaseRunCounts { total: Int!  succeeded: Int!  skipped: Int!  failed: Int! }
type ContentReleaseFailedItem { linkId: ID!  title: String!  type: String!  error: ContentReleaseItemError! }
type ContentReleaseRunStep { id: ID!  label: String!  status: String!  decision: String  startedOn: DateTime  finishedOn: DateTime  error: ContentReleaseItemError  counts: ContentReleaseRunCounts  failedItems: [ContentReleaseFailedItem!]! }
type ContentReleaseRun { id: ID!  kind: String!  retryOf: ID  trigger: String!  startedBy: ContentReleasesUser!  from: String  startedOn: DateTime!  finishedOn: DateTime  outcome: String!  undo: ContentReleaseUndo  steps: [ContentReleaseRunStep!]! }
type ContentReleaseStepUndo { id: ID!  label: String!  status: String!  error: ContentReleaseItemError  dismissed: Boolean! }
type ContentReleaseUndo { startedBy: ContentReleasesUser!  startedOn: DateTime!  finishedOn: DateTime  restored: Int!  unchanged: Int!  failed: Int!  unresolved: Int!  steps: [ContentReleaseStepUndo!]! }
type ContentReleaseFailureReport { kind: String!  createdOn: DateTime!  runId: ID  stepId: ID  errors: Int  warnings: Int  unavailableStepIds: [ID!]!  error: ContentReleaseItemError  items: [ContentReleaseFailedItem!]!  itemCount: Int! }
type ContentReleaseChangedItem { item: ContentReleaseItem!  change: String!  liveRevisionNumber: Int  changedBy: ContentReleasesUser  changedOn: DateTime }   # `ChangedItem`. liveRevisionNumber: from liveRevisionId; null for redirects and when nothing is live
type ContentReleaseChangePreview { total: Int!  changed: [ContentReleaseChangedItem!]!  changedCount: Int! }   # meaning as `ChangePreview`

extend type ContentReleaseItem { run: ContentReleaseItemRun }
extend type ContentRelease {
    runs: [ContentReleaseRun!]!  undo: ContentReleaseUndo  failureReport: ContentReleaseFailureReport
    undoDeadline: DateTime  canUndo: Boolean!  canRetry: Boolean!  canRetryUndo: Boolean!
}
```

**Progress** of an operation is `activeOperation { type done total }`, polled through `getRelease`. Both numbers count items.

- `total` is, for a run, `itemCount`, corrected with it by the final check; for a retry, the items it will handle; for an undo, the items the run changed; for a retry undo, those still to restore when it started; from `beginRevert` on, for an automatic revert, the items that go back. It is 0 without "Release Content" and for a retry that starts after it. When the request does not know the number, it saves 0 and the task sets it in its first iteration, before the first item.
- `done` is how many of them have a result in this operation, whatever the result is. An item that an undo leaves `unchanged` is not one of them.
- The task counts both from the link records and never adds to the stored numbers, so they are right after a crash: an item belongs to `total` when it is still to do **or** already has a result with this operation's id. For an undo, a retry undo and an automatic revert, only `run.undo` with this operation's id is such a result, never the outcome of the run or retry.
- Adding, cloning and deleting: `total` is the number of ids given, the `itemCount` of the source, or that of the release. `done` counts every item handled, skipped ones too. A resumed add or clone starts its list again, so `done` starts at 0 again and counts what an earlier attempt already did. A resumed delete goes on from the stored number, because returned items are no longer in the index; it can stay a little too low.

`stepId` and `waitingUntil` name the current step. Step states are internal and are never returned. The fields are written into the types directly; `extend` only marks the phase.

## Error codes

Classes extend `BaseError`, one per file in `api/domain/errors/`. Phase 1 creates those without a phase. `ReleasePersistenceError` copies the rule of `workflows/src/api/domain/PersistenceError.ts`: a fixed message, the storage code in `data.cause.code`, the raw error only on a non-enumerable `source`.

| Class | Code |
| --- | --- |
| `ReleaseNotFoundError` | `ContentReleases/Release/NotFound` |
| `ReleaseNotAuthorizedError` | `ContentReleases/Release/NotAuthorized` |
| `ReleaseValidationError` | `ContentReleases/Release/ValidationError` |
| `ReleaseNotEditableError` | `ContentReleases/Release/NotEditable` |
| `ReleaseStatusError` | `ContentReleases/Release/InvalidStatus` |
| `ReleaseNotReadyError` | `ContentReleases/Release/NotReady` (phase 4), `data.reason`: `"checkNotPassed"`, `"empty"`, `"runTimeTooClose"` or `"otherRunTime"` |
| `ReleaseBusyError` | `ContentReleases/Release/Busy` |
| `ReleaseOperationInterruptedError` | `ContentReleases/Release/OperationInterrupted` (phase 4), only in `operationReport.error`. Adding: "The work was interrupted too often. The missing items are still in the eligible content."; cloning: "The work was interrupted too often, so items are missing in this copy. Clone the original release again: the second copy gets the missing items." |
| `ReleaseRunNotStartedError` | `ContentReleases/Release/RunNotStarted` (phase 5), only in the failure report `notStarted`: "The release could not be started because of repeated system errors. Run it now or schedule it again." |
| `ReleasePersistenceError` | `ContentReleases/Release/PersistenceError` |
| `ReleaseLinkNotFoundError` | `ContentReleases/Link/NotFound` |
| `ReleaseLinkNotEligibleError` | `ContentReleases/Link/NotEligible` |
| `ReleaseLinkBusyError` | `ContentReleases/Link/Busy` |
| `ReleaseTargetNotFoundError` | `ContentReleases/Target/NotFound` |
| `ReleaseTargetNotAuthorizedError` | `ContentReleases/Target/NotAuthorized` |
| `ReleaseTargetNotSupportedError` | `ContentReleases/Target/NotSupported` |
| `ReleaseTargetNotReadyError` | `ContentReleases/Target/NotReady`, `data.reason`: `"invalid"` or `"notApproved"` |
| `ReleaseTargetHasScheduleError` | `ContentReleases/Target/HasSchedule`, `data.actionType`: `"publish"` or `"unpublish"`; with both schedules `"publish"` |
| `ReleaseTargetLockedError` | `ContentReleases/Target/Locked`; `data.cause` `"run"` (its release is Running): "This content is locked while its release runs."; `"retryOrUndo"` (a marker): "This content is locked until a retry or undo of its release finishes." |
| `ReleaseTargetBusyError` | `ContentReleases/Target/Busy` (being changed by another release) |
| `ReleaseTargetInReleaseError` | `ContentReleases/Target/InRelease` (scheduling refused) |
| `ReleaseTargetFailedError` | `ContentReleases/Target/Failed`, wraps a thrown or returned publish error, its code in `data.code` |
| `ReleaseStepNotAvailableError` | `ContentReleases/Step/NotAvailable`, `data.stepIds` |
| `ReleaseStepFailedError` | `ContentReleases/Step/Failed` (phase 4), with the step's message, or that of the thrown error |
| `ReleaseStepTimedOutError` | `ContentReleases/Step/TimedOut` (phase 4) |
| `ReleaseStepInvalidResultError` | `ContentReleases/Step/InvalidResult` (phase 4; unknown answer, or state too large or not JSON) |
| `ReleaseSettingsValidationError` | `ContentReleases/Settings/ValidationError` |

## Background tasks (phase 3 unless noted)

| Task id | Input |
| --- | --- |
| `contentReleasesCheckRelease` | `{ releaseId, token, cursor: string \| null, results: CheckPassResult[], counts: CheckCounts, seen: ItemActionCounts, attempt: number, then: CheckFollowUp \| null }` |
| `contentReleasesAddItems` | `{ releaseId, operationId, linkIds: string[], skipped: SkippedItem[] }` |
| `contentReleasesDeleteRelease` | `{ releaseId, operationId }` |
| `contentReleasesCloneRelease` | `{ sourceId, releaseId, operationId, cursor: string \| null, skipped: SkippedItem[] }` |
| `contentReleasesRun` (phase 4) | `{ releaseId, operationId, attempt: number, lockOwner: string \| null }` |

```ts
interface CheckPassResult { linkId: string; revisionId: string | null; check: ItemCheckDto }
type CheckFollowUp = { type: "schedule"; requestedBy: PublishingUser } | { type: "earlyCheck" };   // phase 5; null before
```

All are `isPrivate = true`, `databaseLogs = false`, `maxIterations = TASK_MAX_ITERATIONS` (the default of 50 is too low, `background-tasks/src/api/decorators/TaskDefinitionDefaultsDecorator.ts`). A busy lock means `continue(input, { seconds: TASK_BUSY_WAIT_SECONDS })`: a crashed owner's lock lasts 300 seconds, so about 10 iterations. `contentReleasesAddItems`, `contentReleasesDeleteRelease` and `contentReleasesCloneRelease` set `activeOperation` before they are triggered and are safe to start again with the same `operationId`, which is what the phase 4 watchdog does. A check is not an active operation.

**Reads after a save.** A write empties the DataLoaders, but on DynamoDB the next read is still eventually consistent and can return the record from before. For all tasks of this table therefore:

- They are triggered with `delay: TASK_START_DELAY_SECONDS`, also by `ResumeOperation`.
- They never return `continue` with less than `TASK_CONTINUE_MIN_SECONDS`.
- Within an iteration, a release or link that was saved is used from memory and not read again.

`contentReleasesRun` handles run, retry, undo and retry undo; the operation type decides. It has `maxIterations = RUN_TASK_MAX_ITERATIONS`. Everything else it needs is read from the release, because the input is not saved together with it. `lockOwner` is null in the first iteration.

## GraphQL

`api/graphql/ContentReleasesSchema.ts`, a `GraphQLSchemaFactory` with key `contentReleases/ContentReleasesSchema`, registered only when the flag is on. Copy `activity-log/src/api/graphql/ActivityLogSchema.ts`. Phase 1 adds the root types and settings; phases 2 and 3 add their operations to the same file.

```graphql
type ContentReleasesError { code: String  message: String  data: JSON }
type ContentReleasesListMeta { cursor: String  hasMoreItems: Boolean!  totalCount: Int! }
type ContentReleasesUser { id: ID!  displayName: String! }
type ContentReleasesFacet { id: ID!  label: String! }

input ContentReleaseTargetInput { type: String!  targetId: ID!  revisionId: ID  modelId: ID }

type ContentReleaseSettings { undoWindowMinutes: Int  earlyCheckMinutes: Int!  recipientIds: [ID!]!  onFailure: String!  steps: [ContentReleaseStep!]! }   # steps: phase 3
type ContentReleaseFinding { code: String!  severity: String!  message: String! }
type ContentReleaseItem {
    id: ID!  type: String!  targetId: ID!  revisionId: ID  revisionNumber: Int
    modelId: ID  modelName: String  title: String!  path: String  contentPath: String!
    action: String  status: String!  publishingUser: ContentReleasesUser!  markedOn: DateTime!
    isReplaced: Boolean!  checkSeverity: String  findings: [ContentReleaseFinding!]!  runOutcome: String
}
type ContentReleaseCheck { status: String!  inProgress: Boolean!  checkedOn: DateTime  errors: Int!  warnings: Int!  infos: Int!  unavailableStepIds: [ID!]! }   # checkedOn: when the stored check completed; null while one runs and after one that did not complete
type ContentReleaseStep { id: ID!  label: String  description: String  available: Boolean! }   # label: null when not registered
type ContentReleaseOperation { id: ID!  type: String!  startedOn: DateTime!  done: Int!  total: Int!  stepId: ID  waitingUntil: DateTime }
type ContentReleaseSkippedItem { title: String!  type: String!  reason: String! }
type ContentReleaseOperationReport { type: String!  createdOn: DateTime!  skipped: [ContentReleaseSkippedItem!]!  error: ContentReleaseItemError  scheduling: ContentReleaseSchedulingFailure }   # error and its type: phase 4; type "schedule" for a failed "Schedule", and scheduling: phase 5
type ContentReleaseSchedulingFailure { reason: String!  errors: Int! }   # phase 5
type ContentRelease {
    id: ID!  name: String!  status: String!  runAt: DateTime  earlyCheckMinutes: Int!  recipientIds: [ID!]!
    onFailure: String!  itemCount: Int!  publishCount: Int  unpublishCount: Int   # the last two: null without "Release Content"
    createdOn: DateTime!  createdBy: ContentReleasesUser!  clonedFromId: ID
    steps: [ContentReleaseStep!]!
    check: ContentReleaseCheck!  activeOperation: ContentReleaseOperation  operationReport: ContentReleaseOperationReport
}
```

| Operation on `ContentReleasesQuery` / `ContentReleasesMutation` | `data` | Phase |
| --- | --- | --- |
| `getSettings` | `ContentReleaseSettings` | 1 |
| `updateSettings(data)` | `ContentReleaseSettings` | 1; `data.steps: [ID!]` from 3 |
| `getMarkingPreview(target)` | `{ canMark, reason, reasonDetail, action, replaces }` | 2 |
| `getTargetsReleaseState(targets)` | `[{ type, targetId, linkId, markedRevisionId, markedRevisionNumber, action, canViewRelease, publishingUser { id displayName }, markedOn, release { id name status runAt }, lock { revisionId releaseId releaseName } }]` | 2 |
| `listEligibleContent(where, sort, limit, after)` | `[ContentReleaseItem!]` + `meta` | 2 |
| `getEligibleContentFilters` | `{ models: [ContentReleasesFacet!]!, users: [ContentReleasesFacet!]! }` | 2 |
| `markEligible(target)` | `{ item, replaced, actionChanged }` | 2 |
| `withdraw(target)`, `removeEligibility(linkId)` | `Boolean` | 2 |
| `getRelease(id)`, `listReleases(where, sort, limit, after)` | `ContentRelease`, list + `meta` | 3 |
| `listReleaseItems(releaseId, where, limit, after)` | `[ContentReleaseItem!]` + `meta` + `counts: JSON` | 3 |
| `getAvailableSteps` | `[ContentReleaseStep!]` | 3 |
| `createRelease(data)`, `updateRelease(id, data)` (`data.steps: [ID!]`), `cloneRelease(id)`, `checkRelease(id)` | `ContentRelease` | 3 |
| `addItems(releaseId, linkIds)`, `removeItem(releaseId, linkId)` | `ContentRelease` | 3 |
| `deleteRelease(id)` | `Boolean`, false while a task deletes it | 3 |
| `listUsers(search, ids, limit)` | `[ContentReleasesUser!]` | 9 |

Every response is `{ data, error, meta? }`. `where` inputs mirror the `…Params` types above. Default `limit` 50, maximum 100.

## Notifications (phases 7 and 9)

`NotificationType` gains `releaseEarlyCheckFailed`, `releaseFinalCheckFailed`, `releaseRunFailed`, `releaseItemWithdrawn`, `releaseItemReplaced` and `releaseEligibilityRemoved`.

```ts
interface NotificationLink { /* as today */ path?: string | null }   // admin path, starts with "/", without host and tenant
interface INotificationValues { /* as today */ relevantOn?: string | null }   // ISO UTC
```

- Both fields are also in the GraphQL types: `NotificationLink.path: String`, `Notification.relevantOn: DateTime`.
- For all six types `link` is `{ app: "contentReleases", contentType, contentId, path }`. The five release types have `contentType` `"release"`, the release id and `/content-releases/<releaseId>`. `releaseEligibilityRemoved` has the target type, the target id and the content path of the handler.
- `title` holds the whole first line, `snippet` the detail.
- `relevantOn` is the run time for `releaseEarlyCheckFailed`, the undo deadline for `releaseRunFailed` when the release is Partially released and `canRetry(now)` is true, else null. It is a field because a stored text cannot follow the viewer's time zone; no text contains a time.
- Phase 7 owns the API, phase 9 the admin types, query and rendering.

## Admin (phases 8 and 9)

Phase 8 creates, in `packages/content-releases`:

- `src/admin/Extension.tsx`
- `src/admin/routes.ts` with `Routes.ContentReleases.List`, `Eligible`, `Detail` and `Settings`
- `src/admin/features/permissions/useContentReleasesPermissions.ts`: `useContentReleasesPermissions(): { canMark: boolean; canView: boolean; canManage: boolean }`; `canView` is true with "View releases" or "Manage releases"
- `src/admin/features/api/ContentReleasesGateway.ts`: one method per GraphQL operation. It returns the response's `data` and throws an error with the API's code, message and data
- `src/admin/features/targetState/` (`TargetReleaseStateRepository`), `features/marking/` (`GetMarkingPreviewUseCase`, `MarkEligibleUseCase`, `WithdrawUseCase`), `presentation/marking/` (`ReleaseTargetActionsPresenter`, `ReleaseBar`, `ReleaseCell`, `ReleaseMenuItems`, `ReleaseActionButton`). Tokens are named `"ContentReleases/Admin/<Name>"` and are not exported from the package's `index.ts`
- The svg alias in `vitest.config.ts` and its stub `__tests__/setup/svgStub.tsx`

**Routes.** `Eligible` and `Settings` are registered before `Detail`, because the router takes the first match and keeps the order of registration (`app/src/features/router/Router.ts`, `sortRoutes`). Phase 9 registers all four screens for every user when the license is there. A screen shows `NotAuthorizedError` when the user lacks its right: "Manage releases" for `Settings`, "View releases" or "Manage releases" for the others. If one were not registered, its path would match `Detail`.

**Files both phases change.** Phase 9 starts after tasks 1 and 2 of phase 8, the last ones that change `Extension.tsx` and `ContentReleasesGateway.ts`. Phase 9 only adds to them:

- `Extension.tsx` returns null without the license, before anything else. Below that, phase 8 registers its features and the two marking dialogs; phase 9 adds its own features, `ReleasesRoutes` and `SecurityPermissions` next to them.
- The gateway has `getMarkingPreview`, `getTargetsReleaseState`, `markEligible` and `withdraw` from phase 8. Phase 9 adds one method for each remaining operation and leaves those four as they are.
- The tests of phase 8 for both files run again in phase 9 and pass unchanged.

## Changes to other packages used later

- **Public step API** (phase 4): `packages/webiny/src/api/content-releases.ts`, with the entry `"./api/content-releases": "./api/content-releases.js"` in the `exports` of `packages/webiny/package.json`. Projects import from `webiny/api/content-releases`, never from `@webiny/*`. The namespace has `ReleaseStep.Interface`, `.Context`, `.Result` and `.Item`.

  ```ts
  export { ReleaseStep } from "@webiny/content-releases/api/features/steps/ReleaseStep/index.js";
  export type { ReleaseStepContext, ReleaseStepItem, ReleaseStepResult } from "@webiny/content-releases/api/features/steps/ReleaseStep/index.js";
  export type { ReleaseTargetRef } from "@webiny/content-releases/api/domain/types.js";
  export type { ReleaseAction, ReleaseItemOutcome, ReleaseTargetType, ReleaseUndoOutcome } from "@webiny/content-releases/shared/constants.js";
  ```
- **Admin extension points** (phase 8, **need approval**; none is a DI token):
  - `app-website-builder`: `Editor.setReadOnly(source: string, isReadOnly: boolean): void`; the decoratable components `EditRedirectDialogContent` (around the form) and `EditRedirectDialogFooterStart` (left side of the footer, null by default); `canSave: boolean` on `IEditRedirectViewModel`; `RedirectListConfig.Browser.Redirect.Action` becomes decoratable (`"RedirectAction"`), as `Browser.Page.Action` is, so that "Edit" and "Delete" of a redirect can be disabled while it is locked (D118, D120).
  - `app-scheduler`: the decoratable hook `useScheduleDialogNotice(params: { namespace: string; targetId: string; title: string }): React.ReactElement | null`.
- License flag: `canUseContentReleases(): boolean` on `ILicense` and `WcpContext`, `PROJECT_PACKAGE_FEATURE_NAME.CONTENT_RELEASES = "contentReleases"`, flag `contentReleases` (phase 1). The admin gates with `useFeatureFlags().isEnabled("contentReleases")` (phases 8, 9).
- `IScheduleActionErrors` gains `inRelease: ReleaseTargetInReleaseError` and `lockedByRelease: ReleaseTargetLockedError` by module augmentation, as `ApprovedReviewPublishRule/abstractions.ts` does (phase 2).
- **Publishing without validation** (phase 4, for `restore` only):

  ```ts
  // api-headless-cms, PublishEntry/abstractions.ts
  interface IPublishEntryUseCaseOptions<T> { values?: T; /** Internal: puts back a revision that was live before. */ skipValidation?: boolean }
  // api-headless-cms, entryDataFactories/CreatePublishEntryDataFactory/abstractions.ts
  create<T>(model: CmsModel, originalEntry: CmsEntry<T>, options?: { skipValidation?: boolean }): Promise<Result<…>>
  // api-website-builder, PublishPage/abstractions.ts (phase 6); the repository passes it on to PublishEntryUseCase
  interface IPublishWbPageParams { id: string; skipValidation?: boolean }
  ```

  No GraphQL resolver, scheduler action or API input sets it.
- **Publishing without approval** (phase 4 creates it, phase 6 uses it too): `workflows/src/api/features/publishRule/RestorePublishRun/`, token `"Workflows/RestorePublishRun"`, a copy of `ScheduledPublishRun`. `ApprovedReviewPublishRule.check` returns ok first when it is active. The providers inject it with `{ optional: true }` and publish directly when it is missing.

  ```ts
  interface IRestorePublishRun { run<T>(fn: () => Promise<T>): Promise<T>; isActive(): boolean }
  ```

## Tests

Run from the repo root. `yarn test` takes one path that contains `packages/`; a file path runs that file, a package path runs the package.

| Storage | Command |
| --- | --- |
| DynamoDB (default) | `yarn test packages/<package>/__tests__/<file>.test.ts` |
| OpenSearch | `yarn test:os packages/<package>/__tests__/<file>.test.ts` (`WEBINY_STORAGE=ddb-os,ddb`; needs a running OpenSearch) |
| SQL | `yarn test:sql packages/<package>/__tests__/<file>.test.ts` |
| Postgres | `WEBINY_SQL_CLIENT=pglite WEBINY_STORAGE=pg,sql yarn test packages/<package>/__tests__/<file>.test.ts`; run it in "Done when" of each phase |

- Check the summary for `skipped`: a storage test without a matching preset skips and still exits 0 (`AGENTS.md`).
- `ci.config.json` of the new packages: `"storageOps": ["ddb", "ddb-os,ddb", "sql", "pg,sql"]`, as `api-headless-cms`. Postgres on AWS is a shipped project template.
- One test command at a time. Type check: `yarn check -p @webiny/<package>`.
- "Commit" in a plan means: run the pre-commit list in `CLAUDE.md` ("Before Commit"), then commit with a Conventional Commit message. Never push.
- The phase 4 plan must include these tests of the rules above:
  - "a new run clears the step states of earlier runs"; "a retry keeps the states of its run and of earlier retries, and undo gets the latest one of each step"
  - "a second retry starts at the step where the first retry stopped"
  - "a step that disappears during a wait stops the run"
  - "one step call longer than 300 seconds keeps the lock" (fake timers)
  - "a task killed while reverting continues to revert", for a run and for a retry; "a task killed during a step undo continues with that undo"
  - "a watchdog that finds the lock held is armed again after its job was deleted"
  - "an undo locks the items the run changed until it ends"; "a retry locks the failed items only"; "a retry that reverts locks the items it puts back"
