# Navigation menus admin — decisions made after the brief (user, 2026-12-11)

Priority (a later source overrides an earlier one): 1. `2026-12-11-navigation-ui-brief.md` (= `2026-12-03-navigation-menus-ui-implementation-brief.md` with its two corrections); 2. these decisions; 3. `2026-12-11-navigation-menus-designer-answers-111.md` ("accepted" = ship as proposed); 4. the design canvas (artboards in `docs/.bruno/navigation-menus/design/`; where an artboard disagrees with the answers, the answers win).

## Ground rules
- The design system is the only source of visuals. If something is missing, stop and list it for the designer; don't build it from tokens. This overrides the brief's "build from tokens, mark // not in DS".
- Reviews happen on a deployed environment with real menus. There is no mock-data mode.
- Empty menu list: no "Read the docs" button until a docs page exists.
- Permissions section: "Navigation menus", description "Manage navigation menu permissions."

## Add node and build
- Types from a turned-off app aren't registered, so they never appear in "Add node". Only list-node types are disabled, with a reason, at the 20-list limit. Existing nodes of such a type show as "Unknown type".
- A build always covers the whole menu and all its languages. Build details show status per language, and there is one "Rebuild menu" action. No per-language rebuild.

## Page list node
- Folder: an optional Select above the conditions. Empty means "All folders". Note: "Only pages directly in this folder. Pages in its subfolders are not included."
- Order: a two-item SegmentedControl (Newest first / Oldest first), description "By first published date". No "Sort by" select.
- Invalid stored rule:
  - Tree tag "Rule invalid: <area>" (conditions, order or limit). It counts as flagged.
  - Danger Alert at the top of the form; wording differs for "as children" vs "in line".
  - Field errors: conditions marked as a whole block ("One of these conditions is no longer allowed. Check each condition."), or on a single row when the editor can tell which. Order: neither option selected, plus a message. Limit: field error.
  - The live menu keeps nothing from an invalid rule until it's fixed.

## Menu list
- Row menu (⋯), in order: Open, Menu settings, Language copies (originals only), Rebuild — separator — Duplicate as new menu, Detach (copies only) — separator — Delete (destructive, last). An original with copies: Delete opens the "can't be deleted yet" dialog.
- No table settings cog.
- "New menu" dialog: Title (required); Identifier (required, a slug auto-filled from the title until edited, with the live check); Language (optional, default "Any language"). Actions: Cancel / "Create menu". Afterwards, open the editor.
- Unpublished menu: Tag "Unpublished", counts as Draft in the filter.
- Filters: a non-matching original stays visible as muted context, with its matching copies under it. The language filter has a "No language" option.
- Build status: every row shows its own language's status; the original also shows the group summary "1 of 3 languages failed".
- "Needs attention": identifier conflict, build failure, sync error, any node issue (broken, URL not built, unknown type, invalid rule), or a missing translation on a copy. "Needs translation" alone doesn't count.
- Icon: `account_tree` until a Navigation glyph lands in `@webiny/icons`.
- Footer: the standard "Showing x out of y menus." No copies count. Over 1000 menus: info Alert "Showing the first 1,000 menus. Search or filter to find the others."
- Delete, menu without copies: title "Delete <title>?"; body "This permanently deletes the menu and all its revisions. If it's published, it's removed from the website, and anything that loads `<identifier>` gets no menu. This can't be undone."; actions Cancel / "Delete menu" (destructive).
- Stopped duplicate: Tag "Duplication incomplete" with a Retry button in the status cell. "Retry duplicate" is the first row-menu item. The menu can't be opened until duplication finishes.

## Language copies
- Rejected save, third cause: "This menu was published or unpublished after you opened it. Reload to get its current state. Your unsaved edits are listed below so you can redo them."
- No "Sync activity" tab. The drawer has no tabs.
- In Publish mode, a renamed original title stays live untranslated. That's accepted; it shows as "Live with n untranslated titles".

## Node form
- No "Node <id> · Changed by…" footer. Add "Copy node id" to the node ⋯ menu (form header and tree row), before the destructive separator, with toast "Node id copied".

## Settings page
- The admin left navigation opens as a drawer over the page. It must not push or shrink the content: same widths with it open or closed.
- Code-changed Alert: warning / subtle / area, full-bleed directly under the header bar.
- SplitView: LeftPanel (300 px): ListViewHeader "Applies to"; List items with `sidePadding="large"`; then the info Alert (subtle, small) in a 16 px wrapper. RightPanel (subtle background, 24 px padding): one SimpleForm, size lg. No extra card.
- Form stack gap 24 px. Sections start with a Separator (label left, small padding). Field errors use the field's `error` prop, never an Alert.
- CMS URL patterns is a list, not a grid of inputs: Search + SegmentedControl (All / Own pattern / With problems) only when there are more than 5 models; Accordion (spacing small) of container items, "Defaults" first, then models by name; description = "Entry … · Model …" summary or "Uses defaults", source Tag in `actions`; only one item open at a time and only the open item has the accent border; open item (16 px gap): Entry URL and Model URL fields with an automatic preview as the note; placeholder buttons and warnings under the focused field only; footer "Use defaults for <model>" link left, Cancel / Done right; page Save saves everything. No "Insert placeholder" or "Preview URL" buttons on closed items; a model without its own pattern is never an empty input.
