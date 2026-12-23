# Content Releases — overview

Entry point for anyone (human or agent) working on the Content Releases module.

- [spec.md](./spec.md): what the feature does. Merges the functional decisions with the design. Start here.
- [decisions.md](./decisions.md): the log of numbered decisions behind the spec. Later decisions override earlier ones.
- [designer-brief.md](./designer-brief.md): the brief the design was based on. Historical.

## Status

- The merged spec is approved (2026-12-23). The design changes and questions at its end are with the designer.
- [plan.md](./plan.md), the master implementation plan, is waiting for approval. No code is written before it is approved.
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

## Open technical questions

- Restoring a revision without validation and approval (D87) has no code path today: `PublishEntryUseCase` always validates, and `ApprovedReviewPublishRule` has no bypass that applies here. It needs changes in the CMS, Website Builder and workflows packages.
- Package layout, and whether target types sit behind an adapter abstraction (`ReleaseItemAdapter`). New abstractions need user approval under the `webiny-api-architect` rule.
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
