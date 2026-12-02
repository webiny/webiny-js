# Navigation Menus — UI design brief

## What we are building

A new Webiny admin app, "Navigation", for building website navigation menus: header mega-menus several levels deep, footers, mobile menus. Editors arrange menu items in a tree with drag and drop, link each item to a Website Builder page or an external URL, publish when ready, and keep translated copies of a menu in step with the original.

Today customers fake this with CMS folders or nested fields. It is clumsy, cannot link Website Builder pages, and has no notion of "this menu is live".

## Who uses it

- **Content managers / marketers**: build and reorder menus, publish. Not technical.
- **Translators / regional editors**: own one language copy of a menu, translate labels, publish their copy.
- **Developers**: add custom per-item fields in code (icon, CSS class, badge...). These fields show up in the item form automatically; designers only need a generic slot for them.

## Constraints

- Lives inside the Webiny admin layout (main navigation visible), desktop only, mouse and keyboard. No touch or mobile layouts.
- Built from the existing admin UI design system (DS 2.0). No custom colours or one-off visuals; if a component is missing, call it out as a new component.
- Must handle large menus: several hundred items, 3–5 levels deep.

## Concepts the UI must express

- **Menu**: title, slug (identifier the website uses), language (optional). Has revisions and draft / published states.
- **Menu item**: title, link target, custom fields, children.
  - Link target types: **Website Builder page** (picked from pages), **External URL** (with "open in new tab"), or **none** (a group label that only opens a submenu). More types can be added later by other apps, so the target picker should scale to N types.
  - A page item may leave its title empty and use the page's title automatically; the UI should show the inherited title distinctly from a typed one.
- **Language copies**: a menu can be cloned into other languages. Each copy points back to its original and has a **sync mode**:
  - Manual — nothing automatic; a "Sync now" button.
  - Draft — changes from the original arrive as a draft; the copy's editor publishes.
  - Publish — the copy publishes together with the original.
  - Publish when translated (default) — publishes automatically once every item is translated.
- **Item flags in copies**: "needs translation", "missing translation" (no page in this language yet), "broken target" (page unpublished or deleted).
- **Build status**: after publishing, the live menu is prepared in the background (a few seconds, longer for many languages). Show "Building…", allow Stop and a manual Rebuild.
- **Concurrent sync**: if the system updated a menu while an editor had it open, the editor's save is rejected with a "reload" prompt.

## Screens and states to explore

1. **Menu list**: title, slug, language, status (draft / published / changes pending), build status, language copies grouped under their original. Empty state.
2. **Menu editor**: tree on one side, item form on the other (built-in fields, target picker, custom fields area). Toolbar: Save, Publish, revisions, build status, Rebuild / Stop.
   - Tree: drag and drop reorder and nesting, add item / add child, collapse and expand, search or filter in large trees, per-item badges (target type, flags), multi-level indentation that stays readable at 5 levels.
   - Item form: title (with inherited page title), target picker per type, open-in-new-tab, custom fields, validation errors.
3. **Language copies**: create a copy (choose language and sync mode), see all copies of a menu and their states, change sync mode, "Sync now", what changed since last sync, translation progress (e.g. 12 of 40 items need translation).
4. **Flags and problems**: how "needs translation", "missing translation" and "broken target" look in the tree and in the item form; a way to jump to the next flagged item.
5. **Background build**: Building… indicator, Stop, Rebuild, failure state.
6. **Rejected save**: "This menu was updated by sync, reload" without losing the editor's unsaved input from view.
7. **Mode switch side effects**: unpublishing or rolling back a copy in a publishing mode switches it to Draft mode; the editor must be told.

## Reference

- Brief mockup: tree on the left, item form on the right (old Webiny admin). Starting point only.
- Prior art: WordPress menus (drag-and-drop list + "add items" panel), Strapi navigation plugin (nested cards with "new nested item"), Drupal menu tree table (show/hide children, enabled toggle).

## Open design questions

1. Tree and form side by side, or tree full-width with the item form in a drawer?
2. How to add items fast: inline "add child" in the tree, a page picker panel like WordPress, or both?
3. How to show language copies: tabs on one menu, a language switcher in the editor header, or separate list rows?
4. How to make translation progress and flagged items scannable in a 300-item tree?
5. Where custom fields from developers go in the item form, and how they look when there are none or many.
