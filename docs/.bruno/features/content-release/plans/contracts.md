# Content Releases: contracts

The single source of names for the phase plans. A phase plan refers to a name here and does not repeat it. If the code has to differ, change this file in the same commit.

Sources: [spec.md](../spec.md), [plan.md](../plan.md), [decisions.md](../decisions.md). "Phase" says which phase creates the item. Everything marked phase 1–3 exists before phase 4 starts.

## Abstractions needing approval

`ReleaseTargetHandler` is approved (D97, D98). These are public and are not use cases or repositories:

| Abstraction | Reason |
| --- | --- |
| `ReleaseRunScope` | plan.md requires a scope that the providers' guards read; they can only reach it through a token. |
| `ReleaseItemWithdrawnEventHandler`, `ReleaseItemReplacedEventHandler`, `EligibilityRemovedEventHandler` | Phase 7 sends three of its six notifications from them. |
| `ReleaseReturnedToDraftEventHandler` | Phase 5 cancels the scheduler jobs from it, so phases 2 and 3 need not know the scheduler. |

If the events are refused, the same use cases call one internal use case per effect instead.

## Rules every task follows

1. **Lock first, then read.** `GetEntriesByIds` and `GetRevisionById` on DynamoDB go through a DataLoader that lives as long as the container (`api-headless-cms-ddb/src/operations/entry/dataLoader/getRevisionById.ts`), so a second read of the same record in one request or task iteration can return the first answer. Read a release or link record only after its lock is held. The id needed for the lock comes from the arguments or the claim.
2. **What takes the release lock:** run, retry, undo, schedule, cancel schedule, changes to the release's own settings, starting or saving a full check, clone, delete, and adding, removing, replacing or withdrawing items. Reads, check resets and the global settings do not. **Lock order:** link, then release. Acquiring never waits; a busy lock fails with `ContentReleases/Release/Busy` or `ContentReleases/Link/Busy`. Release in `finally`, in reverse order.
3. **Write order.** Adding to a release: item index, link record, release. Leaving a release: link record, item index, release. Deleting a link: link record, item index, claim.
4. Private models need no `withoutAuthorization`: access control allows every identity on them (`activity-log/src/api/features/activityRecords/AppendActivityRecord/AppendActivityRecordRepository.ts`).
5. Release and link records are single-revision entries: stored revision is always `createIdentifier({ id, version: 1 })`, as in `api-workflows/src/features/review/shared/ReviewRepository.ts`.
6. Publish events only after all writes succeeded and the locks are released.
7. **Busy check.** After taking the release lock, the release is busy when `ReleaseOperationRepository` has an entry for it or `ContentRelease.isBusy()` says so (see "Consistent reads").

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
  api/graphql/ContentReleasesSchema.ts and one mapper class per type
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
type ReleaseCheckStatus = "passed" | "failed" | "notChecked";
type ReleaseFindingSeverity = "error" | "warning" | "info";
type ReleaseItemOutcome = "succeeded" | "skipped" | "failed";          // written from phase 4
type ReleaseOperationType =
    "run" | "retry" | "undo" | "retryUndo" | "revert" | "clone" | "delete" | "addItems";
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
| `OPERATION_KEY_TTL_MS` | `300_000` |
| `TARGET_MARKER_TTL_MS` | `300_000` |

Finding codes, used as `ReleaseFinding.code`:

| Code | Severity | Reported by |
| --- | --- | --- |
| `deleted` | error | handler |
| `invalid` | error | handler |
| `editedAfterMarking` | error | handler |
| `notApproved` | error | handler |
| `rollback` | warning | handler |
| `alreadyPublished`, `alreadyUnpublished` | warning | handler |
| `replaced` | info | main package, from `ReleaseLink.isReplaced` |
| `changingElsewhere` | error | main package, final check only (phase 4): another release's undo or retry holds a marker on the target |

## `ReleaseTargetHandler` (phase 1)

`api/features/targets/ReleaseTargetHandler/abstractions.ts`, token name `"ContentReleases/ReleaseTargetHandler"`. The interface and `ReleaseTargetRef` are exactly those in plan.md ("API design"), including `getContentPath(ref)`. Its types, in `api/domain/types.ts`:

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
}
interface OwnSchedule { targetKey: string; actionType: ReleaseAction; scheduledFor: string }
```

- `describe` checks in this order and returns the first failure: exists, publish right (redirects: edit right), supported model, then for a publish action only: valid, approved. Withdrawing relies on this order (see `WithdrawUseCase`).
- `check`, `getLiveState`, `getOwnSchedules`, `apply` and `restore` do not check the current user's rights; the handler wraps its own reads in `withoutAuthorization`.
- `check`, `getLiveState` and `getOwnSchedules` make a fixed number of calls per model, never one per item. Validation is the exception: it is per publish item.
- `check` results are findings only; an item with no finding has none in the array.
- What `apply` skips (phase 4): a publish item only when its own revision is live (`liveRevisionId === ref.revisionId`), an unpublish item only when nothing is live. If another revision was published directly, a publish item replaces it and an unpublish item takes it offline (spec section 2).
- `apply` and `restore` are declared in phase 1 and implemented in phase 4 for entries. Until then they return `ReleaseTargetNotSupportedError`.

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

interface PublishingUser { id: string; type: string; displayName: string }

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
    removeFromRelease(): ReleaseLink;               // status "eligible"; clears releaseId, check and isReplaced
    withCheck(check: ItemCheck): ReleaseLink;
    withSavedOn(savedOn: string): ReleaseLink;      // used by the run after its own change
    cloneInto(p: { id: string; releaseId: string; savedOn: string | null }): ReleaseLink; // phase 3
}

class ItemCheck {
    static of(findings: ReleaseFinding[], now: Date): ItemCheck;
    readonly severity: ReleaseFindingSeverity | "ok";   // the worst finding
    readonly findings: ReleaseFinding[]; readonly checkedOn: string;
}

class ReadinessCheck {
    static empty(token: string, now: Date): ReadinessCheck;             // completed, all counts 0
    static started(token: string, now: Date): ReadinessCheck;
    static completed(token: string, counts: CheckCounts, now: Date): ReadinessCheck;
    isCurrent(currentToken: string | null): boolean;                    // completed and token equal
    isInProgress(currentToken: string | null): boolean;                 // started, not completed, token equal
    status(currentToken: string | null, itemCount: number): ReleaseCheckStatus; // 0 items: "notChecked"
    withItemChange(previous: ItemCheck | null, next: ItemCheck | null, token: string, now: Date): ReadinessCheck;
}
interface CheckCounts { errors: number; warnings: number; infos: number }   // items by worst severity

class ContentRelease {
    static create(p: { id: string; settings: ReleaseSettingsInput; creator: PublishingUser; checkToken: string; now: Date }): Result<ContentRelease, ReleaseValidationError>;
    static cloneOf(p: { id: string; source: ContentRelease; creator: PublishingUser; checkToken: string; now: Date }): Result<ContentRelease, ReleaseStatusError>; // phase 3
    static fromStored(dto: ContentReleaseDto): ContentRelease;
    toDto(): ContentReleaseDto;
    canEdit(): boolean; canDelete(): boolean; canClone(): boolean;      // table in spec section 8
    canUndo(now: Date): boolean;                                        // released or partiallyReleased, undoDeadline null or later
    isRunning(): boolean;
    isBusy(operationId?: string): boolean;                              // has an active operation other than this one
    updateSettings(p: Partial<ReleaseSettingsInput>): Result<ReleaseSettingsChange, ReleaseValidationError | ReleaseNotEditableError>;
    withItemsChanged(p: { itemCount: number; check: ReadinessCheck }): ContentRelease;  // a scheduled release becomes draft; runAt is kept
    withCheck(check: ReadinessCheck): ContentRelease;
    startOperation(op: ReleaseOperation): Result<ContentRelease, ReleaseBusyError>;
    withOperationProgress(operationId: string, done: number): ContentRelease;
    finishOperation(operationId: string, report: ReleaseOperationReport | null): ContentRelease;
}
interface ReleaseSettingsInput {
    name: string; runAt: string | null; earlyCheckMinutes: ReleaseEarlyCheckMinutes;
    recipientIds: string[]; onFailure: ReleaseOnFailure;
}
interface ReleaseSettingsChange { release: ContentRelease; returnedToDraft: boolean; resetsCheck: boolean }
interface ReleaseOperation { id: string; type: ReleaseOperationType; startedOn: string; total: number; done: number; input: Record<string, unknown> }
interface ReleaseOperationReport { type: ReleaseOperationType; createdOn: string; skipped: SkippedItem[] }
interface SkippedItem { title: string; targetType: ReleaseTargetType; reason: "alreadyEligible" | "inOtherRelease" | "ownSchedule" | "notEligible" | "busy" }

class ReleaseSettings {
    static defaults(): ReleaseSettings; static fromStored(dto: ReleaseSettingsDto): ReleaseSettings;
    update(input: Partial<ReleaseSettingsDto>): Result<ReleaseSettings, ReleaseSettingsValidationError>;
    undoDeadline(ranOn: Date): Date | null;                             // null when the window is off
    toDto(): ReleaseSettingsDto;
}
interface ReleaseSettingsDto {
    undoWindowMinutes: number | null;                                   // null: off
    earlyCheckMinutes: ReleaseEarlyCheckMinutes; recipientIds: string[]; onFailure: ReleaseOnFailure;
}

class FilterFacet { static of(p: { id: string; label: string }): FilterFacet; static parse(value: string): FilterFacet | null; toString(): string; readonly id: string; readonly label: string }

class ReleaseAccess {                                                   // wraps the permissions, no token
    constructor(permissions: ContentReleasesPermissions.Interface);
    ensureCanMark(): Promise<Result<void, ReleaseNotAuthorizedError>>;
    ensureCanView(): Promise<Result<void, ReleaseNotAuthorizedError>>;  // "view" or "manage"
    ensureCanManage(): Promise<Result<void, ReleaseNotAuthorizedError>>;
}
```

`FilterFacet` exists because `GetUniqueFieldValuesUseCase` returns the values of one field, and the filters need an id with its name. It is stored as JSON text in the two facet fields.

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
| `earlyCheckMinutes`, `itemCount` | number |
| `recipientIds` | text list |
| `creator` | object `{ id, type, displayName }` (`createdBy` is reserved) |
| `check`, `activeOperation`, `operationReport`, `runs`, `undo`, `failureReport` | json |

`runs`, `undo`, `undoDeadline` and `failureReport` are stored as null or `[]` until phase 4 defines their content.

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
| `checkSeverity` (`"ok"`, `"error"`, …; null when unchecked), `runOutcome` | text |
| `check`, `run` | json |

**`wbyContentReleaseSettings`**: `undoWindowMinutes` (number), `undoWindowOff` (boolean), `earlyCheckMinutes` (number), `recipientIds` (text list), `onFailure` (text).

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
| `contentReleases/marker/<targetKey>` | id of the undo or retry operation | – | `TARGET_MARKER_TTL_MS`, renewed |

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
- During an automatic revert the key and status stay `run` and Running.
- A stale release record cannot make an old check look valid: every change that affects the check writes a new token, and tokens are read consistently.

### Undo and retry against a starting run

A finished release holds no claims, so undo, retry undo and retry announce themselves with a marker per target. Each side writes first and reads second, so at least one sees the other.

| Undo, retry undo, retry | Starting run |
| --- | --- |
| 1. Place a marker on every target it will change | 1. Write the operation key `run:<id>`, save the release as Running |
| 2. Read claims → `item/<linkId>` → operation keys and release records | 2. In the final check, read the markers of all its targets |
| 3. One is Running: remove its own markers, refuse with `ReleaseTargetBusyError` | 3. A marker found: finding `changingElsewhere`, the final check fails |

- A marker is written only if none exists. Its value is the owner, the operation id. A marker of another operation refuses the undo or retry too.
- The owner renews its markers like the lock and removes them all at the end, also on failure. After a crash they expire.
- A resumed undo or retry repeats steps 1 to 3 before it touches an item: it renews the markers it still owns and places the ones that expired.
- An automatic revert needs no markers: its release is still Running and holds the claims.

Phase 1 creates the storage. Phase 4 owns both flows.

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
    countBy(releaseId: string, field: "actionAndType" | "checkSeverity" | "runOutcome"): Promise<Result<Map<string, number>, ReleasePersistenceError>>; // phase 3
    create(link: ReleaseLink): Promise<Result<void, ReleasePersistenceError>>;
    save(link: ReleaseLink): Promise<Result<void, ReleaseLinkNotFoundError | ReleasePersistenceError>>;
    saveCheck(id: string, check: ItemCheck): Promise<Result<void, ReleaseLinkNotFoundError | ReleasePersistenceError>>; // writes check fields only
    delete(id: string): Promise<Result<void, ReleasePersistenceError>>;                            // missing is ok
}
interface IReleaseSettingsRepository { get(): …<ReleaseSettings>; save(s: ReleaseSettings): …<ReleaseSettings> }
interface ITargetClaimRepository {
    getMany(keys: TargetKey[]): Promise<Result<Map<string, string>, ReleasePersistenceError>>;     // targetKey -> linkId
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
    start(releaseId: string, op: Pick<ReleaseOperation, "id" | "type">): Promise<Result<void, ReleasePersistenceError>>; // under the release lock
    getMany(releaseIds: string[]): Promise<Result<Map<string, Pick<ReleaseOperation, "id" | "type">>, ReleasePersistenceError>>;
    finish(releaseId: string, op: Pick<ReleaseOperation, "id" | "type">): Promise<Result<void, ReleasePersistenceError>>; // not this one: ok
}
interface ITargetMarkerRepository {
    place(keys: TargetKey[], operationId: string): Promise<Result<TargetKey[], ReleasePersistenceError>>; // writes only free ones; returns those another operation holds
    renew(keys: TargetKey[], operationId: string): Promise<Result<TargetKey[], ReleasePersistenceError>>; // returns those no longer held
    getMany(keys: TargetKey[]): Promise<Result<Map<string, string>, ReleasePersistenceError>>;     // targetKey -> operationId
    remove(keys: TargetKey[], operationId: string): Promise<Result<void, ReleasePersistenceError>>; // not ours: ok
}   // one write per target, so only in background tasks. `place` accepts a marker it already owns.
interface Page<T> { items: T[]; cursor: string | null; hasMoreItems: boolean }   // CmsEntryMeta has no total count
```

## Use cases

Token names `"ContentReleases/<Name>"`. "Right" is checked by the use case. "Internal" ones check nothing and are not in GraphQL.

| Use case | `execute` | Right | Phase |
| --- | --- | --- | --- |
| `GetReleaseSettingsUseCase` | `() → ReleaseSettings` | view | 1 |
| `UpdateReleaseSettingsUseCase` | `(input: Partial<ReleaseSettingsDto>) → ReleaseSettings` | manage | 1 |
| `MarkEligibleUseCase` | `(ref: ReleaseTargetRef) → MarkEligibleResult` | eligibility + target | 2 |
| `GetMarkingPreviewUseCase` | `(ref: ReleaseTargetRef) → MarkingPreview` | eligibility | 2 |
| `WithdrawUseCase` | `(ref: ReleaseTargetRef) → void` | eligibility + target | 2 |
| `RemoveEligibilityUseCase` | `(linkId: string) → void` | manage | 2 |
| `ListEligibleContentUseCase` | `(p: ListEligibleParams) → Page<LinkWithPath>` | view | 2 |
| `GetEligibleContentFiltersUseCase` | `() → LinkFacets` | view | 2 |
| `GetTargetsReleaseStateUseCase` | `(refs: ReleaseTargetRef[]) → TargetReleaseState[]`, at most 100 | not anonymous | 2 |
| `GuardTargetUpdateUseCase` | `(ref: ReleaseTargetRef) → void`, fails with `ReleaseTargetLockedError` | internal | 2 |
| `WithdrawUpdatedTargetUseCase` | `(ref: ReleaseTargetRef) → void` | internal | 2 |
| `ResetTargetsCheckUseCase` | `(p: { type: ReleaseTargetType; targetIds: string[] }) → void` | internal | 2 |
| `CreateReleaseUseCase` | `(input: Partial<ReleaseSettingsInput> & { name: string }) → ReleaseView` | manage | 3 |
| `UpdateReleaseUseCase` | `(id, input: Partial<ReleaseSettingsInput>) → ReleaseView` | manage | 3 |
| `GetReleaseUseCase` | `(id) → ReleaseView` | view | 3 |
| `ListReleasesUseCase` | `(p: ListReleasesParams) → Page<ReleaseView>` | view | 3 |
| `ListReleaseItemsUseCase` | `(p: ListReleaseItemsParams) → { page: Page<LinkWithPath>; counts: ReleaseItemCounts }` | view | 3 |
| `AddItemsUseCase` | `(releaseId, linkIds: string[]) → ReleaseView` | manage | 3 |
| `RemoveItemUseCase` | `(releaseId, linkId) → ReleaseView` | manage | 3 |
| `DeleteReleaseUseCase` | `(id) → { deleted: boolean }`, false: a task is deleting it | manage | 3 |
| `CloneReleaseUseCase` | `(id) → ReleaseView` of the new Draft | manage | 3 |
| `CheckReleaseUseCase` | `(id) → ReleaseView`, starts a full check | manage | 3 |
| `CheckItemsUseCase` | `(links: ReleaseLink[]) → Map<string, ItemCheck>`, stores nothing | internal | 3 |
| `ApplyItemChangeUseCase` | `(p: ItemChange) → ContentRelease`, needs the release lock, saves the release | internal | 3 |
| `StartFullCheckUseCase` | `(release: ContentRelease) → ContentRelease`, needs the release lock, saves the release | internal | 3 |

All return `Promise<Result<…, …Error>>`.

```ts
interface MarkEligibleResult { link: ReleaseLink; replaced: boolean; actionChanged: boolean }
interface MarkingPreview {
    canMark: boolean; reason: string | null;                     // an error code from the table below
    action: ReleaseAction | null;
    replaces: { revisionNumber: number | null; action: ReleaseAction; releaseName: string | null } | null;
}
interface LinkWithPath { link: ReleaseLink; contentPath: string }
interface LinkFacets { models: { id: string; label: string }[]; users: { id: string; label: string }[] }
interface ListEligibleParams {
    where: { search?: string; type?: ReleaseTargetType; modelIds?: string[]; action?: ReleaseAction; publishingUserIds?: string[]; markedFrom?: string; markedTo?: string };
    sort: "markedOn_DESC" | "markedOn_ASC" | "title_ASC" | "title_DESC"; limit: number; after: string | null;
}
interface TargetReleaseState {
    ref: ReleaseTargetRef; linkId: string | null; markedRevisionId: string | null; markedRevisionNumber: number | null;
    action: ReleaseAction | null; canViewRelease: boolean;
    release: { id: string; name: string; status: ReleaseStatus; runAt: string | null } | null;
}
interface ReleaseView { release: ContentRelease; checkStatus: ReleaseCheckStatus; checkInProgress: boolean }
interface ListReleasesParams { where: { search?: string; statuses?: ReleaseStatus[] }; sort: "createdOn_DESC" | "createdOn_ASC" | "name_ASC" | "name_DESC" | "runAt_ASC" | "runAt_DESC"; limit: number; after: string | null }
interface ListReleaseItemsParams { releaseId: string; where: { search?: string; type?: ReleaseTargetType; action?: ReleaseAction; checkSeverity?: ReleaseFindingSeverity | "ok"; runOutcome?: ReleaseItemOutcome }; limit: number; after: string | null }
interface ReleaseItemCounts { byActionAndType: Record<string, number>; byCheckSeverity: Record<string, number>; byRunOutcome: Record<string, number> }
interface ItemChange { release: ContentRelease; previous: ReleaseLink | null; next: ReleaseLink | null }
```

## Run scope (phase 2)

Token `"ContentReleases/ReleaseRunScope"`, registered `.inSingletonScope()`, copied from `api-workflows/src/features/publishRule/ScheduledPublishRun/`:

```ts
interface IReleaseRunScope { run<T>(releaseId: string, fn: () => Promise<T>): Promise<T>; isActiveFor(releaseId: string): boolean }
```

Guards ignore a change only when the scope is active for the release that holds the target. An undo or retry of release A therefore still affects release B: for entries and pages it resets B's check; for a redirect it withdraws the item from B, because turning a redirect on or off is an update.

## Events (published through `EventPublisher`)

| Class / `eventType` | Payload | Phase |
| --- | --- | --- |
| `ReleaseItemWithdrawnEvent` / `ContentReleases/Release/ItemWithdrawn` | `{ release: ContentRelease; link: ReleaseLink; actor: PublishingUser; automatic: boolean }` | 2 |
| `ReleaseItemReplacedEvent` / `ContentReleases/Release/ItemReplaced` | `{ release; previous: ReleaseLink; link: ReleaseLink; actor }` | 2 |
| `EligibilityRemovedEvent` / `ContentReleases/Link/EligibilityRemoved` | `{ link: ReleaseLink; actor }` | 2 |
| `ReleaseReturnedToDraftEvent` / `ContentReleases/Release/ReturnedToDraft` | `{ release: ContentRelease }`, only when it was Scheduled | 2 |

Phases 4 and 5 add their own events for failed checks and failed runs, and list them for approval in their plans.

## Error codes

Classes extend `BaseError`, one per file in `api/domain/errors/`. `ReleasePersistenceError` copies the rule of `api-workflows/src/domain/PersistenceError.ts`: a fixed message, the storage code in `data.cause.code`, the raw error only on a non-enumerable `source`.

| Class | Code |
| --- | --- |
| `ReleaseNotFoundError` | `ContentReleases/Release/NotFound` |
| `ReleaseNotAuthorizedError` | `ContentReleases/Release/NotAuthorized` |
| `ReleaseValidationError` | `ContentReleases/Release/ValidationError` |
| `ReleaseNotEditableError` | `ContentReleases/Release/NotEditable` |
| `ReleaseStatusError` | `ContentReleases/Release/InvalidStatus` |
| `ReleaseBusyError` | `ContentReleases/Release/Busy` |
| `ReleasePersistenceError` | `ContentReleases/Release/PersistenceError` |
| `ReleaseLinkNotFoundError` | `ContentReleases/Link/NotFound` |
| `ReleaseLinkNotEligibleError` | `ContentReleases/Link/NotEligible` |
| `ReleaseLinkBusyError` | `ContentReleases/Link/Busy` |
| `ReleaseTargetNotFoundError` | `ContentReleases/Target/NotFound` |
| `ReleaseTargetNotAuthorizedError` | `ContentReleases/Target/NotAuthorized` |
| `ReleaseTargetNotSupportedError` | `ContentReleases/Target/NotSupported` |
| `ReleaseTargetNotReadyError` | `ContentReleases/Target/NotReady`, `data.reason`: `"invalid"` or `"notApproved"` |
| `ReleaseTargetHasScheduleError` | `ContentReleases/Target/HasSchedule` |
| `ReleaseTargetLockedError` | `ContentReleases/Target/Locked` (release is Running) |
| `ReleaseTargetBusyError` | `ContentReleases/Target/Busy` (being changed by another release) |
| `ReleaseTargetInReleaseError` | `ContentReleases/Target/InRelease` (scheduling refused) |
| `ReleaseTargetFailedError` | `ContentReleases/Target/Failed`, wraps a thrown or returned publish error |
| `ReleaseSettingsValidationError` | `ContentReleases/Settings/ValidationError` |

## Background tasks (phase 3)

| Task id | Input |
| --- | --- |
| `contentReleasesCheckRelease` | `{ releaseId, token, cursor: string \| null, counts: CheckCounts, seen: number, attempt: number }` |
| `contentReleasesAddItems` | `{ releaseId, operationId, linkIds: string[], skipped: SkippedItem[] }` |
| `contentReleasesDeleteRelease` | `{ releaseId, operationId }` |
| `contentReleasesCloneRelease` | `{ sourceId, releaseId, operationId, cursor: string \| null, skipped: SkippedItem[] }` |

All are `isPrivate = true`, `databaseLogs = false`. The last three set `activeOperation` before they are triggered and are safe to start again with the same `operationId`, which is what the phase 4 watchdog does. A check is not an active operation. Phases 4 and 5 add an optional input field to the check task that says what to do when the check passes (run or schedule).

## GraphQL

`api/graphql/ContentReleasesSchema.ts`, a `GraphQLSchemaFactory` with key `contentReleases/ContentReleasesSchema`, registered only when the flag is on. Copy `activity-log/src/api/graphql/ActivityLogSchema.ts`. Phase 1 adds the root types and settings; phases 2 and 3 add their operations to the same file.

```graphql
type ContentReleasesError { code: String  message: String  data: JSON }
type ContentReleasesListMeta { cursor: String  hasMoreItems: Boolean! }
type ContentReleasesUser { id: ID!  displayName: String! }
type ContentReleasesFacet { id: ID!  label: String! }

input ContentReleaseTargetInput { type: String!  targetId: ID!  revisionId: ID  modelId: ID }

type ContentReleaseSettings { undoWindowMinutes: Int  earlyCheckMinutes: Int!  recipientIds: [ID!]!  onFailure: String! }
type ContentReleaseFinding { code: String!  severity: String!  message: String! }
type ContentReleaseItem {
    id: ID!  type: String!  targetId: ID!  revisionId: ID  revisionNumber: Int
    modelId: ID  modelName: String  title: String!  path: String  contentPath: String!
    action: String!  status: String!  publishingUser: ContentReleasesUser!  markedOn: DateTime!
    isReplaced: Boolean!  checkSeverity: String  findings: [ContentReleaseFinding!]!  runOutcome: String
}
type ContentReleaseCheck { status: String!  inProgress: Boolean!  checkedOn: DateTime  errors: Int!  warnings: Int!  infos: Int! }
type ContentReleaseOperation { id: ID!  type: String!  startedOn: DateTime!  done: Int!  total: Int! }
type ContentReleaseSkippedItem { title: String!  type: String!  reason: String! }
type ContentReleaseOperationReport { type: String!  createdOn: DateTime!  skipped: [ContentReleaseSkippedItem!]! }
type ContentRelease {
    id: ID!  name: String!  status: String!  runAt: DateTime  earlyCheckMinutes: Int!  recipientIds: [ID!]!
    onFailure: String!  itemCount: Int!  createdOn: DateTime!  createdBy: ContentReleasesUser!  clonedFromId: ID
    check: ContentReleaseCheck!  activeOperation: ContentReleaseOperation  operationReport: ContentReleaseOperationReport
}
```

| Operation on `ContentReleasesQuery` / `ContentReleasesMutation` | `data` | Phase |
| --- | --- | --- |
| `getSettings` | `ContentReleaseSettings` | 1 |
| `updateSettings(data)` | `ContentReleaseSettings` | 1 |
| `getMarkingPreview(target)` | `{ canMark, reason, action, replaces }` | 2 |
| `getTargetsReleaseState(targets)` | `[{ type, targetId, linkId, markedRevisionId, markedRevisionNumber, action, canViewRelease, release { id name status runAt } }]` | 2 |
| `listEligibleContent(where, sort, limit, after)` | `[ContentReleaseItem!]` + `meta` | 2 |
| `getEligibleContentFilters` | `{ models: [ContentReleasesFacet!]!, users: [ContentReleasesFacet!]! }` | 2 |
| `markEligible(target)` | `{ item, replaced, actionChanged }` | 2 |
| `withdraw(target)`, `removeEligibility(linkId)` | `Boolean` | 2 |
| `getRelease(id)`, `listReleases(where, sort, limit, after)` | `ContentRelease`, list + `meta` | 3 |
| `listReleaseItems(releaseId, where, limit, after)` | `[ContentReleaseItem!]` + `meta` + `counts: JSON` | 3 |
| `createRelease(data)`, `updateRelease(id, data)`, `cloneRelease(id)`, `checkRelease(id)` | `ContentRelease` | 3 |
| `addItems(releaseId, linkIds)`, `removeItem(releaseId, linkId)` | `ContentRelease` | 3 |
| `deleteRelease(id)` | `Boolean`, false while a task deletes it | 3 |

Every response is `{ data, error, meta? }`. `where` inputs mirror the `…Params` types above. Default `limit` 50, maximum 100.

## Changes to other packages used later

- License flag: `canUseContentReleases(): boolean` on `ILicense` and `WcpContext`, `PROJECT_PACKAGE_FEATURE_NAME.CONTENT_RELEASES = "contentReleases"`, flag `contentReleases` (phase 1). The admin gates with `useFeatureFlags().isEnabled("contentReleases")` (phases 8, 9).
- `IScheduleActionErrors` gains `inRelease: ReleaseTargetInReleaseError` by module augmentation, as `ApprovedReviewPublishRule/abstractions.ts` does (phase 2).

## Tests

Run from the repo root. `yarn test` takes one path that contains `packages/`; a file path runs that file, a package path runs the package.

| Storage | Command |
| --- | --- |
| DynamoDB (default) | `yarn test packages/<package>/__tests__/<file>.test.ts` |
| OpenSearch | `yarn test:os packages/<package>/__tests__/<file>.test.ts` (`WEBINY_STORAGE=ddb-os,ddb`; needs a running OpenSearch) |
| SQL | `yarn test:sql packages/<package>/__tests__/<file>.test.ts` |

- Check the summary for `skipped`: a storage test without a matching preset skips and still exits 0 (`AGENTS.md`).
- `ci.config.json` of the new packages: `"storageOps": ["ddb", "ddb-os,ddb"]`, as `api-workflows`.
- One test command at a time. Type check: `yarn check -p @webiny/<package>`.
- "Commit" in a plan means: run the pre-commit list in `CLAUDE.md` ("Before Commit"), then commit with a Conventional Commit message. Never push.
