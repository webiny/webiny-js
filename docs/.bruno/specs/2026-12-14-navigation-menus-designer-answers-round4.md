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
