# Navigation Menus — UI design brief (v2)

v2 replaces the earlier brief: menus can now link to CMS content, node types come from other apps, some nodes generate their children automatically, and there is a settings screen for URLs.

## What we are building

A new Webiny admin app, "Navigation", for building website navigation menus: header mega-menus several levels deep, footers, mobile menus. Editors arrange **nodes** in a tree with drag and drop, choose what each node is (a group, an external link, a website page, a CMS entry, a whole CMS model, or anything another app adds), publish when ready, and keep translated copies of a menu in step with the original.

Today customers fake this with CMS folders or nested fields. It is clumsy, cannot link website pages, and has no notion of "this menu is live".

Benchmark: a Siemens-style mega-menu must be buildable — top bar → category column → a panel with sections ("Featured", "Explore catalog") → subheadings → links with short descriptions, plus per-country language copies.

## Who uses it

- **Content managers / marketers**: build and reorder menus, publish. Not technical.
- **Translators / regional editors**: own one language copy of a menu, translate labels, publish their copy.
- **Site admins**: set the website base URL (per language if needed) and URL patterns for CMS content.
- **Developers**: add custom per-node fields in code (description, icon, layout section...). These show up in the node form automatically; designers only need a generic slot for them.

## Constraints

- Lives inside the Webiny admin layout (main navigation visible), desktop only, mouse and keyboard. No touch or mobile layouts.
- Built from the existing admin UI design system (DS 2.0). No custom colours or one-off visuals; if a component is missing, call it out as a new component.
- Must handle large menus: several hundred nodes, up to 5 levels deep, plus generated children.

## Concepts the UI must express

- **Menu**: title, slug (identifier the website uses), language (optional). Has revisions and draft / published states. Has its own settings that can override the site-wide ones.
- **Node**: title, node type, type-specific fields, custom fields, children.
  - Built-in types: **Group** (no link, only holds children, e.g. "Products & services" or a subheading) and **External link** (any URL, with "open in new tab").
  - Added by apps: **Website page** (picked from pages), **CMS entry** (pick a model, then an entry), **CMS model** (links to the model's landing page and can optionally list its entries automatically). Other apps can add more, so the "choose type" step must scale to N types, each with its own form.
  - Link nodes may leave the title empty and use the target's title (page title, entry title, model name). Show the inherited title distinctly from a typed one.
- **Generated nodes (lists by query)**: instead of picking records one by one, an editor adds a list node: a CMS model node with a filter ("category = energy"), a sort order and a limit, or a page list ("all pages under /products/"). The matching entries or pages become menu nodes automatically and update by themselves when content is published or removed. They can appear as children of the list node, or in line at the list node's own level (e.g. directly under a hand-made subheading). They are not editable or draggable; show them as a read-only preview, clearly different from hand-made nodes. The filter needs a condition builder (field, operator, value, add row) built from what the backend says is filterable, plus a raw mode for complex conditions, and a "query no longer valid" state.
- **Overrides**: some settings (e.g. the URL pattern for CMS content) can be overridden on a single node. Show when a node overrides something.
- **Settings and inheritance**: URL-related settings exist at four levels — site-wide, per language, per menu, per node. The most specific wins. Everywhere a setting appears, show where its current value comes from ("inherited from: German").
- **URL templates** (CMS): patterns like `/news/{entry.firstPublishedOn:date:YYYY}/{entry.values.slug}`. Admins write them; the UI should help: available placeholders for the chosen model, validation errors, a preview of a resulting URL, and a warning for risky choices.
- **Language copies**: a menu can be cloned into other languages. Each copy points back to its original and has a **sync mode**:
  - Manual — nothing automatic; a "Sync now" button.
  - Draft — changes from the original arrive as a draft; the copy's editor publishes.
  - Publish — the copy publishes together with the original.
  - Publish when translated (default) — publishes automatically once every node is translated.
- **Node flags**: "needs translation" (also set again when the original's text changes), "missing translation" (no version in this language yet), "broken" (target unpublished or deleted), "URL could not be built" (URL pattern produced nothing), "unknown type" (the app that provided the type is gone).
- **Build status**: after publishing, the live menu is prepared in the background (seconds, longer for many languages). Show "Building…", allow Stop and a manual Rebuild.
- **Concurrent sync**: if the system updated a menu while an editor had it open, the editor's save is rejected with a "reload" prompt.

## Screens and states to explore

1. **Menu list**: title, slug, language, status (draft / published / changes pending), build status, language copies grouped under their original. Empty state.
2. **Menu editor**: tree plus node form. Toolbar: Save, Publish, revisions, menu settings, build status, Rebuild / Stop.
   - Tree: drag and drop reorder and nesting, add node / add child (choose type first), collapse and expand, search or filter in large trees, per-node badges (type, flags, overrides), generated children preview, readable indentation at 5 levels.
   - Node form: type, title (with inherited fallback), type-specific form (page picker, model + entry picker, model + "list entries" with limit and sort, URL field), open in new tab, overrides, custom fields, validation errors.
3. **Settings**: site-wide settings and per-language settings (base URL, CMS URL patterns per model and defaults), app-contributed sections, inherited values visible, URL template editing help.
4. **Menu settings**: the same settings, scoped to one menu, showing what is inherited.
5. **Language copies**: create a copy (language, sync mode), see all copies and their states, change sync mode, "Sync now", what changed since last sync, translation progress.
6. **Flags and problems**: how each flag looks in the tree and the node form; a way to jump to the next flagged node. A "Mark as translated" action, per node and in bulk, for nodes whose inherited title is already right. Nodes moved by sync ("moved by sync") need a visible marker.
10. **Detach and delete**: "Detach" turns a language copy into an independent menu (asks for a new identifier). An original cannot be deleted while it has copies; show why and what to do. The menu identifier (slug) is editable until the menu is first built, then locked; "Duplicate as new menu" creates a full copy (all languages) under a new identifier. "Sync now" exists for every sync mode.
11. **Code changed**: after a deploy, the settings screen may show "code changed since the last build" with "Rebuild all".
7. **Background build**: Building… indicator, Stop, Rebuild, failure state.
8. **Rejected save**: "This menu was updated by sync, reload" without losing the editor's unsaved input from view.
9. **Mode switch side effects**: unpublishing or rolling back a copy in a publishing mode switches it to Draft mode; the editor must be told.

## Reference

- Benchmark: Siemens mega-menu (top bar, category column, sectioned panel, subheadings, links with descriptions, country/language switch).
- Brief mockup: tree on the left, item form on the right (old Webiny admin). Starting point only.
- Prior art: WordPress menus (drag-and-drop list + "add items" panel), Strapi navigation plugin (nested cards with "new nested item"), Drupal menu tree table (show/hide children, enabled toggle).

## Open design questions

1. Tree and form side by side, or tree full-width with the node form in a drawer?
2. How to add nodes fast: choose-type-then-fill, a picker panel per type like WordPress, or both?
3. How to show generated children so they read as automatic and not editable, without cluttering a large tree?
4. How to show settings inheritance (four levels) without overwhelming non-technical editors?
5. How to make URL templates approachable: placeholder picker, live preview, inline validation?
6. How to show language copies: tabs on one menu, a language switcher in the editor header, or separate list rows?
7. How to make translation progress and flagged nodes scannable in a 300-node tree?
8. Where custom fields from developers go in the node form, and how they look when there are none or many.
