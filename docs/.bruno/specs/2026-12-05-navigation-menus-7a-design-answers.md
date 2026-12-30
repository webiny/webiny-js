# Navigation menus — designer answers for plan 7a (2026-12-05)

Answers to the 16 questions sent on 2026-12-05 (13 from plan 7a, 3 carried over from plan 6).

## Menu list

1. **Row menu (⋯)**, in this order: Open; Menu settings; Language copies (originals only); Rebuild; — separator —; Duplicate as new menu; Detach (copies only); — separator —; Delete (destructive variant, last). Shipping Open + Delete now is fine; add the rest as their features land. On an original with copies, Delete stays enabled and opens the "can't be deleted yet" dialog from the Lifecycle artboard.
2. **Table settings cog:** leave it out. Nothing is planned for it.
3. **"New menu" dialog** (Modal, medium): title "New menu"; description "The website loads a menu by its identifier."; fields: Title (required); Identifier (required), auto-filled as a slug from the title until the user edits it, with the live check: Checking… / Available / "<Menu> already uses this identifier."; Language (optional Select, default "Any language"), note "Pick a language if you'll make language copies later.". Actions: Cancel / **Create menu**; Create menu is disabled while the identifier is missing, being checked or taken. After create: open the new menu in the editor.
4. **Published, then unpublished:** status Tag "Unpublished" (neutral, same as Draft). It counts as Draft in the status filter.
5. **Filters and groups:** keep the original visible as context: title and cells in muted text (`textColor-neutral-strong`), no status tag, expanded so the matching copies show under it. Non-matching copies stay hidden.
6. **Language filter:** add a "No language" option at the end of the list. Language-less menus also show under "All languages".
7. **Build status in a group:** every row shows its own language's build status (the failed copy "Build failed", the others "Built …"); the original additionally carries the group summary "1 of 3 languages failed". Don't repeat the group summary on every row.
8. **"Needs attention" — confirmed:** identifier conflict; build failure (any language); sync error; any node issue (broken link, URL could not be built, unknown type, invalid list rule); missing translation on a copy. "Needs translation" alone does not count.
9. **Navigation icon:** use `account_tree` (Material) for now, and add a Navigation glyph to `@webiny/icons` ("nav-action" exists in the DS icon set but not in the code set).
10. **Counts and truncation:** the standard footer "Showing x out of y menus." is fine; the copies count is not shown (dropped). Over 1000 menus: an info Alert above the table: "Showing the first 1,000 menus. Search or filter to find the others."
11. **Delete, menu without copies:** title "Delete <Menu title>?"; body "This permanently deletes the menu and all its revisions. If it's published, it's removed from the website, and anything that loads `<identifier>` gets no menu. This can't be undone."; actions Cancel / **Delete menu** (destructive).
12. **Stopped duplicate:** status cell: Tag "Duplication incomplete" plus a ghost xsmall "Retry" button in the same cell; the row menu also has "Retry duplicate" (first item), followed by Delete; the row doesn't open in the editor until duplication finishes.
13. **Missing components:** the project rule applies — the design system is the only source of visuals, anything missing goes back to the designer. Ignore the brief's "build from tokens, mark // not in DS" line.

## Carried over from language copies

14. **Rejected save, third cause** (same dialog): title "Your changes weren't saved"; body "This menu was published or unpublished after you opened it. Reload to get its current state. Your unsaved edits are listed below so you can redo them."; actions Copy my edits / **Reload menu**.
15. **"Sync activity" tab:** dropped. The Language copies drawer has no tabs; it shows the copies list directly.
16. **Publish mode, renamed node in the original:** acceptable, made visible: in the Language copies drawer the copy's line shows a warning Tag "Live with n untranslated titles"; in the menu list the copy's Translation cell shows "n to translate". The copy counts toward "Needs attention" only when it has missing translations, not just ones that need translating.
