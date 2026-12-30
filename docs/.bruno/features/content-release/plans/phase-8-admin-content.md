# Content Releases Phase 8: Admin Content Side Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let content users mark, withdraw and edit content for releases from the entry, page and redirect editors and lists, and see its release state there.

**Architecture:** `@webiny/content-releases` holds the gateway, one shared cache of release states, the rules, the dialogs and the shared components. The provider packages only translate their editor or row into a target and attach the shared pieces to existing extension points. A form is locked by adding a condition of our own next to the workflows one, so neither package can remove the other's lock.

**Tech Stack:** React, MobX, `@webiny/feature/admin`, `@webiny/admin-ui`, `@webiny/app-admin`, `@webiny/react-composition` decorators, vitest with jsdom and `@testing-library/react`.

**Spec:** [spec.md](../spec.md), with its "Design status". Master plan: [plan.md](../plan.md). Names: [contracts.md](./contracts.md). Design: screens 1a–1j and 5e of the design canvas.

**Covers:**

| Spec | Decisions |
| --- | --- |
| Section 2, admin side: entry points, conditions, confirmation, release bar, Release column, read-only form, blocked publishing, withdrawing, re-marking, no editing or deleting while the release runs or a retry or undo changes the content | D34, D42, D44, D47–D49, D59, D60, D64, D67, D74, D75, D89, D92, D94, D104, D108, D118–D122, D125 |
| Section 10: nothing renders without the license; "Mark content eligible" and "View releases" in the content apps | D45, D57 |
| Section 12: existing components only; browser time zone | D73 |
| Section 2: release name link, dialogs, redirects, blocked marking | D60, D64, D67, D85, D89, D115, D119, D122 |

## Global Constraints

- All constraints of [phase 1](./phase-1-foundation.md) that concern code style, and the rules in contracts.md.
- Existing `admin-ui` and `app-admin` components only: `Card`, `Alert`, `Tag`, `Tooltip`, `Button`, `ConfirmationDialog`, `DropdownMenu.Item`, `OptionsMenuItem`, `BulkActionButton`, and `SimpleLink` from `@webiny/app`.
- Without the license nothing is rendered or registered: every `Extension` returns null unless `useFeatureFlags().isEnabled("contentReleases")`.
- The API decides. The admin only avoids offering what it would refuse, and shows its error when it refuses anyway.
- One item at a time. There is no bulk marking.
- An action that the user has no right for is not shown. An action that is blocked at the moment is disabled, with the reason (D119). The only exceptions are "Mark eligible for release" without an approval in the editor, where the review bar explains it, with unsaved changes, and while its preview is loading or has failed. In a menu the reason is a second line in the `text` of `DropdownMenu.Item`; there is no new component for it.
- Times are shown in the browser's time zone, with `useDateFormatter`.
- No request per list row: states are loaded in batches.

## Order of work

| Tasks | Can start after | Delivers |
| --- | --- | --- |
| 1–3 | phase 3 | Foundation, shared components, schedule dialog slot |
| 4–5 | task 3 | CMS entries, complete |
| 6–8 | tasks 1–3 and phase 6 | Pages and redirects |

Tasks 4 and 5 finish the CMS part without anything from phase 6. Phase 9 starts after tasks 1 and 2, the last ones that change `Extension.tsx` and `ContentReleasesGateway.ts`; it only adds to both files (contracts.md, "Admin").

## Provisional texts

The texts of this phase come from the canvas. The ones below are not on it, because the canvas does not draw the case or its text would not be true there. The owner confirms them all at once, before the user guide is written (phase 10, task 7). They are in one class per dialog, so changing them touches one file.

- **Mark dialog (1b):** the two rows for redirects; an action that changes, in a Scheduled release, in no release, or from publishing to unpublishing; the text for a busy release.
- **Withdraw dialog (5e):** title and action for the purpose `edit`; a redirect, without a revision.
- **Toasts:** "Marked eligible for release" and "Withdrawn".
- **Release bar (1c, 1e, 1i):** "unpublishes this content" and "turns this redirect off"; "This redirect is locked …"; the detail of a bar that shows only because publishing is blocked, for eligible content and for content in a release; the edit alert of content that is only eligible, and the one of a revision that was published before. The canvas leaves the last one out, but spec section 2 has "Edit revision" there.
- **Blocked "Publish":** "Marked for release. Withdraw it first."
- **Schedule dialog (1h):** every row except the Scheduled release; "unpublishes it"; the word "page"; all texts for redirects.

## Review Focus

1. A page has an approved review and is in a release. Withdrawing it, or the review being cancelled, must not make the canvas editable while the other still locks it (tasks 6 and 7).
2. The user has unsaved changes when marking: they must not end up behind a locked form (tasks 4, 7, 8).
3. Another user withdraws the item, or its release starts, while the editor is open: the action fails with the API's message and the screen then shows the new state (task 1).
4. The releases API cannot be reached: content must stay editable (task 1).
5. A list shows more than 100 rows, or the same target twice (task 1).

## Not in this phase

The "Releases" menu and its screens, the role editor section, notification links (phase 9); notifications (phase 7). Until phase 9 the release name links to a route without a screen, so phases 8 and 9 ship together. There is no handling of experiment variants (D95).

## Contract changes needed

None open: [contracts.md](./contracts.md) contains the changes this phase asked for. The names of the six extension points in `app-website-builder` and `app-scheduler` still need the owner's approval (tasks 3, 6 and 8), `EditRedirectDialogFooterStart` and the decoratable `RedirectAction` among them.

---

### Task 1: Admin foundation

**Files** (in `packages/content-releases`):
- Create `src/admin/Extension.tsx`, `src/admin/routes.ts`
- Create `src/admin/domain/permissionsSchema.ts` (the entities of contracts.md, "Permissions") and `src/admin/features/permissions/`: `abstractions.ts`, `feature.ts`, `useContentReleasesPermissions.ts` (copy `ai-powerups/src/admin/features/permissions/` and `app-website-builder/src/presentation/security/usePermissions.ts`)
- Create `src/admin/features/api/abstractions.ts`, `ContentReleasesGateway.ts`, `feature.ts` (copy `activity-log/src/admin/features/listActivityRecords/ListActivityRecordsGqlGateway.ts`)
- Create `src/admin/features/targetState/`: `abstractions.ts`, `TargetReleaseStateRepository.ts`, `feature.ts`, `useTargetRelease.ts`
- Create `src/admin/features/marking/GetMarkingPreview/`, `MarkEligible/`, `Withdraw/`
- Create `src/admin/domain/TargetRelease.ts`, `ReleaseTarget.ts`
- Modify `src/ContentReleases.tsx` (`<Admin.Extension>`), `package.json` (`app`, `app-admin`, `admin-ui`, `icons`, `mobx`), `vitest.config.ts`: the svg alias of activity-log, with its stub `__tests__/setup/svgStub.tsx`
- Test: `__tests__/admin/domain/TargetRelease.test.ts`, `__tests__/admin/features/TargetReleaseStateRepository.test.ts`, `ContentReleasesGateway.test.ts`, `__tests__/admin/Extension.test.tsx`; extend `__tests__/project/contentReleasesExtension.test.tsx`

**Interfaces:**
- Consumes: `getMarkingPreview`, `getTargetsReleaseState`, `markEligible`, `withdraw` (phase 2).
- Produces:

```ts
interface ReleaseTarget {                     // built by the providers
    ref: ReleaseTargetRef;                    // targetId without a revision
    title: string;
    revisionNumber: number | null;            // null for redirects
    isLocked: boolean;                        // published before, so it cannot be edited in place
    hasWorkflow: boolean | null;              // null: not known yet, or the lookup failed
}
type TargetReleaseStateStatus = "loading" | "failed" | "loaded";
interface ITargetReleaseStateRepository {
    get(ref: ReleaseTargetRef): { status: TargetReleaseStateStatus; state: TargetReleaseState | null };
    request(ref: ReleaseTargetRef): void;     // joins the next batch; a known state stays visible meanwhile
    refresh(refs: ReleaseTargetRef[]): Promise<void>;
}
class TargetRelease {
    static of(p: { target: ReleaseTarget; status: TargetReleaseStateStatus; state: TargetReleaseState | null }): TargetRelease;
    isOpen: boolean;                          // the target has an open link record
    isMarkedRevision: boolean;                // … for the revision of `target`
    isRunning: boolean;                       // the release of the open link is Running
    isBeingChanged: boolean;                  // isRunning, or `state.lock` is set: a retry or undo of a finished release (D120)
    lockCause: "run" | "retryOrUndo" | null;  // decides the reason that a blocked action shows; null when not being changed
    locksForm: boolean; blocksPublishing: boolean; blocksScheduling: boolean;
    blocksEditing: boolean; blocksDeleting: boolean;   // row actions and the editor menu, only while isBeingChanged
    canMark: boolean; canWithdraw: boolean;
    editAction: "withdraw" | "newRevision" | null;
    showsBar: boolean;
    showsSecondBar: boolean;                  // the bar of the open link, below the one of the lock
}
function useTargetRelease(target: ReleaseTarget): TargetRelease;   // requests the state on mount and when the target changes; subscribes by itself
function useContentReleasesPermissions(): { canMark: boolean; canView: boolean; canManage: boolean };
```

Rules of `TargetRelease`:

`state.lock` comes without an open link, or with one that is eligible or in another release. Its revision can differ from the marked one. "The locked revision" below is that of `state.lock`; for a redirect it is always the one shown.

| Property | True when |
| --- | --- |
| `isBeingChanged` | running, or `state.lock` is set |
| `lockCause` | `retryOrUndo` when `state.lock` is set, also when the open link is Running; else `run` when running |
| `locksForm` | the state is loading, or the marked or locked revision (or redirect) is shown |
| `blocksPublishing` | being changed; or the action is `unpublish`; or this is the marked revision (D94). An action of null (no "Release Content") counts like `publish` |
| `blocksScheduling` | the target is open (D89) or being changed, whatever the revision |
| `blocksEditing` | running, and this is the marked revision (or redirect); or this is the locked revision |
| `blocksDeleting` | being changed, whatever the revision (D118) |
| `canMark` | not the marked revision, and not being changed: during a run, retry or undo no revision of the target can be marked (D122) |
| `canWithdraw` | open and not running; a retry or undo does not prevent it (D121) |
| `editAction` | only for the marked revision, not being changed, `hasWorkflow === false`: `newRevision` when it is locked, else `withdraw` |
| `showsBar` | the marked revision is shown; or `blocksPublishing`, so the user sees why another revision cannot be published |
| `showsSecondBar` | `state.lock` is set and the target is open, whatever the revision: it is the way to withdraw it from there |

`TargetReleaseState` has everything for both bars: `lock` names the release of the first one; `release`, `action`, `markedRevisionNumber`, `publishingUser` and `markedOn` describe the open link in the second; `canViewRelease` counts for both names.

- **Batching:** requests of one tick are sent together, without duplicates, as one GraphQL document. More than 100 targets become several aliased `getTargetsReleaseState` fields of at most 100 in that one document, so there is no request loop.
- **Subscription:** `useTargetRelease` keeps its result in React state from a MobX `autorun`, as `app-admin/src/presentation/security/hooks/useIdentity.ts` does. Its callers need not be observers: the schedule menu items of `app-website-builder-scheduler` are not.
- **Failed load:** the status is `failed`, nothing is locked or blocked, and marking stays available. The API still protects the content.
- **After every mutation**, successful or not, the target is refreshed. A withdrawal that fails with `ContentReleases/Link/NotFound` counts as done: someone else was faster.
- Routes: `List` `/content-releases`, `Eligible` `/content-releases/eligible`, `Settings` `/content-releases/settings` (spec section 10), `Detail` `/content-releases/:id`. No screen is registered here; phase 9 registers all four, whatever the user's rights are (contracts.md, "Admin").

- [ ] **Step 1: Write the failing tests**
  - `TargetRelease`: a table with one row per line above, and: "another revision of a target that will be published is neither locked nor blocked"; "every revision of a target that will be unpublished is blocked, only the marked one is locked"; "while Running nothing can be marked or withdrawn, every revision is blocked for publishing and deleting, and only the marked one for editing"; "in Draft and Scheduled neither editing nor deleting is blocked"; "a lock without an open link": the same as Running, for the revision of the lock; "a lock on an eligible target": it can be withdrawn, and the form of the locked revision stays locked afterwards; "a lock on revision 2 while revision 3 is in another Draft release": both forms are locked, only revision 2 is blocked for editing, every revision for publishing, deleting, marking and scheduling, withdrawing is possible, and both bars show for revisions 1, 2 and 3; after withdrawing revision 3 only the form of revision 2 is locked, and publishing stays blocked for every revision; "a lock without an open link has no second bar, and neither has a Running release"; "a lock while the open link is Running": `lockCause` `retryOrUndo`, no withdrawing; "a redirect is always its own marked revision"; "with a workflow, or while that is unknown, there is no edit action"; "loading locks the form, failed does not"
  - Repository: "50 cells ask in one request"; "the same target twice is sent once"; "250 targets are one request with three fields of 100, 100 and 50"; "a refresh keeps the old state visible"; "a failed request gives `failed`, and a later request can succeed"; "an answer that arrives after a newer one is ignored"
  - `useTargetRelease.test.tsx`: "a component that is not an observer renders again when the state arrives and when it changes"; "stops listening after unmount"
  - Gateway: "sends the target with type, targetId, revisionId and modelId"; "an error envelope is thrown with its code"
  - Marking: "a failed withdrawal refreshes the state"; "Link/NotFound counts as withdrawn"; "a refused mark returns the API's code": `ContentReleases/Target/Locked`
  - Permissions: "Manage releases alone gives canView"; "Mark content eligible alone gives only canMark"
  - `Extension`: "renders and registers nothing without the license": the container has no gateway; "registers its features with the license"
  - Project: `"Admin/Extension"` equals `["admin/Extension.js"]`
- [ ] **Step 2: Run them.** `yarn test packages/content-releases/__tests__/admin/domain/TargetRelease.test.ts`, then the others. Component tests start with `// @vitest-environment jsdom`. Expected: FAIL.
- [ ] **Step 3: Implement.** The repository is registered `.inSingletonScope()`: lists, editors and the schedule dialog share it.
- [ ] **Step 4: Run them.** Expected: PASS. `yarn check -p @webiny/content-releases` passes.
- [ ] **Step 5: Commit** `feat(content-releases): add the admin foundation for marking`

### Task 2: Shared actions, dialogs, bar and cell

**Files** (in `packages/content-releases/src/admin/presentation/marking/`):
- Create `abstractions.ts`, `ReleaseTargetActionsPresenter.ts`, `feature.ts`, `constants.ts` (dialog names)
- Create `text/MarkEligibleText.ts`, `text/WithdrawText.ts`, `text/ReleaseBarText.ts`, `text/ReleaseCellText.ts`, `text/BlockedActionText.ts` (the reasons)
- Create `components/MarkEligibleDialog.tsx`, `WithdrawDialog.tsx`, `ReleaseMenuItems.tsx`, `ReleaseActionButton.tsx`, `ReleaseBar.tsx`, `ReleaseCell.tsx`, `ReleaseName.tsx`, `BlockedByRelease.tsx`
- Modify `src/admin/Extension.tsx`: `AdminConfig.Dialog` for both dialogs (copy `workflows/src/admin/review/publishingOverrides/components/ForcePublishConfirmConfig.tsx`)
- Test: `__tests__/admin/presentation/<Name>.test.tsx` for the presenter, the texts, both dialogs, the menu items, the button, the bar and the cell

**Interfaces:**
- Consumes: task 1; `Confirmation` and `Notifications` of `app-admin`.
- Produces:

```ts
interface IReleaseTargetActionsPresenter {
    readonly vm: { preview: MarkingPreview | null; isLoadingPreview: boolean };
    loadPreview(target: ReleaseTarget): Promise<void>;
    mark(target: ReleaseTarget): Promise<boolean>;                              // opens the dialog; true when marked
    withdraw(target: ReleaseTarget, purpose: "withdraw" | "edit"): Promise<boolean>;
}
// props of the shared components
interface ReleaseMenuItemsProps { target: ReleaseTarget; place: "editor" | "list"; isDisabled?: boolean; onMarked?: () => void }
interface ReleaseActionButtonProps { target: ReleaseTarget; isDisabled?: boolean }   // redirect dialog
interface ReleaseBarProps { target: ReleaseTarget; onNewRevision?: () => Promise<void>; layout: "card" | "strip"; hasActions?: boolean }   // hasActions: true by default; for both bars; false leaves out "Withdraw from release" and the edit alert, not the alert of a Running release
interface ReleaseCellProps { target: ReleaseTarget }
interface BlockedByReleaseProps { label: string; icon: React.ReactElement; reason: string; as: "menuItem" | "bulkButton" }
```

`Confirmation.confirm(name, params, execute)` opens the dialogs; it also works inside the page editor, where `ForcePublishPageButton` uses it.

**Menu items** (`ReleaseMenuItems`). They render nothing without the "Mark content eligible" permission.

| State | Item |
| --- | --- |
| `canMark` | "Mark eligible for release". The preview is loaded when the menu opens: a dropdown renders its items only while it is open. |
| preview loading or failed | the item is disabled, without a reason |
| reason `Target/NotReady` with `reasonDetail` `notApproved` | the item is disabled; in a list with "Needs approval first" under it, in the editor without a reason |
| reason `Target/NotReady` with `invalid` | the item is disabled, with "Fix validation errors first" under it |
| reason `Target/HasSchedule` | the item is disabled, with "Has its own publish schedule" under it, or "Has its own unpublish schedule" for `unpublishSchedule` |
| reason `Target/NotAuthorized`, `Target/NotSupported`, `Target/NotFound` or `Release/NotAuthorized` | no item |
| reason `Release/Busy`, `Link/Busy` | the item is enabled, and the dialog explains |
| `canWithdraw` | "Withdraw from release". The preview is loaded for it too: disabled while it loads, no item for `Target/NotAuthorized` and `Target/NotSupported`, enabled for every other reason and when the preview failed. Both items show when another revision than the marked one is open. |
| running and open, whatever the revision | "Withdraw from release", disabled, with "Locked while the release runs" under it, also when `state.lock` is set: only the run prevents it. When another revision than the marked one is shown, "Mark eligible for release" is there too, disabled, with the same reason (D125), or with that of the next row when `state.lock` is set. Both are not shown for `Target/NotAuthorized` and `Target/NotSupported` |
| `state.lock` is set, or reason `Target/Locked` with `reasonDetail` `retryOrUndo` | "Mark eligible for release", disabled, with "Locked during retry or undo" under it, for every revision (D122) and with the same rule about rights; not shown for the marked revision, as without a lock. When `canWithdraw`, "Withdraw from release" is there too and works (D121) |
| reason `Target/Locked` with `run`, when the state does not show the run yet | "Mark eligible for release", disabled, with "Locked while the release runs" under it |

The last three rows, those of a lock, come before the rows of the preview, also while it loads or has failed. For example, content keeps an own schedule that existed before the lock. Only a reason that shows no item wins over them. "Withdraw from release" under a lock follows the `canWithdraw` row.

**Reasons of a lock** (`BlockedActionText`, spec section 2, 1e, 1j), used by the menus, the lists, the redirect footer and the toasts. `lockCause` decides:

| Action | `run` | `retryOrUndo` |
| --- | --- | --- |
| Edit | `This revision is locked`, for redirects `This redirect is locked` | `Locked during retry or undo` |
| Delete, Publish, Mark | `Locked while the release runs` | `Locked during retry or undo` |
| Withdraw | `Locked while the release runs` | not blocked by the lock; while the open release is Running, as under `run` |

"Edit" has its own reason while Running, because another revision can still be edited (1j).

An item with a reason is a `DropdownMenu.Item` whose `text` has two lines, the label and the reason, because `OptionsMenuItem` takes only a string.

**`ReleaseActionButton`** is one ghost `Button` for the footer of the redirect dialog: "Withdraw from release" when `canWithdraw`, else "Mark eligible for release", else nothing. While its release is Running it is the disabled "Withdraw from release". During a retry or undo an open redirect can be withdrawn; after that, or when it is not open, the button is the disabled "Mark eligible for release". It follows the table above, also about rights, but shows the reason as a `Tooltip`. `Button` sets the native `disabled`, which takes no focus, so a disabled button sits in a focusable wrapper that carries the tooltip and is described by the reason. It loads the preview when it appears and again after a withdrawal.

**Mark dialog** (1b), title "Mark eligible for release?", actions "Cancel" and "Mark eligible". `Title` is the title of the content, in bold and without quotation marks. The lines about editing and withdrawing are `List.Item`s with a title and a description:

| Case | Text |
| --- | --- |
| Publish, entry or page | `Release managers can add Title, revision #4, to a release. They decide when it's published.` |
| Unpublish, entry or page | `Release managers can add Title, revision #4, to a release. They decide when it's unpublished. This revision is live. The release will unpublish it, if the release publishes content.` |
| Redirect, off | `Release managers can add the redirect /old to a release. They decide when it's turned on.` |
| Redirect, on | `Release managers can add the redirect /old to a release. They decide when it's turned off. This redirect is on. The release will turn it off, if the release publishes content.` |
| `hasWorkflow === false`, and the revision is not locked | adds `Editing removes eligibility`: `If you change this revision, you'll need to mark it eligible again.` |
| always | adds `You can withdraw it`: `Any time before its release runs.` |
| `replaces` is set, in no release | adds `Revision #3 is already eligible. Marking #4 replaces it.` |
| … in a Draft release | adds `Revision #3 is in Name. Marking #4 replaces it there.` |
| … in a Scheduled release | adds `Revision #3 is in Name. Marking #4 replaces it there and returns the release to Draft.` |
| … in a Draft release, and the action changes | instead: `Revision #3 is in Name, which unpublishes it. Marking #4 replaces it there, and the release will publish #4 instead.` |
| … in a Scheduled release, and the action changes | instead: `Revision #3 is in Name, which unpublishes it. Marking #4 replaces it there and returns the release to Draft. The release will publish #4 instead.` |
| … in no release, and the action changes | instead: `Revision #3 is already eligible for unpublishing. Marking #4 replaces it, for publishing instead.` |
| `Release/Busy`, `Link/Busy` | only `The release is being changed right now. Try again in a moment.` and "Close" |

The other way round, "publishes" and "unpublish" change places. The three rows are not used when the release has no "Release Content" (the action in its `TargetReleaseState` is null): it neither publishes nor unpublishes, so the row without a changed action applies.

The status of that release comes from the `TargetReleaseState` of the target; the preview has only its name.

When the API refuses after the dialog has opened, for example because a schedule was created or a retry or undo has begun in the meantime (`Target/Locked`), its message is shown.

A locked revision cannot be edited in place, so the sentence about editing would be wrong for it; spec section 2 makes the same exception.

**Withdraw dialog**, title "Withdraw from release?", actions "Cancel" and "Withdraw"; for the purpose `edit` the title is "Edit this revision?" and the action "Edit revision":

| State | Text |
| --- | --- |
| eligible only | `Title, revision #4, is no longer eligible for release.` |
| Draft release | `Title, revision #4, leaves Name and is no longer eligible for release.` |
| Scheduled release | the Draft text, and `Name is scheduled, so it goes back to Draft and has to be scheduled again.` |

`Title` and `Name` are in bold and without quotation marks. The revision is the marked one, not the one on the screen. For redirects it is left out.

**Toasts** after success: "Marked eligible for release", and after withdrawing, for both purposes, "Withdrawn".

**Release bar** (`Card`, 1c and 1e). `layout: "strip"` is the full-width form for the page editor.

| State | Title | Detail |
| --- | --- | --- |
| Eligible | `Eligible for release` | `Revision #4 · marked by Jane Doe on 23 Dec 2026, 10:00 · waiting for a release manager to add it to a release` The name and time are `publishingUser` and `markedOn` of the state |
| Draft release | `In release: Name` | `Draft release, not scheduled yet · publishes revision #4` |
| Scheduled | `In release: Name` | `Scheduled for Sat, 9 Jan 2027, 10:00 · publishes revision #4` |
| Running (1i) | `In release: Name` | `Running now · publishes revision #4` |
| `state.lock` is set, before all others | `In release: Name`, the release of the lock | `Retry or undo in progress · this revision is locked until it finishes`, for redirects `… this redirect is locked …`. For another revision than the locked one only `Retry or undo in progress`, because it can still be edited |
| … and the target is open | a second bar below, for the open link | as in the rows above |

- "publishes revision #4" becomes "unpublishes this content", "turns this redirect on" or "turns this redirect off", and is left out when the action is null.
- **While Running** the bar has no actions. When the marked revision is shown, an info `Alert` says `Name is running. This revision is locked until it finishes.`, for redirects `This redirect is locked …`, also in the redirect dialog. Another revision stays editable, so it gets no alert.
- **With `state.lock`** (1e) the first bar has no actions and no alert: its detail already names the lock. When the content is eligible or in another open release, the second bar shows that state with its own "Withdraw from release". It has no edit alert, because `editAction` is null during a lock, and it names the marked revision, which can be another one than the one on the screen. Withdrawing there removes the second bar only. The form stays locked when it shows the locked revision; another revision can be edited again. If the open release is Running at that moment, the second bar is the one of 1i, without actions.
- After a run that returned the release to Draft, the item is still in it, and the bar shows the Draft state again.
- When the bar shows only because publishing is blocked, and the target is not being changed, the detail is `The release will unpublish this content. Withdraw it to publish a revision.` When the content is only eligible, no release may ever take it: `This content is marked to be unpublished. Withdraw it to publish a revision.`
- "Withdraw from release" shows with the permission and `canWithdraw`, by the same rule about rights as the menu item, always in the bar of the open link. With `hasActions`, the bar loads the preview for this rule once when it appears with an open link and `canWithdraw`, and again when the open link is another one. The button is disabled while it loads. When loading fails, it is enabled, as in the menu.
- With `hasActions` false the bars show only title, detail and the alert of a Running release, for the redirect dialog, whose footer has the button.
- With an `editAction`, a warning `Alert` inside the bar has the action "Edit revision". For a revision in a release it says `This revision is read-only while it's in a release. If you edit it, it leaves Name and has to be marked eligible again.`; for one that is only eligible `This revision is read-only while it's eligible for release. If you edit it, it has to be marked eligible again.` For `newRevision` it says `This revision was published before. Editing creates a new revision.` and calls `onNewRevision`; nothing is withdrawn.
- The release name is a `SimpleLink` to `Routes.ContentReleases.Detail` when `canViewRelease`, else plain text (`ReleaseName`, also used by the cell).

**Release cell** (1d, 1j): `Eligible for release`; for a release two lines, its name and below it `Scheduled · 9 Jan, 10:00`, `Draft` or `Running`; with `state.lock`, before the others, the name of its release and `Retry or undo in progress`, also when the content is in another open release; else `-`. Folder rows and failed loads show `-`.

`BlockedByRelease` stands in for a blocked action, with the label and icon of that action. For "Publish" it is a disabled `OptionsMenuItem` or `BulkActionButton` with the reason as a tooltip and for screen readers: `Marked for release. Withdraw it first.`, or the reason of the lock while it is being changed. For "Edit" and "Delete" in a menu the reason of the lock is the second line, as in the menu items above (copy `workflows-cms/src/admin/Components/CmsEntriesList/PublishBlocked.tsx` and `BulkPublishBlocked.tsx`).

- [ ] **Step 1: Write the failing tests**
  - Texts: one exact string per row of the tables above; "a changed action in a release without Release Content does not say that the release publishes or unpublishes"; "a live revision that replaces a draft says it the other way round"
  - "a user who may mark but not publish this content sees no Withdraw", in the menu, the bar and the redirect footer
  - Menu items: one case per row; "during a retry or undo Mark is disabled for the locked revision and for another one"; "a locked entry with its own schedule shows Locked during retry or undo", and so does one without approval, one that is invalid, and one whose preview loads or has failed; "a locked entry shows no item to a user without the right"; "during a lock, Withdraw is disabled only while the open release is Running"; "while Running, another revision has a disabled Mark and a disabled Withdraw, both with Locked while the release runs; the marked one has only Withdraw"; "a missing approval has its reason in a list and none in the editor"; "opening one row's menu loads one preview"; "`isDisabled` disables marking only"; "the reason is part of the disabled item": label and reason in the item with the role `menuitem` and `aria-disabled`
  - `BlockedByRelease`: "keeps the label and icon of the action, is disabled and names the reason", for publish, edit and delete; "content that is only eligible is not said to be in a release"
  - Button: "while Running it is a disabled Withdraw with the reason as a tooltip"; "the disabled button can get focus and is described by its reason"; "marks, then offers Withdraw, then marks again"; "during a retry or undo it withdraws an eligible redirect, then is a disabled Mark with the tooltip Locked during retry or undo"; "an own schedule disables it with the reason as a tooltip"; "a user without the right sees nothing"
  - Mark: "confirming marks the target, shows the toast Marked eligible for release and refreshes the state"; "a refusal shows the API's message and closes the dialog"; "cancel sends nothing"; "a busy target has no confirm button"; "a schedule created after the menu opened is refused with the API's message"; "so is a target that a retry or undo has locked since": "This content is locked until a retry or undo of its release finishes.", and the menu then shows the reason
  - Withdraw: "each state has its own text"; "resolves true only when it was withdrawn, and only then shows the toast Withdrawn"
  - Bar: one case per state; "a user without View releases sees the name without a link"; "a user without the permission sees no withdraw and no edit action"; "the edit alert names the release, and does not mention a release for a revision that is only eligible"; "another revision of eligible content that will be unpublished has its own detail, which names no release"; "the bar loads one preview, its button is disabled meanwhile, and works when the preview failed"; "without `hasActions`, or without the permission, it loads none"; "with a workflow there is no alert"; "a Running release has no actions and names the lock, also without `hasActions`"; "another revision of a Running release has no alert"; "a lock without an open link shows one bar with its release, no actions and no alert"; "on another revision that bar does not say that the revision is locked"; "**a lock and an open link show two bars**", the one of the lock first, for an eligible target, one in a Draft and one in a Scheduled release: only the second has Withdraw from release, and it names its own release and revision; "withdrawing from the second bar leaves the first one"; "the form then stays locked for the locked revision, and another revision can be edited"; "a user without the right to withdraw sees both bars without a button"; "both names are links only with View releases"; "a missing marker name leaves no gap in the sentence"; "without `hasActions` there is no withdraw button and no edit alert, for a user with every right"
  - Cell: one case per state; "a lock comes before the open link in another release"; "a page of 50 cells sends one request"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement. Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the release bar, cell and marking dialogs`

### Task 3: The slot in the schedule dialog

**Files:**
- Create `packages/app-scheduler/src/presentation/scheduleDialog/useScheduleDialogNotice.ts`; modify `useScheduleDialog.tsx` and `src/index.tsx` (export)
- Create `packages/app-scheduler/src/presentation/scheduleDialog/components/ScheduleNoticeDialog.tsx`, registered with `AdminConfig.Dialog` in `src/index.tsx`. It composes the admin-ui `Dialog` with a disabled `Dialog.ConfirmAction`, because the shared `showDialog` cannot disable its button
- Create `packages/content-releases/src/admin/presentation/marking/components/ReleaseScheduleNotice.tsx`
- Test: `packages/app-scheduler/src/presentation/scheduleDialog/useScheduleDialogNotice.test.tsx`; `packages/content-releases/__tests__/admin/presentation/ReleaseScheduleNotice.test.tsx`

**Interfaces:** Produces: `useScheduleDialogNotice({ namespace, targetId, title })`, a decoratable hook like `useCanDragElement` in `app-website-builder`, which returns null by default. When it returns an element, `showDialog` opens `ScheduleNoticeDialog` with `useDialogs().openNamedDialog` instead of the form. It shows that element as in 1h: date and time disabled, "Cancel", a disabled "Schedule", and no request for a current schedule, because a marked target cannot have one. A target locked by a retry or undo can: its schedule is neither shown nor cancellable here until the operation has ended. `useScheduleDialog` passes its `target.id` and `target.title`; `TargetReleaseState` has no title, and `ReleaseTarget` needs one. Providers decorate the hook for their own namespaces and pass every other call to the original.

`ReleaseScheduleNotice` takes a `ReleaseTarget` and shows an info `Alert` with the texts below. It shows for every revision and both actions (`blocksScheduling`).

| State | Text |
| --- | --- |
| Eligible | `Revision #4 of this entry is eligible for release. Withdraw it to schedule any revision on its own.` |
| Draft release | `Revision #4 of this entry is in Name. Withdraw it from the release to schedule any revision on its own.` |
| Scheduled release | `Revision #4 of this entry is in Name, which publishes it on Sat, 9 Jan at 10:00. Withdraw it from the release to schedule any revision on its own.` |
| Running release | `Revision #4 of this entry is in Name, which is running.` |
| `state.lock` is set, before all others | `This entry is being changed by a retry or undo of Name.` |

- "publishes it" becomes "unpublishes it", "turns it on" or "turns it off". When the action is null, the part from "which" is left out.
- Except for a lock, the text always names the marked revision, also when it is the one on the screen. For pages "entry" becomes "page". Redirects have no revisions: the text starts with `This redirect` and, where it says how to go on, ends with `to schedule it on its own`.

If the state is not loaded when the user clicks, the normal form opens and the API refuses with `ContentReleases/Target/InRelease` or `ContentReleases/Target/Locked`; `useScheduleDialog` shows that message already.

- [ ] **Step 1: Write the failing tests**
  - "without a decorator the dialog is unchanged": date field, "Schedule Publish"
  - "a notice disables date, time and Schedule, keeps Cancel, and loads no schedule"
  - "two decorators for different namespaces do not affect each other"; "the hook gets the title of the target"
  - "a notice that appears after the first render is used": the state arrives after mount, in a caller that is not an observer → the click shows the notice and the disabled form
  - `ReleaseScheduleNotice`: one exact string per row, for the marked revision, another revision and a redirect; the name is a link only with `canViewRelease`
- [ ] **Step 2: Run them.** The first test passes already, the others fail. **Step 3: Implement.**
- [ ] **Step 4: Run them**, then `packages/app-scheduler/src/presentation/scheduleDialog/ScheduleDialogPresenter.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(app-scheduler): add a notice slot to the schedule dialog`

### Task 4: CMS entry editor

**Files** (in `packages/content-releases-cms`):
- Modify `src/ContentReleasesCms.tsx`, `package.json`, `vitest.config.ts` (svg alias); create `src/admin/Extension.tsx`
- Create `src/admin/domain/CmsEntryReleaseTarget.ts` (entry and model → `ReleaseTarget`)
- Create `src/admin/features/boundWorkflow/useHasWorkflow.ts`
- Create `src/admin/presentation/editor/`: `EntryReleaseBar.tsx` (decorates `ContentEntryFormContent`), `EntryReleaseFormLock.tsx` (decorates `ContentEntryForm`), `EntryReleaseMenuItems.tsx` (`InternalContentEntryEditorConfig.Actions.MenuItemAction`, name `"release"`), `EntryDeleteMenuItemGate.tsx` (decorates `InternalContentEntryEditorConfig.Actions.MenuItemAction`, name `"delete"`), `EntryFormPresenterReleaseDecorator.ts`, `RevisionsListPresenterReleaseDecorator.ts`, `EntryScheduleNotice.tsx`, `feature.ts`
- Test: `__tests__/admin/editor/<Name>.test.tsx`; copy the harness `workflows-cms/src/admin/testing/renderEditorTree.tsx`

**Interfaces:**
- Consumes: tasks 1–3; `ContentEntryFormPresenter`, `RevisionsListPresenter`, `ContentEntryForm`, `ContentEntryFormContent`, `IsModelPublishable` from `app-headless-cms`; `BoundWorkflowFeature` from `@webiny/workflows/admin/review/presentation/boundWorkflow/feature.js`.
- Produces: `useHasWorkflow(namespace: string): boolean | null`. False without the `advancedPublishingWorkflow` flag, because the workflows features are not registered then; `bound` → true, `unbound` → false, `loading` and `failed` → null. Task 7 has its own copy for pages.

| Part | Rule |
| --- | --- |
| Form presenter `vm` | `canSave: base && !locksForm`, `canPublish: base && !blocksPublishing`. `canCreateNewRevision` stays as it is. |
| `saveRevision` | returns false when `locksForm`, except for a locked revision: saving that one creates a new revision and leaves the marked one alone |
| `publishRevision` | returns false when `blocksPublishing` |
| Revisions drawer | `canPublish` of an item is false when publishing that revision is blocked |
| Editor menu, "Trash entry" | `BlockedByRelease` in its place while `blocksDeleting`. Like the original it is not shown to a user who may not delete the entry |
| Revisions drawer, "Delete revision" | stays enabled, because `RevisionListItem` has no way to disable it from outside. While `blocksDeleting`, `deleteRevision` of the presenter decorator shows the reason of the lock as an error toast and returns false without asking; without this the drawer would show nothing, because it ignores the API's message |
| Form lock | a `fieldset disabled` with `inert`, as `FormLock` in `workflows-cms/src/admin/Components/ContentEntryForm/CmsEntryFormLock.tsx` |
| "Mark eligible for release" | disabled while the form is dirty: the stored revision is marked, not what is on the screen |
| "Edit revision" | `withdraw`, or `RevisionsListPresenter.createRevision` and the route of the new revision, as `workflows-cms/src/admin/Components/ContentEntryForm/useCreateNewRevision.ts` |

- **Two locks, no shared state.** The presenter decorators of both packages only ever add a condition with `&&`, so their order does not matter. The two field sets are nested, and either one is enough. Do **not** use or copy `CmsEntryFormFieldLock` of `workflows-cms`: it remembers which fields it disabled, and two such locks would enable each other's fields. While only a release locks the form, the reference field therefore still shows its buttons, but they are inert.
- Nothing is shown for a new entry before its first save, or for models without publishing.
- Singleton models use the same editor body and presenters, so they work the same way.

- [ ] **Step 1: Write the failing tests**
  - `CmsEntryReleaseTarget`: `{ type: "cmsEntry", targetId: "abc", revisionId: "abc#0002", modelId: "article" }`, title, revision number 2, `isLocked` from `meta.locked`
  - Presenter: "a marked draft cannot be saved or published": `canSave` and `canPublish` false, `saveRevision()` and `publishRevision()` resolve false and call nothing; "after withdrawing both are allowed again"
  - "while Running the menu shows Trash entry disabled with the reason, for every revision"; "… and nothing to a user who may not delete the entry"; "the same during a retry or undo, for an entry that is in no open release": form read-only, no publishing, "Trash entry" disabled with "Locked during retry or undo"; "an entry that is also in another Draft release shows both bars, and withdrawing from the second leaves the form of the locked revision locked and unlocks that of another one"; "in Draft and Scheduled it works as before"
  - "deleting a revision while Running, and during a retry or undo, shows the reason of each and sends nothing"
  - "another revision can be published while the target will be published, and cannot while it will be unpublished"
  - "a marked live revision still offers New Revision, and saving creates one"
  - **"neither package unlocks what the other locked"**: with the workflows decorator and ours, in both registration orders, for the four combinations of review lock and release lock → `canSave` is true only when neither locks; the same for the rendered form: `inert` on at least one ancestor of the fields in three of the four cases
  - "a review that ends while the release lock is on leaves the form locked", and the other way round
  - "the form is locked while the state loads, and unlocked when loading fails"; "toggling the lock does not remount the form"
  - "marking is disabled for a dirty form"; "there is no menu item, bar or lock for a new entry or a model without publishing"
  - "Edit revision on a marked draft asks, withdraws and unlocks the form"; "on a locked revision it opens a new revision and withdraws nothing"
  - Drawer: "the marked revision has no Publish; another has it"; "with the action `unpublish` none has it"
  - Schedule: "the schedule dialog of a marked entry shows the notice, for every revision of it"
  - "without the license the editor is unchanged": same tree with and without the extension
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them**, then the existing `packages/workflows-cms/src/admin/presentation/CmsEntryFormPresenterReviewDecorator.test.ts` and `packages/workflows-cms/src/admin/index.editor.test.tsx`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases-cms): mark, withdraw and lock entries in the editor`

### Task 5: CMS entry list

**Files** (in `packages/content-releases-cms/src/admin/presentation/list/`):
- Create `EntryListReleaseConfig.tsx` (column and row action), `EntryReleaseCell.tsx`, `EntryRowMenuItems.tsx`, `EntryPublishGate.tsx` (decorates `Browser.Entry.Action`, name `"status"`), `EntryBulkPublishGate.tsx` (decorates `Browser.BulkAction`, name `"publish"`), `EntryLockGate.tsx` (decorates `Browser.Entry.Action`, names `"edit"` and `"delete"`)
- Test: `__tests__/admin/list/<Name>.test.tsx`; copy the setup of `workflows-cms/src/admin/Components/CmsEntriesList/CmsReviewPublishEntryAction.test.tsx` and `BulkPublishGate.test.tsx`

**Interfaces:** Consumes: `ReleaseCell`, `ReleaseMenuItems`, `BlockedByRelease`, `useTargetRelease`.

- Column `release`, header "Release", `before={"actions"}`, inside `IsModelPublishable`, for the target of the row and not only its latest revision.
- "Status" of a row: when it would show "Publish" and publishing is blocked, the disabled item takes its place. "Unpublish" stays as it is.
- **While Running** (1j), and during a retry or undo: "Edit" is disabled when the row shows the marked or locked revision (`blocksEditing`), "Delete" for every revision (`blocksDeleting`), and, only while Running, "Withdraw from release" (task 2). `BlockedByRelease` keeps the label of the action, which is "Trash" for entries and pages. A user without the right still sees no item. The reasons are those of `BlockedActionText`. The title of the row still opens the read-only editor.
- Bulk "Delete" is not gated: the API refuses the locked entries, and the report of the bulk action shows its message per entry.
- Bulk "Publish": disabled when a selected row is blocked. The gate asks for the states of the selected rows, so it also works when the column is hidden. With "select all", entries that are not loaded cannot be checked; see "Known limits".
- The gates of `workflows-cms` wrap the same actions. Both return the element they were given when they have nothing to block, so the order does not matter.

- [ ] **Step 1: Write the failing tests**
  - "shows the release state per row, with one request for 50 rows"; "folder rows show `-`"; "loading more rows asks only for the new ones"
  - Row menu: "marks a draft"; "offers Withdraw for a marked entry"; "offers both when the latest revision is not the marked one"
  - Publish: "is disabled with a reason for the marked revision"; "is available for a newer draft when the marked revision will be published"; "is disabled for every revision when the entry will be unpublished"; "Unpublish is not affected"
  - Running: "Edit is disabled with This revision is locked, Delete and Withdraw with Locked while the release runs, for the marked revision"; "Edit works for another revision; Delete, Withdraw and Mark do not"; "a user who may not edit or delete sees no disabled item"; "during a retry or undo Edit, Delete and Publish are disabled with Locked during retry or undo, and so is Mark eligible, for an entry in no open release; an eligible one can be withdrawn"; "in Draft and Scheduled Edit and Delete are not affected"
  - Bulk: "the report names the entry that is locked while its release runs, and the others are trashed"; "one blocked entry in the selection disables Publish"; "a selection without one does not"; "Unpublish, Move and Delete are not affected"
  - "with the workflows gate as well, Publish is offered only when both allow it", in both orders
  - "the column is missing for a model without publishing and without the license"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement. Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Check in a running admin** with a licensed project: mark, withdraw and edit an entry from the editor and the list, with and without a workflow, and compare with 1a–1e, 1g–1j and 5e. For 1i and 1j, use a release with a step that waits. Write down what differs.
- [ ] **Step 6: Commit** `feat(content-releases-cms): show and change the release state in the entry list`

**The CMS part is complete here.** The next tasks need phase 6.

### Task 6: One read-only source in the page editor

**Files:**
- Modify `packages/app-website-builder/src/editorSdk/Editor.ts`
- Modify `packages/app-website-builder/src/BaseEditor/defaultConfig/Content/Preview/KeyboardShortcuts.tsx`
- Modify `packages/workflows-wb/src/admin/Components/PageEditor/PageReadOnlySync.tsx`
- Test: `packages/app-website-builder/src/editorSdk/Editor.readOnly.test.ts`, `KeyboardShortcuts.test.tsx` next to the component; extend `packages/workflows-wb/src/admin/Components/PageEditor/PageEditorLayout.test.tsx`

**Interfaces:** Produces, on `Editor`:

```ts
/** Each source switches only its own lock. The editor is read-only while its document is, or while any source says so. */
setReadOnly(source: string, isReadOnly: boolean): void;
```

Today `PageReadOnlySync` writes `state.isReadOnly` from the options and the review alone, so it would undo any lock of another package. It now calls `editor.setReadOnly("workflows", !allowsEditing)` and no longer reads the options. The editor computes `state.isReadOnly` from `getEditorOptions().isReadOnly` and all sources, and changes the state only when the result changes. Everything that reads `state.isReadOnly` (canvas, panels, autosave, `Ui.IsReadOnly`) stays as it is.

`KeyboardShortcuts` does not read it today: Delete, Backspace, undo and redo change a locked canvas. Nothing is saved, but the canvas then differs from the stored page. These four keys now do nothing while `state.isReadOnly`; Escape still works. This also fixes pages locked by a review.

- [ ] **Step 1: Write the failing tests**
  - "is read-only while any source is": `a` on, `b` on, `a` off → still true; `b` off → false
  - "a source cannot unlock a read-only document": options `isReadOnly: true`, `setReadOnly("a", false)` → true
  - "the same value twice notifies nobody"
  - "Delete, Backspace, undo and redo do nothing on a read-only canvas, and work again after it is unlocked"; "Escape always deselects"
  - "a review that allows editing does not remove another lock": `setReadOnly("contentReleases", true)`, then the review changes to one that allows editing → still read-only
  - The existing table of `PageEditorLayout.test.tsx` stays unchanged and passes
- [ ] **Step 2: Run them.** Expected: the new ones FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them**, then `PageEditorAutoSave.test.tsx` and `publishMatrix.test.tsx` next to `PageReadOnlySync.tsx`, and `packages/workflows-wb/src/admin/editorGlue.wiring.test.tsx`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(app-website-builder): compose the read-only state of the page editor from several sources`

### Task 7: Page editor and page list

**Files** (in `packages/content-releases-wb`):
- Modify `src/ContentReleasesWb.tsx`, `package.json`, `vitest.config.ts` (svg alias); create `src/admin/Extension.tsx`
- Create `src/admin/domain/WbPageReleaseTarget.ts`, `src/admin/features/boundWorkflow/useHasWorkflow.ts` (namespace `wb.page`, the value of `workflows-wb/src/shared/WB_PAGE_NAMESPACE.ts`; not `WB_PAGE_APP` of `app-website-builder/src/constants.ts`, which is `wb:page`, the folder type)
- Create `src/admin/presentation/pageEditor/`: `PageReleaseBar.tsx` (decorates `Ui.TopBar.Layout`), `PageReleaseReadOnlySync.tsx` (decorates `Ui.Layout`), `PageReleaseMenuItems.tsx` (`Ui.TopBar.DropdownAction`, name `"release"`), `PagePublishGate.tsx` (decorates `Ui.TopBar.Action`), `RevisionListPresenterReleaseDecorator.ts`, `PageScheduleNotice.tsx`
- Create `src/admin/presentation/pageList/`: the same parts as task 5, for `PageListConfig`: column `release`, row action `"release"`, gates for `"changeStatus"`, `"edit"`, `"delete"` and the bulk action `"publishPages"`
- Test: `__tests__/admin/pageEditor/<Name>.test.tsx`, `__tests__/admin/pageList/<Name>.test.tsx`; copy `workflows-wb/src/admin/testing/WbEditorHarness.tsx` and `createPageEditor.ts`

**Interfaces:** Consumes: `Editor.setReadOnly` (task 6), tasks 1–3, `useCreatePageRevisionFrom`.

- The target comes from the document: `targetId` from `entryId`, `revisionId` from `id`, `isLocked` when the status is not `draft`.
- The bar uses `layout: "strip"` and sets `data-affects-preview="height"`, as `PageReviewBar` does, so the canvas is measured again, also when the second bar appears or goes.
- `PageReleaseReadOnlySync` calls `setReadOnly("contentReleases", locksForm)`. Autosave stops by itself, because it reads `state.isReadOnly`.
- `PagePublishGate` hides `"buttonPublish"` and `"buttonWorkflowPublish"` when `blocksPublishing`. The second is needed because the workflows button is shown on a read-only canvas too.
- A read-only canvas also shows "New Revision". It is hidden for a marked draft without a workflow, where "Edit revision" is the way to edit. It is also hidden while the release state loads, as `PageNewRevisionDecorator.tsx` does for the review; otherwise it would flash on every draft, whose canvas is locked until then. Everywhere else it stays.
- "Mark eligible for release" is disabled while `state.autoSaving` is set, and while `WbPageLoadingRepository.isLoading(loadingActions.update)`, which `UpdatePageUseCaseWithLoading` sets. The first flag alone is not enough: `PageAutoSave.tsx` clears it about when the delayed save starts, and with several quick changes even before. That gap stays open for a moment. Whenever a save ends, the state of the page is read again, so a save that still slipped in and withdrew the page is shown.
- The page editor has no item to delete the page, so there is nothing to disable in its menu. "Delete revision" in its revisions drawer stays enabled and shows the API's message (`useRevision.tsx`).
- List rows are selected by `entryId`, not by `id`.

- [ ] **Step 1: Write the failing tests**
  - `WbPageReleaseTarget`: `{ type: "wbPage", targetId: "page-1", revisionId: "page-1#0002", modelId: null }`
  - "a marked draft is read-only and shows the bar; after withdrawing it is editable and has Publish again"
  - **"neither package unlocks what the other locked"**: the four combinations of review and release lock, each lock released in both orders → editable only when both are gone
  - "the workflows Publish button is hidden for a marked, approved page"; "New Revision is hidden for a marked draft without a workflow, and shown for an approved one"; "New Revision does not appear while the state loads"
  - "Edit revision on a published page creates a revision, opens it and withdraws nothing"
  - "after one change, marking is disabled until the save has ended", also after `autoSaving` was cleared; "a page that a late save withdrew no longer shows as marked"
  - Revisions drawer, schedule notice and all list tests of task 5, for pages
  - "during an undo a page in another Draft release shows both bars; after withdrawing, the locked revision stays read-only and another one can be edited"
  - "without the license the editor and the list are unchanged"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them**, then `packages/workflows-wb/src/admin/pageListGlue.wiring.test.tsx` and `packages/workflows-wb/src/admin/editorGlue.wiring.test.tsx`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases-wb): mark, withdraw and lock pages`

### Task 8: Redirects

**Files:**
- Modify in `packages/app-website-builder/src/presentation/redirects/RedirectList/`: `components/EditRedirectDialog.tsx`, `abstractions.ts` (`canSave: boolean` on `IEditRedirectViewModel`), `EditRedirectPresenter.ts` (`canSave` is true when nothing is loading); create `components/EditRedirectDialogContent.tsx`, `components/EditRedirectDialogFooterStart.tsx`; export both with `EditRedirectPresenter` from `src/exports/admin/website-builder/redirect/list.ts`. Also `configs/Browser/RedirectAction.tsx`: `BaseRedirectAction` becomes `makeDecoratable("RedirectAction", …)`, as in `pages/PageList/configs/Browser/PageAction.tsx`
- Create in `packages/content-releases-wb`: `src/admin/domain/WbRedirectReleaseTarget.ts`; `src/admin/presentation/redirects/`: `RedirectReleaseContent.tsx` (decorates `EditRedirectDialogContent`), `RedirectReleaseAction.tsx` (decorates `EditRedirectDialogFooterStart`), `EditRedirectPresenterReleaseDecorator.ts`, `RedirectListReleaseConfig.tsx`, `RedirectLockGate.tsx` (decorates `Browser.Redirect.Action`, names `"edit"` and `"delete"`), `RedirectScheduleNotice.tsx`, `feature.ts`
- Test: extend `packages/app-website-builder/src/presentation/redirects/RedirectList/RedirectDialogsPresenter.test.ts`; `packages/content-releases-wb/__tests__/admin/redirects/<Name>.test.tsx`

**Interfaces:** Produces the decoratable `RedirectAction` and the two slots:

```tsx
interface EditRedirectDialogContentProps { redirect: RedirectDto | null; isDirty: boolean; children: React.ReactNode }
export const EditRedirectDialogContent = makeDecoratable("EditRedirectDialogContent", ({ children }) => <>{children}</>);
interface EditRedirectDialogFooterStartProps { redirect: RedirectDto | null; isDirty: boolean }
export const EditRedirectDialogFooterStart = makeDecoratable("EditRedirectDialogFooterStart", (_: EditRedirectDialogFooterStartProps): React.ReactElement | null => null);
```

`EditRedirectDialog` puts the form inside the first, passes the second as the `info` prop of `Dialog`, which renders on the left of the footer (`admin-ui/src/Dialog/components/DialogFooter.tsx`), and disables "Save" when `canSave` is false.

- **1f, D115:** a marked redirect shows the release bar at the top of the body, with `hasActions` false, and during a retry or undo also the second one when it is eligible or in another open release. The footer has the `ReleaseActionButton` on the left: "Mark eligible for release" or "Withdraw from release".
- A marked or locked redirect (`locksForm`) locks the form with a `fieldset` and `inert`, and the presenter decorator returns `canSave: base && !locksForm`; `save()` returns false. Withdrawing from the footer asks, withdraws and unlocks the form, unless a retry or undo still locks it. There is no editing warning and no "Edit" action.
- `WbRedirectReleaseTarget` removes the revision suffix: the list's `redirect.id` is `<id>#0001`. `isLocked` is false, `revisionNumber` null, `hasWorkflow` false, and the title is `redirectFrom`.
- List: the column `release` and the row action `"release"`. There is no publish action in the list, so there is no gate for it: turning a redirect on or off happens in the dialog, which is locked. While Running and during a retry or undo, "Edit" and "Delete" are disabled; "Withdraw from release" only while Running, as in task 5. Bulk "Delete" shows the API's refusal in its report.
- Marking is disabled while the form is dirty.

- [ ] **Step 1: Write the failing tests**
  - `app-website-builder`: "the dialog is unchanged without a decorator", footer included; "the footer slot is left of Cancel and Save"; "Save is disabled when `canSave` is false"; the existing dialog tests pass
  - `WbRedirectReleaseTarget`: id `"abc#0001"` → `targetId` `"abc"`, `revisionId` null
  - "an unmarked redirect shows the button in the footer and no bar, and the confirmation says that it will be turned on, or off when it is enabled"
  - "a marked redirect shows the bar without a revision number, a button or a warning, is read-only and cannot be saved"
  - "withdrawing from the footer asks, and unlocks the form with its values unchanged"
  - "a redirect with its own schedule has a disabled button with the reason as a tooltip"
  - "while Running the dialog shows the bar with the lock and a disabled Withdraw button with its reason, and cannot be saved"; "… and during a retry or undo a disabled Mark button with Locked during retry or undo when it is not eligible; an eligible one shows both bars, can be withdrawn from the footer, and the form stays locked"
  - "marking is disabled for a dirty form"; "a user who may not edit the redirect sees no button": reason `Target/NotAuthorized`
  - List: cell states and row menu; "while Running Edit is disabled with This redirect is locked, Delete and Withdraw with Locked while the release runs"; "during a retry or undo Edit, Delete and Mark with Locked during retry or undo"; "the row actions are unchanged without a decorator"; schedule notice for `WebsiteBuilder/Type/redirect`
  - "without the license the dialog and the list are unchanged"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement. Step 4: Run them**, then `RedirectListPresenter.test.ts` of `app-website-builder`. Expected: PASS.
- [ ] **Step 5: Check pages and redirects in a running admin**, as in task 5, step 5, with an approved page as well.
- [ ] **Step 6: Commit** `feat(content-releases-wb): mark, withdraw and lock redirects`

## Known limits

- Bulk "Publish" with "select all" in the CMS runs on the server for every matching entry. Marked entries that are not loaded in the list are published then. The release skips them as already published (spec section 2). Blocking "select all" whenever rows are not loaded would take the action away from everybody.
- "Unpublish" of marked content is not blocked. Spec section 2 names publishing only.
- The state in an open editor or list changes only after the user's own actions, or when it is opened again. So neither the lock at the start of a run, retry or undo nor its end appears by itself. The API refuses what is no longer possible. For "Trash entry" in the entry editor and "Delete revision" in its drawer, `app-headless-cms` then shows no message: these two presenter methods return only false.
- Bulk "Trash" with "select all" in the CMS runs in the background and has no report. Entries that are locked by a run, retry or undo stay, and the user is not told.

## Done when

- [ ] Screens 1a–1j and 5e work for entries, pages and redirects, as in D115 and D118–D122.
- [ ] No combination of review lock and release lock makes a locked form editable (tasks 4, 6, 7).
- [ ] Without the license, the three editors, the three lists and the schedule dialog render as before.
- [ ] `yarn check -p` passes for `content-releases`, `content-releases-cms`, `content-releases-wb`, `app-website-builder`, `workflows-wb` and `app-scheduler`.
