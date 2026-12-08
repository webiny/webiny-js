# Workflows Tester Notes (2026-12-08) Fix Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the 10 issues from the "Webiny - Workflows v2 Testing" notes (tester, 2026-12-02). Source: `~/Downloads/workflows/` (markdown plus 10 CleanShot screenshots). Each task below names its screenshot.

**Branch:** `bruno/fix/workflows/notes-2026-12-08`. One commit per task (Tasks 6, 9 and 10 have sub-commits).

**Revision 2:** updated after two plan reviews (API side, admin side) against the code.

## Decisions (user, 2026-12-08)

- D1. Dashboard: exactly 2 widgets ("For me to review", "My requests") covering all apps. Rows come from workflow state records only; no CMS entry or WB page queries. No "View all" link. Content Reviews list pages stay per app.
- D2. Never show "Headless CMS" to users. Where an app name is needed, use "CMS" (same as the dashboard card and nav). "Website Builder" stays.
- D3. Review title is always the target's title (CMS entry title, WB page title). The Request review modal has no title field. The client does not send a title.
- D4. Step colour: a dropdown. admin-ui `Select` gains an optional per-option `icon`, additive only; nothing changes for options without it.
- D5. "Background task" link in review details shows only to users with the background tasks permission (`HasPermission entity="task"` from `@webiny/background-tasks/admin/presentation/security/HasPermission.js`).
- D6. Workflow review notifications are also stored through `@webiny/notifications`, so they show in the bell. Websocket toasts stay.

## Implementation choices (main session, reversible)

- C1 (Task 9). The per-app read filters stay. They read permissions and folder rules only, never entries or pages, so D1 holds. Without them the pool list leaks: pool routing does not filter by read access (`api-workflows/src/features/routing/RoutingEvaluatorService.ts:384-398,495-507`), and today the per-app `readFilter` is the only guard (`api-headless-cms-workflows/src/features/wrappers/ListCmsEntryReviews/ListCmsEntryReviewsUseCase.ts:60-80`).
- C2 (Task 10). CMS only. The WB page editor already has a primary "New Revision" top-bar button (`app-website-builder/.../TopBar/NewRevisionButton.tsx`, `variant="primary"`), shown for rejected reviews by `PageNewRevisionDecorator.tsx:13-26`.
- C3 (Task 11). Stored notifications go through `@webiny/notifications-integrations`, which already stores approved/rejected (`notifications-integrations/src/api/workflows/`). `api-workflows` gets no dependency on `@webiny/notifications`. `assigned` and `poolReached` use the existing `NotificationType.reviewRequested` and the existing link builder (`getReviewNotificationLink.ts`). No changes to `packages/notifications`. Bell text is the bell's own ("<requester> requested your review on <title>"), not the toast text. WB links not opening from the bell is a known existing gap, not part of this plan.
- C4 (Task 6). No backfill for reviews that already have a typed title: `next` is unreleased.

## Global Constraints

- admin-ui is the source of truth for visuals. No custom colours or visual styles in workflows code; spacing and alignment use existing tokens/classes. Missing components or visual decisions go to the designer via `design-ask`.
- Shared packages (`api-workflows`, `app-workflows`) never mention CMS models or WB pages.
- DI rules: one abstraction/implementation/feature per file, no `Impl`/`Abstraction` suffixes, no inline object types, minimal barrels, no wrapper helpers around use case calls, Result pattern inline, no storage calls in loops (`forEachWithConcurrency` is the accepted exception).
- Tests by file path, one test command at a time. `-es`/`-os` packages use `yarn test:os`.
- Before each commit: `yarn build -p <touched package> 2>&1 | tail -30` for every touched package, then the chain: `git add .`, `yarn > /dev/null 2>&1`, `node scripts/generateTsConfigsInPackages.js`, `yarn adio`, `yarn format:fix`, `yarn lint:fix`, `yarn webiny sync-dependencies`, `git add .`. Rerun the chain from the top if a step changes anything. Conventional Commits with the session's Co-Authored-By trailer. Never push.
- Order: Task 3 before Task 4 (build `@webiny/admin-ui` first so `app-workflows` sees the new type). Task 2 before Task 9.
- UI tasks are verified at the end (Task 13) by deploying to dev and comparing screenshots against the tester's screenshots. The main session looks at every screenshot itself.

---

## Task 1: Workflow editor header alignment (14.02.17)

**Files:** `packages/app-workflows/src/editor/presentation/editor/components/EditorHeader.tsx` (title ~:49-59, actions :103); check `SimpleFormHeader` in `app-admin` for its own `items-*` alignment.

Problems: title is indented relative to the "Applies to …" subtitle; the "Unsaved changes" tag is off the title's centre line; Delete and Save are not vertically centred. Likely cause: the non-editing `EditableTitle` is wrapped in `px-sm-extra` and the subtitle has no matching padding.

- [ ] Fix the title padding (do not re-nest the layout) so title, tag and subtitle share one left edge.
- [ ] Title and tag vertically centred on one row.
- [ ] Actions group vertically centred against the whole title block.
- [ ] Commit: `fix(app-workflows): align workflow editor header`.

## Task 2: "Headless CMS" label (D2) (14.02.17, 14.21.55)

**Files (user-facing strings):**
- `app-headless-cms-workflows/src/features/editorMounting/CmsWorkflowEditorAppAdapter.tsx:21` (`appliesToLabel`)
- `app-headless-cms-workflows/src/Routes/CmsWorkflowEditor.tsx:21` (`appBreadcrumbLabel`)
- `app-headless-cms-workflows/src/features/forcePublish/CmsForcePublishApp.tsx:17` (label)
- `app-workflows/src/review/presentation/widgetAppLabels.ts:5`, `app-workflows/src/review/mounting/components/ReviewDashboardWidgets.tsx` `GROUPS` (:30-33)

**Fixtures/tests:** `app-workflows/src/editor/testing/fakeEditorAppAdapter.ts:18`, `createEditorViewModel.ts:11`, `app-workflows/src/settings/testing/forcePublishFixtures.ts:51`, `CmsWorkflowEditor.test.tsx:154,189,199`, `CmsForcePublishApp` test (:74), `ForcePublishPagePresenter.test.ts:38,61`, `ForcePublishDialogPresenter.test.ts:49,75`, `RemoveForcePublishDialogPresenter.test.ts:34`, `ReviewWidgets.test.tsx:115,145,237`.

- [ ] Replace every user-facing "Headless CMS" with "CMS". Acceptance: `grep -rn "Headless CMS" packages/*workflows*/src` returns comments only.
- [ ] Update fixtures and expectations; run each touched test file.
- [ ] Commit: `fix(workflows): label the CMS app as "CMS"`.

## Task 3: admin-ui `Select` option icon (D4)

**Files:** `packages/admin-ui/src/Select/domains/SelectOptionDto.ts`, `SelectOption.ts` (private fields, `create()`, `createFromString()`, constructor data type), `SelectOptionFormatted.ts`, `SelectOptionMapper.ts`, `primitives/SelectPrimitive.tsx` (`SelectOptions` ~:115-150 maps items to `<SelectItem>`; trigger :73), `primitives/components/SelectItem.tsx`, `primitives/presenters/SelectPresenter.ts`, `Select.stories.tsx`, `Select.mdx`.

Nothing outside `admin-ui/src/Select` imports these option types; `MultiSelect` and `AutoComplete` have their own option types and are not touched.

- [ ] Add optional `icon?: React.ReactElement` through DTO → `SelectOption` (plain class field; the presenter already holds params via `observableRef`, keep the icon out of MobX deep observation) → `SelectOptionFormatted` → mapper.
- [ ] `SelectItem` renders the icon **outside** Radix `ItemText`, before it. Reason: Radix mirrors `ItemText` children into the trigger; an icon inside would show twice with `startIcon`.
- [ ] Trigger: `SelectPresenter` finds the selected option (recursing into nested `options`) and exposes `selectedIcon` on the trigger vm; trigger uses `startIcon ?? selectedIcon` (caller's `startIcon` wins).
- [ ] Option without `icon`: markup identical to today.
- [ ] Tests: extend `SelectPresenter.test.ts` (selected icon found, nested options, no icon → undefined, `startIcon` precedence). New `SelectOptionMapper.test.ts` (keeps `icon`; `separator`, `disabled`, nested `options` unchanged). New `SelectItem` render test (no icon → same markup as before).
- [ ] Story "With option icons".
- [ ] `yarn build -p @webiny/admin-ui` and one consumer (`yarn build -p @webiny/app-file-manager`).
- [ ] Commit: `feat(admin-ui): optional icon on select options`.

## Task 4: Step colour dropdown (14.04.46)

**Files:** `packages/app-workflows/src/editor/presentation/stepForm/renderers/StepColourRenderer.tsx` (value :26-27), `StepColourRenderer.test.tsx` (radio tests :59-148 get rewritten), `src/editor/domain/stepColours.ts`.

- [ ] Replace the `RadioGroup` with admin-ui `Select`, `displayResetAction={false}` (the field is required). Options: the 10 `STEP_COLOURS` with a bare swatch icon (same markup as `admin-ui/src/Tag/TagSwatchBox.tsx:13`, not a `Tag`), `separator: true` on "Ink", then "Custom" with sentinel value `"custom"`.
- [ ] "Custom" state: local `useState` `customChosen`; `isCustom = customChosen || value.startsWith("#")`. Picking "Custom" sets it and shows the existing ColorPicker + Hex input; picking a preset clears it.
- [ ] Stored value format unchanged (preset CSS var or `#RRGGBB`; "" while Custom is chosen but empty); validation unchanged. A stored value that is neither a preset nor `#…` shows no selection (keep the behaviour tested at `StepColourRenderer.test.tsx:126`).
- [ ] Tests: preset select, custom reveal, custom from stored hex, back to preset, unknown value.
- [ ] Commit: `fix(app-workflows): step colour as a dropdown`.

## Task 5: Review bar bottom padding with live preview (14.10.24)

**Files:** `packages/app-headless-cms-workflows/src/Components/ContentEntryForm/CmsEntryReviewBar.tsx:29-39`; context `packages/app-headless-cms/src/presentation/contentEntries/preview/PreviewDecorator.tsx`, decorator order in `HeadlessCMS.tsx:81`.

`CmsEntryReviewBar` decorates outside `PreviewDecorator`, so the bar renders above the whole `SplitView`. The bar wrapper has `pt-xl` and no bottom padding; `<Original className="pt-md">` gives the gap without preview, and `PreviewDecorator`'s `!pt-0` removes it with preview.

- [ ] Bar wrapper gets its own bottom padding; drop `className="pt-md"` on `Original` so the no-preview layout has no double gap.
- [ ] Check `SplitView` (`h-full`) under the bar does not overflow or double-scroll.
- [ ] Task 13 screenshots both layouts. If the centred card above a full-width split still looks wrong, send it to the designer via `design-ask`; do not restyle.
- [ ] Commit: `fix(app-headless-cms-workflows): review bar bottom padding with live preview`.

## Task 6: Review title from content, request modal layout (D3) (14.12.04)

The engine already takes the title from the target: `RequestReviewUseCase.ts:92-93` passes `title: target.title` and `requestedTitle: input.title`; `Review.ts:278` uses `requestedTitle || params.title`. So the change is removing `requestedTitle`, not adding a title lookup.

### 6a. API: drop the requested title

**Files:** `api-workflows/src/features/review/RequestReview/abstractions.ts:20-24`, `RequestReviewUseCase.ts:92-93`, `api-workflows/src/domain/review/Review.ts` (:37 `REVIEW_TITLE_MIN_LENGTH`, :50-51 and :220-227 `requestedTitle`, :278); CMS `api-headless-cms-workflows/.../RequestCmsEntryReview/abstractions.ts:19-22`, `RequestCmsEntryReviewUseCase.ts:73`, `CmsWorkflowsSchemaFactory.ts:53,222,516`; WB `api-website-builder-workflows/.../RequestWebsiteBuilderPageReview/abstractions.ts:19-22`, `...UseCase.ts:87`, `WebsiteBuilderWorkflowsSchemaFactory.ts:49,175,427`; WB target `toWbPageReviewTarget.ts:9`.

- [ ] Remove `title` from every request-review input (engine, CMS, WB, GraphQL inputs). Remove `requestedTitle` and `REVIEW_TITLE_MIN_LENGTH`; keep `REJECT_COMMENT_MIN_LENGTH`.
- [ ] Blank-title fallback in `Review.request` once for both apps: `params.title.trim() || params.targetId`.
- [ ] Tests: update `__tests__/domain/Review.minimumLengths.test.ts` and `__tests__/review/RequestTitleAndRejectComment.test.ts` (keep reject-comment cases); add domain tests (title from target, 1-character title OK, blank → target id); update `api-website-builder-workflows/__tests__/wrappers/workflowWrappers.test.ts` and CMS wrapper tests.
- [ ] Commit: `fix(api-workflows): review title always comes from the content`.

### 6b. Admin: remove the title field

**Files:** `app-workflows/src/review/presentation/requestReview/components/RequestReviewDialog.tsx` (:114), `RequestReviewPresenter.ts` (:117, :139, :193, :220 retry uses `this.title`, :267 validation branch calls `applyTitleError`, :318), `requestReview/abstractions.ts` (:21, :36, :43-44, :54), `app-workflows/src/review/domain/constants.ts:1`, `app-workflows/src/review/appGateway/IReviewAppGateway.ts:37`; gateways `CmsReviewGateway.ts:159`, `WbReviewGateway.ts:161`; mutation documents `app-headless-cms-workflows/.../graphql/requestCmsEntryReview.ts:8,15`, `app-website-builder-workflows/.../graphql/requestWebsiteBuilderPageReview.ts:7,13`.

- [ ] Remove the Title field, `setTitle`, title validation, `SHORT_TITLE`, `serverTitleError`, `REVIEW_TITLE_MIN_LENGTH` and the `title` gateway param. The `validation` error branch shows a generic dialog error instead.
- [ ] Update presenter, dialog, `CmsReviewGateway.test.ts` and `WbReviewGateway.test.ts`.
- [ ] Commit: `fix(workflows): remove the review title field`.

### 6c. Admin: step rows layout

**Files:** `RequestReviewDialog.tsx` (step row ~:176-185, `PICK_BLOCK = "ml-lg"` :30).

Cause: the badge column is a fixed `w-xl shrink-0` box the `Tag` overflows, and `PICK_BLOCK` indents less than badge + gap.

- [ ] Restructure the step row so the radio block sits inside the text column (aligns with step name by construction); badge column sized to content so the gap to the name is visible.
- [ ] Commit: `fix(app-workflows): request review step row layout`.

## Task 7: "Review requested" toast opens "Requested by me" (14.19.47)

**Files:** `app-workflows/src/review/editor/components/EditorReviewBar.tsx:41`, `app-workflows/src/review/presentation/targetReview/components/ReviewBar.tsx` (~:172-190), `RequestReviewDialog` props. `getLink(route, params)` supports query params (used at `ReviewDashboardWidgets.tsx:103`); `parseReviewListScope` accepts `myRequests`.

- [ ] `EditorReviewBar` computes `requestReviewsUrl = getLink(reviewsRoute, { scope: "myRequests" })`; `ReviewBar` gets an optional `requestReviewsUrl` prop passed only to `RequestReviewDialog`. Action dialogs keep `reviewsUrl`.
- [ ] Update `EditorReviewBar` and `RequestReviewDialog` tests.
- [ ] Commit: `fix(app-workflows): review requested toast opens my requests`.

## Task 8: Background task link permission (D5) (14.16.48)

**Files:** `app-workflows/src/review/presentation/reviewDetails/components/ReviewStepAttempts.tsx:41`, `app-workflows/package.json`. Existing gate: `showTaskLink` from `canViewStepRun` (`ReviewDetailsPresenter.ts:96`, `getAttempts.ts:90`); keep it, the permission is an extra condition.

- [ ] Wrap the "Background task" button in `<HasPermission entity="task">` from `@webiny/background-tasks/admin/presentation/security/HasPermission.js` (exported via `"./admin/*"`). Add the dependency; `background-tasks` does not depend on `app-workflows`, so no cycle.
- [ ] `HasPermission` resolves `TaskPermissions`, registered only when `<BackgroundTasks/>` is mounted. It always is in `app-serverless-cms/src/Admin.tsx`. Tests register `TaskPermissionsFeature` in the test container.
- [ ] Without the permission the row shows status and times only, no leftover space.
- [ ] Tests: with and without the `task` permission.
- [ ] Commit: `fix(app-workflows): background task link only for task permission`.

## Task 9: Two shared dashboard widgets (D1, C1) (14.21.55)

### 9a. API

**Files:** engine `api-workflows/src/features/review/ListReviews/ListReviewsUseCase.ts:23-75` (accepts mixed models :46-55), `createReviewListWhere.ts:27-47`, `api-workflows/src/graphql/WorkflowsSchemaFactory.ts` (`WorkflowsQuery` :663-665, review type :386-391), `domain/review/types.ts:95-125`; per-app filters `CmsEntryReviewReadFilter`, `WbPageReviewReadFilter`; reference wrapper `ListCmsEntryReviewsUseCase.ts:23-80`.

- [ ] New multiple-registered abstraction in `api-workflows`, e.g. `ReviewListReadFilterProvider`; CMS and WB register their existing read filters as implementations.
- [ ] New shared wrapper use case (D132 pattern: viewer from `CurrentReviewViewer`, flags via `getReviewViewerFlags`) for scopes `assignedToMe`, `pool`, `myRequests`. It merges the providers' filters (concatenate `models`, `ownOnlyModels`, `deniedFolderIds`; same viewer `authorId`) and makes one `ListReviewsUseCase` call.
- [ ] New query on `WorkflowsQuery`. Expose `targetContext.contentTypeName` on the review GraphQL type (null on older reviews).
- [ ] Tests: mixed CMS/WB records per scope; pool rows the viewer cannot read are excluded; one storage list call.
- [ ] Commit: `feat(api-workflows): list reviews across apps`.

### 9b. Admin

**Files:** `app-workflows/src/review/mounting/components/ReviewDashboardWidgets.tsx` (widget names ~:109, :132), `src/review/presentation/reviewWidget/ReviewWidgetPresenter.ts` (:99 `ReviewActivity.subscribe(namespaces)`, :104-105 routes by app, :279-297), `widgetAppLabels.ts`, gateway `ReviewGateway.ts:116-118` (`forNamespace`), `resolveRowBinding.ts:19-45` (`IReviewRowProvider.getBinding`), mounts `CmsContentReviewsMount.tsx:45-51`, `WbContentReviews.tsx:41-46`.

- [ ] Data layer: non-routed gateway method, repository method and use case for the new query.
- [ ] Registry (DI, multiple) where each app registers its row provider and namespaces; it handles CMS namespaces loading asynchronously (`ready`). The widgets subscribe `ReviewActivity` to the merged namespaces.
- [ ] `app-workflows` registers the 2 widgets once; per-app mounts stop registering widgets. No "View all".
- [ ] Row subtitle `<step> · <content type> (<app label>)`: content type from `contentTypeName`, else the binding label; app label from the namespace prefix via `widgetAppLabels.ts`. Row click uses `getBinding`.
- [ ] Tests: widget presenter (mixed rows, labels, empty states, activity subscription over merged namespaces, late CMS namespaces).
- [ ] Note for Task 13: widget names change, so saved dashboards on dev may drop the old widgets.
- [ ] Commit: `feat(app-workflows): shared dashboard review widgets`.

## Task 10: Rejected CMS entry: "New revision" as primary action (C2) (14.17.52)

**Files:** `app-headless-cms-workflows/src/Components/ContentEntryForm/CmsEntryReviewNewRevision.tsx:23-71` (logic inline in `CreateNewRevisionMenuItem`: `RevisionsListFeature.presenter.createRevision`, toast, `setRouteParams`, gates `canEdit(entry, "cms.contentEntry")` and `IsModelPublishable`), `CmsEntryReviewBar.tsx`; shared `app-workflows/src/review/editor/components/EditorReviewBar.tsx`, `targetReview/components/ReviewBar.tsx` (`data-role="review-bar-actions"`, `ReviewActionList`), `TargetReviewPresenter` vm (`reviewKind`).

### 10a. Extract the hook

- [ ] Extract `useCreateNewRevision` (one file) from `CreateNewRevisionMenuItem`, including both gates (find a hook equivalent of `IsModelPublishable`, or use `isReviewableModel`). The menu item uses the hook; behaviour unchanged. Existing `CmsEntryReviewNewRevision.test.tsx` passes.
- [ ] Commit: `refactor(app-headless-cms-workflows): extract create new revision hook`.

### 10b. Bar action

- [ ] `EditorReviewBar`/`ReviewBar` accept an optional primary action (label + onClick), shown in `review-bar-actions` only when `vm.reviewKind === "rejected"`. Shared code stays app-agnostic.
- [ ] `CmsEntryReviewBar` passes "New revision" from the hook when the gates allow it. The top-bar menu item stays.
- [ ] Tests: `ReviewBar` (shown only when rejected and provided), `CmsEntryReviewBar.test.tsx`; `PageReviewBar.test.tsx` and `pageReviewMatrix.test.tsx` still pass unchanged.
- [ ] Commit: `fix(workflows): new revision as primary action on rejected entries`.

## Task 11: Review notifications in the bell (D6, C3) (14.21.13)

Root cause: `assigned` and `poolReached` are websocket-only. A step reached from a background task (AI step) while the recipient has no live connection (or one older than 3 hours, `api-websockets/src/features/ListConnections/ListConnectionsUseCase.ts:45-46`) is lost. `notifications-integrations` stores only approved/rejected.

**Files:** `api-workflows/src/features/notifications/ReviewNotifierService/ReviewNotifierService.ts:27-79` (deduplicated deliveries :31-42), `api-workflows/src/features/notifications/handlers/`; `notifications-integrations/src/api/workflows/` (`feature.ts`, `WorkflowApprovedNotificationHandler.ts`, `getReviewNotificationLink.ts`, `toNotificationActor.ts`); `notifications/src/api/features/CreateNotification/abstractions.ts:13-26` (single-item only).

- [ ] New multiple-registered sink abstraction in `api-workflows` (e.g. `ReviewNotificationSink`). `ReviewNotifierService.notify` calls every registered sink with the already-deduplicated deliveries (recipient ids, event kind, review). No sinks registered → nothing changes.
- [ ] `notifications-integrations` implements the sink: for `assigned` and `poolReached` it creates `NotificationType.reviewRequested` notifications, actor = requester, link from `getReviewNotificationLink`, one `CreateNotificationUseCase` call per recipient via `forEachWithConcurrency` (no batch API exists). Other kinds are ignored, so approved/rejected keep their existing handlers and are not stored twice.
- [ ] A sink failure is logged and never fails the review action.
- [ ] Tests: notifier calls sinks with deduplicated recipients; sink stores one notification per recipient for `assigned` and `poolReached`, ignores other kinds; failure is logged.
- [ ] Note: the bell refreshes on window focus or when opened, not on push.
- [ ] Commit: `feat(workflows): store review requested notifications`.

## Task 12: Content Reviews list page spacing (14.32.55)

**Files:** `app-workflows/src/review/.../ReviewListView.tsx` (~:133, :158 `title === null` branch, ~:190-215 hand-rolled header: heading `px-lg`, toolbar `px-md`, filters `px-lg`, notices `px-lg`, table edge to edge); reference `app-headless-cms/.../ContentEntriesListLayout.tsx:3,42` (`ListView`, `ListView.Header` from `@webiny/app-admin`). `ReviewListView` is shared by the CMS, WB and overlay (`ReviewContentReviewsOverlay.tsx`) mounts.

- [ ] Replace the hand-rolled header with `ListView.Header` (or `ListView` without sidebar) and align filters row, notices and table to its paddings.
- [ ] The overlay (`title === null`) still renders correctly.
- [ ] Update `ReviewListView` tests.
- [ ] Commit: `fix(app-workflows): content reviews list spacing`.

## Task 13: Verify on dev

- [ ] `yarn build` for every touched package, targeted deploy to dev (API + admin).
- [ ] Browser checks with agent-browser (profile `webiny-dev-admin`), one screenshot per tester screenshot, each inside the admin layout. Task 5 in both preview and no-preview layouts. The main session looks at every screenshot.
- [ ] Dashboard: the 2 shared widgets show CMS and WB rows; old per-app widgets gone.
- [ ] Item 8: two users; complete an AI step while the reviewer is logged out; the reviewer sees the notification in the bell after logging in.
