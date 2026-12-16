# Workflows follow-ups (2026-12-16)

Branch: `bruno/feat/workflows-automation-export`. Export commit already cherry-picked (2bd8bc70c3).

Two bugs found in UI testing on dev. Both predate #6421.

## F1. Website Builder review notifications do not open the page

Symptom: in the admin bell, clicking "Second Reviewer approved/rejected <page>" marks it read and closes the panel, but does not navigate. CMS review notifications navigate.

Cause:

- `packages/notifications/src/admin/presentation/notifications/components/NotificationItem.tsx:39-48` (`cmsEntryTarget`) resolves only `link.app === "cms"`; `open()` returns early otherwise.
- `packages/notifications-integrations/src/api/workflows/getReviewNotificationLink.ts:20-23` stores `{ app, contentId: targetId }` for non-CMS apps. WB's app id is `"wb"` (`packages/workflows-wb/src/api/features/target/WbWorkflowModelParser.ts:7`).
- The WB editor route is `/website-builder/pages/editor/:id` (`packages/app-website-builder/src/routes.ts`, name `WebsiteBuilder/Pages/Editor`), and the existing WB toast link (`WbPageReviewTargetLink.ts`) uses `targetRevisionId`.

Plan:

1. `getReviewNotificationLink(parsed, targetId, targetRevisionId)`: for `app === "wb"` store `contentId: targetRevisionId` (the editor opens a revision). Add `APP_WEBSITE_BUILDER = "wb"` to `packages/notifications-integrations/src/shared/constants.ts`. Update the three callers (`WorkflowReviewRequestedNotificationSink.ts:47`, `WorkflowRejectedNotificationHandler.ts:64`, `WorkflowApprovedNotificationHandler.ts:57`) to pass `review.targetRevisionId`. Other apps unchanged (bare targetId).
2. `NotificationItem.tsx`: replace `cmsEntryTarget` with a small domain object (no free-standing helper, per ai-context/code-style) that resolves a link to a route + params: CMS as today; `"wb"` → a local `Route` mirroring `WebsiteBuilder/Pages/Editor` (`/website-builder/pages/editor/:id`, `id: zod.string()`), like the existing `CMS_ENTRIES_ROUTE` mirror (no dependency on app-website-builder). Unknown apps: no navigation (as today).
3. Tests: update `packages/notifications-integrations/__tests__/workflows/getReviewNotificationLink.test.ts` for the WB case; add a test for the link resolver in packages/notifications (CMS, WB, unknown).
4. Existing stored WB notifications keep `contentId = page id` without a revision; for them the resolver navigates with that id. Check if the editor route accepts a bare page id; if not, accept that old items don't navigate.

## F2. Workflow picker reopens its list after a selection

Symptom: in the step drawer (Assignment tab, routing rule "Then assign to"), after choosing a person, the option list (the chosen option, checked) stays open, rendered at the page's top-left.

Cause:

- Single picker `packages/workflows/src/admin/components/picker/WorkflowPicker.tsx` remounts `AutoComplete` with `key={remountKey}` when a previously chosen entry is lost (`usePickerRemountKey.ts`), which happens on every new pick.
- `usePickerFocusRestore.ts:16-25` refocuses the new combobox because focus was inside the picker.
- `AutoCompletePrimitive.tsx:175` opens the list on focus (`onFocus={() => setListOpenState(true)}`), so the new instance opens its list. Its trigger may not be laid out yet, so the popover lands at 0,0.
- Keeping focus after a pick is intended: `WorkflowPicker.test.tsx:166` asserts the focus stays on the (new) input after a second pick.

Options:

- (a) Skip focus restore when the remount comes from a user pick (flag set in `handleChange`). Simple; focus leaves the picker after a pick, so the test at :166 changes.
- (b) Keep focus but do not open: restore focus, then close the list on the new instance. AutoComplete exposes no "focus without opening" prop; would need an admin-ui change (e.g. an `openOnFocus` prop, default true) — touches a shared component.
- (c) Avoid the remount on a user pick (only remount on external loss). Needs to know why remount exists; risk: AutoComplete may not show the new label without remount.

Proposed: (a) unless the review finds (c) safe. Apply the same to `WorkflowMultiPicker.tsx` if it shows the same behaviour.

## Process

- Read `ai-context/code-style/` first (no free-standing helpers, domain objects, one import per line, no comments except lint directives / rare why notes).
- One commit per fix after the CLAUDE.md pre-commit steps. Tests run by path, foreground.
- Redeploy admin (+ API for F1) to dev and recheck both in the UI.

## Review corrections (architect, 2026-12-16) — these override the plan above

F1:

- Replace the free helper `getReviewNotificationLink` with `ReviewNotificationLink.from(parsed, review)` (class; the interface name already exists in that file). CMS: `contentId = "<modelId>:<review.targetId>"`; WB (`APP_WEBSITE_BUILDER = "wb"`): `contentId = review.targetRevisionId`; other apps: `review.targetId`. Rewrite the stale comment. Callers: the three handlers; test `__tests__/workflows/getReviewNotificationLink.test.ts` (rename to match).
- packages/notifications: new class `src/admin/presentation/notifications/NotificationTarget.ts` (private constructor, `static fromLink(link): NotificationTarget | null`, getters `route`, `params`). Holds `CMS_ENTRIES_ROUTE`, the collab thread/field params, and a WB editor route mirror (`WebsiteBuilder/Pages/Editor`, `/website-builder/pages/editor/:id`). WB contentId without `#` → null (the editor hangs on a bare page id; old stored items simply do not navigate). Unknown app → null. `NotificationItem.tsx` uses it; remove its comments.
- Test: `packages/notifications/__tests__/admin/NotificationTarget.test.ts`: CMS, CMS with thread, WB revision, WB bare id → null, unknown app → null.
- Websocket toast path needs no change.

F2: option (c).

- In `WorkflowPicker.tsx` only (leave `usePickerRemountKey` and `WorkflowMultiPicker` unchanged): remount the AutoComplete only when the chosen id is unchanged but its label or warning changed. A different chosen id (pick or external change) does not remount: AutoComplete follows the controlled `value` (`useAutoComplete.ts:59-65`). Give the single picker its own small rule (a class, not a free helper).
- Tests: `WorkflowPicker.test.tsx:185` → `toBe(afterFirst)` and assert no listbox open after the second pick; add a test that an external value change A→B shows B's label; keep tests :226 and :247 (same id, label/warning change) passing.
