# Navigation Menus — Settings: CMS URL Patterns List Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

Review 1 applied (2026-12-10, Fable, "revise before executing"): I1–I6, M1–M8.

**Goal:** On the Navigation settings page, the CMS URL patterns section becomes a list: a "Defaults" item and one item per model, all closed, with only the item being edited open. It replaces today's editable field pair per model, each with its own "Insert placeholder" and "Preview URL" buttons.

**Architecture:** Admin only, no API change. The core settings view (`packages/navigation-menus/src/admin/presentation/Settings/`) already groups a section's per-segment rows (`SettingsSectionVm.segmentGroups`, one item per segment such as a model). On the settings page only, `SettingsSectionsView` renders a section with segment groups as an admin-ui `Accordion` (via a new optional `segmentList` prop; the menu settings drawer keeps the flat layout). Item summaries are built in `SettingsSections` / a value object; the open item, its snapshot and the filter live in a `SegmentItemsState` class owned by the settings presenter. The URL template input gains a focus-only inline placeholder row and an automatic preview line. Nothing here names CMS or models in code.

**Tech Stack:** TypeScript (ESM, `.js` suffixes), `@webiny/admin-ui` (`Accordion`, `Accordion.Item`, `Input`, `SegmentedControl`, `Tag`, `Button` incl. `variant="link"`, `Alert`, `Text`, `Separator`), mobx / mobx-react-lite, vitest + @testing-library/react (jsdom).

**Spec / design:** user request 2026-12-10 ("Fix: CMS URL patterns section on the Navigation settings page") and the canvas artboard "Settings": `docs/.bruno/navigation-menus/design/Settings.dc.html` (local, git-excluded copy of the canvas). Spec 5.8, 5.12. Code style: `ai-context/code-style/`.

All paths are under `packages/navigation-menus/src/admin/` unless a package is named.

## User decisions (2026-12-10)

1. Only the item being edited is open; every other item is a one-line summary. Opening an item closes the other one.
2. No "Insert placeholder" or "Preview URL" button on a closed item. The preview is shown automatically while editing.
3. A model without its own pattern is never shown as an empty input.
4. Section separators use the default colour, not accent (reverses the earlier accent change; drawer too).
5. Only existing admin-ui / app-admin components, props and Tailwind token utilities; never edit admin-ui or app-admin; anything missing goes to the designer list.

## Decisions

1. **Scope.** The settings screen's sections that have segment groups (today: the CMS bridge's per-model templates, all four fields in one group, `navigation-menus-cms/src/api/settingsFields/*` `group = "CMS URL patterns"`). `SettingsSectionsView` is shared with the menu settings drawer (`presentation/MenuEditor/components/MenuSettingsUrlsTab.tsx:34`): it gets an optional `segmentList?: SegmentListProps`; only `NavigationSettingsView.tsx:80` passes it; without it the view renders flat as today (drawer). The URL template input change (Decision 7) applies everywhere it is used.
2. **Section header.** `Separator` with the label, `labelPosition="start"`, default variant (remove `variant="accent"` at `Settings/components/SettingsSectionsView.tsx:59`, drawer too). With `segmentList`, a `Text size="sm"` muted line under it: "Models use the defaults unless they have their own pattern" (placeholder; `Separator` has no description or padding prop: designer question).
3. **Items.** `<Accordion variant="container" border="accent">` with the default background, so items render `bg-neutral-base` with a border on the base form (`Accordion.Item` has no `background`; `background`/`border` are `Accordion` props, `admin-ui/src/Accordion/Accordion.tsx:26-27`; every item is bordered, not only the open one: designer question). The container variant's own gap is the spacing.
   - First item "Defaults" (placeholder): the section's non-segment rows (`section.rows` when `section.segmentGroups.length > 0`). Key `"<section title>:defaults"`.
   - Then the segment items of every group of the section, sorted by label (locale compare) in the list view model (not in `SettingsSections.entries()`, which the drawer also uses). Key `"<section title>:<prefix>:<segment value>"`.
   - Title: segment label (Defaults: "Defaults"). Titles are always semibold in admin-ui (`AccordionTrigger.tsx:96`), so own pattern vs uses defaults cannot differ in weight: designer question.
   - Description (summary): own pattern → "<field label> <value> · <field label> <value>" for its fields with an effective value at this scope, values printed through `SettingValueText`; no own pattern → "Uses defaults" (placeholder; the design's "· e.g. <example URL>" would need one preview per model: designer question); a save error on any of its rows → the first error text (Decision 9). Defaults item with no value anywhere: "Not set" (as `SettingScopeTexts.ts:43`).
   - `actions`: one source `Tag` (Decision 4).
   - All items start closed; open state is controlled (`open` / `onOpenChange`), one item at a time (Decision 6).
4. **Source tag per item** (existing `Tag` variants): `item.setCount > 0` (values set at this scope, `Settings/SettingsSections.ts:70-71`) → "Set for <scope label>" (`accent-light`; at site-wide "Set site-wide"); else any row whose winning chain entry is its own key (`row.chain.find(entry => entry.used)?.key === row.key`, `domain/settings/SettingChainEntry.ts:5`) → "From <level label>" (`neutral-base-outline`); else "Uses defaults" (`neutral-muted`). Do not use `row.set` / `row.source`: at site-wide `row.set` is always true and `source` null (`Settings/SettingRow.ts:19-20`).
5. **Summary data.** `SettingsSections.item()` (which has the item's `fields`) adds to each segment item: `summary: SegmentItemSummaryVm` built by a value object `SegmentItemSummary.from(input)` (`Settings/SegmentItemSummary.ts`): `title`, `description`, `ownPattern`, `hasError`, `sourceTag`. Item rows gain `fieldLabel` (the plain field label; the row `label` stays `"<segment> · <field label>"` for the drawer), used for the input labels inside the open item. The Defaults item gets a summary built the same way over `section.rows`. `SettingSegmentGroupVm` gains `total` (unfiltered item count).
6. **`SegmentItemsState`** (`NavigationSettings/SegmentItemsState.ts`, one class, owned by `NavigationSettingsPresenter`): `openKey: string | null`, `filter: "all" | "own" | "problems"`, `search: string`, a snapshot per open item (per key: owned + value, or absent). Methods: `open(key, rows)` (closes the open one, keeping its edits in the draft; snapshots the new one), `done()` (close, keep edits), `cancel(draft)` (restore the snapshot with the draft's `set` / `remove`, `NavigationSettings/SettingsDraft.ts:46-58`, then close), `useDefaults(draft, keys)` (remove this scope's values of the item's keys, close), `reset()`. A click on the open item's trigger is Done. The presenter calls `reset()` on scope change, load, page `cancel()` (`NavigationSettingsPresenter.ts:231`), `adoptSaved` (`:321`), `reloadAfterStale`, and `selectFirstScopeWithErrors` (`:358`); after a failed Save it opens the first item with an error. `NavigationSettingsVm` (`NavigationSettings/abstractions.ts:18-33`) gains `openSegmentItem`, `segmentFilter`, `segmentSearch`. Filtering applies to segment items only (Defaults always shows); an open item the filter hides is closed (Done).
7. **Open item content** (`flex flex-col gap-md`): the item's fields as inherited setting fields (labels from `fieldLabel`), side by side when `columns: "half"`, else stacked; then a footer `flex items-center gap-sm`: `Button variant="link" size="sm"` "Use defaults for <title>" (only when `setCount > 0`; never on Defaults), a `flex-1` spacer, `Button variant="secondary" size="sm"` "Cancel", `Button variant="tertiary" size="sm"` "Done" (placeholders).
   - URL template input (`settingsFields/UrlTemplateSettingInput.tsx` with `presentation/UrlTemplateInput/UrlTemplateInputPresenter.ts`), everywhere: the "Insert placeholder" menu button and the "Preview URL" button go. The wrapper tracks focus-within (`onFocus` / `onBlur` with a `relatedTarget` containment check); `focused` and `menuOpen` live in `UrlTemplateInputPresenter` (rule presenter-owns-component-state). While `(focused || menuOpen) && !readOnly && !inherited`, a row under the input (`flex flex-wrap items-center gap-xs-plus`): `Text size="sm"` "Insert", `Button variant="secondary" size="sm"` per placeholder for the first 5 in endpoint order (no "most used" data; no `xsmall`: designer questions), clicking appends `{name}` (as today), and `Button variant="link" size="sm"` "All <n>" opening today's full placeholder menu. On focus call `openPlaceholders()` (one call per key and context, cached per visit, `features/ListSettingPlaceholders/ListSettingPlaceholdersRepository.ts:14-27`).
   - Preview: runs on focus only when the context is not null, the value is not empty and it differs from the last previewed value; then 600 ms after the last change (today's debounce) while focused. Nothing runs on mount (keep the test at `UrlTemplateSettingInput.test.tsx:89`). No preview where the context is null (the Defaults item at settings scope, `navigation-menus-cms/src/admin/settings/CmsPreviewContext.ts:18-21`). The result is shown as a line "Preview: <url>" (placeholder; the API returns no entry title, `features/PreviewSetting/PreviewSettingGateway.ts:13-20`: designer question) placed in `note` above the incoming note (`flex flex-col gap-xs`), because `note` already carries the inherited row's fallback and action (`InheritedSettingField.tsx:41-65`). Read-only users no longer get the preview (it ran from a button before; intended). Backend warnings stay a `warning` `Alert variant="subtle" size="sm"` under the field without a fix action (no replacement value from the API: designer question).
8. **Toolbar** (only when the group's `total` > 5): `flex items-center gap-sm` row above the accordion: `Input` with `startIcon` search (as `MenuEditor/components/NodeTreePanel.tsx:185`), placeholder "Filter <total> models" (placeholder), and `SegmentedControl` All | Own pattern | With problems (placeholders). Both components render `w-full` wrappers; follow the layout of `presentation/ListQuery/FilterModeSwitch.tsx` for side by side (read it first). Case-insensitive label match.
9. **Problems.** A row error in an item marks it: description = that error, source tag replaced by `Tag variant="destructive-light"` "Fix errors" (placeholder; no error state on `Accordion.Item`: designer question).
10. **Spacing.** Form stack `gap-lg` (unchanged), accordion items by the container variant's gap, open item `gap-md`, field to placeholder row `gap-sm`.

## Global Constraints

- 7a–7f Global Constraints apply (one class / component per file, named interfaces, no inline object types, no free-standing helpers, derived values in value objects, no multi-line ternaries, no nested call arguments, comments end with a period). Read `ai-context/code-style/` before coding.
- No API change: `git diff --stat <plan base> -- packages ':!packages/navigation-menus/src/admin' ':!packages/navigation-menus-cms/src/admin'` prints nothing.
- No custom CSS, no `style` props, no arbitrary `[...]` values; only existing admin-ui / app-admin components and props and Tailwind token utilities. Never edit admin-ui or app-admin. `Link` needs `to`: use `Button variant="link"` for actions.
- No storage or network calls in loops: no preview for a closed item; at most one preview per focus with a new value plus the debounced edits.
- Tests one file at a time, by path: `yarn test:ddb packages/navigation-menus/src/admin/<path> 2>&1 | tail -50`. Gates: `yarn check:test:types -p navigation-menus --report cli 2>&1 | tail -5` and `yarn build -p @webiny/navigation-menus 2>&1 | tail -30` (binding for tests). Before commit: `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5`.

## Review Focus

1. Edits survive open / close / switching items and are saved by the page's Save; item Cancel restores only that item's keys; page Cancel, Save, stale reload and error scope jumps drop the snapshot.
2. One item open at a time; scope change closes; a filter hiding the open item closes it; the toolbar threshold uses the unfiltered total.
3. No preview call for a closed item, without context, or on re-focus with the same value.
4. The menu settings drawer keeps its flat layout and works (its tests pass); node overrides work with the changed URL template input.
5. The core never names CMS or models in code.

---

### Task 1a: Item summaries in the section view model

**Files:** Create `Settings/SegmentItemSummary.ts` (+ `SegmentItemSummary.test.ts`), `Settings/SegmentItemSummaryVm.ts`; modify `Settings/SettingsSections.ts` (+ `SettingsSections.test.ts`), `Settings/SettingsSectionVm.ts`, `Settings/SettingRowVm.ts` (`fieldLabel`).

- [ ] **Step 1: Failing tests:** summary per state (own pattern with two values joined by " · ", uses defaults, error first, Defaults "Not set"); source tag per Decision 4 (`setCount` at this scope incl. site-wide "Set site-wide", inherited own key via chain, uses defaults); `fieldLabel` on item rows; group `total`; the drawer's flat rows unchanged.
- [ ] **Step 2–3:** FAIL → implement → PASS; gates.
- [ ] **Step 4: Commit** — `feat(navigation-menus): settings segment item summaries`

### Task 1b: Segment items state in the settings presenter

**Files:** Create `NavigationSettings/SegmentItemsState.ts` (+ `SegmentItemsState.test.ts`); modify `NavigationSettings/NavigationSettingsPresenter.ts` (+ `NavigationSettingsPresenter.test.ts`), `NavigationSettings/abstractions.ts`.

- [ ] **Step 1: Failing tests:** open closes the other and keeps edits; Cancel restores only that item's keys (owned + value, or absent); Done keeps edits; trigger click on the open item = Done; Use defaults removes this scope's values; scope change, load, page cancel, Save success (`adoptSaved`), stale reload and `selectFirstScopeWithErrors` reset; Cancel after a Save does not restore pre-save values; filter / search (Defaults always shown, a hidden open item closes); a failed Save opens the first item with an error.
- [ ] **Step 2–3:** FAIL → implement → PASS; gates.
- [ ] **Step 4: Commit** — `feat(navigation-menus): settings segment items with one open at a time`

### Task 2: URL template input: inline placeholders and automatic preview

**Files:** modify `settingsFields/UrlTemplateSettingInput.tsx` (+ `UrlTemplateSettingInput.test.tsx`), `presentation/UrlTemplateInput/UrlTemplateInputPresenter.ts` (+ `UrlTemplateInputPresenter.test.ts`), `presentation/UrlTemplateInput/abstractions.ts`; run `presentation/MenuEditor/components/NodeOverridesSection.test.tsx`, `presentation/MenuEditor/components/MenuSettingsDrawer.test.tsx`, `settingsFields/CoreSettingsFields.test.tsx`.

- [ ] **Step 1: Failing tests:** no "Insert placeholder" / "Preview URL" buttons; on focus the row shows "Insert", 5 placeholder buttons and "All <n>"; the row survives a click on a placeholder button and an open "All" menu; clicking a button appends `{name}`; one `openPlaceholders()` per focus visit; preview on focus with context and a new value; no preview with null context; re-focus with the same value makes no second call; edits re-run after 600 ms; nothing on mount; the preview line sits above the incoming note; inherited and read-only rows show no row and run no preview; warnings as a subtle small warning Alert.
- [ ] **Step 2–3:** FAIL → implement → PASS (each file by path, the three regression files too); gates.
- [ ] **Step 4: Commit** — `feat(navigation-menus): inline placeholders and automatic preview in URL template input`

### Task 3: Settings section view as a list

**Files:** Create `Settings/components/SegmentItemsList.tsx`, `SegmentItem.tsx`, `SegmentItemFooter.tsx`, `SegmentToolbar.tsx` (one component per file); modify `Settings/components/SettingsSectionsView.tsx` (optional `segmentList?: SegmentListProps`; remove `variant="accent"` at :59) + `SettingsSectionsView.test.tsx` (update :94 and :131), `NavigationSettings/components/NavigationSettingsView.tsx` (passes `segmentList`) + `NavigationSettingsView.test.tsx`; run `presentation/MenuEditor/components/MenuSettingsDrawer.test.tsx`.

- [ ] **Step 1: Failing tests:** with `segmentList`, Defaults first then items sorted by label, all closed, summaries and source tags; opening one closes the other; footer "Use defaults for <title>" (hidden on Defaults and without own values), Cancel, Done; toolbar only when `total` > 5, and still shown when the filter leaves 5 or fewer; separators without accent; no input for a closed item; without `segmentList` (drawer) the flat layout as today.
- [ ] **Step 2–3:** FAIL → implement → PASS; gates.
- [ ] **Step 4: Commit** — `feat(navigation-menus): CMS URL patterns as a list on the settings page`

### Task 4: Dev check and designer questions

- [ ] **Step 1:** format, lint, build, `yarn webiny deploy admin --env dev`; agent-browser on `/navigation/settings` (site-wide and Deutsch) and the menu settings drawer's URLs tab; compare with the Settings artboard (`docs/.bruno/navigation-menus/design/Settings.dc.html`); look at every screenshot yourself.
- [ ] **Step 2:** Add designer questions to the roadmap list: separator description and padding; title weight for own pattern; per-item accent border and the open item's "Editing" description; error state on an item; `xsmall` button; example URL in "Uses defaults"; fix action on warnings; "most used" placeholders; "Preview with <entry title>"; the segmented control label "Show"; short labels "Entry URL" / "Model URL"; "All 14 for Product"; the description text for other segmented sections. Commit `docs: navigation menus settings CMS patterns designer questions`.
