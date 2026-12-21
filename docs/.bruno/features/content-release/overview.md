# Content Releases — overview

This is the entry point for anyone (human or agent) working on the Content Releases module. It describes what the feature is, how it works end to end, and where it touches the existing system. The individual agreed decisions, with their numbers (D1–D54), live in [decisions.md](./decisions.md). When this overview and the decisions disagree, the decisions win.

## Status

- Functional design is agreed, except partial-failure handling (D22).
- The UI is drawn by the designer. Nothing gets built until the designer's work exists.
- Implementation plans and specs will be added to this folder.
- Branch: `bruno/feat/content-release-module`.

## What a content release is

A content release is a named batch of content changes that go live together. It can publish some content and unpublish other content in a single run, either now or at a scheduled time. A typical example: a campaign launch publishes 30 pages and 50 CMS entries at 10:00 on Friday, and at the same time takes down the previous campaign's pages and redirects.

Supported targets in v1:

- Headless CMS entries (any model)
- Website Builder pages
- Website Builder redirects

The release is an orchestration layer. It does not have its own publishing logic; it calls the existing publish and unpublish use cases for each target, so all existing guards (workflows, permissions, scheduler cleanup) still apply.

## Roles

There are two roles, and they are deliberately separated.

**Content user.** Someone with publish rights on a target (an entry, page or redirect). The content user decides *what* is ready to go out by marking a specific revision as eligible for release. The content user is the one who authorizes the publish.

**Release manager.** Someone with the content release management permission. The release manager decides *when and together with what* eligible content goes out. A release manager does not need any access to the content itself. Content release permissions are completely separate from CMS model, entry and page permissions.

## End-to-end flow

1. A content user finishes a revision. If a workflow is bound to the model or page, the revision is reviewed and approved first.
2. The content user clicks "mark eligible for release" in the editor, or in the row menu of the list. A confirmation dialog appears. Marking is allowed only when the revision passes validation and, where a workflow is bound, is approved.
3. A link record is created. It points to the target and revision, and stores the content user as the publishing user. The record appears in the eligible list.
4. The release manager creates a release and moves eligible records into it. The action for each item is derived automatically: a live revision becomes "unpublish", while a draft or unpublished revision becomes "publish".
5. The readiness check runs automatically on every change. The release can be run now or scheduled only when the check passes.
6. Run now: a confirmation dialog shows counts and warnings, then the run executes.
7. Scheduled: an early check runs N minutes before the run time (default 30) and notifies recipients if it fails. A final check runs at the run time. If the final check fails, nothing goes out and the release returns to Draft.
8. After the run, the release is locked as a historical record. For a limited window (default 6 hours) it can be undone as a whole.

## Functionality by area

### Marking content eligible (content side)

- Entry points: a button in the CMS entry editor, the WB page editor and the WB redirect editor, plus the same single action in the row menu of the corresponding lists. No bulk marking in v1, because workflow review is per item.
- Requires publish rights on the target, a passing validation, and approval where a workflow is bound.
- Marking another revision of an entry that already has a link record replaces the revision on that record. The record keeps its place in the list or release. If it is in a release, the release check resets, a Scheduled release returns to Draft, and recipients are notified.
- Editing an eligible draft revision in place removes its eligibility (the same effect as a withdrawal). The user must mark it again, and re-approval is needed where a workflow is bound.
- The content user can withdraw eligibility at any time before the release runs. This has the same effects as above.
- Editors show a small release-status indicator: "eligible for release", "in release X, scheduled for <time>", or "in release X, draft".
- Content can still be published directly, outside any release, as usual.

### Eligible list

- An internal list of link records that are not yet in a release.
- Each row shows who marked it and when. Rows have an "open content" action that navigates to the target. The target app handles access from there; the release module does not know or check whether the user can open the content.
- No automatic expiry. Stale records are removed by hand.
- A record is in at most one release at a time. Adding it to a release takes it off the list; removing it from the release puts it back.

### Building a release (release manager side)

- A release has a name, an optional schedule, an early-check lead time (default 30 minutes), and notification recipients (default: the current user). All of these are set per release.
- One entry appears at most once per release.
- A release can mix publish and unpublish items.
- No item limit.
- Overlap between releases is ignored. The same entry can sit in several open releases, and nothing warns about it.
- If a pinned revision or a whole entry is deleted, the item stays in the release marked "missing", and the check fails until it is fixed.
- Only Draft releases can be deleted. Their link records return to the eligible list.
- Cloning a release copies its settings and link records into a new Draft. Each item keeps its original publishing user.

### Readiness check

Hard failures (block run and schedule):

- the pinned revision or entry no longer exists;
- the revision fails validation;
- the revision is not approved, where a workflow is bound to that item's model or page.

Warnings (shown, not blocking):

- the pinned revision is older than the live revision, so publishing it rolls the entry back;
- the pinned revision is already live, so the item will be skipped;
- the entry of an unpublish item is already offline, so the item will be skipped.

Deliberately not checked:

- references between content, in any direction (does not scale);
- per-item publish rights of the release manager (authorization comes from the publishing user instead);
- overlap with other releases.

When the check runs:

- automatically after every change to the release;
- on demand via a "Check release" action;
- always right before run and schedule;
- at the early check (T−N) and the final check (T) of a scheduled release.

The result is stored with a timestamp: passed, failed (with per-item reasons), or not checked. It resets automatically when something outside the release changes a pinned item: an edit, a workflow review change, or a revision delete. The system listens to entry, page and workflow events to do this.

### Scheduling

- A release can be scheduled only after the check passes.
- It uses the existing `api-scheduler`, with a new release type next to the CMS entry and WB page types.
- Early check at T−N. On failure, recipients are notified so the release can be fixed before T.
- Final check at T. On failure, nothing goes out, there is no automatic retry, the release returns to Draft with the failure report, and recipients are notified.
- Editing a scheduled release, cancelling its schedule, or any change that pulls an item out of it returns the release to Draft.

### Running a release

- Before "Run now" or "Schedule", a confirmation dialog shows counts (publish and unpublish, per type), warnings, and the run time if scheduled.
- Fixed execution order: CMS entries, then WB pages, then WB redirects. Within each type, publishes run before unpublishes.
- Each item is executed as its publishing user, through the normal publish or unpublish use cases. If that user has lost publish rights, the item fails.
- Publishing a revision of an already-published entry replaces the live revision directly. No separate unpublish step is needed.
- An unpublish item points to the entry, not a revision. Whatever revision is live at run time goes offline.
- The action is fixed when the item is added. If the target is already in the target state at run time, the item is skipped and counted as done.
- There are no transactions across items, so a release run cannot be atomic. Partial-failure handling is open (D22). The current leaning is to continue with the remaining items, record a per-item result, and offer "retry failed". This will be finalized with the designer and other devs.

### Lifecycle

Statuses:

- **Draft**: editable.
- **Scheduled**: has a run time; any edit sends it back to Draft.
- **Running**: in progress, locked.
- **Released**: ran, locked; undo is available within the window.
- **Reverted**: undone, locked; clone it to try again.

The readiness result is a separate flag, not a status. A status for partial failure depends on D22.

### Undo and history

- A release that has run can be undone as a whole within a limited window after the run. The default is 6 hours. The window is configurable in code only; there is no UI for it in v1.
- At run time, each link record stores the previously live revision and the item's result. Undo reads the link records and restores the previous state:
  - a published item goes back to its previously live revision, or offline if nothing was live before;
  - an unpublished item gets its previously live revision published again.
- Undo restores even items that changed after the run. Before running, it lists those items in a warning and asks for confirmation.
- After undo, the release is Reverted and locked.
- Released and Reverted releases cannot be deleted. They are the audit history.

### Notifications

- Delivered in-app (`@webiny/notifications`, with new release notification types) and by email (reusing the workflows mail transport).
- Sent for:
  - early check failed;
  - final check failed (nothing went out);
  - release finished with failed items;
  - eligibility withdrawn from a release;
  - a revision replaced in a release.
- Not sent for success or for revert.
- Recipients are set per release. The default is the user who creates it.

### Permissions and licensing

- Release permission levels: none, read only, management. Management covers create, edit, run, schedule, undo, clone and delete.
- There is no "own releases only" level. Everyone with access sees all releases, so people know what is already scheduled.
- Marking content eligible is governed by the target's own publish permission, not by release permissions.
- Content Releases is a licensed feature, like workflows. Without the license, the editor buttons, list actions and admin section are hidden, and the API rejects release operations.

## Data model

There are two records only, both private CMS models. The goal is to keep the model as small as possible.

1. **Content release**: name, status, schedule, early-check lead time, recipients, readiness result (status, timestamp, per-item issues), and run summary (time, counts).
2. **Release link**: source target (type, entry/page/redirect id, revision), action (publish or unpublish), publishing user, status (eligible, in release, ran), release id, and the per-item run result (previously live revision, result, error).

The link records are kept after the run. There is no JSON snapshot on the release; history and undo read the link records.

## Out of scope for v1

- Release preview.
- Calendar view (releases get a plain list, like other items).
- Pin-to-latest revision.
- Delivery API changes.
- Bulk "mark eligible".
- Reference checks and an "add referenced content" prompt.
- Overlap warnings between releases.
- UI configuration of the undo window.

## Open questions

- Partial-failure handling and its status (D22).
- Package layout, and whether target types sit behind an adapter abstraction (a `ReleaseItemAdapter` with check, publish and unpublish per target type). This was raised early and parked; it is an implementation question and needs user approval under the `webiny-api-architect` rule for new abstractions.
- Whether `Cms/Entry/*` events fire for WB page entries, which matters for readiness reset.

## Technical anchors (research, not decisions)

These were found in the codebase during early research. Verify them before relying on them. All paths are under `packages/`.

- **Scheduler**: `api-scheduler`, with per-namespace adapters via `NamespaceHandler` (`api-scheduler/src/features/NamespaceHandler/abstractions.ts`) and `ScheduledActionHandler` (`api-scheduler/src/shared/abstractions.ts`). The job id is a hash of namespace, action type and target id. `ScheduledActionType` is a closed `publish | unpublish` union (also a GraphQL enum). It runs on EventBridge one-time schedules (AWS) or setTimeout (standalone), with a minimum lead time of 65 s. There is no retry. Jobs run as the scheduling user.
- **Publishing**: `PublishEntryUseCase` and `UnpublishEntryUseCase` in `api-headless-cms/src/features/contentEntry/`. WB pages are CMS entries: `Wb/PublishPageUseCase` goes through `PublishPageRepository` to the CMS `PublishEntryUseCase`, plus `WbPermissions`. There are no multi-item transactions (DynamoDB batch writes are not transactional).
- **Validation and lookups**: `ValidateEntryUseCase` / `validateModelEntryData` for dry-run validation. `GetLatestEntriesByIds` and `GetPublishedEntriesByIds` for batch state lookups.
- **Workflows**: per-revision `Review` records. `ApprovedReviewPublishRule` blocks publish unless the review is approved. `ListReviewsByTargets` provides batch lookup. Events: `Workflows/Review/*`.
- **Events for readiness reset**: `Cms/Entry/After{Update,Publish,Unpublish,Delete}`, `RevisionAfterDelete`, WB `page.after*`.
- **Notifications**: `@webiny/notifications` is in-app only, and `NotificationType` is a fixed enum that needs extending. Bridges live in `notifications-integrations/src/api/<feature>/`. The workflows `MailNotificationTransport` is the existing email path.
- **Background runs**: `TaskDefinition` / `TaskHandler` (`api-core/src/features/task/TaskDefinition/`). Best template: `api-headless-cms-bulk-actions/src/features/EntriesBulkAction/createBulkActionTasks.ts` (fan-out, `isCloseToTimeout()` → continue, per-id result).
- **Conventions**: `createFeature`, `createAbstraction`, private models via `ModelFactory`, GraphQL via `CoreGraphQLSchemaFactory`. API wiring is in `api-composition-core/src/registerApiRequestStack.ts`; admin wiring is in `app-serverless-cms/src/Admin.tsx`. Permission UI example: `app-workflows/src/presentation/permissions/`.
- **UI hooks**:
  - CMS editor: `Actions.MenuItemAction`.
  - CMS list: `ContentEntryListConfig.Browser.Entry.Action`.
  - WB editor: `PageEditorConfig.Ui.TopBar.DropdownAction`.
  - WB list: `PageListConfig.Browser.Page.Action`.
  - WB redirect editor and list hooks: not yet researched.
- Use the Webiny MCP server (`get_started`, `get_webiny_skill`) for architecture patterns: `webiny-api-architect`, `webiny-full-stack-architect`, `webiny-admin-architect`, `webiny-use-case-pattern`, `webiny-event-handler-pattern`, `webiny-api-permissions`.

## How we work on this feature

- Discuss one question at a time: present options with a recommendation, wait for agreement, record the decision in `decisions.md`.
- Functionality first; the designer draws the UI and may raise questions.
- Keep the data model and the checks as simple as possible. Prefer leaving responsibility with users over checks that need scanning across all content.
