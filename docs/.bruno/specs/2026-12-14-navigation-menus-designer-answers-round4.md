# Navigation menus — designer answers round 4 (questions 139–141, 2026-12-14)

Questions: roadmap "Plan 12" (139–141).

## 139
Yes. On the latest draft the item reads **"Publish this revision"**, because that's what it does. The dialog and toast match it:
- Dialog: "Publish revision <n>?" / "The live menu is replaced with revision <n>." Actions: Cancel / **Publish** (primary).
- Toast: "Revision <n> published."

Keep "Roll back to this revision" only for older revisions that were live before. Their dialog stays "Roll back to revision <n>?", and their toast is "Rolled back to revision <n>."

## 140
Yes, say more. Show the server message, then a pointer with an action:
"Revision <n> has errors, so it can't be <published|rolled back to>. Open it to see them."
Action: **"Open revision <n>"**. It opens that revision in the editor, with the field errors shown and focus on the first error.
If the server sends no message, show only the pointer sentence.

## 141
Yes. Tag every revision by what it is:
- **Live** (success-light): the revision on the website now.
- **Unpublished** (neutral): it was live before and has been replaced or unpublished. This matches the API and the editor header.
- **Draft** (neutral-muted): it was never published.
- **Current** (neutral, outline if available) goes next to one of the above on the revision open in the editor. It's an extra Tag, not a status.

## Status (plan 13, 2026-12-14)

- 139: DONE (`46b2272a48`, `7248671e5d`). An older revision that was never live and is not the latest gets no publish or roll back item (ruling).
- 140: DONE (`8edb91da6c`, `e792d764dc`). The errors travel to the opened revision as a snapshot. An older revision opens read-only, so it shows the errors and selects the first flagged node but takes no focus (ruling). Node plus settings errors also show the "Open" settings toast.
- 141: DONE (`46b2272a48`). Unpublished uses `neutral-light`, Current `neutral-base-outline`. All three storages store "unpublished" on a replaced live revision.
- Fixed on the way: a rejected roll back from the latest editor no longer puts the older revision's errors on the latest tree.
- Browser check on dev (2026-12-14): tags, row items, "Revision 3 published.", rollback dialog and toast, delete toast pass; no console errors. The error pointer was not reproducible in the browser (unit tests cover it).
