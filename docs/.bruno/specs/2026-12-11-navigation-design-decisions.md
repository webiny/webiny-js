# Navigation menus admin — design decisions by screen (2026-12-11)

Sources (later overrides earlier): `2026-12-11-navigation-ui-brief.md` (+ corrections), `2026-12-11-navigation-menus-decisions-after-brief.md`, `2026-12-11-navigation-menus-designer-answers-111.md`, canvas artboards in `docs/.bruno/navigation-menus/design/`. Each line: source ref — status against the code at `7718a486a6` (DONE / CHANGE / API / DS / CONFLICT) — what — where. Paths relative to `packages/` (nm = navigation-menus/src/admin, cms/wb = the bridge packages, aui = admin-ui/src, aa = app-admin/src).


Date: 2026-12-11. Read-only. Branch bruno/feat/headless-cms/tree-structure-field.

Path prefixes (all under /Users/brunozoric/work/webiny/webiny-js/packages/):
- `nm/` = navigation-menus/src/admin/
- `nmapi/` = navigation-menus/src/api/
- `cms/` = navigation-menus-cms/src/
- `wb/` = navigation-menus-wb/src/
- `aui/` = admin-ui/src/, `aa/` = app-admin/src/

Refs: `Brief` = 2026-12-11-navigation-ui-brief.md, `Corr1/Corr2` = its two corrections, `Dec` = decisions-after-brief, `A<n>` = designer answer n.
Status: DONE | CHANGE | API | DS | CONFLICT | OPEN. One status per line; mixed items are split.

## Summary counts

| Screen | CHANGE | API | DS | CONFLICT |
|---|---|---|---|---|
| A Menu list, new menu, delete/duplicate, permissions | 0 | 0 | 0 | 0 |
| B Menu editor (tree, add node, node forms, conditions, raw, pickers, overlays, build) | 0 | 1 | 2 | 0 |
| C Menu settings drawer + node URL overrides | 0 | 0 | 0 | 0 |
| D Settings page | 0 | 1 | 6 | 4 |
| E Language copies drawer + lifecycle | 0 | 0 | 2 | 0 |
| F Copy editor | 0 | 0 | 3 | 0 |

DONE: A 20, B 45, C 11, D 57, E 21, F 27. OPEN: B 1 (A18). The API column now counts NOT BUILT lines (B: A9b between, plan 8 Decision 2; D: A47 deploy date, plan 8 Decision 1). Counts as of plan 8 (2026-12-13); moved lines count under API / DS. Detach clearing the copy flags (not a line here) is DONE (d99d0123c0).

## A. Menu list, New menu, delete/duplicate dialogs, permissions

- Dec Permissions — DONE — section "Navigation menus" / "Manage navigation menu permissions." — nm/NavigationMenusAdmin.tsx:101-102
- Dec Empty list — DONE — no "Read the docs" — nm/presentation/MenuList/components/MenuListEmpty.tsx:11-13
- Dec Row menu order — DONE — Open, Menu settings, Language copies (originals), Rebuild / Duplicate, Detach (copies) / Delete — nm/presentation/MenuList/components/MenuRowActions.tsx:155-167
- Dec No table settings cog — DONE — no column-settings cog; header IconButton is the Navigation settings link — nm/presentation/MenuList/components/MenuListView.tsx:62-69
- Dec New menu dialog — DONE — Title, Identifier (auto slug + live check), Language "Any language", Cancel / "Create menu", opens editor — nm/presentation/NewMenu/components/NewMenuDialog.tsx:7,39-82; MenuListView.tsx:165
- Dec Unpublished — DONE — Tag "Unpublished", counted as Draft — nm/presentation/statusTag.ts:13; nm/presentation/MenuList/MenuSummaryDataSource.ts:345-348
- Dec Filters — DONE — muted non-matching original, "No language" option — MenuListFilters.tsx:39-51; MenuSummaryDataSource.ts:18
- Dec Build status — DONE — own language per row + "n of m languages failed" on original — nm/presentation/MenuList/components/MenuBuildCell.tsx:16; MenuSummaryDataSource.ts:323
- Dec Needs attention — DONE — API rule matches the list exactly — nmapi/... menuNeedsAttention (ListMenuSummariesUseCase.ts:183)
- Dec Icon — DONE — account_tree — nm/NavigationMenusAdmin.tsx:3
- Dec Footer / 1000 — DONE — 1,000 info Alert (standard ListView footer assumed, not verified) — MenuListView.tsx:27
- Dec Delete (no copies) — DONE — title/body/actions — nm/presentation/MenuList/components/DeleteMenuDialog.tsx:27-43
- Dec Stopped duplicate — DONE — Tag + Retry, "Retry duplicate" first, not openable — MenuStatusCell.tsx:31-33; MenuRowActions.tsx:19,76
- A50 (list part) — DONE (c38cfa2b09) — add compact one-line code-changed banner on the menu list, settings editors only — nm/presentation/MenuList/components/MenuListView.tsx (reuse nm/features/GetCodeChanges)
- A63 (list part) — DONE — Detach in row ⋯ — MenuRowActions.tsx:148
- A64 — DONE (c38cfa2b09) — prefill "<title> (copy)" (now "<title> copy") — nm/presentation/Lifecycle/DuplicateMenu/DuplicateMenuPresenter.ts:58
- A65 — DONE — Retry ghost sm, wording — MenuStatusCell.tsx:31-33; nm/presentation/MenuList/menuActionState.ts:5
- A66 — DONE (c38cfa2b09) — blocked dialog "Delete" must be secondary (now ghost); per-copy confirm with destructive primary is DONE — nm/presentation/MenuList/components/DeleteMenuBlockedDialog.tsx:85; DeleteMenuDialog.tsx:16-34
- A91 (list part) — DONE — tooltip on "Not built" — MenuBuildCell.tsx:50 (NotBuiltReasonTooltip)
- A92 — DONE — reason wording — nm/presentation/NotBuiltReason.ts

## B. Menu editor: tree, Add node, node form, list forms, conditions, raw, pickers, overlays, build

- Corr1 / Dec Add node — DONE — turned-off types not registered; list types disabled at 20 with reason — nm/presentation/MenuEditor/MenuEditorPresenter.ts:161
- Corr2 / Dec Build — DONE — per-language status, one "Rebuild menu" — nm/presentation/MenuEditor/components/BuildDetailsDialog.tsx:11-17
- Dec Page list folder — DONE — optional Select, "All folders", note text — wb/admin/nodeTypes/WbPageListForm.tsx:20-21,74-86
- Dec Page list order — DONE — SegmentedControl Newest/Oldest first, "By first published date", no Sort by — WbPageListForm.tsx:23-26,135-146
- Dec Rule invalid tree tag (area) — DONE (18d16f61f5, d45211751a) — build issues carry `reason`/`field` only, no area (conditions/order/limit); needed for "Rule invalid: <area>" without a loaded preview — nm/domain/MenuBuildStatus.ts:14-16
- Dec Rule invalid tree tag (text) — DONE (d0dc7911bc) — "Query invalid: field X removed" → "Rule invalid: <area>" — nm/presentation/MenuEditor/rowFlags.ts:43,59-75
- Dec Rule invalid counts as flagged — DONE — nm/presentation/MenuEditor/CopyEditor/CopyTreeReview.ts:86-91 (copies only; see A93)
- Dec Rule invalid danger Alert — DONE — wording per children/in line — nm/presentation/MenuEditor/NodeForm/queryInvalidState.ts:9-16
- Dec Rule invalid field errors — DONE — block text, unavailable row, order none selected + message, limit error — nm/presentation/ListQuery/listQueryTexts.ts; listConditionErrors.ts; WbPageListForm.tsx:137-140
- Dec Live menu keeps nothing from invalid rule — DONE — API behaviour (not verified in code)
- Dec Node form footer / Copy node id — DONE — no footer; "Copy node id" before separator, toast — nm/presentation/MenuEditor/components/NodeActionsMenu.tsx:35-36,109-110
- A1 — DONE — core placement wording, "Show items"/"Show pages"/"Show entries", in-line rows one level in — components/NodeFormPanel.tsx:46-57; NodeForm/NodeFormPresenter.ts:46; wb/admin/NavigationMenusWbAdmin.tsx:60; cms/admin/NavigationMenusCmsAdmin.tsx:85
- A2 (tag/no Add child) — DONE — NodeFormPresenter.ts:50,179
- A2 (rule wording) — DONE (d0dc7911bc) — "Query invalid" → "Rule invalid" everywhere user-facing — rowFlags.ts:43; queryInvalidState.ts:7; CopyTreeReview.ts:78
- A3 (failure text) — DONE (d0dc7911bc) — "The preview could not load." → "Couldn't load the preview." — nm/presentation/MenuEditor/components/ListPreviewWidget.tsx:23
- A3 (no-URL rows) — DONE (79f0e3b470) — Tag = short reason ("No URL"/"Unsafe URL"), full sentence in a Tooltip — components/ListPreviewRowItem.tsx:5-27
- A3 (Alert title) — DONE (d0dc7911bc) — replace Heading 6 with first-line Text md-strong — components/NodeFormPanel.tsx:320,339
- A3 (layout) — DONE — form + preview wrap — NodeFormPanel.tsx:458-466
- A4 — DONE — only the note; generated Alert gone; "items" fallback — components/NodeTreePanel.tsx:42; NodeFormPresenter.ts:48
- A5 — DONE — cms/admin/NavigationMenusCmsAdmin.tsx:32,74
- A6 (order) — DONE (3c9e0c1c53) — Node type → Model → Page/Entry → placement → rule; today Title + placement precede the type form, Model sits inside it — NodeFormPanel.tsx:384-391; cms/admin/nodeTypes/CmsEntryListForm.tsx (needs the model part rendered before placement, e.g. a separate registration slot)
- A6 (icons) — DONE — description / dynamic_feed / article / table_chart — NavigationMenusWbAdmin.tsx:5-6; NavigationMenusCmsAdmin.tsx:5-7
- A7 (copy note) — DONE — above placement — NodeFormPanel.tsx:388-389
- A7 (no form) — DONE (d0dc7911bc) — muted Text "This node type has no settings." instead of info Alert "…no form in the admin yet." — NodeFormPanel.tsx:38,376-379
- A8 (texts) — DONE (d0dc7911bc) — "Saving…"/"Publishing…" with the single ellipsis character — MenuEditorPresenter.ts:150-151; nm/presentation/NavigationSettings/components/NavigationSettingsView.tsx:31
- A8 (inert) — DONE (79f0e3b470) — make the editor inert during a write (overlay blocks pointer only) — components/MenuEditorView.tsx:177
- A9a (wording) — DONE (d0dc7911bc) — "Check query" → "Check rule"; "…because its query stopped working" → "rule" — queryInvalidState.ts:11,14
- A9a (one button) — DONE (79f0e3b470) — hide the widget's "Load preview" while the unconfirmed Alert shows — ListPreviewWidget.tsx:96-113
- A9a (no reset) — DONE
- A9b — DONE (18adaceac9, 23b94eac96) — field valueType is only "date"; date-only fields are now `dateOnly` (day-range expansion); between is split into its own line — nm/domain/listQuery/QueryField.ts:1; cms/api/domain/cmsListFields.ts:33,87-91
- A9b (labels) — DONE (18adaceac9) — after the API: date-only "on"/"not on", between; date-time keeps "is exactly" + time — nm/domain/listQuery/operatorLabels.ts:23-31; valueInputKind.ts:30-36
- A9b (between) — NOT BUILT (plan 8 Decision 2) — between / not between for dates: CMS datetime filters have no `_between` (api-headless-cms change); goes to the designer list as unavailable
- A10 — DONE (79f0e3b470) — tooltip "A rule can have up to 50 conditions." on disabled "Add condition"; rest DONE — nm/presentation/ListQuery/ConditionBuilder.tsx:57
- A11 (Raw text) — DONE (d0dc7911bc) — "These conditions can't be shown as a list. Edit them here." — nm/presentation/ListQuery/ListQueryState.ts:21,100-102
- A11 (tab tooltip) — DS — SegmentedControl items have no tooltip/disabled reason for "This rule can only be edited in Raw." — aui/SegmentedControl/domains/SegmentedControlItemParams.ts; nm/presentation/ListQuery/FilterModeSwitch.tsx:15-21
- A12 — DONE — empty operators CMS only — QueryField.ts `emptyOperators`
- A13 (order wording) — DONE (3c9e0c1c53) — number Smallest/Largest, text A to Z/Z to A, boolean Yes/No first (now Ascending/Descending) — cms/admin/nodeTypes/CmsEntryListForm.tsx:27-41
- A13 (limit note) — DONE — nm/presentation/ListQuery/limitNote.ts
- A14 (page list Raw) — DONE — WbPageListForm.tsx:117-128
- A14 (validity while typing) — DONE (79f0e3b470) — debounced (~400 ms) JSON check while typing, apply on blur (now only on blur) — ListQueryState.ts:295-310; RawWhereEditor.tsx
- A15 (drafts Tag, description) — DONE — wb/admin/nodeTypes/WbPageForm.tsx:26-35
- A15 (loading label) — DONE (96a5add872) — "Loading…" (now "Loading page…"/"Loading entry…"); show stored id until the missing text replaces it — WbPageForm.tsx:13,138; cms/admin/nodeTypes/CmsEntryForm.tsx:14
- A15 (language) — DONE (91237c9f72, 3777202e77, 28b3dbaeee) — list only pages in the menu's language (all when none); language Tag for a stored page in another language (assumes WB listPages can filter by language) — wb/admin/features/SearchPages/SearchPagesGateway.ts; WbPageForm.tsx
- A15 (published title) — DONE (3777202e77, 91237c9f72) — WB reads return latest revisions only; inherited title needs the published revision's title (+ "Draft" Tag when never published) — wb/admin/domain/WbPageOption.ts:7; wb/admin/features/GetPagesByEntryIds/GetPagesByEntryIdsGateway.ts:31 (CMS already DONE: cms/admin/presentation/CmsEntryForm/CmsEntryFormPresenter.ts:24)
- A16 — DONE (96a5add872) — offer the root folder as a choice, named as Website Builder names it (only "All folders" + folders today) — WbPageListForm.tsx:33-42
- A17 — DONE (96a5add872) — entry under a missing model: card text "The model of this entry no longer exists." + "Change" action (now "<id> (not available)" in the model Select) — cms/admin/nodeTypes/CmsEntryForm.tsx; cms/admin/ModelSelect.tsx:22-26
- A18 — OPEN — send 7a/7b open questions to the designer (see end)
- A69 — DS — loading state on "Rebuild" / "Rebuild menu": admin-ui Button has no `loading` prop — aui/Button/Button.tsx; components/BuildStatusControl.tsx:102; BuildDetailsDialog.tsx
- A91 (editor) — DONE — toolbar Tag tooltip + details line — BuildStatusControl.tsx:83-84; BuildDetailsDialog.tsx:54

## C. Menu settings drawer + node URL overrides

- A38 — DONE — same default Drawer width as Revisions; toolbar + row-menu entry points — components/MenuSettingsDrawer.tsx:26; RevisionsDrawer.tsx:153; MenuRowActions.tsx
- A39 — DONE — General tab — components/MenuSettingsGeneralTab.tsx
- A40 — DONE (d0dc7911bc) — "… and <n−3> more" instead of ", …" — nm/presentation/MenuEditor/MenuSettings/DownstreamOverridesText.ts:25
- A41 — DONE (372f7d10dc) — node override label names the model "Entry URL (Article)" — NodeForm/NodeFormPresenter.ts (overrides rows, ~480-560); depends on A107 labels
- A42 — DONE — "URL override" muted Tag — rowFlags.ts:51,140-142
- A43 — DONE (79f0e3b470) — "Open settings" as a Link, not an Alert action — components/NodeOverridesSection.tsx:30-32
- A44 — DONE (d0dc7911bc) — "Couldn't load the menu settings." (now the raw error message) — NodeOverridesSection.tsx:40-51; components/MenuSettingsUrlsTab.tsx; MenuSettings/MenuSettingsPresenter.ts
- A45 — DONE (79f0e3b470) — Tag "<n> errors" on the button; toast "Fix the errors in Menu settings before saving." with action "Open" (notifier supports actions) — components/EditorToolbar.tsx:24; MenuEditorPresenter.ts:153; components/useEditorNotifier.tsx:20
- A46 — DONE — nm/presentation/MenuEditor/MenuDraft.ts:6
- A31 (drawer part) — DONE (d0dc7911bc) — base URL Alert warning/subtle/small (no "Set base URL" here) — components/MenuSettingsUrlsTab.tsx:33
- A67 — DONE — identifier description back; copy note — components/MenuSettingsEditableIdentifier.tsx:9; MenuSettingsGeneralTab.tsx:12
- A19-A22 — see D (same InheritedSettingField / SettingSourceChain components serve the drawer and node overrides)

## D. Settings page

- Dec Admin left nav as overlay drawer — CONFLICT — decision: nav opens over the page, never shrinks content; earlier user decision: leave the admin left navigation as admin-ui does it. Also an app-admin layout change, not ours — aa/ (admin layout)
- Dec LeftPanel 300 px — CONFLICT — decision says "LeftPanel (300 px)"; earlier user decision: max 300 px, not fixed (`maxSize={300}`) — nm/presentation/NavigationSettings/components/NavigationSettingsView.tsx:36,156
- Dec Code-changed Alert placement — DONE — warning/subtle, directly under header, above SplitView — NavigationSettingsView.tsx:154; components/CodeChangedAlert.tsx
- Dec Code-changed Alert "area" (full-bleed) — DS — admin-ui Alert has only type/variant/size, no area/full-bleed variant — aui/Alert/Alert.tsx:16-21
- Dec ListViewHeader "Applies to" — DS (moved by 7g) — use ListViewHeader instead of custom Heading+Text (ListViewHeader reads useListView context; may turn into DS if it can't run outside ListView) — components/SettingsScopeList.tsx:23-28; aa/components/ListView/ListViewHeader.tsx:21
- Dec List items sidePadding large — DONE — `sidePadding="lg"` (admin-ui value) — SettingsScopeList.tsx:37
- Dec Info Alert subtle small in 16 px — DONE — SettingsScopeList.tsx:57-61
- Dec RightPanel subtle + 24 px, one SimpleForm lg, no extra card — DONE — NavigationSettingsView.tsx:159,61; aa/components/SimpleForm/SimpleForm.tsx:27
- Dec Form gap 24 px — DONE — `gap-lg` = 24px — NavigationSettingsView.tsx:72
- Dec Sections start with Separator, label left, small padding — DS (moved by 7g): Separator ignores margin with a label — add small margin (`margin="sm"`) — nm/presentation/Settings/components/SettingsSectionsView.tsx:72
- Dec Field errors via error prop — DONE — components/InheritedSettingField.tsx:56
- Dec URL list toolbar >5 models — DONE — SettingsSectionsView.tsx:17,92-100
- Dec Accordion spacing small — DS — Accordion has no spacing prop (container gap fixed) — aui/Accordion/Accordion.tsx:14,23-28
- Dec Defaults first, models by name; summary/"Uses defaults"; source Tag in actions; one open item; 16 px gap — DONE — components/SegmentItemsList.tsx:35-38; SegmentItem.tsx:47-55; nm/presentation/Settings/SettingsSections.ts:113
- Dec Accent border only on open item (and A98) — DS — Accordion `border="accent"` styles every item; no per-item border prop — aui/Accordion/components/AccordionItem.tsx:41-55; SegmentItemsList.tsx:35
- Dec Placeholder buttons under focused field only — DONE — nm/settingsFields/UrlTemplateSettingInput.tsx (showPlaceholders when focused)
- Dec Warnings under focused field only — DONE (0ecc66a8ef) — preview warnings and row warnings show regardless of focus — UrlTemplateSettingInput.tsx (previewWarnings Alert); InheritedSettingField.tsx:69-73
- Dec Footer "Use defaults for <model>" / Cancel / Done; page Save saves all; nothing on closed items — DONE — components/SegmentItemFooter.tsx; SegmentItem.tsx:54
- A19 (texts/variants) — DONE — nm/presentation/Settings/SettingScopeTexts.ts:44-58
- A19 (Used) — DONE (1027f8ae3a) — "Used" Tag accent-light with a check icon — components/SettingSourceChain.tsx:30
- A20 — DONE (1027f8ae3a) — "Reset"/"Use inherited" as ghost small text buttons (now link) — InheritedSettingField.tsx:37-43
- A21 (link) — DONE (0ecc66a8ef) — "Open <level> settings" at the popover bottom, only for site-wide/language winners — SettingSourceChain.tsx
- A21 (levels on settings screen) — DONE — chain ≤ 2 levels, popover hidden — InheritedSettingField.tsx:31
- A22 (read-only look for inputs) — DONE — secondary variant — UrlTemplateSettingInput.tsx (variant secondary)
- A22 (non-text values) — DONE (0ecc66a8ef) — show option labels ("Always add"), never raw value/JSON, in chain popover and summaries — nm/domain/settings/SettingValueText.ts:5-11
- A23 — DONE (1027f8ae3a) — "<n> errors" Tag (now "Errors") in scope list (and toolbar, see A45) — components/SettingsScopeList.tsx:9,51
- A24 — DONE — SettingsScopeList.tsx:13
- A25 — DONE (1027f8ae3a) — "Couldn't load the models." (now raw error message; text should come from the CMS provider); "Try again" DONE — nm/presentation/Settings/SettingSegmentsLoader.ts:79; cms/admin/settings/CmsModelSegments.ts; SettingsSectionsView.tsx:86
- A26 — DONE — Separator labels; model names as Accordion titles — SettingsSectionsView.tsx:72; SegmentItem.tsx:48
- A27 — DONE — nm/presentation/NavigationSettings/NavigationSettingsPresenter.ts:44,46,136
- A28 — DONE — components/SettingsStaleDialog.tsx
- A29 — DONE — nm/presentation/MenuEditor/components/useEditorLeaveGuard.ts:6,9; NavigationSettingsView.tsx:27
- A30 — DONE — NavigationSettingsView.tsx:49-55
- A31 (settings) — DONE (1027f8ae3a) — base URL Alert subtle/small + action "Set base URL" focusing the field — NavigationSettingsView.tsx:48
- A32 — DONE — plain Input
- A33 (cursor) — DONE (bb8573bfef) — insert at cursor replacing selection (now appends) — nm/presentation/UrlTemplateInput/UrlTemplateInputPresenter.ts:193-198
- A33 (failure text) — DONE (1027f8ae3a) — "Couldn't load the placeholders." — nm/presentation/UrlTemplateInput/previewMessages.ts:4
- A34 (auto preview) — DONE — 600 ms after edits, no Preview URL button — UrlTemplateInputPresenter.ts:20
- A34 (defaults note) — DONE (26eb8989ea) — default templates: note "Each model that uses this shows its own preview." — UrlTemplateSettingInput.tsx
- A35 — DONE (1027f8ae3a) — failure text "Couldn't load the preview." — previewMessages.ts:3
- A36 — DONE — warning, no fix action
- A37 — DONE (1027f8ae3a) — "Leave as built" → "Keep as built" — nm/settingsFields/TrailingSlashSettingInput.tsx:6
- A47 (structure) — DONE — nm/presentation/NavigationSettings/CodeChangedText.ts
- A47 (deploy date) — NOT BUILT (plan 8 Decision 1) — CodeChanges has no deploy date — nm/domain/settings/CodeChanges.ts
- A47 (500 line) — DONE (1027f8ae3a) — render "Only the latest 500 builds were checked." as small text — components/CodeChangedAlert.tsx; CodeChangedText.ts:44-46
- A48 — DONE (1027f8ae3a) — drop the "Content the menus use" line — CodeChangedText.ts:19
- A49 (header button) — CONFLICT — answer specifies a header "Rebuild all menus" button; user removed it on 2026-12-10 (only in the Code changed alert; roadmap "Settings page work done on user request") — CodeChangedAlert.tsx
- A49 (loading) — DS — Button/Alert.Action has no loading prop; disabled + tooltip + toast already DONE — aui/Button/Button.tsx; CodeChangedAlert.tsx; NavigationSettingsPresenter.ts:48-49
- A50 (settings) — DONE (1027f8ae3a) — banner only for settings editors (now shown to readers, action only for editors) — NavigationSettingsPresenter.ts:460; CodeChangedAlert.tsx
- A94 — CONFLICT — answer: add `description` to shared SimpleFormHeader; user: don't touch app-admin SimpleFormHeader. Description stays as first content line — aa/components/SimpleForm/SimpleForm.tsx:44-50; NavigationSettingsView.tsx:61-74
- A95 (Select read-only) — DS — admin-ui Select has no read-only mode (has a secondary variant but no non-interactive state) — aui/Select; nm/settingsFields/TrailingSlashSettingInput.tsx
- A95 (hide chain on two levels) — DONE — InheritedSettingField.tsx:31
- A96 — DONE (1027f8ae3a) — separator description: Text sm neutral-strong, 4 px under the line (now 24 px gap) — SettingsSectionsView.tsx:71-77
- A97 — DONE — same title weight
- A98 (description) — DONE (0ecc66a8ef) — open item: summary while unchanged, "Unsaved changes" once edited — nm/presentation/Settings/SegmentItemSummary.ts:32-41
- A99 — DONE — "Fix errors" + text — SegmentItemSummary.ts:33-35,64
- A100 — DONE — sm buttons
- A101 — DONE — "Uses defaults" — SettingsSections.ts:113
- A102 — DONE — no fix action
- A103 — DONE (bb8573bfef) — quick placeholders order: slug-like, entry.entryId, entry.firstPublishedOn:date:YYYY, then API order, max 5 (now first 5 in API order) — UrlTemplateInputPresenter.ts:22,86
- A104 — DONE — "Preview: <url>" — previewMessages.ts:6
- A105 — DONE (bb8573bfef) — prepend the effective base URL when set (assumption: preview returns the path only) — UrlTemplateInputPresenter.ts:97-101
- A106 — DONE (1027f8ae3a) — SegmentedControl label "Show" (none now) — components/SegmentToolbar.tsx:54-59
- A107 — DONE (372f7d10dc, 74a04328dc) — short labels "Entry URL"/"Model URL" come from the API field registrations ("Entry URL template", "Model URL template") — cms/api/settingsFields/ModelEntryUrlTemplateSettingsField.ts:23; ModelModelUrlTemplateSettingsField.ts:22
- A108 — DONE — "All <n>" — UrlTemplateSettingInput.tsx (ALL_TEXT)
- A109 — DONE — SettingsSectionsView.tsx:15; SegmentToolbar.tsx:35
- A110 — DONE (bb8573bfef) — `{key}` buttons get the label as Tooltip — UrlTemplateSettingInput.tsx (quickPlaceholders buttons)
- A111 — DONE (bb8573bfef) — small Loader + "Updating preview…" in the note while running (`previewLoading` is in the vm but not rendered) — UrlTemplateSettingInput.tsx; UrlTemplateInputPresenter.ts:89

## E. Language copies drawer, create/detach/duplicate/blocked delete

- Dec Rejected save third cause — DONE — nm/presentation/MenuEditor/staleSaveText.ts:71
- Dec No Sync activity tab / no tabs — DONE — nm/presentation/LanguageCopies/components/LanguageCopiesDrawer.tsx
- Dec Publish mode live untranslated — DONE — nm/presentation/LanguageCopies/CopyLine.ts:112
- A51 — DONE — components/EditorToolbar.tsx:22
- A52 — DONE — nm/presentation/LanguageCopies/LanguageCopiesPresenter.ts:285
- A53 — DONE (565a9c27a0) — order status, Original has changes (neutral-outline, now warning-light), Sync recommended, Sync requested, Publish pending, Live with n untranslated (last, now first) — CopyLine.ts:108-135
- A54 — DONE (565a9c27a0) — bordered block per copy (1px neutral-dimmed, lg-plus radius, 16 px padding, 12 px between), rows: language strong + Tags | Sync now (secondary sm) + Open (tertiary sm); bar; mode Select; Alert last; no Separator — components/CopyLineItem.tsx
- A55 (singular) — DONE (565a9c27a0) — "Live with 1 untranslated title" — CopyLine.ts:114
- A55 (published only) — DONE — CopyLine.ts:112
- A56 — DONE — CopyLine.ts:145
- A57 — DONE (565a9c27a0) — "Sync failed <relative time>: <message>" (`at` is available) + "Try again" — CopyLine.ts:103; nm/domain/MenuCopyItem.ts:10; CopyLineItem.tsx:67-71
- A58 (title/variants) — DONE — CopyLine.ts:19-25,212
- A58 (empty) — DONE (565a9c27a0) — "No changes since the last sync." — components/SourceChangesItem.tsx
- A59 (description) — DONE — CopyLine.ts:98
- A59 (not allowed mode) — DONE (565a9c27a0) — keep option selectable, explain in the note ("Publishing modes need your changes saved first.") instead of disabling — CopyLine.ts:158-166,184-190
- A60 — DONE — CopyLine.ts:199-201; CopyLineItem.tsx:47-53
- A61 (button loading) — DS — admin-ui Button has no loading prop — CopyLineItem.tsx:18-24
- A61 (Sync requested tag) — DONE — CopyLine.ts:129-131
- A62 — DONE — components/CreateCopyDialog.tsx:42,49
- A63 (editor + drawer) — DONE (b4be1e6bab) — Detach in the copy ⋯ menu in the editor (toolbar has no ⋯ menu today) and the drawer copy block (none today) — components/EditorToolbar.tsx; components/CopyLineItem.tsx
- A63 (dialog/toast) — DONE — nm/presentation/Lifecycle/components/DetachCopyDialog.tsx
- A68 — DONE (565a9c27a0) — "Synced from <language> · <time>" (now "Sync · ") — components/RevisionsDrawer.tsx:117
- A69 — DS — rebuild loading state (see B)

## F. Copy editor

- A70 (toolbar) — DONE — mode Select + Sync now — components/CopySyncControls.tsx
- A70 (mode note) — DONE (34efe1cb3e) — mode note per mode at the strip's right end (only "Publishes by itself at 100%" today) — components/CopyProgressStrip.tsx:8,67; CopyEditor/CopyEditorPresenter.ts:92
- A71 — DONE — tooltips — CopySyncControls.tsx
- A72 — DONE (34efe1cb3e) — one row: bar (~320 px), flag Tags, spacer, mode note, Next flagged; wraps (now two rows) — CopyProgressStrip.tsx:55-70
- A73 (order) — DONE — CopyEditor/CopyTreeReview.ts:74-82
- A73 (rename) — DONE (d0dc7911bc) — "Query invalid" → "Rule invalid" — rowFlags.ts:43
- A73 (variants) — DONE (34efe1cb3e) — Moved by sync / Changed by sync neutral-outline in the strip (now neutral-muted) — CopyTreeReview.ts:81-82
- A73 (click Tag to filter) — DS — Tag is a span; no button/pressed (toggle) Tag — aui/Tag/Tag.tsx:114-126
- A74 (Shift+J) — DONE (34efe1cb3e) — previous flagged on Shift+J (shift is ignored today) — components/useEditorHotkeys.ts:11-30
- A74 (a11y) — DONE (34efe1cb3e) — `aria-keyshortcuts="J"` on the button, Kbd `aria-hidden` — CopyProgressStrip.tsx:23-31
- A74 (wrap, disabled text) — DONE — CopyEditorPresenter.ts:30
- A75 — DONE — own row, combines with search, ancestors muted — CopyTreeFilterBar.tsx
- A76 — DONE (34efe1cb3e) — search alone empties tree: "No nodes match "<query>"." — components/NodeTreePanel.tsx:161-165
- A77 — DONE (34efe1cb3e) — non-checkable rows keep the checkbox's empty space — components/NodeTreeRow.tsx:110-119
- A78 — DONE — "Select all (<n>)" link (now in the filter row; if "the bar" means the selection bar, move it) — CopyTreeFilterBar.tsx:37-43; CopySelectionBar.tsx
- A79 — DONE — rowFlags.ts:129-131
- A80 — DONE (34efe1cb3e) — Moved by sync neutral-outline, Changed by sync neutral-muted (both muted now) — rowFlags.ts:132-136
- A81 (label) — DONE (34efe1cb3e) — dismiss label "Mark as reviewed" (Tag default "Close") — NodeTreeRow.tsx:132-138
- A81 (tooltip on x) — DS — Tag dismiss has no tooltip prop — aui/Tag/Tag.tsx:119-121
- A82 — DONE — NodeActionsMenu.tsx:99-105
- A83 — DONE — nm/domain/menuTree/describeUnsavedEdits.ts:28-29
- A84 — DONE — components/DeletedInCopySection.tsx
- A85 — DONE (b79a497de1, df246956a9) — "Restore pending": restore removes the tombstone at once and returns no pending state, so it can't survive a reload (in-session Tag is a CHANGE in DeletedInCopySection.tsx) — nmapi/features/RestoreMenuNodes/RestoreMenuNodesUseCase.ts:99-107
- A86 — DONE — NodeForm/NodeCopy.ts:18
- A87 — DONE — NodeCopy.ts:56
- A88 (layout) — DONE — NodeCopy.ts:65-67
- A88 (icons) — DONE (34efe1cb3e) — arrow_upward/arrow_downward (now keyboard_arrow_up/down) — components/NodeCopyHeader.tsx:4-5
- A89 — DONE (34efe1cb3e) — warning action "Pick a page"/"Pick an entry" that focuses the picker (needs a focus hook into the type form) — components/NodeCopyProblemAlert.tsx:16-18
- A90 — DS — read-only (secondary) look for non-translatable custom fields: app-admin FieldBuilder has only `disabled` — aa/features/formModel/FieldBuilder.ts:149; nm/presentation/MenuEditor/NodeForm/buildNodeFieldsForm.ts:71
- A93 — DONE (a099d45674) — originals get the strip/Next flagged/Flagged filter; earlier explicit "User decision 3" (plan 7f): copies only (roadmap "Known limits", plan 7f). If accepted: CHANGE CopyEditorPresenter.ts:78 (`isActive` copies only)

## A18: open questions of plans 7a and 7b (not yet sent)

Location: docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md
- 7b: section "Open designer questions (raised during 7b…)", lines 198-226: a "Named" placeholder list (line 200, ~15 texts), 11 numbered questions (lines 202-212), and 10 "Also from the rulings" bullets (lines 216-225). Partly answered since: Q7 revision by sync (A68), breadcrumb/SimpleFormHeader (A94, conflict).
- 7a: section "Open designer questions (raised during 7a…)", lines 282-291: 6 bullets (lines 284-289) + 1 dev-check bullet with 3 items (line 291). Partly answered since: code-changed banner (A47), Retry size (A65).
