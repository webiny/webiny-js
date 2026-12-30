# Content Releases: merged specification

Status: **approved** (2026-12-23), including the release steps (section 6, D114). D115–D127 were added afterwards from the designer's answers and decisions of the owner. The code of each phase is written only after the plan of that phase is approved.

This spec merges the functional decisions ([decisions.md](./decisions.md), D1–D127) with the design:

- [Design canvas](https://claude.ai/artifact/ENsiwoUtXgK1yH22zhYwRC): screens, referenced below by number (1a, 4b, …).
- [Design spec](https://claude.ai/artifact/Chsm9VDZRFkEpcEKoUkbrx).

Where the design differs from this spec, this spec applies. The differences are listed in [Design status](#design-status). In `decisions.md`, later decisions override earlier ones.

## 1. Summary

A content release is a named batch of content changes that run together, now or at a scheduled time. One release can publish some items and unpublish others.

Targets: Headless CMS entries (any model with publishing enabled), Website Builder pages, Website Builder redirects.

**Redirects are on/off items.** They have no revisions, drafts or workflow. A disabled redirect is marked to be turned on, an enabled one to be turned off. In this spec, "publish" and "unpublish" mean turning a redirect on and off, and rules about revisions, rollback, approval and validation do not apply to redirects. A release cannot change the target of an enabled redirect; that takes two redirects, one turned off and one turned on.

A release runs items one by one through the existing publish and unpublish use cases. It is not a transaction, and visitors can see a mix of old and new content while it runs.

### Terms

| Term | Meaning |
| --- | --- |
| Content user | Has the publish right on a target (redirects: the edit right). Marks revisions eligible and withdraws them. |
| Release manager | Has "Manage releases". Builds, checks, schedules, runs and undoes releases. Needs no access to the content. |
| Link record | One marked target. It is either in the eligible list or in one release. |
| Publishing user | The content user who marked the item. The run, retries and undo are attributed to this user. |
| Open release | A release that has not finished: Draft, Scheduled or Running. |

## 2. Marking content eligible

### Entry points

- The ⋯ menu of the CMS entry and WB page editors, and the WB redirect edit dialog.
- The row menu of the CMS entry, WB page and WB redirect lists.
- One item at a time. There is no bulk action.

### Conditions

"Mark eligible for release" requires all of these:

- the "Mark content eligible" permission;
- the publish right on the target (redirects: the edit right). It covers both actions, so whoever can publish may also mark live content for unpublishing;
- write access to the folder of the target, as publishing directly requires;
- the target has no publish or unpublish schedule of its own;
- no release that contains the target is Running, and no retry or undo is changing the target (section 7);
- only when the release will publish it: the revision passes validation, and is approved where a workflow is bound to its model or page.

Rights are checked only here. The run, retries and undo do not check them again.

When the action is not possible, the menu shows:

| Cause | Menu item |
| --- | --- |
| Permission, publish right or folder access missing, or the model has no publishing | Not shown |
| The form has unsaved changes | Disabled |
| Workflow approval missing | Disabled. In the editor (1a) without a reason, because the review bar explains it; in lists with "Needs approval first" under it |
| Validation fails | Disabled, with "Fix validation errors first" under it |
| Own publish or unpublish schedule (1g) | Disabled, with "Has its own publish schedule" under it, or "Has its own unpublish schedule". With both, the publish text |
| The release of the target is Running, for a revision other than the marked one | Disabled, with "Locked while the release runs" under it |
| A retry or undo is changing the target | Disabled, with "Locked during retry or undo" under it |

Redirects are edited in a dialog without a ⋯ menu (1f). There, "Mark eligible for release" or "Withdraw from release" is a ghost button on the left of the dialog footer, and the release bar is at the top of the dialog body. The bar has no withdraw button of its own there. The form is read-only while the redirect is marked, without an editing warning or "Edit" action; withdrawing unlocks it. When the redirect has its own schedule, the button is disabled, can still get focus, and shows the reason as a tooltip.

### Confirmation (1b)

- The text depends on the revision's state. For a draft or unpublished revision it says the release will publish it. For a live revision it says the release will unpublish it, if the release publishes content (section 6), and that release managers decide when it is unpublished, not published.
- Without a workflow it also says that editing removes eligibility, unless the revision was published before and is locked.

### While a revision is eligible or in an open release

- A release bar above the editor form shows the state (1c, 1e) and a "Withdraw from release" button. The release name links to the release for users with "View releases".
- The lists show the same state in a Release column, with the same link rule.
- The form is read-only. Without a workflow, a warning offers "Edit revision", which withdraws the item and unlocks the form. If the revision was published before, it is locked, and "Edit revision" creates a new revision instead. With a workflow, the approved revision is already locked, so there is no warning or action.
- The marked revision cannot be published directly from the editors or lists; it must be withdrawn first. Other revisions of the target can, if the release will publish the target; the check then warns that the release replaces a newer live revision. If the release will unpublish the target, no revision of it can be published directly. The API still allows direct publishing. If the marked revision is published that way, the release skips the item. If another revision is published, the release replaces it with the marked one, or takes it offline when the item is an unpublish. Known limit: "select all" in the bulk publish of CMS entries can still publish marked entries that are not loaded in the list.
- No revision of the target can be scheduled on its own, in the admin or through the API. The individual scheduling dialog (1h) says that the content is eligible, or in which release it is, and asks to withdraw it first. Its date, time and "Schedule" are disabled.
- Any update to an eligible draft or redirect withdraws it, also through the API or in another tab. Changes made by the release itself do not count.
- While the release is Running, its items cannot be withdrawn, no revision of them can be marked or published from the admin, and updating or deleting them (also moving them to the trash, or deleting a single revision) is refused, through the API as well. Editing is refused for the marked revision, deleting for the whole target and each of its revisions. The editor shows the marked revision read-only, and the release bar has no actions (1i). "Withdraw from release" is disabled in the ⋯ menu, in the footer of the redirect dialog and in the lists; so are "Delete" and, in the lists for the marked revision, "Edit" (1j). The reason is "Locked while the release runs", for "Edit" "This revision is locked" (redirects: "This redirect is locked"). The same applies to content that a retry or undo of a finished release is working on (section 7), and it cannot be scheduled on its own either. If it is eligible or in another open release, it can still be withdrawn from there: the editor shows a second release bar for that release, with "Withdraw from release" (1e). The reason in the lists is "Locked during retry or undo".

### Withdraw

- Available at any time before the release runs. Asks for confirmation (5e), with separate texts for: eligible only, in a Draft release, in a Scheduled release.
- Deletes the link record. If it was in a release, the check reruns and the release's recipients are notified. A Scheduled release returns to Draft.

### Marking another revision

- A target has at most one open link record. Marking another revision of the same target updates that record (revision, action, publishing user and display data), and the record keeps its place. If this changes the action, for example from unpublishing the live revision to publishing a new draft, the dialog says so. The dialog also names the replaced revision and its release, and says when the release returns to Draft.
- If the record is in a release, the effects are the same as for a withdrawal, with the "revision replaced" notification.

## 3. Eligible content (screen 2)

- Lists the link records that are not in a release. Columns: Content (title, plus model or path), Type, Revision ("-" for redirects), Marked by, Marked.
- Search by title. Filters: Type (several), Model (several; hidden when Type excludes entries), Action, Marked by, Marked from, Marked to. Search, filters, sorting and paging run on the server.
- The list reads only link records. Filter options come from the link records too.
- Row menu:
  - **Add to release…** opens the dialog in 2b.
  - **Open content** is always enabled. A user without access gets the normal 404.
  - **Remove eligibility** needs "Manage releases", asks for confirmation, and notifies the user who marked the item.
- Records do not expire.

## 4. Building a release

### Release list (screen 3)

- Columns: name and creator, status, run time, number of items with how many are published and unpublished, check result.
- Search by name and filter by status (several). A line under the status shows the context, such as progress ("Undoing · 12 of 45"), failed items, the step that stopped the release, the number of failed steps on a Released release, and on a Draft "Last run failed" or, after a failed attempt to schedule, "Not scheduled".

### Settings

| Setting | Rule |
| --- | --- |
| Name | Required. |
| Run time | Optional on a Draft, where it is only a planned time. Must be in the future to schedule. |
| Early check | 15 minutes, 30 minutes (default), 1 hour or 4 hours before the run time. |
| Notify | Users to notify, at most 100. Default: the recipients from the global settings, or the current user when none are set. The default is copied when the release is created. An empty list on a release notifies nobody. Users without "View releases" can be chosen: they are notified, but cannot open the release. |
| If items fail | "Keep what succeeded" (default) or "Revert everything". See section 6. |
| Steps | An ordered list of what the run does. A new release starts with the default steps from the global settings, initially only "Release Content". See section 6. |

### Items

- Added from the eligible list (2b, one item, also into a new release) or from the release (4c, several items). Only Draft and Scheduled releases accept items. There is no item limit.
- An added record leaves the eligible list. A removed record returns to it.
- The action is derived when the target is marked, never chosen: a live revision is unpublished, a draft or unpublished revision is published. It changes only when the target is marked again.
- A publish item is pinned to its revision. An unpublish item takes whichever revision is live offline.
- Item row menu: "Open content" always, and "Remove from release" on Draft and Scheduled. On a Scheduled release, removing asks for confirmation (5i), because the release returns to Draft. No menu while Running.
- When a release finishes, its items stay with it, also when it ran without "Release Content". They are no longer open, so the content can be marked again.

### Changes to a Scheduled release

| Change | Effect |
| --- | --- |
| Items added, removed, withdrawn or replaced; run time, early check or steps changed | Schedule cancelled, back to Draft. The run time is kept. The check must pass before rescheduling. |
| Name, recipients or "If items fail" changed | None. |
| Something outside the release changed (revision or entry deleted, approval taken back, target published or unpublished outside the release) | Stays Scheduled. The check resets to "not checked". |

### Delete and clone

- Only Draft releases can be deleted (5f). Their items return to the eligible list.
- Only Released, Partially released and Reverted releases can be cloned. A clone is a new Draft with the same settings and items. Each item keeps its original action and publishing user.
- Items whose target is already eligible, in another open release, or has its own schedule are left out of the clone and listed to the user.

## 5. Readiness check

The result is passed, failed or not checked, with a timestamp and a result per item. It is separate from the release status.

| Finding | Severity |
| --- | --- |
| Revision deleted | Error |
| Whole entry, page or redirect deleted, with its own message ("The page was deleted") | Error |
| A step is no longer available | Error |
| Validation fails | Error |
| Revision edited after it was marked, when the automatic withdrawal did not happen | Error |
| Workflow approval missing, where a workflow is bound | Error |
| Pinned revision is older than the live one, so publishing rolls back | Warning |
| Already published, or already unpublished: the item will be skipped | Warning |
| Revision replaced | Info |

- For unpublish items the check only looks at whether the target exists (error if not) and is live (warning if not).
- For redirects, an edit after marking that did not withdraw the item is an error for both actions.
- Without "Release Content" in the step list, the check looks only at whether the items and steps exist.
- Errors block "Schedule" and "Run now". Warnings do not. A step that is no longer available counts in the number of errors, but not in the item filter.
- The check runs after every change to the release, on "Check release", before scheduling, as the early check and as the final check.
- Changes from outside the release reset the result to "not checked".
- Not checked: references between content, and the publishing user's current rights.

## 6. Scheduling and running

- **Schedule** (5a): requires a passing check, at least one item (only with "Release Content"), and a run time that is far enough ahead for the scheduler (currently 65 seconds).
- **Early check**: runs at the chosen lead time. On failure the recipients are notified and the release stays Scheduled, so it can still be fixed. Many fixes change the release and return it to Draft; it must then be scheduled again. The early check is skipped when its time has already passed at scheduling.
- **Final check**: runs at the run time, and before every "Run now". It also fails while a target of the release is being changed by another release's retry or undo. On failure nothing is published, nothing is retried automatically, and the release returns to Draft with the report. The recipients are notified.
- **Run now** (5c): available on Draft and Scheduled, with at least one item (only with "Release Content"). On a Scheduled release it drops the schedule.
- **Cancel schedule** (5d): returns the release to Draft with its items and run time.
- The confirmations show the steps in order, "If items fail" (only with "Release Content"), counts per action and type, and the warnings. Without "Release Content" they say how many steps run and that no content is published or unpublished.

### Steps

A run goes through the release's steps in order. "Release Content" is the built-in step: it publishes and unpublishes the items. Projects and packages can make further steps available, for example "Build frontend" or "Clear cache".

- The release manager adds, removes and orders the steps per release. There is no order in code. At least one step is required, and each step can be used once per release.
- Every step receives the items of the release. A step can work on them without changing their state, for example clear their cache.
- "Release Content" can be removed. Nothing is published or unpublished then, the release shows its items without an action, and it may have no items at all.
- A step can wait for outside work, such as a frontend build. It is asked again until it has finished or its own time limit has passed.
- The release stays Running, and its items locked, until the last step has finished. Only then does it get its final status.
- Every step has its own result in the run history.

When a step fails, its code decides what happens, separately for each failure:

| Decision | Effect | Release ends as |
| --- | --- | --- |
| Continue | The next step runs. The failure is shown as a warning. | Not affected |
| Stop | No further steps run. The content stays live, and what earlier steps did stays in place. | Partially released, or Draft if "Release Content" was still ahead |
| Revert | The content is put back, and the steps that ran are undone. | Draft, or Reverted with "Retry undo" if some items cannot be restored |

- A step runs as the user who started or scheduled the release.
- During a retry, "stop" always ends as Partially released, and "revert" ends as Reverted. A retry never returns the release to Draft.
- "If items fail" applies only to "Release Content".

### "Release Content"

- Order: CMS entries, then WB pages, then WB redirects. Within each type, publishes run before unpublishes.
- Items run without permission checks and are attributed to their publishing user. Workflow approval is still enforced for publish items.
- Items already in their target state are skipped.
- Each item gets its own result, based on what is actually live: an item that went live but reported an error counts as succeeded, with the error shown as a warning. What happens when an item fails depends on the "If items fail" setting.
- Only one run, retry or undo can be active per release. The release becomes Running before the final check starts.
- The previous live state of each item is saved before the item is changed, so an interrupted run continues where it stopped. If it cannot be resumed, its unfinished items count as failed.
- Without a valid license at the run time, the release does not run and returns to Draft. The recipients are notified. The same happens when the scheduled run cannot be started because of repeated system errors (10 attempts, about 15 minutes).
- There is no limit on how late a scheduled release starts. When the system could not start it at its run time, a later attempt still does, also hours later. After 10 failed attempts the release returns to Draft, as above. Known limit: during a longer outage of the database or the scheduler, the next attempt may not be saved. The release then stays Scheduled. On standalone it is tried again, at the latest after about a day. On AWS it does not start by itself any more, and somebody has to use "Run now" or cancel the schedule.
- The release is locked while it runs, and the detail page shows progress (4e).

### If items fail: "Keep what succeeded"

- The run continues with the remaining items, and then with the next steps. Each step sees which items failed and can decide to do nothing.
- A run with failed items ends as **Partially released**.

### Retry

- Available on every Partially released release, whatever "If items fail" says, within the undo window. Needs "Manage releases".
- The release manager chooses between two ways:
  - **Continue from the failure:** the first step that stopped or has failed items runs again, then all steps after it.
  - **Run all steps again:** the run starts over with the first step.

  When the first step is the one to continue from, both ways are the same and the choice is left out.
- A step that already ran is told its earlier result and decides what to do. "Release Content" handles only the failed items, at the same revisions and as the same publishing users, and never changes items that already succeeded. "Clear cache" simply runs again.
- A retry adds a run to the history. It asks for confirmation and lists the failed items that changed since the run, because only those can be overwritten.
- When no item is failed and no step has stopped, the release becomes Released. Failures with "continue" do not count. A retry does not extend the undo window.

### If items fail: "Revert everything"

- A failing item is retried automatically up to 2 more times before it counts as failed.
- At the first failed item the run stops. Remaining items are not touched, and the finished ones are put back to their state before the run.
- The release returns to Draft with a failure report, and the run stays in its history. The recipients are notified.
- If some items cannot be restored, the release becomes Reverted with "Retry undo" (section 7).
- This is not a transaction: visitors can see new content until it is reverted.

## 7. Undo

- Available on Released and Partially released releases within the undo window, counted from the end of the run. A retry belongs to the run it repeats. The window is 6 hours by default and is changed or turned off in the global settings (section 10). When it is off, undo and "Retry" have no time limit. The length of the window is fixed when the run starts, so later changes to the setting do not affect it. Screens show the computed deadline, never a fixed duration such as "6 hours", and no deadline when the window is off.
- Restores the state from before that run. A run started again after an automatic revert has its own starting state and deadline:
  - a published item returns to its previous live revision, or goes offline if there was none;
  - an unpublished item gets its previous live revision published again;
  - failed and skipped items that did not change are left alone.
- Undo and automatic revert skip workflow approval and validation, because the restored revision was live right before the run.
- Undo restores what is live, not the draft state. A revision that has been published stays locked, so editing it later creates a new revision.
- The confirmation (5b) lists the items that changed after the run. Undo can overwrite those changes. For each item, the list says what changed and, where it is known, who did it, when, and which revision is live now. For an entry or page that is no longer live, for deleted content, and for content that came back from the trash, user and time are not shown. For a redirect that was turned on or off, the list shows who last saved it and when. The retry dialog (5g, 5k) does the same.
- During a retry, undo or automatic revert, the release keeps its status. A second tag shows the activity ("Retrying…", "Undoing…", also for "Retry undo", or "Reverting…"), with the same progress as a run (4e, 4h). The release is locked, and so is the content that the operation can change, by the same rules as while a release is Running (section 2): for a retry the failed items, for an undo the items that the run changed, for a retry undo those still to be restored, and for a retry that reverts everything it puts back, from the start of the revert. The lock starts when the background task has begun, a moment after the click. After a crash it lasts until the operation continues or its lock expires. A retry or undo does not start while one of its targets is in another Running release.
- A step can define its own undo. After the content is put back, the undo of every step that ran is called, in the order of the step list saved with the run. "Build frontend", for example, builds again with the old content.
- A step that is no longer available counts as a failed undo. A retry that needs it is refused.
- If the undo of a step fails, the remaining undos still run. "Retry undo" covers it, and it can be dismissed. After an automatic revert, the release still returns to Draft if the content was restored.
- A release that ran without "Release Content" can be undone only if one of its steps defines an undo.
- An item in the trash cannot be restored to its old revision. If the content comes back from the trash later, the revision that the release published is live again.
- After the undo the release becomes Reverted.
- If some items fail to restore, the release is still Reverted, with an "N failed" tag, a result per item and "Retry undo". "Retry undo" stays available until every item and every step undo is restored or dismissed, even after the undo window. Each failed item and each failed step undo is dismissed on its own row. An item whose previous revision was deleted can only be dismissed.

## 8. Statuses

| Status | Editable | Actions |
| --- | --- | --- |
| Draft | Yes | Check, Schedule, Run now, Add content, Delete |
| Scheduled | Yes (see section 4) | Check, Run now, Cancel schedule, Add content |
| Running | No | None |
| Released | No | Undo (within the window), Clone |
| Partially released | No | Retry and Undo (within the window), Clone |
| Reverted | No | Clone, Retry undo (if items or step undos failed) |

Finished releases cannot be deleted.

Actions a status does not offer are not shown, and neither are "Undo" and "Retry" after the undo window. An offered action that is blocked at the moment is disabled, with the reason.

A Released release with failed steps ("continue") has a second tag with their number, and no "Retry" (4j).

A failed step is shown with a red error icon instead of a check mark, and with "(failed)" or the number of failed items in its label. The steps are shown during an operation, on a Partially released release, on a Released one with a failed step (4b, 4j), and on a Reverted one with unresolved failures (4i).

"Partially released" has a yellow tag with a warning icon and its own entry in the status filter.

**Failure report.** A release that is a Draft because its last attempt to run failed shows an alert at the top of its detail page. This covers a failed final check, an automatic revert, a step that stopped the run before "Release Content", a missing license, and a scheduled run that could not be started because of system errors. The alert says what failed (4g). "View report" opens a drawer with the result of each step and the failed items with their errors, or with the errors of the final check (at most 100). For a missing license or a run that could not be started there is no drawer.

The alert, and "Last run failed" in the release list, are shown only while the release is a Draft. Scheduling the release and cancelling the schedule do not remove the report. It is removed when the next run starts, or when a user with "Manage releases" dismisses it, which removes it for everyone. A run that started its steps stays in the run history. A failed final check, a missing license and a run that could not be started have no entry there, so their report is then gone.

If scheduling fails because the check does not pass or the run time has become too close, the release stays a Draft and says why. This is a separate message: it is not a failed run and does not replace the failure report.

## 9. Notifications

Sent in-app and by email. All emails use one layout (7b) with their own text.

| Event | Recipients | Opens |
| --- | --- | --- |
| Early check failed | Release's Notify list | Release |
| Final check failed | Release's Notify list | Release |
| Run had failed items, a step stopped or reverted it, or it did not start because of a missing license or system errors | Release's Notify list | Release |
| Item withdrawn from a release | Release's Notify list | Release |
| Revision replaced in a release | Release's Notify list | Release |
| Eligibility removed by a release manager | User who marked the item | Content |

There is no notification for a successful run or an undo.

## 10. Permissions and license

"Content Releases access" (8) is No access, Full access or Custom. Custom has three checkboxes:

| Permission | Allows |
| --- | --- |
| Mark content eligible | Mark and withdraw. Also needs the publish right on the target (redirects: the edit right). |
| View releases | See releases, items, check results, run history and the eligible list. |
| Manage releases | Everything on releases and the eligible list. Includes View. |

Everyone with View sees all releases. Actions a user has no permission for are not shown.

Content Releases is a licensed feature. Without the license nothing renders in the admin, and the API rejects release operations.

### Global settings

A settings page (8b), the third entry under "Releases" in the navigation and visible only with "Manage releases", holds:

- the undo window: 1 hour, 6 hours (default), 24 hours or 7 days. It can be turned off, so that undo and retry have no time limit;
- the defaults for new releases: early check, recipients (at most 100), "If items fail", and the steps in order (initially only "Release Content"; at least one, each once). A default step that is no longer available stays in the list, marked "Not available". It can be moved or removed, but not added again. It is still copied into new releases, and their check reports it as an error.

Changing a default does not affect existing releases.

## 11. Data model

Two private CMS models, plus one record for the global settings. All times are stored in UTC.

**Release**: name, status, run time, early-check lead time, recipients, "if items fail" setting, steps in order, check result and time, run history (per run and step: time range, result, counts, failed items with their errors), undo record (who, when, counts), failure report (kind, time, step, errors), creator.

**Link record**:

- source: type, target id, revision id and number;
- display data, copied when the target is marked: title, model id and name, path, marking user's name;
- publishing user, marked time, action;
- status and release id;
- check result: severity and message;
- run result: outcome, time, error, previous live state (revision, or on/off for redirects), undo outcome.

The display data is copied so that lists, search and filters never read the CMS or Website Builder.

## 12. Admin UI

- "Releases" sits in the main navigation between Website Builder and Publishing workflows, with "Releases", "Eligible content" and "Settings" below it.
- Existing admin-ui and app-admin components are used; no new ones are built.
- Search, select, multi-select and date filters are the admin's existing filter components. The ones on the canvas are placeholders.
- The list layout in 1d is a stand-in. Only the Release cell and the row menu items are new.
- The admin shows times in the viewer's browser time zone. Emails show UTC, labelled "UTC".

## 13. Out of scope for v1

Release preview, calendar view, pinning to the latest revision, delivery API changes, bulk marking, reference checks and prompts, and any handling of page experiments (A/B testing).

## Design status

The design is finished (2026-12-29). The designer answered all points (D115, D119, D122, D125) and updated the canvas and the design spec. If the two differ, the canvas applies; where they differ from this spec, this spec applies. Texts that the design does not have are listed under "Provisional texts" in the plans of phases 7, 8 and 9.

Known differences:

- The canvas still calls the name "Partially released" provisional (D124).
- The opened copy of a cloned release (5j) gives the reason why an item was left out, but not the name of the other release or the kind of schedule, because the API does not return them.
- During an undo, items that are not finished read "Waiting", not "Restoring…" (4h), because the start of a restore is not stored.
- There is no filter for waiting items, because the API has none. The filter "Done" on a Running release is called "Changed", as on a finished one.
- The editor offers "Edit revision" also for a marked revision that was published before (section 2); the canvas leaves it out.
- After an undo, items read only "Restored", without what is live again, because the API does not return the earlier state.
- The line under the title of the release detail is the status line of the list. The tooltips of "Undo release" and "Retry" are left out, because the status line or the alert has the deadline.
- The editor shows no bar for a schedule of its own (1g); the reason is in the menu.
- The emails leave out the total number of items and the footer "You get this because …" (7b).
