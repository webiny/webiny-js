# Navigation menus — designer answers, round 2

Numbering follows your list: A = 112–127, B = DS gaps 1–10, C = menu list / editor 1–26.
These override earlier answers where they differ.

## A. Texts and behaviour added since 1–111

112. **Accepted**, with "is" contracted: "This item has no URL." / "This item's URL isn't safe to link to."
113. **Mode notes.**
   - Manual: "Syncs only when you use Sync now"
   - Draft: "Changes from <original language> arrive as a draft"
   - Publish: "Publishes with the original"
   - Publish when translated: unchanged, "Publishes by itself at 100%"
114. **Accepted:** Tag "Restore pending", neutral-muted.
115. **Accepted.**
116. **Accepted:** "Copy actions", placed after Publish. On an original the same menu is "Menu actions".
117. **Accepted.**
118. **Accepted as built.** Focus anywhere in the field group — the input or its placeholder buttons — keeps the warnings visible. Otherwise they would vanish when the user reaches for a fix.
119. **320 px is fine.**
120. **Two cases, two behaviours.**
   - Blocked by state (unsaved changes, sync running): keep the mode enabled and explain in the note, as answer 59 says.
   - Blocked by permission (the user can't publish menus): disable the publishing modes everywhere, in the drawer and the toolbar as well as the create dialog. The Select's note gives the reason: "You can't publish menus, so publishing modes are off."
121. **Accepted.**
122. **Right.** Undated entries never match a date condition, including "not on". No extra UI.
123. **OK to leave out** date "between" / "not between".
124. **OK to leave out** the deploy date.
125. **Show the language name** (e.g. "Deutsch"), not the code, both in the Tag and in the "<path> · <language>" description.
126. **Search matches the published title**, the same text the picker shows. If the API can only do one field, use published. If it can do both, match published and draft titles.
127. **New wording:** "Article has no Entry URL set, so this node has no URL. Set one in navigation settings or override it here." The link stays "Open settings".

## B. Gaps in the design system

Rule for all of these: use what admin-ui has now, and log each gap as a DS request. Don't build custom visuals.

1. **No loading prop on Button / Alert actions.**
   - While the request runs, disable the button and change its label: "Rebuilding…", "Syncing…", "Starting the rebuild…".
   - When it settles, show the result as before: the label returns, plus a toast, a tooltip or a Tag.
2. **No full-bleed Alert.** Use a regular Alert as the first item of the page content, inside the normal page padding.
3. **Accordion.** Default spacing is fine, and so is the border on every item. The open state (chevron and content) is enough to mark the open item. Drop "accent border on the open item only".
4. **No read-only Select.** For an inherited value, use a disabled Select plus the field's description stating the source, e.g. "From site-wide: Keep as built". The "Override…" action turns it into the enabled Select.
5. **No read-only custom fields.** Use disabled fields, with the description "Not translated: the next sync replaces it with the original's value."
6. **Tag isn't clickable.** Drop click-to-filter on the flag Tags; the Flagged filter covers it. The Tags stay as counts.
7. **No tooltip on a Tag's dismiss "x".** Drop the tooltip. Give the dismiss button the accessible name "Mark as reviewed".
8. **No disabled reason on a SegmentedControl item.** Show the reason as Text sm directly under the control: "This rule can only be edited in Raw."
9. **"Applies to" header.** Keep your header, built only from DS parts: Heading (level 6) and Text sm for the description, with the list's own padding. No second page heading.
10. **Separator margin ignored.** Put the separator and its section in a stack with a gap instead of using margin: 8 px between a labelled separator and its first field, 24 px between sections.

DS requests to file: a Button loading state; read-only states for Select and the form fields; clickable / toggle Tag; a tooltip on Tag dismiss; disabled reasons on SegmentedControl items; Separator spacing.

## C. Menu list

1. **Duplication states.**
   - "Duplicating…" is neutral-muted. "Duplication incomplete" is warning-light.
   - A disabled Open while the menu duplicates has the tooltip "This menu is still being duplicated."
2. **Language filter, delete and expand labels.**
   - Filter label: "Language".
   - Blocked delete with one copy: "<title> is the original of 1 language copy. Delete it, or detach it to keep it as its own menu. Then delete <title>." With more: "…of <n> language copies. Delete each copy, or detach…".
   - Expand toggle: use the table's Expand / Collapse. If it takes an accessible label, use "Show language copies" / "Hide language copies".
3. **Load error and filtered-empty.**
   - Load error: a danger Alert above the table, "Couldn't load the menus.", with "Try again". No rows.
   - Filtered-empty: `EmptyState` in place of the rows, "No menus match your search or filters.", with the action "Clear filters". Keep the footer hidden.
4. **"New menu" errors.**
   - Invalid identifier (field error): "Use lowercase letters, numbers and hyphens."
   - Identifier check failed (field note, not an error): "Couldn't check this identifier. You can still create the menu; it's checked again when you do."
   - Create failed: a danger Alert at the top of the dialog body, "Couldn't create the menu: <message>". The dialog stays open with the input kept.
5. **Delete a copy:** yes, add the language: "Delete <title> (<language>)?"
6. **Permissions:** "Publish, unpublish and roll back menus."

## C. Menu editor

7. **Rejected publish / unpublish / rollback / delete with no unsaved edits.**
   - Title: "This menu changed".
   - Body: the cause sentence, then "Reload to see the current version, then try again."
   - Actions: Cancel / Reload menu.
   - Singular count: "Your 1 unsaved edit is listed below…".
8. **Changing a node's type.** Ask for confirmation only when fields would be lost.
   - Modal title: "Change to <new type>?"
   - Body: "These fields of <old type> are cleared: <field labels>. The title, custom fields and child nodes stay."
   - If the new type can't hold children: "…and its <n> child nodes move up one level."
   - Actions: Cancel / "Change type".
9. **Collapsed list node.**
   - Tag "<n> generated": accepted.
   - "Show all (n)" is its own row under the 5 preview rows, not part of the fifth.
10. **Unknown-type row and Tag variants.**
    - With 0 children it just says "Hidden on the website." With children: "Hidden on the website with its <n> child nodes."
    - The designed variants "neutral-ghost-muted" and "neutral-outline" don't exist in admin-ui. Map them to admin-ui's two neutral Tag variants:
      - the lighter one for status-like text ("Generated", "Uses defaults", "From …", "Moved by sync");
      - the stronger one for counts and "Changed by sync".
11. **Language names in sentences.**
    - Use the system's one language name everywhere (e.g. "Deutsch"). Show the code only in lists and pickers, where it tells languages apart: "Deutsch (de-DE)".
    - Write sentences so the name stands alone: "removed from the website for Deutsch", not "the German website".
12. **Confirm unpublish and rollback:** yes, for every menu.
    - Unpublish: "Unpublish <title>?" / "The menu is removed from the website." For an original, add: "Its language copies in publishing modes switch to Draft." Actions: Cancel / Unpublish (primary).
    - Roll back: "Roll back to revision <n>?" / "The live menu is replaced with revision <n>. Later revisions stay in the list." Actions: Cancel / Roll back.
13. **Revisions drawer.**
    - Newest first, one Item per revision.
    - Title: "Revision <n>". Description: "<who> · <time>", or "Synced from <language> · <time>" for sync rows.
    - Tags: "Live" (success) on the published one, "Current" (neutral) on the one in the editor, "Draft" if unpublished.
    - Row actions (⋯): "Open", "Roll back to this revision" — separator — "Delete revision" (destructive). The live and current revisions can't be deleted; the tooltip explains why.
14. **Tree keyboard.**
    - Tab and Shift+Tab leave the tree, as everywhere else.
    - Indent / outdent: Alt+→ and Alt+←. Reorder: Alt+↑ and Alt+↓.
    - ↑ ↓ move focus; ← → collapse and expand.
    - This replaces "Tab / Shift+Tab nest" from the brief.
15. **Moving nodes while a search is on:** keep it disabled, with the reason "Clear the search to move nodes."
16. **Two build wordings.**
    - Stopped: "Stopped · live menu not updated".
    - Didn't finish: "Build didn't finish · live menu not updated".
    - Both get "Rebuild".
17. **Right.** Never-published languages are left out of "<live> of <total> live".
18. **OK.**
19. **OK.**
20. **OK.**
21. **Not wanted.** It was removed earlier; "Copy node id" is in the ⋯ menu instead.
22. **Empty tree and preview error.**
    - Empty tree: `EmptyState` in the tree panel, "No nodes yet" / "Add the first node of this menu.", with the action "Add node".
    - Form panel with nothing selected: `EmptyState` "Select a node to edit it."
    - Preview error: "Couldn't load the preview.", with "Try again".
23. **Yes, save then publish in one click.** If the save fails, don't publish: show the save error and leave the editor as it is.
24. **OK.**
25. **Toasts:** "<title> unpublished." / "Rolled back to revision <n>."
26. **Required marker.** Show the marker when the field definition marks the field as required. If the API doesn't expose that, ship without it and log it.
