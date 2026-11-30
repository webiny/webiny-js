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
- Force publish is an **immediate** publish: editor Publish, Save & Publish, republish of an
  unpublished revision, the row Publish in lists, and bulk publish.
- Force publishing closes the active review of the published revision with a new state, `overridden`,
  recording who published and when.

## Non-goals

- Scheduled publish. It keeps requiring an approved review, for listed users too.
- Editing a locked revision. While a review is active the revision stays locked
  (`BlockUpdateWhileInReview`, D80). Force publish publishes what is there; it never saves.
  Save & Publish on a locked revision still fails at the save step.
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
| 7 | Scheduled publish is excluded: it keeps requiring an approved review. |
| 8 | Bulk publish is included. |
| 9 | Force publish never saves. Locked revisions stay locked; only the publish is forced. |
| 10 | Website Builder in the picker means pages. There is nothing else under WB to pick for now. |
| 11 | An `overridden` review stays active and counts like `approved`: it stays in Content Reviews and dashboard lists, and anyone may republish that revision. |
| 12 | A revision with no active review (never requested, cancelled, or older than the binding) is force published without creating any review. No auto-created review. |

## Approaches considered

**A. The publish rule allows listed users (picked).** `ApprovedReviewPublishRule` allows the publish
when the current user has a row covering the target. A hook after publishing closes the review as
`overridden`. Every immediate publish path goes through that rule, so editor, list row, bulk and API
are covered at once. Trade-off: no confirmation on API or bulk paths beyond what their UI shows.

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
  `updateSettings`), guarded by `editor` (decision 4). The list is saved whole, like exclusions.

### 2. Matching (api-workflows)

Workflows already identify a target by namespace: `cms.<modelId>` for CMS, `wb.page` for WB pages.
The match is generic string logic on that namespace:

- a row matches namespace `N` when `N === row.app + "." + t` for some `t` in `row.targets`,
  or `row.targets` is `["*"]` and `N` starts with `row.app + "."`.

A new shared service, e.g. `PublishingOverridePolicy.canForcePublish(namespace, userId)`, reads the
settings and applies the match. Apps never re-implement the match; they only choose `app` and target
names that line up with their namespaces (`cms` + modelId, `wb` + `page`).

### 3. Publish rule (immediate paths only)

`ApprovedReviewPublishRule.check` (in `api-headless-cms-workflows/src/features/publishRule/`, also
used by WB) today: unbound model allows; otherwise allows only an `approved` review, else
`ReviewPublishBlockedError` (also when there is no review).

New behaviour:

- An `overridden` review allows publishing for everyone, like `approved` (decision 11).
- When the rule would block (review not approved, or no review at all), it asks
  `PublishingOverridePolicy` for the current identity. If the user matches, it allows.
- Scheduled publish must not get the override (decision 7). The schedule decorators
  (`RequireApprovedReviewOnSchedulePublishDecorator` for CMS,
  `RequireApprovedReviewOnPageSchedulePublishDecorator` for WB) must call the rule in a mode without
  the override. Note that a scheduled publish **runs** later as the scheduling user
  (`ExecuteScheduledActionUseCase.ts:74-79`) and fires the same before-publish hooks; the run must
  also not get the override. Since only an approved review can be scheduled, the run normally passes
  anyway, but if the review changed in between the run must stay blocked, not be forced. How the
  run is told apart from an immediate publish is left to the builder (see "Left to the builder").
- Bulk publish (`PublishEntriesBulkAction`) calls `PublishEntryUseCase` per entry and gets the override
  without changes (decision 8). It runs as a background task under the identity that started it; the
  plan must confirm that identity is the listed user so the override check passes.
- The rule stays the single place deciding; hooks keep calling it as they do now
  (`RequireApprovedReviewOnPublish`, `RequireApprovedReviewOnRepublish`,
  `RequireApprovedReviewOnPagePublish`).

### 4. Closing the review as `overridden`

- New `ReviewState` value `overridden` (`api-workflows/src/domain/review/types.ts`). It is a final
  state, like `approved` and `rejected`.
- After a successful publish (entry after-publish / page after-publish), if the published revision has
  an active review whose state is not `approved` or `overridden`, the review moves to `overridden`,
  recording `overriddenBy` (identity) and `overriddenOn` (ISO datetime). An approved review keeps
  today's behaviour. With no active review, nothing is created (decision 12).
- The review **stays active** (`isActive: true`), like approved and rejected reviews (decision 11).
  Only cancel makes a review inactive (D23). Consequences, all intended:
  - it keeps appearing in Content Reviews and dashboard lists (`matchesReviewList` keeps active ones);
  - the revision stays locked (`ReviewTargetUpdateGuard`, D62/D80). The revision is published, so the
    next edit creates a new revision with its own review; the lock does not get in the way;
  - a new review on that same revision is refused (`RequestReview` refuses while one is active).
- Everything that switches on `ReviewState` must handle the new value: GraphQL enums and DTOs, the
  admin mappers, Content Reviews lists and filters, dashboard widgets, review history/timeline,
  e2e support code. A state label is needed, e.g. "Force published".
- Notifications: no new notification type in this version. (My call; see the list at the end.)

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

The admin needs to know whether the current user may force publish a target. Settings are readable
only with `editor`, so the current user's own rows are exposed separately: a query returning the
current user's publishing overrides, needing no workflows permission (my call). The client matches
them with the same rule as section 2.

- `getEditorRules` (`app-workflows/src/review/presentation/targetReview/getEditorRules.ts`) gains the
  override: when the review blocks publishing and the user may force publish, `allowsPublishing` is
  true and a new flag (e.g. `isForcePublish`) is set.
- CMS entry editor (`CmsEntryFormPresenterReviewDecorator`, `CmsEntryReviewBlockedActions`): a listed
  user sees an enabled Publish. Clicking it opens a confirmation before publishing. With an active
  review: "This entry's review is not approved. Publishing now marks the review as force published."
  With no review: "This entry has not been reviewed. Publish it anyway?"
  Save & Publish follows the same rule; on a locked revision it still fails at save (decision 9).
- CMS lists: row Publish (`PublishGate`, `getRowPublishDisabledReason.ts`) and bulk publish
  (`BulkPublishGate`) are enabled for listed users. The bulk confirmation states how many reviews will
  be closed as force published.
- Schedule menu items stay hidden when the review blocks publishing (decision 7), for listed users too.
- WB page editor (`PageReviewPublishButton`): same as the CMS editor, with the confirmation.
- The server stays the authority: if the UI and server disagree, the server's
  `ReviewPublishBlockedError` is shown as today.

## Testing expectations

- Matching: exact target, `*`, other app, other model, prefix collisions (`cms.art` must not match
  `cms.article`).
- Rule: unlisted user blocked as today; listed user allowed for immediate publish; listed user still
  blocked for schedule publish and for a scheduled run on a non-approved review.
- Review: forced publish moves the active review to `overridden` with who/when, still active; an
  approved review untouched; a revision with no review is published and no review is created.
- Rule: an `overridden` review lets an unlisted user republish that revision.
- Bulk publish of blocked entries by a listed user publishes and closes each review.
- Settings: validation rules, save requires `editor`, records without the field read as `[]`.
- Admin: presenters for the settings section and dialog; `getEditorRules` with the override;
  CMS and WB renderers.
- Storage: run the affected API tests on DDB, SQL and OpenSearch variants as the packages require.

## Left to the builder

- How a scheduled run is told apart from an immediate publish so it does not get the override
  (a request-scoped flag set by the scheduler execution path, a rule mode, or similar; the existing
  request-scoped `WorkflowBypassService` is a pattern to follow).
- The exact registration API for app renderers in app-workflows.
- GraphQL naming for the new settings field and the "my overrides" query.
- Where `overriddenBy` / `overriddenOn` live on the review record.

## Calls I made (please check)

- One row per user per app (no duplicate user + app rows).
- Target names line up with existing namespaces: `cms` + modelId, `wb` + `page`.
- A query exposing the current user's own rows, with no workflows permission needed.
- Confirmation dialog before force publishing in the editors; count in the bulk confirmation.
- No new notification type when a review is overridden.
- State label "Force published" for `overridden`.
- A row for an app that is not installed is listed with its raw id and can be removed.
