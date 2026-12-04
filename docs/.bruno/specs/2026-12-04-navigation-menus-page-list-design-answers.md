# Navigation menus: page list node, designer answers (2026-12-04)

Answers from the designer (Claude Design) to four questions about the `wbPageList` rule editor, plus our reply to the designer's question back. Plan 7 (admin UI) builds from this.

## 1. Folder filter: a folder picker

- Not a condition row: its own **Folder** field above the conditions, because it sets the scope the conditions run in.
- Optional. Empty means "All folders".
- Help text: "Only pages directly in this folder. Pages in its subfolders are not included."
- Rule editor order: Folder → Conditions (path is, path starts with, title is, title contains) → Order → Limit.
- Implementation note: the admin writes the picker as a top-level `where.folderId`. The API also accepts `folderId` inside `AND` / `OR`; the admin does not offer that.

## 2. Group labels

"Headless CMS" is confirmed (matches the app name in the admin navigation). Other labels stay: "Basic", "Website Builder", "Other apps".

## 3. Sort: a two-option segmented control

- Label "Order", a two-item SegmentedControl: **Newest first** (default, `publishedOn_DESC`) | **Oldest first** (`publishedOn_ASC`).
- Help text: "By first published date."
- No alphabetical sorting for page lists. The CMS entry list keeps its own "Sort by" select (from the filterable-fields endpoint).

## 4. A stored rule that is no longer valid: shown in both places

Tree:
- A destructive tag on the list node: `Rule invalid: <field>` (e.g. "Rule invalid: limit"). It counts as a flagged node, so "Next flagged" reaches it.

Rule editor:
- A danger Alert at the top of the form: "This rule is no longer valid, so the last build skipped it. Fix the field marked below."
- An inline error on the field the build named:
  - limit: "Use 100 or less. The maximum changed after this rule was saved."
  - sort: "This order is no longer available. Pick Newest first or Oldest first."
  - conditions: the condition row in error, with the reason from the build, e.g. "This condition is no longer allowed."
- Saving a fixed rule clears the error. The tag goes away after the next successful build.
- Implementation note: the build reports the issue as node issue `queryInvalid` with `reason` (`operatorNotAllowed`) and `field` (`where`, `sort` or `limit`; `MenuBuilder.ts:157-163`). It does not name a condition row, so for `where` the admin marks the conditions block as a whole (or re-validates the rule client-side to find the row).

## Designer's question back, and our answer

Q: While the rule is invalid, what does the live menu show for this node: the last good generated nodes, or nothing?

A: Nothing. The menu still builds and publishes; only this list node contributes no pages (`MenuBuilder.ts:157-163` returns no generated nodes for it and records the issue). With "children" placement, a list node left without pages is not shown either (`MenuBuilder.ts:124-126` drops an expanding node with no pages and no children). The last good pages are not kept, so the alert text "the last build skipped it" is accurate.
