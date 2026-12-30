# Content Releases — designer brief

Content Releases let a team publish and unpublish many pieces of content together, now or at a scheduled time. Example: a campaign goes live at 10:00 Friday (30 pages and 50 CMS entries published) while the previous campaign's pages and redirects are taken down. Full functional description: [overview.md](./overview.md).

We need designs for the screens and states below. The functionality is agreed; layout and interaction are yours. Questions back to us are welcome.

## Two roles

- **Content user**: works in the CMS and Website Builder. Marks a finished revision as "eligible for release". Does not decide when it goes out.
- **Release manager**: works in a new admin "Releases" section. Groups eligible content into releases and runs or schedules them. May have no access to the content itself.

## Screens and states

### 1. Content side: mark eligible (CMS entry editor, WB page editor, WB redirect editor)

- "Mark eligible for release" action in each editor and in the row menu of each list (CMS entries, WB pages, WB redirects). One item at a time; no bulk action.
- Confirmation dialog.
- Disabled, with the reason shown, when the revision fails validation or still needs workflow approval.
- Small release-status indicator in the editor: "eligible for release", "in release X, draft", or "in release X, scheduled for <time>". It links to the release.
- "Withdraw" action while the item is eligible or in a release that has not run.
- Editing an eligible revision silently removes its eligibility. The editor should make that clear before the user edits.

### 2. Eligible list (Releases section)

- Rows: content title, type (entry/page/redirect, plus model name), revision, marked by, marked when ("3 days ago").
- Row actions: add to a release, open content, remove.

### 3. Release list

- A plain list (no calendar): name, status, run time, item counts, check result.
- Statuses: Draft, Scheduled, Running, Released, Reverted.

### 4. Release detail

- Settings: name, run time (optional), early-check lead time (default 30 minutes), notification recipients (default: me).
- Items: title, type, revision, action (publish or unpublish, set automatically), publishing user, warnings or errors per item. After a run: the per-item result.
- Readiness check: passed / failed / not checked, with a timestamp and per-item reasons. It runs automatically on every change; there is also a "Check release" action.
- Actions: run now, schedule, cancel schedule, check, clone, delete (Draft only), undo (Released only, within 6 hours).
- Locked, read-only look for Running, Released and Reverted.

### 5. Dialogs

- **Run / schedule confirmation**: counts per type (publish/unpublish), warnings, run time.
- **Undo confirmation**: lists items changed since the run that will be overwritten.

### 6. Item warnings and errors to show

- Error, blocks the release: revision or entry missing; validation fails; workflow approval missing.
- Warning, does not block:
  - publishing will roll back to an older revision;
  - already published, will be skipped;
  - already unpublished, will be skipped.

### 7. Notifications (in-app and email)

- Early check failed (before the scheduled time).
- Final check failed (nothing went out).
- Release finished with failed items.
- An item was withdrawn from a release.
- An item's revision was replaced in a release.

### 8. Permissions screen

- Content Releases: none / read only / management.

### 9. Not licensed

- Without the license, everything above is hidden.

## Open question for design

When some items fail during a run (there are no transactions), what does the release look like? The current leaning is: continue with the rest, show per-item results, and offer "retry failed". We would like your take on how this is shown and what status the release gets.
