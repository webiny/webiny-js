# Navigation menus — designer answers (1–111)

Numbers follow your list. You used 9 twice; they're marked 9a and 9b. "Accepted" means: ship it as you wrote it.

## Core node form and preview

1. **Placement — accepted.**
   - Use the core wording.
   - Control label "Show items"; types override it with "Show pages" / "Show entries".
   - In the editor tree, "In line" preview rows sit one level in, under their list node. That's accepted: it shows which node they belong to. The "In line" tag on the list node says where they go on the website.
2. **List node header — accepted.**
   - Tag "Updates by itself". No "Add child".
   - Use one word everywhere: **rule**. The Tag is "Rule invalid" and the alert "This rule is no longer valid", for page lists and CMS lists alike. Drop "Query" from user-facing text.
3. **Preview widget — all texts accepted.**
   - Failure text: "Couldn't load the preview." Use the same wording in 35.
   - "URL could not be built" rows: the Tag is the short reason ("No URL" / "Unsafe URL"); the full sentence goes in a tooltip.
   - Side by side above about 1250 px, stacked below: accepted.
   - Alert title: don't use Heading 6. Put the title as the first line of the Alert's children in Text md-strong, with the body on the next line. The canvas uses a `title` prop that doesn't exist; ignore that.
4. **Tree preview — accepted, with one cut.**
   - Keep only the note "Preview rows show what a list returns now. They can't be dragged or edited."
   - Drop the "Generated nodes can't be dragged…" Alert. It repeats the note.
   - "items" as the noun fallback: accepted.
5. **Inherited title — accepted.** For models: "Uses model name" and "Empty, so it shows the model's name. Type to use a different one in this menu."
6. **Reference card and icons.**
   - Field order: Node type → Model → Page / Entry → placement → rule. Model comes right after Node type, because everything below it depends on the model.
   - Use the icons from the code set: page `description`, list `dynamic_feed`, entry `article`, model `table_chart`. Code wins over the canvas names.
7. **Node from the original in a copy — accepted.**
   - Keep the note above placement.
   - A type with no form: a muted Text in the form body, "This node type has no settings."
8. **Overlays.**
   - "Saving…" for save, unpublish, rollback and revision delete; "Publishing…" for publish. Use the single ellipsis character.
   - During a write the whole editor is inert, the language switch and Revisions included. Tab must not reach them.

9a. **Unconfirmed skipped node — accepted, with "rule" wording.**
   - Tag "Check rule". Alert: "This rule may no longer be valid" / "The last build skipped this node because its rule stopped working. Your changes may have fixed it."
   - While this alert shows, hide the widget's "Load preview" so there's only one button: the Alert's action.
   - No reset button: accepted.

## Condition builder and raw mode

9b. **Operator labels — accepted, with date-only fields changed.**
   - Date-only fields: before / on or before / after / on or after / **on** / **not on** / between / not between.
   - Date-time fields: keep "is exactly" / "is not exactly", with a time input.
   - "On or before" etc. take a date only.
10. **Multi-value input — accepted.** When "Add condition" is disabled at 50, its tooltip is "A rule can have up to 50 conditions."
11. **Rows no longer available — texts accepted.**
    - Whole block can't be shown: open the rule in Raw with the original JSON, and show above it "These conditions can't be shown as a list. Edit them here."
    - A filter the builder can't represent: open in Raw. The Conditions tab is disabled with the tooltip "This rule can only be edited in Raw."
12. **"Is empty" / "is not empty" — confirmed:** CMS fields only.
13. **Order wording by field type:**
    - date: Newest first / Oldest first
    - number: Smallest first / Largest first
    - text: A to Z / Z to A
    - boolean: Yes first / No first

    The Limit note "Default 10, up to <maxLimit>" is accepted.
14. **Raw mode — accepted.**
    - Page lists get Raw too, for consistency.
    - Check JSON validity while typing (debounced about 400 ms) and apply on blur.
    - Server errors appear on save, next to the key.

## Pickers and folders

15. **Page picker.**
    - Show drafts, with a status Tag. The description "<path> · <language>" is accepted.
    - Loading label: "Loading…". A stored page that can't be resolved: show its id until "This page no longer exists or you can't open it." replaces it.
    - Other languages: list only pages in the menu's language. A menu without a language lists all of them. A stored page in another language shows a language Tag.
    - Inherited title: use the **published** title, because that's what the website shows. Use the latest revision only when the page was never published, with a "Draft" Tag. Ask the dev if this isn't feasible.
16. **Folder — accepted.** Name the root folder whatever Website Builder calls it in its own UI.
17. **CMS entry field — accepted.** An entry under a missing model is a broken node. The card says "The model of this entry no longer exists." and has a "Change" action.
18. I haven't seen the open questions from plans 7a and 7b. Send them.

## Settings and inherited values

19. **Source Tags — accepted.** The winning level in "Why this value?" gets Tag "Used", `accent-light` with a check icon.
20. **Actions — wording accepted.** "Reset" and "Use inherited" are text buttons (ghost, small), not icon-only buttons.
21. **"Why this value?" link.**
    - Put the link at the bottom of the popover: "Open <level> settings", pointing at the winning level. Only show it when that level has its own screen (site-wide or a language).
    - On the settings screen, the popover lists only the levels that apply there: language, then site-wide.
22. **Read-only vs disabled.**
    - Read-only must not look disabled. Use the secondary variant (filled, normal text colour); disabled stays greyed.
    - Non-text values: show their label (e.g. "Always add"), never raw JSON.
23. **Errors Tag.** Use "<n> errors" (`destructive-light`) in the scope list and on the "Menu settings" button. "<n> set" is accepted.
24. **Scope rule Alert — accepted**, text and place.
25. **Per model.** This is replaced by the URL patterns list (96–111). Load failure: "Couldn't load the models." with "Try again".
26. **Section titles.** Use `Separator` labels for sections in the form, not headings. Model names are AccordionItem titles.
27. **Page title, actions and toast — accepted.**
28. **Stale dialog — accepted.**
29. **Leave guard.** Title "Leave without saving?", body "Your changes to the navigation settings will be lost.", actions Stay / Leave.
30. **Save errors that belong to no row.** Danger Alert at the top of the form content. Accepted.
31. **Missing base URL.** Warning, subtle, small. On the settings screen, add the action "Set base URL", which focuses the field. The rest is accepted.

## URL template input

32. No monospace. The DS has no monospace input.
33. **Insert at the cursor**, replacing any selection. The menu (label + {key}) is accepted. Load failure: "Couldn't load the placeholders."
34. **Preview.**
    - Drop the "Preview URL" button. The preview runs automatically 600 ms after edits and shows as the field's note.
    - Warnings show in the warning Alert, as you have it.
    - Default templates on the settings screen get no preview. Their note says "Each model that uses this shows its own preview."
35. **Reason texts — accepted.** Failure text "Couldn't load the preview.", the same as in 3.
36. Keep it as a warning. No fix action until the API can suggest a replacement.

## Trailing slash

37. **Labels and order:** "Keep as built", "Always add", "Always remove". An inherited value shows the inherited label.

## Menu settings drawer and node overrides

38. Same width as Revisions. Entry points accepted.
39. **General tab — accepted.**
40. **Downstream overrides.** "1 node overrides this further: <title>" / "<n> nodes override this further: <t1>, <t2>, <t3> and <n−3> more". Not "...".
41. **Name the model in the label:** "Entry URL (Article)".
42. "URL override", muted Tag: accepted.
43. **No URL set — accepted.** "Open settings" is a Link.
44. **Load error:** "Couldn't load the menu settings." with "Try again".
45. **Save errors.** Don't open the drawer by itself. The button shows Tag "<n> errors", and the toast says "Fix the errors in Menu settings before saving." with the action "Open".
46. **Unsaved edits list — accepted.**

## Code-changed banner and rebuild

47. **Banner — structure and texts accepted.** Show the deploy date when the API has it. "Only the latest 500 builds were checked." goes in small text.
48. Drop the "Content the menus use" line.
49. **Header rebuild button.**
    - Shows a loading state while the request runs.
    - After the click it's disabled with the tooltip "A rebuild was started.", and the toast says "Rebuild started."
50. Show the banner on the settings screen, plus a compact one-line version on the menu list. Both only for settings editors. Not in build details.

## Language copies drawer

51. **Toolbar button — accepted.**
52. **Drawer title and original line — accepted.**
53. **Copy line Tags**, in this order:
    1. status
    2. "Original has changes" (neutral-outline)
    3. "Sync recommended" (warning-light, with tooltip)
    4. "Sync requested" (neutral-muted)
    5. "Publish pending" (neutral-muted)
    6. "Live with n untranslated titles" (warning-light)
54. **One copy's layout.** Each copy is its own bordered block (1px `borderColor-neutral-dimmed`, `borderRadius-lg-plus`, 16px padding, no shadow), with 12px between blocks. Inside:
    - Row 1: language (text-md-strong) + Tags on the left; "Sync now" (secondary, small) and "Open" (tertiary, small) on the right.
    - Row 2: the progress bar.
    - Row 3: the mode Select with its description.
    - A failure Alert, if any, goes last.
    - No Separators between copies; the borders do that.
55. **Untranslated titles.** Singular: "Live with 1 untranslated title". Show it in any mode, but only while the copy is published.
56. **Progress line — accepted.**
57. **Sync failure.** "Sync failed <relative time>: <message>", with "Try again".
58. **What changed — accepted.** Empty state: "No changes since the last sync."
59. **Sync mode descriptions.**
    - Accepted: the description under the Select follows the selected mode.
    - A mode that isn't allowed right now stays selectable, and the Select's note explains it, e.g. "Publishing modes need your changes saved first."
60. **Dirty copy.** Disable "Sync now" with the tooltip "Save or discard your changes first." Wording accepted.
61. **Sync now pending state.** Loading state on the button until the request is accepted, then the "Sync requested" Tag until the sync finishes.
62. **Create dialog.** Title "Create language copy", button "Create copy". The rest is accepted.
63. **Detach.** Put it in the copy's ⋯ menu in three places: the editor, the menu list row and the drawer's copy block. Dialog and toast accepted.
64. **Duplicate as new menu.** Prefill "<title> (copy)". The rest is accepted.
65. **Retry.** Small size and wording accepted.
66. **Blocked delete dialog.** Use secondary buttons for both "Detach" and "Delete". The red only appears in the confirm dialog "Delete <title> (<language>)?", on its destructive primary button.
67. **Identifier — accepted.** Yes, bring back "The website loads this menu by its identifier." as the identifier field's description.
68. **Revisions entry.** "Synced from <language> · <time>".
69. **Rebuild — accepted**, with a loading state on the button.

## Copy editor: toolbar and progress strip

70. Mode Select and "Sync now" in the toolbar: accepted. The mode note ("Publishes by itself at 100%", etc.) goes at the right end of the progress strip.
71. **Disabled reasons as tooltips — accepted.**
72. **Strip layout.** One row:
    1. progress bar (about 320 px)
    2. flag Tags
    3. spacer
    4. mode note
    5. "Next flagged"

    It wraps on narrow widths.
73. **Flag Tags.**
    - Order accepted. Rename "Query invalid" to "Rule invalid" (see 2).
    - Variants:
      - warning: Needs translation
      - accent: Missing translation
      - destructive: Broken, URL not built, Rule invalid, Unknown type, Fix errors
      - neutral-outline: Moved by sync, Changed by sync
    - Clicking a Tag filters the tree to that flag; clicking it again clears the filter.
74. **Keyboard.**
    - Add **Shift+J** for previous.
    - Take the Kbd out of the accessible name: the button gets `aria-keyshortcuts="J"` and the Kbd is `aria-hidden`.
    - J wraps around. "No flagged nodes." when disabled: accepted.

## Copy editor: tree filter and selection

75. **Filter row.** Its own row under the search: accepted. It combines with search, and ancestors are muted.
76. **Empty texts — accepted.** Search alone empties the tree: "No nodes match "<query>"."
77. **Row checkbox.** Before the type icon, only on rows a bulk action can change. Other rows keep the same empty space so the titles stay aligned.
78. **Selection bar — accepted.** "Select all (<n>)" is a link in the bar.

## Copy editor: row markers

79. "Added in this copy": accepted.
80. **Sync markers.** "Moved by sync" is neutral-outline; "Changed by sync" is neutral-muted, so the two read differently. Texts accepted.
81. **Dismiss x — accepted.** Tooltip on the x: "Mark as reviewed".
82. **Node actions — accepted.** Order: Mark as translated, then Mark as reviewed.
83. **Stale dialog edits — accepted.**

## Copy editor: deleted in this copy

84. A section below the tree is accepted. It keeps the tree clean, so the canvas will follow your version.
85. **Restore — accepted.** Until the sync brings the node back, its line in the section shows Tag "Restore pending" and no Restore button.

## Copy editor: node form

86. **Original title — accepted.**
87. **Title description — accepted.**
88. **Header — accepted.** Icons: arrow-up / arrow-down for previous / next flagged.
89. **Problem alerts.** Variants and wording accepted. Add an action to the warning — "Pick a page" / "Pick an entry" — that focuses the picker.
90. **Non-translatable fields.** Read-only look (secondary variant), not disabled. Wording accepted.

## Why a menu is not built

91. **Reason placement.** A tooltip on "Not built" in the list, plus the line in build details. In the editor, show the reason as the toolbar Tag's tooltip too.
92. **Reasons — wording accepted.**

## Copy editor scope

93. **Originals get the strip too.** No translation bar, but flag Tags, "Next flagged" and the Flagged filter. Hide the strip when there are no flags.

## Settings page gaps

94. **Form description.** Yes, move it into the header. Add `description` to the shared SimpleFormHeader; the DS already defines it.
95. **Select read-only look.** Give Select a read-only look (secondary variant) instead of disabled. Hiding "Why this value?" on two-level chains: accepted.

## Settings: CMS URL patterns list

96. **Separator description.** Text sm, `textColor-neutral-strong`, 4px under the separator line, in the same column as the label.
97. **Title weight.** Same weight for every item; the source Tag tells them apart.
98. **Open item.** Accent border only on the open item. Its description is the current summary while unchanged, and "Unsaved changes" once edited.
99. **Error state — accepted:** Tag "Fix errors" plus the error text.
100. **Button size.** Small is fine.
101. **"Uses defaults"** with no example URL.
102. **Warning fix action.** None (see 36).
103. **Quick placeholders.** Order: slug-like fields first (`entry.values.slug`), then `entry.entryId`, then `entry.firstPublishedOn:date:YYYY`, then the API order, up to 5.
104. **"Preview: <url>" — accepted.**
105. **Preview URL.** Show the full URL with the base URL when one is set. Show only the path when it isn't; the warning from 31 covers that case.
106. **"Show" label — accepted.**
107. **Field labels.** Use the short "Entry URL" / "Model URL" in fields and summaries.
108. **"All <n>" — accepted.**
109. **Generic texts — accepted.**
110. **Quick placeholder buttons.** Show `{key}`, with the label as a tooltip.
111. **Preview loading cue.** Yes: while it runs, the note shows a small Loader and "Updating preview…".
