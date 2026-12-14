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

## 145
Keep the row and check it at Save. Don't block selecting another node, because the editor is one form for the whole menu and moving between nodes is normal while editing.

- **Keep the row:** an incomplete row is part of the menu's unsaved edits, the same as any other field change. It stays when the user selects another node and comes back.
- **Mark the node:** while it has an incomplete row, the node's tree row shows a warning Tag "Incomplete". The node counts in the unsaved-edits list as "<node title> · Condition without a value".
- **On Save:** run the check from answer 142 across all nodes. If any row fails:
  - Saving is blocked.
  - The editor selects the first node with an error and focuses the row's value field, with "Enter a value." (or "Choose a value." / "Choose a date.").
  - Toast: "Fix the errors before saving."
  - Other nodes with errors keep their tree Tag, now "Fix errors" (destructive), so "Next flagged" reaches them.
- **Brand-new empty rows** (no field picked) are still removed on save without an error, as in 142.

If the per-node form can't hold unsaved rows when the user switches nodes, tell me before you build a block instead. Losing the row silently is never acceptable.

## Status (plan 15, 2026-12-14)

- 142: DONE (`db7c074aef`, `4b3879afa9`, `4108a3f602`). Admin-side check (the CMS API accepts an empty `eq` value as "is empty"); texts by input kind; "is empty" / "is not empty" exempt; untouched rows removed on save; focus on the row's value field.
- 145: DONE (`4b3879afa9`, `4108a3f602`, `3505ad89e6`, `20f31eab58`). The editor keeps each node's incomplete rows across node switches; "Incomplete" warning Tag; "<title> · Condition without a value" in unsaved edits; Save checks all nodes, selects the first, focuses, toasts, and flags the rest "Fix errors". Rows hidden in Raw mode count as unsaved edits (the leave guard asks) but do not block save; a successful save drops them (ruling).
- 143: DONE (`68aaf78bcf`). "Back to latest" in the header while an older revision is open; the banner keeps its text without an action; the drawer closes on open; the leave guard covers unsaved edits.
- 144: DONE (`68aaf78bcf`). Detach, Duplicate as new menu and Delete menu are shown disabled with "Open the latest revision to use this." (permission reasons win); Copy node id stays enabled; Add child, Move and Delete are disabled with the read-only reason.
- Browser check on dev (2026-12-14): all of the above pass; no console errors. Seen: a revision row in the drawer opens only through its ⋯ "Open"; the disabled "Delete menu" item keeps its destructive red text (admin-ui styling).
