# Content Releases — overview

Entry point for anyone (human or agent) working on the Content Releases module.

- [spec.md](./spec.md): what the feature does. Merges the functional decisions with the design. Start here.
- [decisions.md](./decisions.md): the log of numbered decisions behind the spec. Later decisions override earlier ones.
- [designer-brief.md](./designer-brief.md): the brief the design was based on. Historical.

## Where we are (2026-12-29)

Docs and ideas only. **No product code has been written, and none is to be written yet.** The owner says when building starts; approving a document or a decision does not start it.

| Document | State |
| --- | --- |
| [spec.md](./spec.md), [plan.md](./plan.md) | Approved by the owner; later additions have passed review |
| [plans/contracts.md](./plans/contracts.md), phases 1 to 9 | Written and reviewed. The reports for phases 4 to 9 and the final check are in [plans/reviews/](./plans/reviews/); the reviews of phases 1 to 3 were applied directly and not saved |
| Phase 10 | Written and reviewed |

### Next steps

1. The owner decides that building starts and approves the plan of phase 1; only then its code is written. Every later phase plan is approved the same way.
2. The owner answers the points below, each before the phase that needs it.

### Waiting for the owner

- **The start of building, and approval of the phase 1 plan**, [plans/phase-1-foundation.md](./plans/phase-1-foundation.md).
- **Approval of abstractions:** `ReleaseStep` and its public export `webiny/api/content-releases`, before phase 3; `RestorePublishRun` in `workflows` and the handlers of `ReleaseFinalCheckFailedEvent` and `ReleaseRunFailedEvent`, before phase 4; the handler of `ReleaseEarlyCheckFailedEvent`, before phase 5.
- **Approval of a fifth admin extension point**, before phase 8: a slot on the left of the redirect dialog's footer (`EditRedirectDialogFooterStart`), because the designer put the action there.
- **Approval of a sixth admin extension point**, before phase 8: `RedirectListConfig.Browser.Redirect.Action` becomes decoratable, as the row actions of entries and pages already are, so that "Edit" and "Delete" of a redirect can be disabled while its release runs, or a retry or undo changes it.
- **Approval of four admin extension points**, before phase 8, confirmed as needed by the review: `Editor.setReadOnly`, `EditRedirectDialogContent`, `canSave` on the redirect dialog, `useScheduleDialogNotice`.
- **Performance limits** proposed in phase 10: a release with 1,000 items runs within 15 minutes and is checked within 2.
- **License server:** it must send the new flag, first for the CI project.
- **AWS test projects**, before tasks 5 and 6 of phase 10: somebody deploys three licensed projects (DynamoDB, DynamoDB with OpenSearch, Postgres).
- **Texts that are not on the canvas** ("Provisional texts" in phases 7, 8 and 9), confirmed before the user guide is written (phase 10, task 7).

### Waiting for the designer

- Nothing. The design is finished (2026-12-29).

### Still to do in the documents

- Nothing open. All documents were reviewed in full on 2026-12-29 by four reviewers. The fixes were checked twice more, and all findings are applied.

### Rules for whoever continues

- Every document is reviewed by a subagent that did not write it.
- Questions to the owner: one at a time, with options and a recommendation. Record the answers in `decisions.md`.
- Branch: `bruno/feat/content-release-module`.

## What a content release is

A content release is a named batch of content changes that go live together. It can publish some content and unpublish other content in a single run, either now or at a scheduled time. A typical example: a campaign launch publishes 30 pages and 50 CMS entries at 10:00 on Friday, and at the same time takes down the previous campaign's pages and redirects.

Supported targets in v1:

- Headless CMS entries (any model)
- Website Builder pages
- Website Builder redirects

The release is an orchestration layer. It does not have its own publishing logic; it calls the existing publish and unpublish use cases for each target, so workflow approval and validation still apply to what a run publishes. The user's rights are checked only when content is marked, not again during the run (D86), and undo skips approval and validation (D87).

## Roles

There are two roles, and they are deliberately separated.

**Content user.** Someone with publish rights on a target (an entry, page or redirect). The content user decides *what* is ready to go out by marking a specific revision as eligible for release. The content user is the one who authorizes the publish.

**Release manager.** Someone with the content release management permission. The release manager decides *when and together with what* eligible content goes out. A release manager does not need any access to the content itself. Content release permissions are completely separate from CMS model, entry and page permissions.

## Open technical questions

- Answered: `Cms/Entry/*` events do not fire for WB pages and redirects; they have their own events.

## Technical anchors (research, not decisions)

These were found in the codebase during early research. Verify them before relying on them. All paths are under `packages/`.

- **Scheduler**: `api-scheduler`, with per-namespace adapters via `NamespaceHandler` (`api-scheduler/src/features/NamespaceHandler/abstractions.ts`) and `ScheduledActionHandler` (`api-scheduler/src/shared/abstractions.ts`). The job id is a hash of namespace, action type and target id. `ScheduledActionType` is a closed `publish | unpublish` union (also a GraphQL enum). It runs on EventBridge one-time schedules (AWS) or setTimeout (standalone), with a minimum lead time of 65 s. There is no retry. Jobs run as the scheduling user.
- **Publishing**: `PublishEntryUseCase` and `UnpublishEntryUseCase` in `api-headless-cms/src/features/contentEntry/`. WB pages are CMS entries: `Wb/PublishPageUseCase` goes through `PublishPageRepository` to the CMS `PublishEntryUseCase`, plus `WbPermissions`. There are no multi-item transactions (DynamoDB batch writes are not transactional).
- **Validation and lookups**: `ValidateEntryUseCase` / `validateModelEntryData` for dry-run validation. `GetLatestEntriesByIds` and `GetPublishedEntriesByIds` for batch state lookups.
- **Workflows**: per-revision `Review` records. `ApprovedReviewPublishRule` blocks publish unless the review is approved. `ListReviewsByTargets` provides batch lookup. Events: `Workflows/Review/*`.
- **Events for readiness reset**: `Cms/Entry/After{Update,Publish,Unpublish,Delete}`, `RevisionAfterDelete`, WB `page.after*`.
- **Notifications**: `@webiny/notifications` is in-app only, and `NotificationType` is a fixed enum that needs extending. Bridges live in `notifications-integrations/src/api/<feature>/`. The workflows `MailNotificationTransport` is the existing email path.
- **Background runs**: `TaskDefinition` / `TaskHandler` (`api-core/src/features/task/TaskDefinition/`). Best template: `api-headless-cms-bulk-actions/src/features/EntriesBulkAction/createBulkActionTasks.ts` (fan-out, `isCloseToTimeout()` → continue, per-id result).
- **Conventions**: `createFeature`, `createAbstraction`, private models via `ModelFactory`, GraphQL via `CoreGraphQLSchemaFactory`. API wiring is in `api-composition-core/src/registerApiRequestStack.ts`; admin wiring is in `app-serverless-cms/src/Admin.tsx`. Permission UI example: `workflows/src/admin/presentation/permissions/`.
- **UI hooks**:
  - CMS editor: `Actions.MenuItemAction`.
  - CMS list: `ContentEntryListConfig.Browser.Entry.Action`.
  - WB editor: `PageEditorConfig.Ui.TopBar.DropdownAction`.
  - WB list: `PageListConfig.Browser.Page.Action`.
  - WB redirect list and dialog: see phase 8 and contracts.md, "Admin extension points".
- Use the Webiny MCP server (`get_started`, `get_webiny_skill`) for architecture patterns: `webiny-api-architect`, `webiny-full-stack-architect`, `webiny-admin-architect`, `webiny-use-case-pattern`, `webiny-event-handler-pattern`, `webiny-api-permissions`.

## How we work on this feature

- Discuss one question at a time: present options with a recommendation, wait for agreement, record the decision in `decisions.md`.
- Functionality first; the designer draws the UI and may raise questions.
- Keep the data model and the checks as simple as possible. Prefer leaving responsibility with users over checks that need scanning across all content.
