# Navigation menus — designer answers round 5 (questions 142–144, 2026-12-14)

Questions: roadmap "Plan 14: questions for the designer" (142–144).

## 142
Block Save and show a field error on the row. Never drop a row silently.
- The value field gets the error. The text depends on the input:
  - text or number: "Enter a value."
  - select or multi-select: "Choose a value."
  - date: "Choose a date."
- Focus moves to the first row in error, as for other field errors (answer 137).
- Exceptions: operators that take no value ("is empty", "is not empty") never get this error.
- A brand-new row with no field picked yet: remove it on save, without an error. Nothing was entered, so nothing is lost.

## 143
Let the drawer close. Opening a revision is the end of that task, and the editor header shows which revision is open. Two details:
- Opening a revision when you have unsaved edits shows the leave guard first.
- While an older revision is open, the header has a "Back to latest" action, so the user doesn't need the drawer to return.

## 144
Show them, but disabled, with the tooltip "Open the latest revision to use this." Hidden actions make people think the feature is missing.
- Detach, Duplicate as new menu and Delete menu act on the whole menu, so they are disabled while an older revision is open.
- Actions that act on the revision being viewed stay enabled: Publish this revision / Roll back to this revision, Copy node id.
