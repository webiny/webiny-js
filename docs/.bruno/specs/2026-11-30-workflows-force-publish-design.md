# Workflows: force publish

Date: 2026-11-30
Branch: `bruno/feat/workflows/publishing-whitelist`

## Intent

A model with a workflow cannot be published until its review is approved. That is right for normal
content, but it blocks urgent publishing: a security notice on a blog must go out now, not after N
reviewers have signed off.

Staff keep a list of users who may **force publish**. A listed user can publish an entry or page
immediately even when its review is not approved. The open review is closed as `overridden`.

## Goals

- A tenant-wide list of users allowed to force publish, managed in Settings > Workflows.
- Each row names one user, one app and the targets in that app (specific models, or all).
- The stored settings and the shared workflows packages know nothing about apps or models. Each app
  (CMS workflows, WB workflows) provides its own picker and its own target names.
- Force publish happens **in the editor only**: open the entry (CMS entry editor) or page (WB page
  editor) and publish it, whether it is under review or has no review yet. Publish and Save & Publish
  (clean draft) in the editor; republish of an unpublished revision through the same editor flow.
- Lists are unchanged: row Publish and bulk publish keep refusing blocked entries, for everyone.
- Force publishing closes the active review of the published revision with a new state, `overridden`,
  recording who published and when.

## Non-goals

- Scheduled publish. It keeps requiring an approved review, for listed users too.
- Editing a locked revision. While a review is active the revision stays locked
  (`BlockUpdateWhileInReview`, D80). Force publish publishes what is there; it never saves.
  On a locked revision, Save & Publish with unsaved changes stops at the save step; with no changes
  it is a plain force publish.
- Reason or end date on a row. The list is a plain setting managed by staff.
- Teams on the list. Users only.
- A separate API operation for force publish. The server cannot tell an admin click from an API call;
  a listed user can force publish through the API too. This is accepted.
- Per-workflow lists. One list per tenant.

## Anti-goals

- A listed user publishing a revision that is under review without that review being closed. When an
  active review exists, a forced publish must leave it visible as `overridden`. (A revision with no
  review at all is published without creating one, decision 12.)
- The shared packages (`api-workflows`, `app-workflows`) gaining knowledge of CMS models or WB pages.
- Weakening the publish rule for anyone not on the list (D79 stays true for everyone else).

## Decisions taken in the discussion

| # | Decision |
|---|----------|
| 1 | One tenant-wide list, in the existing workflow settings singleton (next to `exclusions`). |
| 2 | A row is `{ userId, app, targets }`. `targets` is a list of target names, or `["*"]` for all targets of that app. |
| 3 | No reason, no end date. |
| 4 | Managed by users with the existing workflows `editor` permission (same as exclusions). No new permission. |
| 5 | Approach A: the shared publish rule allows listed users; it is not a separate operation. |
| 6 | Force publish closes the active review as `overridden` (not left open). |
| 7 | Scheduled publish is excluded: it keeps requiring an approved review (or an overridden one, decision 11). |
| 8 | Force publish is in the editor only. Lists (row Publish, bulk publish) stay as today. (Revised: bulk was first included, then dropped to cut scope.) |
| 9 | Force publish never saves. Locked revisions stay locked; only the publish is forced. |
| 10 | Website Builder in the picker means pages. There is nothing else under WB to pick for now. |
| 11 | An `overridden` review stays active and counts like `approved`: it stays in Content Reviews and dashboard lists, and anyone may republish that revision. |
| 12 | A revision with no active review (never requested, cancelled, or older than the binding) is force published without creating any review. No auto-created review. |

## Approaches considered

**A. The publish rule allows listed users (picked).** `ApprovedReviewPublishRule` allows the publish
when the current user has a row covering the target. A hook after publishing closes the review as
`overridden`. Every immediate publish path goes through that rule. The admin exposes it only in the
editors (decision 8); anything else a listed user calls through the API also passes. Trade-off: no
confirmation on API calls.

**B. A separate force publish operation (rejected).** A new mutation per app that closes the review and
publishes past the rule. Normal publish stays blocked for listed users. Rejected: new operations and
buttons per app, and bulk and other paths would each need a force variant.

## Design

### 1. Settings data (api-workflows, app agnostic)

`packages/api-workflows/src/domain/settings/types.ts`:

```ts
export interface WorkflowPublishingOverride {
    userId: string;
    /** Opaque app id, e.g. "cms" or "wb". The shared package never interprets it. */
    app: string;
    /** Opaque target names in that app, or ["*"] for every target of the app. Never empty. */
    targets: string[];
}

export interface WorkflowSettings {
    exclusions: WorkflowExclusion[];
    publishingOverrides: WorkflowPublishingOverride[];
}
```

- Stored on the existing tenant settings singleton private model (`settings.model.ts`). Existing
  records without the field read as `[]`.
- Validation: `userId`, `app` non-empty; `targets` non-empty; `"*"` only alone; no two rows with the
  same `userId` + `app` (a user has at most one row per app).
- Saving goes through the existing settings save path (`SaveWorkflowSettingsForEditor` /
  `updateSettings`), guarded by `editor` (decision 4). Each list is saved whole, but the save
  **merges per field**: a field omitted from the input keeps its stored value. Today `updateSettings`
  replaces the whole record (`toWorkflowSettings`, `WorkflowsSchemaFactory.ts:81-91`;
  `WorkflowSettingsValidator` returns only `{ exclusions }`), so the exclusions page would wipe or
  roll back `publishingOverrides` and vice versa. The validator, the GraphQL input, and both admin
  DTO mappers (`app-workflows/src/settings/gateway/toWorkflowSettingsDto.ts`, `mapWorkflowSettings.ts`)
  change accordingly. Last save wins per list (D106 refined).

### 2. Matching (api-workflows)

Workflows already identify a target by namespace: `cms.<modelId>` for CMS
(`api-headless-cms-workflows/src/utils/appName.ts`), `wb.page` for WB pages
(`api-website-builder-workflows/src/constants.ts`). The match is generic string logic on that
namespace:

- a row matches namespace `N` when `N === row.app + "." + t` for some `t` in `row.targets`
  (exact compare, so `cms.art` never matches `cms.article`), or `row.targets` is `["*"]` and `N`
  starts with `row.app + "."`.

A new shared service, `PublishingOverridePolicy.canForcePublish({ namespace, userId })`, reads the
settings and applies the match. It takes an explicit `userId` and reads no identity itself (engine
rule, D5/D132). Apps never re-implement the match; they only choose `app` and target names that line
up with their namespaces (`cms` + modelId, `wb` + `page`).

### 3. Publish rule (immediate paths only)

`ApprovedReviewPublishRule.check` (in `api-headless-cms-workflows/src/features/publishRule/`, also
used by WB) today: unbound model allows; otherwise allows only an `approved` review, else
`ReviewPublishBlockedError` (also when there is no review). It reads no identity today; it lives in an
app package, so reading identity there is allowed (D132).

New behaviour:

- An `overridden` review allows publishing for everyone, like `approved` (decision 11).
- When the rule would block (review not approved, or no review at all), it asks
  `PublishingOverridePolicy` with the current identity's id. Only admin-user identities qualify;
  API keys and other identity types never match, even if an id collides.
- When the override is what let the publish through, the rule records a **forced-publish marker**
  `{ namespace, revisionId }`. Section 4 acts only on that marker. A publish the rule allowed for any
  other reason (unbound model, approved or overridden review, already-published republish) never gets
  a marker.
- Marker scope: the rule runs inside a before-publish handler, a leaf of the call chain, so a store it
  opened there would not reach the after-publish handler. Decorators on `PublishEntryUseCase`,
  `RepublishEntryUseCase` and `PublishPageUseCase` open one AsyncLocalStorage scope with a mutable
  store around the whole use case; the rule writes the marker into it and the after-publish handler
  reads it. (`WorkflowBypassService` uses AsyncLocalStorage too, but with an immutable
  `storage.run(true, ...)`, so it is not a drop-in pattern.)
- Scheduled publish never gets the override (decision 7):
  - scheduling: the schedule decorators (`RequireApprovedReviewOnSchedulePublishDecorator` for CMS,
    `RequireApprovedReviewOnPageSchedulePublishDecorator` for WB) call the rule without the override;
  - the run: a scheduled publish runs later as the scheduling user (`ExecuteScheduledActionUseCase.ts:74-84`)
    and fires the same before-publish hooks. The scheduler packages cannot depend on workflows, so a
    workflows-side decorator on `ExecuteScheduledActionUseCase` sets a call-chain flag that turns the
    override off for the run. Only an approved or overridden review can be scheduled (an overridden
    review counts like approved, decision 11), so the run normally passes; if the review changed in
    between, the run stays blocked.
  - This refines D221: "scheduling a publish is allowed exactly when publishing now is" no longer holds
    for listed users, who can publish now but not schedule. The comment in
    `ApprovedReviewPublishRule/abstractions.ts:29-30` must be updated.
- Bulk publish: no server change. The admin bulk UI stays blocked for blocked rows (decision 8). The
  CMS bulk task publishes per entry through `PublishEntryUseCase`, so a listed user starting it through
  the API would get the override; accepted, like any other API call.
- AI and automation: step tasks run as the requester (D87), but get no override. `StepRunScope`
  (api-workflows, a call-chain flag like `ScheduledPublishRun`) is set around `StepRunner.run`, and
  `ApprovedReviewPublishRule` refuses the override while it is active. A tool such as
  `PublishEntryTool` must not force publish past its own review.
- The rule stays the single place deciding; hooks keep calling it as they do now
  (`RequireApprovedReviewOnPublish`, `RequireApprovedReviewOnRepublish`,
  `RequireApprovedReviewOnPagePublish`). WB has no page republish use case. Singletons cannot be bound
  to a workflow (`isBindableModel.ts`), so singleton publish is out of scope.

### 4. Marking the review `overridden`

**Domain.**

- New `ReviewState` value `overridden` (`api-workflows/src/domain/review/types.ts`), a final state like
  `approved` and `rejected`.
- It needs a real domain transition, `Review.override(actor, now)`, with a new fact for the timeline
  (`ReviewFact` union in `domain/review/facts.ts`).
- Modelled like a rejection, not like a cancel. A rejected review keeps the rejecting step as its
  current step (`resolveCurrentStep`, D75); an overridden review keeps the **interrupted step** (the
  current step at the time of the override) as its current step:
  - new `StepState` value `overridden`; `override` sets the interrupted step to it (a rejected step
    becomes `overridden` too; the rejection stays in the timeline);
  - `deriveState` maps a current step in state `overridden` to review state `overridden`. With that,
    `prepareForSave`, `resolveCurrentStep` and `getSystemWorkflow` keep working unchanged: the review
    stays `isActive: true`, and `system.workflow` carries the interrupted step with
    `stepState: overridden` and `reviewState: overridden` (`ReviewSystemWorkflow` keeps its required
    `stepId`, `stepName`, `stepState`);
  - the review-level fields follow the interrupted step: `currentStepState` becomes `overridden`;
    `currentStepId`, `currentStepType`, `currentOwnerId` and `currentCandidateTeamIds` stay as they
    were.
- Visibility per Content Reviews scope (`matchesReviewListScope.ts`, `createReviewListWhere.ts` must
  agree):
  - Team pool: no (`currentStepState` is not `awaiting`);
  - Team in review: yes when the interrupted step had a user owner, the same as rejected and approved
    today (the scope checks `currentOwnerId` and teams, not step state);
  - Assigned to me: yes for past step owners, in the finished branch, like `approved` and `rejected`;
  - My requests: yes;
  - All: yes, under the same rules as other finished reviews (candidate teams are kept, so team members
    still see it).
  - Reviewer load: not counted (`ReviewRepository.ts` counts `currentStepState: "inReview"`).
- Cancel on an `overridden` review is refused, like on other finished reviews (`guardCancel`).
- A new internal engine use case, `OverrideReview` (explicit actor, no permission checks, D132), does
  the transition, aborts a running AI or automation step task through `ReviewTaskAbortService` the way
  `CancelReviewUseCase` does (D25, D75), and saves through `ReviewSaver`. The after-publish handlers
  call it.
- `overriddenBy` (identity) and `overriddenOn` (ISO datetime) are stored on the review
  (`review.model.ts`, `ReviewEntryMapper`).

**When it happens.**

- After-publish handlers: `EntryAfterPublish`, `EntryAfterRepublish` (republish fires only its own
  events, `RepublishEntryUseCase.ts:65,87`) and the WB page after-publish. Each acts only when the
  forced-publish marker from section 3 is set for that revision and namespace. That covers the
  "unbound model" and "already published republish" cases: neither gets a marker.
- WB pages are stored as CMS entries: `PublishPageRepository` calls the CMS `PublishEntryUseCase` with
  the same id (`api-website-builder/src/features/pages/PublishPage/PublishPageRepository.ts:30`), so the
  CMS `EntryAfterPublish` handler also fires for a page revision. The CMS handlers return early when
  `getCmsNamespace(model)` is null (private models, which includes the page model); only the WB handler
  acts on a `wb.page` marker.
- With a marker and an active review that is not `approved` or `overridden`, the review moves to
  `overridden`. With no active review, nothing is created (decision 12).
- A `rejected` review is also moved to `overridden`. This refines D10 (a rejected review stays as the
  permanent record): after a force publish the review shows as force published, and the rejection
  stays in its timeline.
- Failure: the publish is already committed when the handler runs. The handler swallows and logs both
  a failed review save and a failed `system.workflow` sync (`ReviewSaver` returns
  `ReviewTargetSyncError` to its caller, `ReviewSaver.ts:136-138`; the handler logs it instead of
  failing). `ReviewSaver.save` also lets exceptions from fact-event subscribers propagate
  (`ReviewSaver.ts:124-132`), so the after-publish handlers wrap the `OverrideReview` call in
  try/catch and log thrown errors as well as returned ones. Otherwise CMS would turn the committed
  publish into `EntryPublishErrorEvent` + `Result.fail` (`PublishEntryUseCase.ts:113-122`) and WB would
  throw (`PublishPageUseCase.ts:64` has no try). The request still succeeds. Nothing re-runs the override, so the review stays in its
  previous state on that published revision. This is accepted; there is no repair path in this
  version. (My call.)

**What stays the same.**

- The review **stays active** (`isActive: true`), like approved and rejected reviews (decision 11). Only
  cancel makes a review inactive (D23). So:
  - it keeps appearing in Content Reviews and dashboard lists;
  - the revision stays locked (`ReviewTargetUpdateGuard`, D62/D80). It is published, so the next edit
    creates a new revision with its own review;
  - a new review on that same revision is refused (`RequestReview` refuses while one is active).

**The published record.** Today no review changes after publish (D85: the published revision keeps
`reviewState: approved`). Now the marking writes `system.workflow.reviewState: overridden` onto an
already published revision through `UpdateEntrySystemUseCase` (CMS) and the WB equivalent. The
published record and its list/index copies must carry it on DDB, DDB+OS and SQL, because lists read
`system.workflow.reviewState` (`getRowPublishDisabledReason.ts`). The write needs entry "w" access:
the existing `ReviewTargetSync` implementations (`CmsEntryReviewTargetSync.ts`,
`WbPageReviewTargetSync.ts`, reached through `ReviewSaver`) already run only the system write without
authorization, and read the model as the current identity on purpose. The handler and
`OverrideReview` add no `withoutAuthorization` wrapper.

**Every consumer of `ReviewState` and `StepState`.** These fall through to wrong behaviour instead of failing to
compile, so each must handle `overridden` explicitly:

- API: `WorkflowsReviewState` and the step state GraphQL enums (`WorkflowsSchemaFactory.ts`);
  step state labels and the review timeline in the admin; `ReviewFact` union;
  `matchesReviewListScope.ts` (assignedToMe finished branch is `approved || rejected` today);
  `matchesReviewListState.ts` and `createReviewListWhere.ts`; `ReviewListState`.
- Admin: `toReviewKind` in `getRowPublishDisabledReason.ts` and `getReviewKind.ts` (today "none", which
  disables Publish with NEEDS_REVIEW and makes `getEditorRules` report the revision as editable);
  `TargetReviewKind`; `REVIEW_STATE_LABELS` (`reviewStateLabels.ts`); `ReviewWidgetPresenter`;
  `isEmptyReviewListFilter` (both sides); `app-website-builder-workflows/src/testing/createFakeVm.ts`;
  e2e support code.
- Content Reviews filter: a "Force published" state filter value is added, next to Approved and
  Rejected (my call).
- Label: "Force published". The finished-review tag tone for it is not in the design (D192 defines only
  Approved and Rejected): this goes to the designer as a gap; until then it uses a neutral tag. (My call.)
- Notifications: no new notification type in this version. (My call.)

### 5. Settings UI (app-workflows shell, app renderers)

Settings > Workflows gets a "Force publish" section next to "Reviewer exclusions", built the same way
(page presenter, dialog presenter, remove dialog, whole-list save).

The shared package owns: the list, the add/edit/remove dialogs, the user picker, the app picker,
loading and saving. It knows apps only through a registration:

```
App registration (provided by each app package):
  id:     "cms" | "wb" | ...
  label:  "Headless CMS" | "Website Builder"
  TargetsRenderer: component that edits `targets: string[]` (value + onChange)
  describeTargets(targets): string   // for the list row, e.g. "Article, Product" or "All models"
```

- `app-headless-cms-workflows` registers `cms`: a model multi-select of models that can have workflows
  (same filter as the workflow editor's content types, singletons excluded) plus an "All models"
  option that writes `["*"]`.
- `app-website-builder-workflows` registers `wb`: no picker. Choosing it writes `["page"]` (pages are
  the only WB target). `describeTargets` shows "Pages".
- An app that is not installed is not offered. A stored row whose app is not registered is still
  listed (with its raw app id) and can be removed.
- The registration mechanism follows existing app-workflows patterns (the workflow editor already
  takes per-app adapters); exact shape left to the builder.

Dialog sketch:

```
Add user to force publish
  User:    [ pick user          v ]
  App:     [ Headless CMS       v ]
  Models:  ( ) All models
           (•) [ Article x ] [ Product x ] [ + ]
                                   [ Cancel ] [ Save ]
```

### 6. Publishing UI

**Who may force publish.** Settings are readable only with `editor`, so the current user's own rows are
exposed separately: a shared api-workflows query returning the current user's publishing overrides,
with no workflows permission needed (my call). It lives in the shared schema because the list is app
agnostic; this refines D78/D133 point 2 (shared operations are `editor`-only). It returns only the
caller's own rows. The client matches them with the same rule as section 2.

**Rules.** `getEditorRules` (`app-workflows/src/review/presentation/targetReview/getEditorRules.ts`)
gains the override:

- `isForcePublish` is true only when the review would block publishing (`NEEDS_REVIEW`, `REJECTED`,
  `IN_REVIEW`) and the user may force publish. Then `allowsPublishing` is true.
- It stays false whenever publishing is already allowed: approved or overridden review, unbound model,
  and the no-review-but-previously-published case (`getEditorRules.ts:62`, Q19). Those publish as today,
  with no confirmation.
- Scheduling gets its own flag, `allowsScheduling = allowsPublishing && !isForcePublish`, so a listed
  user never sees Schedule on a blocked entry (decision 7).
- The list rules (`getRowPublishDisabledReason.ts`, `getSelectionPublishDisabledReason.ts`,
  `isReviewSelectable.ts`) do **not** change (decision 8). They only need to treat `overridden` like
  `approved` (section 4 consumers).

**CMS.**

- Entry editor (`CmsEntryFormPresenterReviewDecorator`, `CmsEntryReviewBlockedActions`): a listed user
  sees an enabled Publish. With `isForcePublish`, clicking it opens a confirmation first. With an active
  review: "This entry's review is not approved. Publishing now marks the review as force published."
  With no review: "This entry has not been reviewed. Publish it anyway?" On a locked revision,
  Save & Publish with no unsaved changes goes on to the force publish, with the same confirmation
  (`saveRevision` already allows a clean draft when `allowsPublishing` is true,
  `CmsEntryFormPresenterReviewDecorator.ts:149-155`, and that stays); with unsaved changes it stops at
  the save (decision 9).
- The editor's schedule gate reads `allowsScheduling`: `CmsEntryReviewScheduleMenuItem.tsx`.

**Website Builder.**

- Page editor (`PageReviewPublishButton`): same as the CMS editor, with the confirmation. The base WB
  publish dialog cannot be decorated (unlike CMS `PublishEntryConfirmDialog`), so force publish uses
  its own confirmation and then the normal page publish; that path has no revision description field.
- The editor's schedule gate reads `allowsScheduling`: `PageScheduleDecorator.tsx`.

The server stays the authority: if the UI and server disagree, the server's `ReviewPublishBlockedError`
is shown as today.

## Existing decisions this refines

| Decision | Refinement |
|----------|------------|
| D10 | A rejected review is moved to `overridden` on force publish; the rejection stays in its timeline. |
| D23 | Unchanged: only cancel makes a review inactive. `overridden` stays active. |
| D25 | Cancel is refused on an `overridden` review. Override aborts a running step task like cancel. |
| D29 | The review state list gains `overridden`. |
| D78 / D133 (2) | One shared non-`editor` operation: the current user's own publishing overrides. |
| D79 | Publishing still needs an approved review, except for listed users on immediate publish. |
| D85 | A published revision can carry `reviewState: overridden`, written after publish. |
| D106 | Settings save merges per field; last save wins per list. |
| D121 | Republish of an unpublished revision also allowed for an `overridden` review. |
| D192 | Finished-review tag for "Force published" is a design gap, sent to the designer. |
| D221 | Scheduling is no longer always equal to publishing now: listed users can force publish now but cannot schedule a blocked entry. An overridden review can be scheduled like an approved one. |

## Testing expectations

- Matching: exact target, `*`, other app, other model, prefix collisions (`cms.art` must not match
  `cms.article`), admin-user identities only.
- Rule: unlisted user blocked as today; listed user allowed for immediate publish and republish; listed
  user blocked for schedule publish and for a scheduled run on a non-approved review; an `overridden`
  review lets an unlisted user republish.
- Marker: set only when the override let the publish through; no marking on unbound or private models,
  approved reviews, or already-published republish.
- Domain: `override` sets the interrupted step to `overridden`; the review stays `overridden` and active
  through `prepareForSave` and `getSystemWorkflow`; `system.workflow` carries the interrupted step;
  `OverrideReview` aborts a running step task; cancel refused afterwards; fact in the timeline.
- Review: forced publish moves an in-progress or rejected review to `overridden` with who/when, still
  active; out of Team pool and load counts, still in Team in review (when owned), Assigned to me
  (finished), My requests and All; a revision with no review is
  published and no review is created; marking failure is logged and the publish still succeeds.
- Published record carries `reviewState: overridden` on DDB, DDB+OS and SQL, in lists too.
- Lists unchanged: row Publish and bulk publish still blocked for a listed user on a blocked entry.
- Settings: validation rules, save requires `editor`, records without the field read as `[]`, saving
  one list never changes the other.
- Admin: settings section and dialog presenters; `getEditorRules` with `isForcePublish` and
  `allowsScheduling`; list rules unchanged except `overridden`; CMS and WB renderers; every `ReviewState` consumer listed in section 4.

## Left to the builder

- The exact registration API for app renderers in app-workflows.
- GraphQL naming for the new settings field and the "my overrides" query.
- The exact shape of the marker store and the scheduler-run flag.

## Calls I made (please check)

- One row per user per app (no duplicate user + app rows).
- Target names line up with existing namespaces: `cms` + modelId, `wb` + `page`.
- Admin-user identities only; API keys never match.
- A shared query exposing the current user's own rows, with no workflows permission needed.
- AI and automation step tasks never get the override (`StepRunScope`).
- A rejected review is moved to `overridden` too.
- Marking failure after publish is logged; the publish still succeeds; no repair path.
- An overridden review keeps the interrupted step as current, with step state `overridden`.
- Confirmation before force publishing in the editors.
- WB force publish uses its own confirmation, without the revision description field.
- A "Force published" filter value in Content Reviews.
- No new notification type when a review is overridden.
- State label "Force published"; tag tone goes to the designer.
- A row for an app that is not installed is listed with its raw id and can be removed.
