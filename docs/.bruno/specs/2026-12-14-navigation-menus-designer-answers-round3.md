# Navigation menus — designer answers round 3 (questions 128–137, 2026-12-14)

Questions: roadmap "Plan 9: texts and behaviour to confirm" (128–136) and plan 10 texts (137).

## 128
Right, the copies don't follow. Unpublishing an original only unpublishes the original. Don't mention a switch to Draft. Do add one sentence so the user isn't left guessing:
"Its language copies stay published."

## 129
Right. Keep both texts:
- "The live revision can't be deleted."
- "You're editing this revision."

## 130
Right. Ask for confirmation whenever child nodes move, even if no field is lost.
- Several children: "Its <n> child nodes move up one level. The title and custom fields stay."
- One child: "Its 1 child node moves up one level. The title and custom fields stay."

## 131
Right: "Hidden on the website with its 1 child node." With 0 children: "Hidden on the website."

## 132
Right, Unpublish stays in the ⋯ menu of the live revision. Full menus:
- **Live revision:** Open, Unpublish — separator — Delete revision (disabled: "The live revision can't be deleted.")
- **Revision open in the editor** (usually the latest draft): Open — separator — Delete revision (disabled: "You're editing this revision."). No "Roll back to this revision"; it's already the current one.
- **Any other revision:** Open, Roll back to this revision — separator — Delete revision.

## 133
Yes, show a toast in both places: "<title> deleted." For a copy: "<title> (<language>) deleted." From the editor, go back to the menu list and show the toast there.

## 134
Right: "Live" is success-light, like the other Published Tags.

## 135
Right, leave those lines out. In the editor's blocked-delete dialog, each copy line shows the language name with Detach / Delete. No status line.

## 136
No. Keep the cause sentence and end with the edits sentence instead:
"<cause sentence>. Reload to see the current version. Your unsaved edits are listed below so you can redo them."
"Reload to see the current version, then try again." is only for a rejected publish, unpublish, rollback or delete with no unsaved edits.

## 137
Wording is right:
- "Choose a model." (CMS model, entry and entry list nodes)
- "Choose an entry." (CMS entry node)
- "Choose a page." (page node)
- "Enter a URL." (external link node)

Show it as the field's error (red border plus the text under the field), and move focus to the first field in error on save.

## Status (plan 11, 2026-12-14)

- 129, 130, 131, 134: no change needed (code already matched).
- 128: DONE (`a850d61694`, `58d84544f4`): the sentence shows only for an original with at least one published copy.
- 132, 135, 136: DONE (`a850d61694`). 135 applies to the list's blocked dialog too (shared dialog).
- 133: DONE (`1e3d66e662`, `821cadc76e`).
- 137: texts DONE in plan 10 (`3f88d3cf07`); focus on the first field in error DONE (`17395c2ed1`, `58d84544f4`). Our own fields are marked (title, model, entry, page, URL, and since plan 12 the list forms' conditions, sort and limit); Folder, the WB sort control and third-party node types get no focus.
- Browser check on dev (2026-12-14): focus, revision menus, unpublish text, delete toast and blocked dialog pass, no console errors.
- DONE in plan 12 (`3ae98fd4b1`), was question 138: while viewing an older revision, the latest draft's row shows "Roll back to this revision" disabled with "Open the latest revision to publish." (publish acts on the latest revision). Answer 132 lists it as enabled.
- Plan 12 (`docs/.bruno/plans/2026-12-14-navigation-menus-12-leftovers.md`): the latest draft can be published from an older revision ("Publish revision <n>?", toast "Menu published."); a rejected write of another revision while viewing shows only a toast; list form fields get focus (`f324f682d4`).
- Open (question 139): the drawer item on the latest draft reads "Roll back to this revision", but its dialog and toast say "Publish revision <n>?" and "Menu published.".
- Plan 12 browser check on dev (2026-12-14): publish of the latest from an older revision (dialog, toast, header "Unpublished", header Publish reason) and focus on a rejected raw filter (`where` textarea) pass; no console errors. Open question 141: the drawer tags the replaced revision "Draft" while the header says "Unpublished".
