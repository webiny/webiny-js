# Content Releases: master implementation plan

Status: **waiting for approval**. No code is written before it is approved.

**Goal:** build Content Releases as described in the spec, for CMS entries, WB pages and WB redirects.

**Spec:** [spec.md](./spec.md). Decisions behind it: [decisions.md](./decisions.md).

This plan fixes the packages, interfaces, GraphQL API, routes and order of work. Each phase gets its own task-by-task plan (`plan-phase-N.md`, test first) right before it starts, because later phases depend on what earlier ones settle.

## Global constraints

- Existing admin-ui and app-admin components only.
- No storage or network calls inside loops, except the run itself, which must change items one at a time.
- No code reads all content across models. Lists read link records only.
- Times are stored in UTC.
- Use cases return `Result`; GraphQL resolvers call one use case and hold no logic.
- New abstractions need approval. This plan asks for one, `ReleaseTargetHandler`.

## Packages

**New: `@webiny/content-releases`**, one full-stack package with `src/api`, `src/admin` and `src/shared`, added in `project-template-base/src/DefaultExtensions.tsx`. `activity-log` and `notifications` are built the same way. Admin and API code always ship; the license flag switches them on at runtime.

**Changed:**

| Package | Change |
| --- | --- |
| `wcp`, `feature-flags`, `api-core`, `app-admin`, `project` | New license-governed flag `contentReleases`. The license server must send it too (outside this repo). |
| `api-headless-cms` | Internal `skipValidation` option on `PublishEntryUseCase` and `CreatePublishEntryDataFactory`. |
| `api-website-builder` | The same option on `PublishPageUseCase` and its repository. |
| `api-workflows` | A restore scope that lets `ApprovedReviewPublishRule` pass, built like `ScheduledPublishRun`. |
| `app-website-builder` | A slot in the redirect edit dialog. One composed read-only source in the page editor. |
| `app-scheduler` | An "in a release" state in the shared schedule dialog. |
| `notifications`, `notifications-integrations` | Six notification types and a click target per type. |

## API design

### `ReleaseTargetHandler` (new abstraction, needs approval)

One contract with three implementations: CMS entry, WB page, WB redirect. Everything that differs between the target types sits behind it, so marking, checking, running and undoing have no `if (type === …)` branches.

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
    /** Batched. What is live now, for skipping, saving state and undo. */
    getLiveState(refs: ReleaseTargetRef[]): Promise<Result<ReleaseLiveState[], ReleaseTargetError>>;
    apply(item: ReleaseLink): Promise<Result<void, ReleaseTargetError>>;
    /** Puts back a saved live state, without validation and approval. */
    restore(ref: ReleaseTargetRef, state: ReleaseLiveState): Promise<Result<void, ReleaseTargetError>>;
}
```

### Domain and storage

- `ContentRelease` and `ReleaseLink` are entity classes that own their rules, such as allowed status changes and the undo deadline. They are stored in two private CMS models. Settings are one fixed record, copied from the workflows settings feature.
- **One open link per target** and **one operation per release** are enforced with conditional writes in `KeyValueStore`. CMS entries have no conditional write, so checking first and writing after would leave a gap.
- Filter options for models and users come from `GetUniqueFieldValuesUseCase` on the link model.

### Runs

- One background task handles run, retry, undo and automatic revert. It checks the time limit between items and continues in a new iteration.
- For each item it saves the live state, applies the change, reads the live state again and saves the result.
- It runs without authorization, inside `IdentityContext.withIdentity` of the marking user.
- **Recovery:** Background tasks on AWS have no recovery. Each iteration therefore re-arms a one-time "watchdog" schedule. If it fires while the release is still busy and has made no progress, the task starts again, and gives up after 3 attempts.

### Scheduling

- Three scheduler namespaces: `ContentRelease/Run`, `ContentRelease/EarlyCheck` and `ContentRelease/Watchdog`. One job exists per namespace, action and target, so they must be separate. They all use the action type `publish`, so the closed type list stays as it is.
- The handlers are registered without the license check and check it when they run. Otherwise a due release on an expired license would fail silently instead of returning to Draft.
- A decorator on `ScheduleActionUseCase` refuses schedules for targets with an open link record.

### Guards on content changes

| Event | Effect on the open link record |
| --- | --- |
| Before update | Refused while the release is Running, unless the run makes the change. |
| After update | Record withdrawn, for the marked revision or redirect. |
| After publish, unpublish, delete, trash; review changed | Check result reset to "not checked". |

### GraphQL

Namespace `contentReleases`, following the existing `data` / `error` / `meta` response shape.

| Queries | Purpose |
| --- | --- |
| `getRelease(id)`, `listReleases(where, sort, limit, after)` | Detail and list |
| `listReleaseItems(releaseId, where, limit, after)` | Items with check or run result, and counts per filter |
| `listEligibleContent(where, sort, limit, after)` | Eligible list and picker |
| `getEligibleContentFilters` | Models and users for the filters |
| `getTargetsReleaseState(targets)` | Batched state for the editors, list columns and schedule dialog |
| `getUndoPreview(id)`, `getRetryPreview(id)` | Items changed since the run |
| `getSettings` | Global settings |

| Mutations | Permission |
| --- | --- |
| `markEligible(target)`, `withdraw(target)` | Mark content eligible, plus rights on the target |
| `removeEligibility(linkId)` | Manage releases |
| `createRelease`, `updateRelease`, `deleteRelease`, `cloneRelease` | Manage releases |
| `addItems(releaseId, linkIds)`, `removeItem(releaseId, linkId)` | Manage releases |
| `checkRelease`, `scheduleRelease`, `cancelSchedule`, `runRelease` | Manage releases |
| `retryFailed`, `undoRelease`, `retryUndo`, `dismissUndoFailures` | Manage releases |
| `updateSettings` | Manage releases |

Progress is shown by polling `getRelease` every few seconds while a run is active.

## Admin design

| Route | Screen |
| --- | --- |
| `/content-releases` | Release list (3) |
| `/content-releases/eligible` | Eligible content (2) |
| `/content-releases/:id` | Release detail (4a–4f) |
| Decided by the designer (question 1) | Global settings |

- The "Releases" menu goes right after Website Builder. The design places it before "Publishing workflows", but that top-level menu does not exist in the code.
- **CMS and WB pages:** menu item, bar above the form, read-only form, row action and column all use existing extension points, as the workflows and scheduler packages do.
- **WB redirects:** the list has extension points; the edit dialog needs the new slot.
- The multi-select user filter is composed from the existing `MultiSelect`.

## Order of work

| Phase | Delivers | Done when |
| --- | --- | --- |
| 1. Foundation | Package, license flag, permissions, models, settings, conditional-write guards | Flag off hides the API; two parallel claims on one target give one winner |
| 2. Marking (CMS entries) | CMS target handler, mark, withdraw, replace, eligible list, guards on updates and schedules | Rules of spec sections 2 and 3 pass for entries |
| 3. Releases | Create, edit, items, clone, delete, readiness check | Rules of spec sections 4 and 5 pass; GraphQL API is stable for the admin |
| 4. Runs | Run, both failure modes, retry, undo, recovery, publishing without checks for restores | Spec sections 6 and 7 pass, including a task killed between two items |
| 5. Scheduling | Schedule, cancel, early check, final check, license expiry | A scheduled release runs, and a failing one returns to Draft |
| 6. Pages and redirects | The other two target handlers and their guards | The tests of phases 2–5 pass for all three types |
| 7. Notifications | Six events, in-app and by email | Each event reaches the right people with the right link |
| 8. Admin: content side | Mark and withdraw in editors and lists, release bar, read-only form, schedule dialog | Screens 1a–1e, 5e |
| 9. Admin: Releases | Lists, detail, dialogs, picker, progress, settings, role permissions, notification links | Screens 2–8 |
| 10. Finish | End-to-end tests, performance check, docs | See the risks below |

Phase 8 can start after phase 3, and phase 9 after phase 5, in parallel with the API phases. The designer's answers are needed before phases 8 and 9.

API tests run with the DynamoDB and the OpenSearch storage presets, as in `api-workflows`.

## Risks

1. **List speed on DynamoDB without OpenSearch.** Finished link records are kept, so the link model keeps growing, and this storage may filter in memory. Phase 2 measures the eligible list with 10,000 records before building on it.
2. **Restore without validation and approval** changes shared publish code in three packages. It must stay internal: no GraphQL input may reach it.
3. **Two locks on one editor.** Workflows and releases both make forms read-only. Neither may unlock what the other locked.
4. **Shared packages** (scheduler dialog, notifications, redirect dialog) affect existing features, so their current tests must keep passing.
5. **Not checked yet:** SQL storage publish paths, and the email templates beyond the workflows transport.

## Review focus

Cases most likely to hurt a user, each pinned by a test in the named phase:

1. The process dies between publishing an item and saving its result; undo must still restore it (phase 4).
2. "Run now" is clicked at the moment the scheduled run starts; only one run happens (phase 5).
3. A content user withdraws an item while the run starts; it either runs or is withdrawn, never both (phase 4).
4. A page is moved to the trash while it is in a release; the check reports it as deleted (phase 6).
5. The marking user was deleted before the run; the item still runs and shows their name (phase 4).
