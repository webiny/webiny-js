# Navigation menus — designer answers round 6 (questions 146–147, 2026-12-23)

Questions: roadmap "Plan 19: questions for the designer" (146–147).

## 146
Tags move to their own row. This replaces the copy line layout of answer 54. One copy, top to bottom:

1. **Row 1:** language name (text-md-strong) on the left. On the right: "Sync now" (secondary, small), "Open" (tertiary, small), then the ⋯ menu. Nothing else goes in this row. The name truncates with a tooltip if it ever has to; the buttons never shrink.
2. **Row 2:** Tags, wrapping onto as many lines as needed, 6 px gap.
   - Order (from answer 53): status, "Original has changes", "Sync recommended", "Sync requested", "Publish pending", "Live with n untranslated titles".
   - Full texts, no truncation inside a Tag.
3. **Row 3:** the progress bar with "<translated> of <nodes> nodes translated".
4. **Row 4:** the sync mode Select with its note.
5. A failure Alert, if any, goes last.

Spacing: 8 px between rows 1 and 2, 12 px between the other rows. Keep the drawer width as it is (same as Revisions). No shortened Tag texts.

## 147
Show the node with the Tag "Settings changed" (neutral). Its description lists the setting labels, without values: "Open in new tab, Layout section". If more than 3 changed: "Open in new tab, Layout section, Icon and 2 more".

- Order of Tags in the list: Added, Moved, Renamed, Relinked, Settings changed, Removed.
- A node with several kinds of change gets one Tag per kind (e.g. Renamed + Settings changed).
- Count custom fields as settings, by their label.
- "No changes since the last sync." shows only when nothing changed at all, so it can never appear next to "Original has changes".
