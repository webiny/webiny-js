# Navigation menus — designer answers round 2: status against the code (2026-12-13)

Source: `2026-12-13-navigation-menus-designer-answers-round2.md`. Checked against the code at `1c5fadf2a9`. Paths: `nm/` = `packages/navigation-menus/src/admin/presentation/`, `wb/` = `packages/navigation-menus-wb/src/`, `aui/` = `packages/admin-ui/src/`, `aa/` = `packages/app-admin/src/`.

Status: DONE | CHANGE (admin) | API | DS (needs admin-ui / app-admin, which we do not edit) | OPEN (needs a decision) | NONE.

## A. Texts and behaviour

- 112 — CHANGE — "This item's URL isn't safe to link to." — `nm/MenuEditor/components/ListPreviewRowItem.tsx:11-12`
- 113 — CHANGE — manual "Syncs only when you use Sync now"; draft "Changes from <original language> arrive as a draft" (pass `sourceLanguageLabel` into `CopyControls.modeNote`) — `nm/MenuEditor/CopyEditor/CopyControls.ts:18-23`
- 114 — DONE — Restore pending, neutral-muted — `nm/MenuEditor/components/DeletedInCopySection.tsx:14`
- 115, 117, 119, 121–124 — NONE
- 116 — OPEN — "Menu actions" ⋯ on originals: the answer names the menu but not its items; today the only item is Detach (copies) — `nm/MenuEditor/components/CopyActionsMenu.tsx:10,23-25`
- 118 — DONE — `nm/Settings/components/InheritedSettingField.tsx`
- 120 — CHANGE — split permission from state: no publish permission → publishing modes disabled in drawer, toolbar and create dialog, note "You can't publish menus, so publishing modes are off."; state blocks stay enabled with the note — `nm/LanguageCopies/CopyLine.ts:166-187`, `nm/LanguageCopies/CreateCopyForm.ts:73-78`, `nm/sharedReasons.ts`
- 125 — CHANGE — language name (not code) in the picker Tag and description: `NodeDataFormProps.languageLabel(code)` from the editor's `languageLabel` — `wb/admin/nodeTypes/WbPageForm.tsx:25-36`, `nm/MenuEditor/components/NodeFormPanel.tsx:205`
- 126 — API — search published and draft titles: add a published-entries search in the bridge repository and merge ids (check the CMS published list takes `search`) — `wb/api/features/SearchNavigationPages/SearchNavigationPagesRepository.ts:34-41`
- 127 — CHANGE — "<Segment> has no <Field> set, so this node has no URL. Set one in navigation settings or override it here." (missing list carries segment + field) — `nm/MenuEditor/components/NodeOverridesSection.tsx:15-16`, `nm/MenuEditor/NodeForm/NodeFormPresenter.ts:519`

## B. Design system gaps (use what admin-ui has)

- B1 — CHANGE — while pending, disable and relabel: editor "Rebuild" and build dialog "Rebuild menu" → "Rebuilding…"; list row Rebuild (toast stays); settings "Rebuild all menus" → "Starting the rebuild…"; "Sync now" (toolbar, drawer) and sync "Try again" → "Syncing…" — `nm/MenuEditor/components/BuildStatusControl.tsx`, `BuildDetailsDialog.tsx`, `nm/MenuList/components/MenuRowActions.tsx`, `nm/NavigationSettings/components/CodeChangedAlert.tsx`, `nm/MenuEditor/components/CopySyncControls.tsx`, `nm/LanguageCopies/components/CopyLineItem.tsx`
- B2 — DONE (regular Alert in page content) — `CodeChangedAlert`
- B3 — NONE (default Accordion is fine; accent-only-on-open dropped)
- B4 — CHANGE — inherited value: disabled Select (done) + description "From <level>: <value label>" for every setting input; action text stays per scope unless decided otherwise — `nm/Settings/components/InheritedSettingField.tsx`, `nm/Settings/SettingRow.ts:43`
- B5 — DONE — "Not translated: the next sync replaces it with the original's value." — `nm/MenuEditor/NodeForm/buildNodeFieldsForm.ts:24`
- B6 — NONE (no click-to-filter)
- B7 — DONE — dismiss accessible name "Mark as reviewed"
- B8 — CHANGE — Text sm "This rule can only be edited in Raw." under the filter mode control when Conditions is off — `nm/ListQuery/FilterModeSwitch.tsx`
- B9 — CHANGE — "Applies to" Heading level 6 — `nm/NavigationSettings/components/SettingsScopeList.tsx:~27`
- B10 — CHANGE — `gap-sm` (8 px) between a labelled separator and its first field, `gap-lg` (24 px) between sections — `nm/Settings/components/SettingsSectionsView.tsx:82-83,135`, `nm/MenuEditor/components/NodeOverridesSection.tsx:~44`
- DS requests to file (designer list): Button loading; read-only Select and fields; toggle Tag; Tag dismiss tooltip; SegmentedControl disabled reasons; Separator spacing.

## C. Menu list

- C1 — DONE
- C2 — CHANGE — blocked delete singular / plural texts — `nm/MenuList/components/DeleteMenuBlockedDialog.tsx:12-13,38`; expand toggle label — DS (aui `DataTable` hardcodes "Expand row" / "Collapse row", `aui/DataTable/DataTable.tsx:367`); filter label DONE
- C3 — CHANGE — load error: danger Alert "Couldn't load the menus." + "Try again", no rows; filtered-empty: `EmptyState` "No menus match your search or filters." + "Clear filters", footer hidden — `nm/MenuList/components/MenuListView.tsx:128-150`
- C4 — CHANGE — check failure as field note "Couldn't check this identifier. You can still create the menu; it's checked again when you do."; create failure "Couldn't create the menu: <message>" in an Alert at the top of the dialog body — `nm/NewMenu/components/NewMenuDialog.tsx:20-21,84-88`, `nm/NewMenu/NewMenuPresenter.ts:102`
- C5 — DONE
- C6 — DS — permissions description needs a per-action description in app-admin (`aa/permissions/PermissionRenderer.tsx:128-129`, `aa/permissions/types.ts:21-26`)

## C. Menu editor

- C7 — CHANGE — stale / rejected dialog: add Cancel; no-edits body "<cause sentence> Reload to see the current version, then try again." — `nm/MenuEditor/components/StaleSaveDialog.tsx`, `nm/MenuEditor/staleSaveText.ts`
- C8 — OPEN — type change: body "These fields of <old type> are cleared: <field labels>. The title, custom fields and child nodes stay." needs field labels per node type (new `NodeTypeConfig` metadata); "…and its <n> child nodes move up one level." replaces today's refusal and needs re-parenting — `nm/MenuEditor/MenuEditorPresenter.ts:165,170-172,636-649,1513-1515`
- C9 — CHANGE — add Tag "<n> generated" on a collapsed list node; "Show all (n)" own row DONE — `nm/domain/menuTree/toTreeNodes.ts:92-98`, `nm/MenuEditor/rowFlags.ts`
- C10 — CHANGE — unknown type "Hidden on the website with its <n> child nodes."; Tag mapping: lighter `neutral-light` for status texts ("Generated"/"Preview", "Uses defaults", "From …", "Moved by sync"), stronger `neutral-muted` for counts and "Changed by sync" — `nm/MenuEditor/components/NodeTreeRow.tsx:42-45`, `nm/statusTag.ts:10`, `nm/Settings/SegmentItemSummary.ts:80`, `nm/Settings/SettingScopeTexts.ts:48`, `nm/MenuEditor/CopyEditor/CopyTreeReview.ts:88-89`
- C11 — CHANGE — "Name (code)" in lists and pickers (menu list language filter, New menu, create copy, language switcher); reword "the <language> website" sentences to "for <language>" — `nm/MenuList/MenuSummaryDataSource.ts:106-109`, `nm/MenuEditor/modeSwitchText.ts:47`, `nm/MenuEditor/components/MoveInCopyDialog.tsx:13`
- C12 — CHANGE — confirm every unpublish and rollback (texts in the answer) — `nm/MenuEditor/RevisionWrites.ts:41-58`
- C13 — CHANGE — revision Tags "Live" (success), "Current" (neutral), "Draft"; actions Open / "Roll back to this revision" / separator / "Delete revision"; the current revision cannot be deleted (tooltip) — `nm/MenuEditor/components/RevisionsDrawer.tsx:30,75-108,133`, `nm/MenuEditor/Revisions/RevisionsPresenter.ts:21-28,174-193`
- C14 — CHANGE — Tab / Shift+Tab leave the tree; Alt+→ / Alt+← indent / outdent — `nm/MenuEditor/components/NodeTreeFocusArea.tsx:47-67`
- C15, C17, C21, C23 — DONE
- C16 — API — "Build didn't finish · live menu not updated" needs the API to tell a user Stop from a build that died (`outdated` only today) — `packages/navigation-menus/src/api/features/GetMenuBuildStatus/GetMenuBuildStatusUseCase.ts:78`, `nm/MenuEditor/BuildStatus/BuildStatusPresenter.ts:27,327`
- C18–C20, C24 — NONE
- C22 — CHANGE — tree empty description "Add the first node of this menu."; preview error gets "Try again" — `nm/MenuEditor/components/NodeTreePanel.tsx:40-41`, `nm/MenuEditor/components/ListPreviewWidget.tsx:23,59-60`
- C25 — CHANGE — toasts "<title> unpublished." / "Rolled back to revision <n>." — `nm/MenuEditor/RevisionWrites.ts:205-215`
- C26 — CHANGE — required marker on custom fields with `required` (API already exposes it) — `nm/MenuEditor/NodeForm/buildNodeFieldsForm.ts:47-50`
