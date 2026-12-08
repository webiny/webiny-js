# Workflows Tester Notes (2026-12-08) Fix Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the 10 issues from the "Webiny - Workflows v2 Testing" notes (tester, 2026-12-02). Source: `~/Downloads/workflows/` (markdown plus 10 CleanShot screenshots). Each task below names its screenshot.

**Branch:** `bruno/fix/workflows/notes-2026-12-08`. One commit per task.

## Decisions (user, 2026-12-08)

- D1. Dashboard: exactly 2 widgets ("For me to review", "My requests") covering all apps. Rows come from workflow state records only; no CMS entry or WB page queries. No "View all" link. Content Reviews list pages stay per app.
- D2. Never show "Headless CMS" to users. Where an app name is needed, use "CMS" (same as the dashboard card and nav). "Website Builder" stays.
- D3. Review title is always the target's title (CMS entry title, WB page title). The Request review modal has no title field. The API sets the title itself; the client does not send one.
- D4. Step colour: a dropdown. admin-ui `Select` gains an optional per-option `icon`, additive only; nothing changes for options without it.
- D5. "Background task" link in review details shows only to users with the background tasks permission (`HasPermission entity="task"` from `@webiny/background-tasks/admin/presentation/security/HasPermission.js`).
- D6. Workflow review notifications are also stored through `@webiny/notifications`, so they show in the bell. Websocket toasts stay.

## Global Constraints

- admin-ui is the source of truth for visuals. No custom colours or visual styles in workflows code; spacing and alignment use existing tokens/classes. Missing components or visual decisions go to the designer via `design-ask`.
- Shared packages (`api-workflows`, `app-workflows`) never mention CMS models or WB pages.
- DI rules: one abstraction/implementation/feature per file, no `Impl`/`Abstraction` suffixes, no inline object types, minimal barrels, no wrapper helpers around use case calls, Result pattern inline, no storage calls in loops.
- Tests by file path, one test command at a time. `-es`/`-os` packages use `yarn test:os`.
- Before each commit: `yarn build -p <touched package> 2>&1 | tail -30` for every touched package, then the chain: `git add .`, `yarn > /dev/null 2>&1`, `node scripts/generateTsConfigsInPackages.js`, `yarn adio`, `yarn format:fix`, `yarn lint:fix`, `yarn webiny sync-dependencies`, `git add .`. Rerun the chain from the top if a step changes anything. Conventional Commits with the session's Co-Authored-By trailer. Never push.
- UI tasks are verified at the end (Task 13) by deploying to dev and comparing screenshots against the tester's screenshots. The main session looks at every screenshot itself.

---

## Task 1: Workflow editor header alignment (14.02.17)

**Files:** `packages/app-workflows/src/editor/presentation/editor/components/EditorHeader.tsx`.

Problems: title "Article review" is indented relative to the "Applies to …" subtitle; the "Unsaved changes" tag is not on the title's centre line; the Delete icon and Save button are not vertically centred in the header.

- [ ] Title, tag and subtitle share one left edge.
- [ ] Title and tag are vertically centred on one row (`flex items-center`).
- [ ] The actions group (Delete, Save) is vertically centred against the whole title block.
- [ ] Commit: `fix(app-workflows): align workflow editor header`.

## Task 2: "Headless CMS" label (D2) (14.02.17, 14.21.55)

**Files:** `packages/app-headless-cms-workflows/src/features/editorMounting/CmsWorkflowEditorAppAdapter.tsx:21` (`appliesToLabel`), `packages/app-workflows/src/review/presentation/widgetAppLabels.ts:5`, `ReviewDashboardWidgets.tsx` groups (Task 9 removes those). Fixtures: `app-workflows/src/editor/testing/fakeEditorAppAdapter.ts:18`, `createEditorViewModel.ts:11`, `app-workflows/src/settings/testing/forcePublishFixtures.ts:51`.

- [ ] Replace every user-facing "Headless CMS" in workflows packages with "CMS". `grep -rn "Headless CMS" packages/*workflows*/src` must return no user-facing string afterwards.
- [ ] Update fixtures and affected test expectations; run those test files.
- [ ] Commit: `fix(workflows): label the CMS app as "CMS"`.

## Task 3: admin-ui `Select` option icon (D4)

**Files:** `packages/admin-ui/src/Select/domains/SelectOptionDto.ts`, `SelectOption.ts`, `SelectOptionMapper.ts`, `primitives/components/SelectItem.tsx`, `Select.stories.tsx`, `Select.mdx`.

- [ ] Add optional `icon?: React.ReactElement` to the option DTO and domain option; mapper carries it through.
- [ ] `SelectItem` renders the icon before the label when present. Option without `icon`: markup identical to today.
- [ ] The trigger shows the selected option's icon when it has one, unless the caller passes `startIcon` (caller wins).
- [ ] Tests: mapper keeps `icon`; options without `icon` render unchanged; nested `options`, `separator` and `disabled` options still work. Run existing Select tests too.
- [ ] Story "With option icons".
- [ ] Check every `Select` consumer still builds: `yarn build -p @webiny/admin-ui` plus one consumer package (`@webiny/app-file-manager`).
- [ ] Commit: `feat(admin-ui): optional icon on select options`.

## Task 4: Step colour dropdown (14.04.46)

**Files:** `packages/app-workflows/src/editor/presentation/stepForm/renderers/StepColourRenderer.tsx`, `src/editor/domain/stepColours.ts`.

- [ ] Replace the `RadioGroup` with admin-ui `Select`. Options: the 10 `STEP_COLOURS` (each with its swatch as `icon`, same swatch markup as today), a separator, then "Custom".
- [ ] Selecting "Custom" shows the existing ColorPicker + Hex input below; any preset hides them. A stored `#RRGGBB` value opens with "Custom" selected and the pickers shown.
- [ ] Stored value format is unchanged (preset CSS var or `#RRGGBB`); validation unchanged.
- [ ] Update/extend the renderer tests.
- [ ] Commit: `fix(app-workflows): step colour as a dropdown`.

## Task 5: Review bar bottom padding with live preview (14.10.24)

**Files:** `packages/app-headless-cms-workflows/src/Components/ContentEntryForm/CmsEntryReviewBar.tsx:29-39`; context `packages/app-headless-cms/src/presentation/contentEntries/preview/PreviewDecorator.tsx` (form gets `!pt-0` inside `SplitView`).

The bar's wrapper has `pt-xl` and no bottom padding; without live preview the form's `pt-md` gives the gap, with live preview `!pt-0` removes it.

- [ ] Give the bar wrapper its own bottom padding and drop the reliance on the form's `pt-md`, so both layouts show the same gap. Check the no-preview layout does not get a double gap.
- [ ] Commit: `fix(app-headless-cms-workflows): review bar bottom padding with live preview`.

## Task 6: Request review modal (D3) (14.12.04)

**Files:** `packages/app-workflows/src/review/presentation/requestReview/components/RequestReviewDialog.tsx` (title field :114, steps :144, radios :194-203), `RequestReviewPresenter.ts` (:117, :139, :193), gateways `app-headless-cms-workflows/src/features/gateway/CmsReviewGateway/CmsReviewGateway.ts:159` and the WB gateway, API `packages/api-workflows/src/domain/review/Review.ts` (:37 min length, :205 `request()`, :221-224), the CMS/WB request-review wrapper use cases and GraphQL inputs.

- [ ] API: the CMS and WB request-review wrappers set the review title from the target (CMS entry title, WB page title). Remove `title` from the GraphQL input. Remove the 5-character minimum; a blank target title falls back to the target id. Tests for both wrappers: title comes from the target, short titles work.
- [ ] Admin: remove the Title field, `setTitle` and title validation from presenter and dialog; gateways stop sending `title`.
- [ ] Step rows: the step-number badge and the step text get a gap (existing spacing token); the "Automatic / Choose a person" radio group aligns with the step text's left edge, not the badge.
- [ ] Update presenter and dialog tests.
- [ ] Commit: `fix(workflows): review title always comes from the content`.

## Task 7: "Review requested" toast opens "Requested by me" (14.19.47)

**Files:** `packages/app-workflows/src/review/editor/components/EditorReviewBar.tsx:41` (`reviewsUrl = getLink(reviewsRoute)`), `RequestReviewPresenter.ts:283`, `src/review/toasts/`, `ReviewContentReviewsPage.tsx:19-24` (`?scope=` already parsed; value `myRequests`).

- [ ] The "Review requested" toast links to the reviews route with `scope=myRequests`. Other toasts keep their current link.
- [ ] Test in the request-review presenter or toast tests.
- [ ] Commit: `fix(app-workflows): review requested toast opens my requests`.

## Task 8: Background task link permission (D5) (14.16.48)

**Files:** `packages/app-workflows/src/review/presentation/reviewDetails/components/ReviewStepAttempts.tsx:41`, `packages/app-workflows/package.json`.

- [ ] Wrap the "Background task" button in `<HasPermission entity="task">` from `@webiny/background-tasks/admin/presentation/security/HasPermission.js`. Add the dependency; confirm no dependency cycle (`background-tasks` must not depend on `app-workflows`).
- [ ] Without the permission the row shows status and times only, with no empty space where the link was.
- [ ] Commit: `fix(app-workflows): background task link only for task permission`.

## Task 9: Two shared dashboard widgets (D1) (14.21.55)

**Files:** API `packages/api-workflows/src/features/review/ListReviews/ListReviewsUseCase.ts:23-75`, `packages/api-workflows/src/graphql/` (`WorkflowsSchemaFactory.ts`), record fields `packages/api-workflows/src/domain/review/types.ts:95-125`. Admin `packages/app-workflows/src/review/mounting/components/ReviewDashboardWidgets.tsx`, `src/review/presentation/reviewWidget/ReviewWidgetPresenter.ts:279-297`, `widgetAppLabels.ts`, mounts `app-website-builder-workflows/src/Components/ContentReviews/WbContentReviews.tsx:41-46`, `app-headless-cms-workflows/src/Components/ContentReviews/CmsContentReviewsMount.tsx`.

- [ ] API: an app-agnostic query in `api-workflows` for the widget scopes `assignedToMe`, `pool`, `myRequests`, all namespaces, built only on workflow state records. Scopes are about the viewer (owner, pool candidate, requester), so no app read filter. Check the pool candidate set is already limited to users who can read the target at routing time (`CandidateReadAccess`); if not, stop and report.
- [ ] Admin: `app-workflows` registers the 2 widgets once (not per app); per-app mounts stop registering widgets. Remove "View all". Row subtitle: `<step> · <content type> (<app label>)` with app label from the namespace prefix (`cms` → "CMS", `wb` → "Website Builder") via `widgetAppLabels.ts`. Row click still opens the right editor: each app registers how to open a namespace's target.
- [ ] Tests: API use case (mixed CMS/WB records, each scope); widget presenter (mixed rows, labels, empty states).
- [ ] Commit: `feat(workflows): shared dashboard review widgets`.

## Task 10: Rejected revision: "New revision" as primary action (14.17.52)

**Files:** shared bar `packages/app-workflows/src/review/presentation/targetReview/components/ReviewBar.tsx`, `ReviewBarFrame.tsx`, `getEditorRules.ts:28`; editor `src/review/editor/components/EditorReviewBar.tsx`; CMS `app-headless-cms-workflows/src/Components/ContentEntryForm/CmsEntryReviewBar.tsx`, `CmsEntryReviewNewRevision.tsx:71`; WB `app-website-builder-workflows/src/Components/PageEditor/PageReviewBar.tsx`, `PageNewRevisionDecorator.tsx:13-38`.

- [ ] `EditorReviewBar`/`ReviewBar` accept an optional new-revision action from the app (shared code stays app-agnostic). In the rejected state the bar shows a primary "New revision" button.
- [ ] CMS passes the existing create-new-revision action (same use case as `CreateNewRevisionMenuItem`); WB passes its page new-revision action. Both respect the same gates as the menu items (model publishable, permissions).
- [ ] The top bar's three-dot menu item stays.
- [ ] Tests: bar shows the button only when rejected and an action is provided; CMS decorator test.
- [ ] Commit: `fix(workflows): new revision as primary action on rejected reviews`.

## Task 11: Review notifications in the bell (D6) (14.21.13)

**Files:** `packages/api-workflows/src/features/notifications/ReviewNotifierService/ReviewNotifierService.ts:27-79`, `ReviewWebsocketSender/ReviewWebsocketSender.ts`, handlers in `src/features/notifications/handlers/` (e.g. `ReviewStepReachedNotifications.ts:43-70`), `packages/notifications` (API side).

Root cause: workflow notifications are websocket-only toasts and never stored. A step reached from a background task (AI step) while the recipient has no live connection (or one older than 3 hours, `api-websockets/src/features/ListConnections/ListConnectionsUseCase.ts:45-46`) is lost.

- [ ] Read `packages/notifications` first: how a notification is created, its recipient model, its admin rendering and link support. If it cannot carry a per-user notification with a link to the review, stop and report.
- [ ] `ReviewNotifierService.notify` also creates a stored notification per recipient through the notifications use case (batch, no per-recipient storage loop if the API allows a batch). Websocket toasts unchanged.
- [ ] Notification text and link match the toast for that event; the link opens the target editor with the review details param.
- [ ] Tests: notifier stores one notification per recipient for `assigned` and `poolReached`; a store failure is logged and does not fail the review action.
- [ ] Commit: `feat(api-workflows): store review notifications`.

## Task 12: Content Reviews list page spacing (14.32.55)

**Files:** `packages/app-workflows/src/review/mounting/components/ReviewContentReviewsPage.tsx` and the list view it renders.

- [ ] Compare with an aligned admin list page (CMS entries list) and use the same layout wrapper/spacing: title, search bar, tab rows and table share one left edge; right edge consistent; table rows align with the header.
- [ ] Commit: `fix(app-workflows): content reviews list spacing`.

## Task 13: Verify on dev

- [ ] `yarn build` for every touched package, targeted deploy to dev (API + admin).
- [ ] Browser checks with agent-browser (profile `webiny-dev-admin`), one screenshot per tester screenshot, each inside the admin layout. The main session looks at every screenshot.
- [ ] Item 8: two users; complete an AI step while the reviewer is logged out; the reviewer sees the notification in the bell after logging in.
