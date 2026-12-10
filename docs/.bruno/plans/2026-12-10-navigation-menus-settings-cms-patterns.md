# Navigation Menus — Settings: CMS URL Patterns List Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the Navigation settings page, the CMS URL patterns section becomes a list: a "Defaults" item and one item per model, all closed, with only the item being edited open. It replaces today's editable field pair per model, each with its own "Insert placeholder" and "Preview URL" buttons.

**Architecture:** Admin only, no API change. The core settings view (`packages/navigation-menus/src/admin/presentation/Settings/`) already groups a section's per-segment rows (`SettingsSectionVm.segmentGroups`, one item per segment such as a model). That grouping becomes an admin-ui `Accordion` (variant `container`) with a summary per item, controlled open state (one item at a time) in a small value object plus presenter state, an optional filter toolbar, and a footer per open item. The URL template input (`settingsFields/UrlTemplateSettingInput.tsx`) gains the inline placeholder row and the automatic preview note. Nothing here names CMS: the bridge only supplies its existing registrations (labels, `columns: "half"`).

**Tech Stack:** TypeScript (ESM, `.js` suffixes), `@webiny/admin-ui` (`Accordion`, `Accordion.Item`, `Input`, `SegmentedControl`, `Tag`, `Button`, `Link`, `Alert`, `Text`, `Separator`), mobx / mobx-react-lite, vitest + @testing-library/react (jsdom).

**Spec / design:** user request 2026-12-10 ("Fix: CMS URL patterns section on the Navigation settings page") and the canvas artboard "Settings": `docs/.bruno/navigation-menus/design/Settings.dc.html` (local, git-excluded copy of the canvas). Spec 5.8 (settings cascade, per-model templates), 5.12 (settings screen). Code style: `ai-context/code-style/`.

All paths are under `packages/navigation-menus/` unless a package is named.

## User decisions (2026-12-10)

1. Only the item being edited is open; every other item is a one-line summary. Opening an item closes the other one.
2. No "Insert placeholder" or "Preview URL" button on a closed item. The preview is shown automatically as the field's note while editing.
3. A model without its own pattern is never shown as an empty input.
4. Section separators use the default colour, not accent (reverses the earlier accent change).
5. Use only existing admin-ui / app-admin components, props and Tailwind token utilities; never edit admin-ui or app-admin; anything missing goes to the designer list.

## Decisions

1. **Scope.** The settings screen's sections that have segment groups (today: the CMS bridge's per-model templates). The menu settings drawer's URLs tab and the node overrides section are unchanged, except for the shared URL template input (Decision 7). The "Website" section and app sections without segments keep their field layout.
2. **Section header.** `Separator` with the label (`labelPosition="start"`, default variant: no `variant="accent"` anywhere on the settings page, User decision 4), followed by a `Text size="sm"` muted description "Models use the defaults unless they have their own pattern" (placeholder; `Separator` has no description or padding prop: designer question). The description text is generic: "<segment group label plural> use the defaults unless they have their own pattern" is not built; the text above is used for every segmented section until a second one exists (designer question).
3. **Items.** One `Accordion variant="container"` per segmented section; items with `background="base"` (`Accordion.Item` has `background`; the container variant's own gap is the spacing: `spacing="small"` does not exist):
   - First item "Defaults" (placeholder): the section's rows that belong to no segment (today: the default entry and model templates).
   - Then one item per segment, sorted by label (locale compare).
   - Title: the segment label (Defaults: "Defaults"). An item with its own pattern gets its title as admin-ui renders a normal title; "strong" has no prop (designer question): no custom styling.
   - Description (summary, computed in a value object, Decision 5): own pattern → "<field label> <value> · <field label> <value>" for its fields that have a value (the value shown is the effective one at this scope); no own pattern → "Uses defaults" (placeholder; the design's "· e.g. <example URL>" needs one preview call per model, which the no-calls-in-loops rule forbids: designer question, left out); a save error on any of its rows → the first error text (Decision 9).
   - `actions`: one source `Tag` (Decision 4).
   - All items start closed. Open state is controlled (`open` / `onOpenChange` on `Accordion.Item`), one item at a time (Decision 6).
4. **Source tag per item** (`actions`, existing `Tag` variants): any of its rows set at this scope → "Set for <scope label>" (`accent-light`; site-wide scope "Set site-wide"); else any row with an inherited own value (a per-segment value from a less specific level) → "From <level label>" (`neutral-base-outline`; the design's `neutral-outline` is not a variant); else "Uses defaults" (`neutral-muted`). The Defaults item uses the same rules over its rows.
5. **`SegmentItemSummary` value object** (`presentation/Settings/SegmentItemSummary.ts`): `SegmentItemSummary.from(input: SegmentItemSummaryInput)` with `title()`, `description()`, `ownPattern(): boolean`, `hasError(): boolean`, `sourceTag(): SegmentSourceTagVm`. Input: the item's `SettingRowVm[]`, the scope label, and the field label for each row. All texts come from here; the view renders.
6. **Open state.** The settings presenter (`NavigationSettings/NavigationSettingsPresenter.ts`) holds `openSegmentItem: string | null` (item key: `"<prefix>:defaults"` or `"<prefix>:<segment value>"`) and a snapshot of that item's row values taken when it opens. `openItem(key)` closes the open one (keeping its edits in the draft) and opens the new one; `closeItem()` (Done) closes keeping edits; `cancelItem()` restores the snapshot for that item's keys in the draft, then closes; `useDefaults(key)` removes this scope's values of the item's keys (the existing remove action per key) and closes. A scope change or a load closes everything. Save is unchanged (SimpleFormFooter saves everything).
7. **Open item content** (`flex flex-col gap-md`): the item's fields as today's inherited setting fields, side by side when `columns: "half"` (Defaults) else stacked; then a footer row `flex items-center gap-sm`: `Link`-style action "Use defaults for <title>" (only when the item has values at this scope; hidden on Defaults), a spacer (`flex-1`), `Button variant="secondary" size="sm"` "Cancel", `Button variant="tertiary" size="sm"` "Done" (placeholders).
   - URL template input (shared, `settingsFields/UrlTemplateSettingInput.tsx`), everywhere it is used: the "Insert placeholder" menu button and the "Preview URL" button go. While the field has focus, a row under it (`flex flex-wrap items-center gap-xs-plus`): `Text size="sm"` "Insert", one `Button variant="secondary" size="sm"` per placeholder for the first 5 placeholders in endpoint order (no usage data exists for "most used"; `xsmall` does not exist: designer question), clicking inserts `{name}` at the end (as today), and a `Link`-style button "All <n>" that opens today's full placeholder menu. The preview runs automatically: once when the field gets focus with a value, then 600 ms after the last change (today's debounce), while the field has focus or was edited since it opened; its result is the input's `note` ("Preview with <entry title>: <url>" when the preview returns an entry title, else "Preview: <url>"; placeholders). Backend warnings stay a `warning` `Alert` (`variant="subtle" size="sm"`) under the field, without a fix action (the API gives no replacement value: designer question). Validation errors stay on the input's `error`/`validation` prop.
   - An inherited row inside an open item keeps today's look (read-only secondary input + note link), User decision 3 holds because the summary, not an input, represents a closed item.
8. **Toolbar** (only when the section has more than 5 segment items): `flex items-center gap-sm` row above the accordion: an admin-ui `Input` with the search icon (as the tree panel's search) and the placeholder "Filter <n> models" (placeholder; "models" is the segment group's label lower-cased), and a `SegmentedControl` All | Own pattern | With problems (placeholders). Filtering is in the presenter (`segmentFilter`, `segmentSearch`), applied to segment items only; Defaults always shows; an open item that the filter hides closes. Case-insensitive match on the label.
9. **Problems.** A save validation error on a row of an item (existing `row.error`) marks the item: description = that error, source tag replaced by `Tag variant="destructive-light"` "Fix errors" (placeholder; `Accordion.Item` has no error state: designer question). After a failed Save the first item with an error opens.
10. **Spacing.** Form stack `gap-lg` (24px, unchanged), accordion items by the container variant's own gap, open item `gap-md` (16px), field to placeholder row `gap-sm` (8px).

## Global Constraints

- 7a–7f Global Constraints apply (one class / component per file, named interfaces, no inline object types, no free-standing helpers, derived values in value objects, no multi-line ternaries, no nested call arguments, comments end with a period). Read `ai-context/code-style/` before coding.
- No API change; `git diff --stat <plan base> -- packages ':!packages/navigation-menus/src/admin' ':!packages/navigation-menus-cms/src/admin'` prints nothing.
- No custom CSS, no `style` props, no arbitrary `[...]` values; only existing admin-ui / app-admin components and props and Tailwind token utilities. Never edit admin-ui or app-admin.
- No storage or network calls in loops: no preview per closed item; one preview per focused edited field (debounced).
- Tests one file at a time, by path: `yarn test:ddb packages/navigation-menus/src/admin/<path> 2>&1 | tail -50`. Gates: `yarn check:test:types -p navigation-menus --report cli 2>&1 | tail -5` and `yarn build -p @webiny/navigation-menus 2>&1 | tail -30` (binding for tests). Before commit: `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5`.

## Review Focus

1. Edits survive open / close / switching items and are saved by the page's Save; Cancel restores only that item's keys.
2. One item open at a time; scope change closes; a filter hiding the open item closes it.
3. No preview call for a closed item; the preview runs only for a focused or edited field.
4. Drawer URLs tab and node overrides still work with the changed URL template input (their tests pass).
5. The core never names CMS or models in code (texts are generic or placeholders).

---

### Task 1: Summary value object and open state

**Files:** Create `src/admin/presentation/Settings/SegmentItemSummary.ts` (+ test), `SegmentItemSummaryVm.ts` (interfaces); modify `NavigationSettings/NavigationSettingsPresenter.ts` (+ `NavigationSettingsPresenter.test.ts`), `NavigationSettings/abstractions.ts`, `Settings/SettingsSectionVm.ts` (item key, summary).

- [ ] **Step 1: Failing tests:** summary title / description per state (own pattern with two values joined by " · ", uses defaults, error first), source tag per Decision 4 (this scope, inherited, defaults; site-wide "Set site-wide"); presenter: `openItem` opens one and closes the other keeping edits, `cancelItem` restores the snapshot of that item's keys only, `closeItem` keeps edits, `useDefaults` removes this scope's values of the item's keys, scope change and load close, filter and search (Defaults always shown, open hidden item closes), a failed Save opens the first item with an error.
- [ ] **Step 2–3:** FAIL → implement → PASS; gates.
- [ ] **Step 4: Commit** — `feat(navigation-menus): settings segment items with one open at a time`

### Task 2: URL template input: inline placeholders and automatic preview

**Files:** modify `src/admin/settingsFields/UrlTemplateSettingInput.tsx` (+ `UrlTemplateSettingInput.test.tsx`) and its presenter / helpers if any; run `NodeOverridesSection.test.tsx`, `MenuSettingsDrawer.test.tsx`, `CoreSettingsFields.test.tsx`.

- [ ] **Step 1: Failing tests:** no "Insert placeholder" / "Preview URL" buttons; on focus the row shows "Insert", 5 placeholder buttons and "All <n>"; clicking a button appends `{name}`; "All <n>" opens the full list; on focus with a value one preview runs and its result is the note; edits re-run it after 600 ms; no preview call without focus or edit; warnings as subtle small warning Alert; inherited rows show no row and run no preview.
- [ ] **Step 2–3:** FAIL → implement → PASS (each file by path, the three regression files too); gates.
- [ ] **Step 4: Commit** — `feat(navigation-menus): inline placeholders and automatic preview in URL template input`

### Task 3: Settings section view as a list

**Files:** modify `src/admin/presentation/Settings/components/SettingsSectionsView.tsx` (+ test), `NavigationSettings/components/NavigationSettingsView.tsx` (+ test; remove `variant="accent"` from separators); create `Settings/components/SegmentItem.tsx`, `SegmentItemFooter.tsx`, `SegmentToolbar.tsx` (one component per file).

- [ ] **Step 1: Failing tests:** the segmented section renders Defaults first then items sorted by label, all closed, summaries and source tags; opening one closes the other; footer "Use defaults for <title>" (hidden on Defaults and without own values), Cancel, Done; toolbar only above 5 items; separators without accent; no input for a closed item.
- [ ] **Step 2–3:** FAIL → implement → PASS; gates.
- [ ] **Step 4: Commit** — `feat(navigation-menus): CMS URL patterns as a list on the settings page`

### Task 4: Dev check and designer questions

- [ ] **Step 1:** format, lint, build, `yarn webiny deploy admin --env dev`; agent-browser on `/navigation/settings` (site-wide and Deutsch): compare with the Settings artboard (render the artboard's `Settings.dc.html` locally if possible, else read it); look at every screenshot yourself.
- [ ] **Step 2:** Add designer questions to the roadmap list (separator description/padding, strong title, error state, xsmall button, example URL in "Uses defaults", fix action on warnings, "most used" placeholders, the description text for other segmented sections). Commit `docs: navigation menus settings CMS patterns designer questions`.
