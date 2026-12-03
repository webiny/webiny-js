# Navigation app — admin UI implementation brief

> Received from the designer on 2026-12-03 (second pass). Kept verbatim. Input for plan 7 (Admin UI); backend items it implies are tracked in `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md`.

Build the admin UI for the new **Navigation** app in `webiny/webiny-js` (branch `next`).
Design reference (canvas, 11 artboards): https://claude.ai/artifact/5babmPJRT9PMHdyXvRt82L
Design system: Webiny Design System 2.0 — https://claude.ai/artifact/7xt3AQTRWyvJ2qPpNZ8fH2

The canvas mockups were built from the DS 2.0 React bundle (`window.Webiny.*`). In the repo, use the real
equivalents from `packages/admin-ui` and `packages/app-admin`. Where a name below differs from the repo, the repo wins.

## Ground rules

1. **Code first.** Before building a screen, find the closest shipped screen and copy its structure:
   - list screens → Headless CMS entries list (`ListView`)
   - list + record → Tenant Manager / Workflow editor (`SplitView` + `SimpleForm`)
   - drawers with tabs → existing `Drawer` + `Tabs` usage
2. **DS only.** No raw hex, px spacing or fonts that are not tokens. No custom visuals. Anything missing → build from
   tokens in its own component, mark it `// not in DS`, and list it in the PR description.
3. Shadows only on floating layers (menus, popovers, toasts, dialogs, drawers). In-page panels use a 1px `borderColor-neutral-dimmed` border or a fill.
4. Sentence case everywhere. Status always as a word (Tag), never colour alone.
5. Desktop only, mouse + keyboard. Light theme only.
6. Disabled actions stay focusable and explain why in a tooltip.

## Domain recap (only what the UI needs)

- **Menu**: title, identifier (slug), language (optional), revisions, draft / published / changes pending, build status.
- **Node**: title (optional for link types → inherited from target), node type, type-specific fields, custom fields (from code), children.
  - Built-in types: Group, External link. App-provided: Website page, Page list, CMS entry, CMS model, CMS entry list, plus N more from other apps.
  - Each type has its own form; the type picker must scale to N types, grouped by providing app.
- **List nodes** (Page list, CMS entry list, CMS model with "list entries"): generate nodes automatically. Placement: *as children* or *in line* (at the list node's own level). Generated nodes are read-only, not draggable.
- **Settings inheritance**: site-wide → language → menu → node; most specific wins. Inheritable: base URL, default entry URL pattern, default model URL pattern, per-model URL patterns, plus settings contributed by apps. Node level: only what the node type marks overridable (today: URL patterns on CMS nodes; never base URL).
- **Language copies**: clone of an original, with sync mode: Manual, Draft, Publish (with original), Publish when translated (default). "Sync now" exists in every mode.
- **Flags**: needs translation, missing translation, broken (target unpublished/deleted, or model removed), URL could not be built, unknown type, query no longer valid, moved by sync.

## Confirmed backend behaviour (from the feature developer)

Limits
- Max **20 list nodes per menu**. At the limit, disable list-node types in "Add node" with the reason. Never block saving (sync can push a copy over).
- Per list node: editor-set limit, **default 10, hard max 100**. Tree preview shows the **first 5**, then "Show all (n)".
- Folder filter (page lists and CMS lists): **this folder only**, not subfolders. Say so under the field.
- Tree depth: **10 levels of hand-made nodes**. Generated children add one level and don't count; in-line generated nodes add none.

Queries
- Filterable-fields endpoint returns per field: `id, label, valueType (text|number|boolean|date|choice+options), operators[], sortable`, plus the max limit. Drive the condition builder from it.
- "Query no longer valid" comes with a reason code and field: field removed, field type changed, operator no longer allowed. Show the reason + field. A removed model is **broken**, not invalid.
- Raw mode: JSON in CMS filter format (`{ "category": "energy", "price_gte": 10, "OR": [...] }`). Server validates on save; errors are `[{ path, message }]` — show next to the key.

URLs
- Placeholder list endpoint per model, and a preview endpoint that renders a URL for a real entry. **No reference placeholders** (e.g. `category.slug`) in this version.
- Risky-pattern warnings come from the backend; UI only displays them (lastPublishedOn, title field, pattern with no entry-unique placeholder).
- "Code changed since last build" names what changed: node types, node fields, settings, CMS models.

Copies and sync
- Manual mode shows two indicators: **"Original has changes"** (any diff since last sync) and **"Sync recommended"** (a revision of the copy was deleted).
- Identifier conflict: server check on create / rename / detach / duplicate, plus an as-you-type check endpoint. Copies of one menu share an identifier and never conflict.
- Bulk "Mark as translated" clears *needs translation* only; *missing translation* clears itself.
- Copies have their own revisions; rollback is independent. Rollback or unpublish in a publishing mode switches the copy to **Draft** mode → tell the editor (confirm dialog + toast).
- In a copy: added nodes stay; deleted nodes can be restored; moving a node that came from the original is reset by the next sync → warn before the move.
- "Moved by sync" clears when the editor edits/moves that node or dismisses the marker; not on save/publish.

Build and duplicate
- Build runs in the background. Stop leaves whatever was live. One language can fail while others go live; the failed one keeps its previous version → show status **per language**.
- Duplicate stopped midway: menu appears in the list as "Duplicating…", not editable; Retry resumes.

Concurrency
- Rejected save covers **sync and another editor**. One dialog, wording per cause. Keep the editor's unsaved edits visible (list them) until reload.

Unknown type
- Node can be moved and deleted, not edited or retyped. Keeps its children in the editor; hidden on the website with everything under it.

> Seven of these go beyond the original spec and were pending product confirmation: limit 100/default 10, query reason codes, URL preview endpoint, the two extra URL warnings, named "code changed", per-language build status, second-editor rejected save. Treat as confirmed unless told otherwise.

## Screens

Canvas artboard names in brackets.

### 1. Menu list [MenuList]
`AppShell` → `ListView` (title "Menus", search, actions: settings IconButton + primary "New menu") → `Table` → `Pagination`.
- Filter bar: `SegmentedControl` (All / Draft / Published / Changes pending / Needs attention) + language `Select`.
- Columns: Title (sortable), Identifier (`Code`), Language, Status (`Tag`), Build (Tag / `Loader` + text), Translation (`ProgressBar` + "n to translate", or Tag), Modified, ⋯ menu; settings cog as last header.
- Language copies grouped under their original: chevron `IconButton` on the original row with "n copies" Tag; copy rows indented.
- States: identifier conflict row ("Identifier in use", destructive Tag), duplicating row (not editable), partial build failure ("1 of 3 languages failed").
- Empty: `EmptyState` "No menus yet" + New menu / Read the docs.

### 2. Menu editor [Main]
Full admin layout (main navigation visible) → editor toolbar (`HeaderBar`) → `SplitView`.
- Toolbar left: back IconButton, menu title (Heading 5), status Tag, language switcher (`Select`, ghost: "English (US) · original", copies listed).
- Toolbar right: build status (Tag: "Live · built 2 min ago" / Loader "Building…" / failed), Rebuild, Revisions, Menu settings, Save (secondary), Publish (primary). One primary only.
- **Left panel (~480px)**: `ListViewHeader` "Nodes" with count, search, hide-generated toggle, "Add node". Below: `Tree`.
  - Per row: drag handle, chevron, type icon, title (inherited title in italic / muted), Tags for flags, override, "List · in line", child count. Hover actions: add child, ⋯.
  - Generated rows: no drag handle, muted text, "Generated" tag; first 5 + "Show all (n)".
  - Unknown type: `error` row + "Unknown type" tag + "Hidden on the website with its n children".
  - Keyboard: ↑↓ move focus, ←→ collapse/expand, Alt+↑↓ reorder, Tab/Shift+Tab nest.
- **Right panel**: `SimpleForm` for the selected node.
  - Header: title, type icon, breadcrumb path as description, type Tag, actions (Add child, ⋯).
  - Fields: Node type `Select` (grouped by app), type-specific fields (see 2c), Title `TextInput` with placeholder = inherited title and a "Uses entry/page title" tag, URL override block (see Settings), Open in new tab `Switch`, Visible `Switch`.
  - `Separator` "Custom fields — n fields added by your developers", then the generic custom-field slot (grid, hide section when there are none).
  - Validation errors inline on the field.
- Tree and form side by side (decided).

### 2b. Add node — choose type [ChooseType]
`Dialog`/`Modal` with search; `List` of types grouped by providing app (Basic / Website Builder / Headless CMS / Other apps). Rows act on click, no footer, no selected state.
- Unavailable rows disabled with the reason in the description (list limit reached: "this menu has 20 of 20 list nodes"; app turned off).
- Opens with position context: "Child of Explore catalog › Controllers · change position".

### 2c. List node form [NodeList]
- Type, Model, Title.
- "Show entries": `RadioGroup` inline — As children / In line.
- Filter: "Entries matching all|any of these conditions", `SegmentedControl` Conditions / Raw.
  - Condition row: field `Select` → operator `Select` (from field's allowed operators) → value input by valueType (`Select`, `Autocomplete`, `DateInput`, number, switch) → remove IconButton. "Add condition" ghost button. Note: "Only fields the API can filter by are listed."
  - Folder condition note: "This folder only. Entries in its subfolders are not included."
  - Raw: `TextArea` (JSON), server errors per path.
- Order and size: Sort by, Order, Limit (`note`: "Default 10, up to 100").
- Preview `Widget` beside the form: first n results with resulting URL, per-row "URL could not be built", "Show all (n)", refresh.
- Tree shows menu list-node usage: `ProgressBar` "14 of 20 in this menu".
- Invalid query in tree: "Query invalid: field Region removed".

### 3. Settings [Settings]
Settings → Navigation. `SplitView`:
- Left: scope list (`List` items): Site-wide, then each language with "n set"; info Alert "The most specific wins: node, then menu, then language, then site-wide."
- Right: `SimpleForm` "Navigation settings · Deutsch (de-DE)".
  - Every field label carries its source Tag: **"Set for German"** (accent) or **"From site-wide"** (neutral outline). Inherited values shown read-only (`variant="secondary"`) with link "Set for German"; set values with "Use site-wide".
  - Sections: Website (base URL — "Menus can override it; single nodes can't"), CMS URL patterns (default entry, default model, per model), app-contributed sections (labelled with the app).
  - URL template editor: placeholder insert buttons (from placeholder endpoint), live preview with a real entry (preview endpoint), backend warnings as warning `Alert` with a fix action, validation errors inline.
- **Code changed** (11): warning `Alert` across the top naming what changed, action "Rebuild all n menus".
- Footer: Cancel / Save.

### 4. Menu settings [MenuSettings]
`Drawer` (large) with `Tabs` General / URLs.
- Same fields scoped to the menu. Each shows its source ("From German", "From site-wide", "Set for this menu") + "Override for this menu" / "Reset".
- "Why this value?" `Popover`: list Node / This menu / German / Site-wide, the winning one marked "Used", link to its settings.
- Show downstream overrides: "1 node overrides this further: PLC Series 1500".
- General tab: identifier field (editable until first build, then locked with "Duplicate as new menu" link).

### 5. Language copies [LanguageCopies, CreateCopy]
`Drawer` (large) with `Tabs` "Copies (n)" / "Sync activity".
- Original as a container `Item` (status Tag).
- Per copy (sections split by `Separator` with the language name): status Tag + text, "Sync now" (every mode), Open, translation `ProgressBar`, sync mode `Select` with a description per mode.
- Manual mode: "Original has changes" + "Sync recommended" (tooltip: a revision of this copy was deleted).
- "What changed since last sync": `Accordion` container item with `List` rows (Added / Moved / Renamed / Relinked / Removed tags).
- Footer: Close, primary "Create language copy" → `Modal`: Language `Select` (note: how many linked pages exist in that language) + sync mode `RadioGroup` (Publish when translated is default).

### 6. Flags and problems [Translation]
Copy editor = menu editor in a copy:
- Toolbar: language switcher on the copy, sync mode `Select`, Sync now.
- Under toolbar: progress strip — `ProgressBar` "28 of 40 nodes translated", one Tag per flag with count, "Publishes by itself at 100%" (mode-dependent), "Next flagged" button + `Kbd` J.
- Tree filter `SegmentedControl`: All / Flagged / Changed by sync. Flagged view keeps unflagged ancestors, muted.
- Bulk: checkboxes on rows, selection bar "n selected — Mark as translated" (clears needs translation only).
- Row markers: Needs translation (warning), Missing translation (accent), Broken / URL not built / Unknown type (destructive), Moved by sync (dismissible), Added in this copy (success), Deleted in this copy (struck through + Restore).
- Node form: problem `Alert` on top (e.g. broken target + "Pick a page"), original title (read-only) beside the translated title, "Mark as translated" per node, non-translatable custom fields disabled with "Not translated".
- Prev / next flagged IconButtons in the form header ("node 8 of 16 flagged").

### 7–9. States [States]
- Build (7): toolbar variants — live, building (Loader, "3 of 5 languages", Stop, Publish disabled with tooltip), failed (per language), stopped. Details list per language with status and "Rebuild <lang>".
- Rejected save (8): one `Modal` "Your changes weren't saved", description per cause (sync vs "Marko P. saved this menu 30 s ago"), list unsaved edits, actions Copy my edits / Reload menu.
- Mode switch (9): confirm `Modal` "Unpublish Deutsch (de-DE)?" explaining the switch to Draft; after rollback/unpublish a `Toast` "Sync mode is now Draft" + "Change mode".
- Move in a copy: confirm `Modal` "Move a node from English?" + "Don't ask again in this menu".

### 10. Detach, delete, identifier, duplicate [Lifecycle]
- Detach: `Modal` with required "New identifier" + explanation (independent, stops syncing, irreversible).
- Delete original with copies: `Modal` listing copies with Detach / Delete per row; "Delete menu" disabled with reason until none are left.
- Identifier: editable before first build; afterwards disabled with note "Locked since the first build…" + "Duplicate as new menu". As-you-type check: Checking… / Available / taken (error naming the other menu).
- Duplicate as new menu: `Modal` (title, new identifier, info Alert: copies all languages, keeps sync modes, starts as draft). Progress state "Duplicating… 2 of 4 languages"; stopped state danger `Alert` with Retry.

## Components missing from DS 2.0 (build from tokens, flag in PR)

1. **Tree depth**: DS `Tree` / admin-ui tree supports 3 levels; need 10 (+1 for generated). Extend indentation and keep guide lines readable.
2. **Tree row extras**: always-visible trailing tags, read-only/generated row style (no handle, muted), drop indicator for nest vs reorder.
3. **Inherited value field**: label source tag + read-only inherited value + set/reset actions; same pattern in Settings, Menu settings and node overrides. Plus the "Why this value?" chain popover.
4. **URL template input**: monospace input with highlighted placeholders, insert-placeholder buttons, live preview, backend warnings.
5. **Condition builder**: field → operator → typed value rows, all/any, Conditions / Raw toggle, raw JSON errors by path.
6. **Inherited title**: placeholder showing the target's title + "Uses … title" marker, distinct from a typed title.
7. Icons missing from the Webiny set: lock, link. Add via `@webiny/icons`.

## Deliverables

1. Navigation app admin module: routes for menu list, menu editor, settings page section; drawers and dialogs above.
2. Components from "missing" list in their own files, each with a short README/Storybook story if the repo uses them.
3. All states above reachable with mock data (fixtures) so a designer can review without the backend.
4. PR description: screens implemented, deviations from the canvas, DS gaps built, open questions.

Ask before guessing on anything the canvas and this brief don't cover.

## Brief update: two corrections

> Received from the designer on 2026-12-03, answering the two questions sent from the code side. Kept verbatim. Overrides the parts of the brief above that it names (2b "app turned off"; 7 "Rebuild <lang>").

### 1. Add node: types from turned-off apps
Types from a turned-off app are not registered, so they don't appear in the "Add node" picker at all. Don't show them as disabled rows.
Only list-node types are disabled with a reason, when the 20-list-node limit is reached: "this menu has 20 of 20 list nodes".
Nodes of such a type that already exist in a menu still show as "Unknown type": they can be moved and deleted but not edited, and they are hidden on the website together with everything under them.

### 2. Build: whole menu only
A build always runs the menu and all its language copies in one run. One language can fail while the others go live; the failed one keeps its previous version.
- Build details: keep the status of each language.
- Actions: one "Rebuild menu" action for the whole menu. It retries the failed languages and rebuilds the live ones. There is no per-language rebuild.
