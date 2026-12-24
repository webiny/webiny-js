# Navigation Menus 9 — Designer Answers Round 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

Review 1 applied (2026-12-13, architect, "Ready with fixes"): I1–I15, M1–M13 (rulings in Decisions 11–20). Review 2 applied (same reviewer): R1–R13. Tasks run strictly in order (1, 1b, 2 … 10a before 10b …).

**Goal:** Ship every CHANGE and API line of `docs/.bruno/specs/2026-12-13-navigation-design-decisions-round2.md`, plus the two decided OPEN items (116 editor menu, C8 type change).

**Architecture:** Mostly admin work in `@webiny/navigation-menus` (nm) and the bridges (cms, wb); two API additions: a build `stopReason` in nm, and a published-title search in the wb bridge. Each task is one screen area with its own tests; texts are copied verbatim from the answers.

**Tech Stack:** TypeScript (ESM), `@webiny/feature`, `@webiny/admin-ui` (`Alert`, `EmptyState`, `Dialog`, `Tag`, `Text`, `Heading`, `DropdownMenu`), mobx, vitest.

**Spec:** `docs/.bruno/specs/2026-12-13-navigation-design-decisions-round2.md` (status + file refs) and `docs/.bruno/specs/2026-12-13-navigation-menus-designer-answers-round2.md` (exact texts; ids 112–127, B1–B10, C1–C26).

Path prefixes: `nm/` = `packages/navigation-menus/src/`, `nmp/` = `nm/admin/presentation/`, `cms/` = `packages/navigation-menus-cms/src/`, `wb/` = `packages/navigation-menus-wb/src/`.

## Decisions

1. **116 editor ⋯ menu.** `CopyActionsMenu` becomes `MenuActionsMenu`, shown for every menu (not in a revision view): label "Copy actions" on a copy, "Menu actions" on an original. Items: "Detach" (copies only, first), "Duplicate as new menu" (`presenter.openDuplicate()`, disabled per `menuActionState` `canDuplicate` / `duplicateDisabledReason`, which gains the unsaved-changes reason `saveOrDiscardFirst`), "Delete menu" (destructive). Delete uses a new `DeleteMenuPresenter` in `nmp/Lifecycle/DeleteMenu/` (abstraction, presenter, feature; transient, registered in the MenuEditor feature like `DetachCopyPresenterFeature`), exposed as `presenter.delete`; it calls `DeleteMenuUseCase`, shows the confirm dialog ("Delete <title>?" / with language for a copy as today) and the blocked state for an original with copies (same texts as the list, C2); after success the editor goes to `Routes.List` with the toast the list uses. `DeleteMenuDialog` / `DeleteMenuBlockedDialog` move to `nmp/Lifecycle/components/` typed to a narrow `DeleteMenuDialogPresenter` interface both the list and the editor implement (no copy of logic). `menuActionState` gains `canDelete` / `deleteDisabledReason` (permission — `MenuActionPermissions` gains `canDelete` — unsaved changes → "Save or discard your changes first.", duplicating); the list rows switch to it too (no second rule). `DeleteMenuPresenter` owns the whole delete state machine (confirm, blocked, per-copy delete, root delete) with `open(input: DeleteMenuOpenInput)` where `DeleteMenuOpenInput { menuId; title; slug; languageLabel; copies: MenuDeleteBlockedCopy[]; onDeleted(): void }`; the list builds `copies` from its summaries, the editor from `MenuCopyItem` — both through one class `BlockedCopy` (`nmp/Lifecycle/DeleteMenu/BlockedCopy.ts`, `fromSummary(summary)` / `fromCopyItem(item, groupDuplicating: boolean)`, `toCopy(): MenuDeleteBlockedCopy`; `MenuCopyItem.status` maps to the `STATUS_TAGS` key by the same rule `menuStatusState` uses for summaries (published / unpublished / draft / changes pending), `duplicating` from the group). `DeleteMenuPresenter` gains `copyDetached(menuId: string): void` (drops the copy from its blocked list; the list's existing `detached(menuId)` and the editor's detach completion call it). The dialogs take `DeleteMenuDialogPresenter` = `DeleteMenuPresenter.Interface` itself (`vm`, `confirmDelete`, `closeDeleteDialog`, `requestCopyDelete`, `requestRootDelete`) plus an `onDetach(menuId)` prop from the host; the editor's detach presenter gains `openDetach(menuId?: string)` (defaults to the open menu) so a blocked-dialog copy other than the open one can be detached. The blocked dialog's detach goes through the host's detach presenter (list: its own; editor: `presenter.detach`). The leave guard is only registered while dirty and Delete is disabled while dirty, so navigation needs no release step (tested).
2. **C8 type change.** `NodeTypeConfig` / `NodeTypeProps` gain `fieldLabels?: string[]` (Property in `NodeType.tsx`). Registrations: `external` ["URL"]; `cmsEntry` ["Model", "Entry"]; `cmsModel` ["Model"]; `cmsEntryList` ["Model", "Filter", "Sort by", "Order", "Limit"]; `wbPage` ["Page"]; `wbPageList` ["Folder", "Conditions", "Order", "Limit"]; `group` none. Dialog body: "These fields of <old type> are cleared: <labels joined with ", ">. The title, custom fields and child nodes stay." (no labels → "Its <old type> settings are cleared." stays). Changing to a type that cannot hold children no longer refuses: the body ends "…and its <n> child nodes move up one level." (replacing "and child nodes stay" for that case: "These fields of <old type> are cleared: <labels>. The title and custom fields stay, and its <n> child nodes move up one level."), and the confirm first lifts the children. A new tree edit `liftChildren(tree: EditorNode[], id: string): EditorNode[]` in `nm/admin/domain/menuTree/treeEdits.ts` moves the node's children into its parent's list right after it, in order. Confirmation shows when fields would be lost OR children would move.
3. **C10 Tag mapping.** "Lighter" = `neutral-light`, "stronger" = `neutral-muted`. Lighter: "Generated" / "Preview" row tags, "Uses defaults", "From <level>", "Moved by sync" (rows and strip). Stronger: counts ("<n> generated", flag counts in the strip) and "Changed by sync" (rows and strip). `SYNC_OUTLINE` is removed from `nmp/statusTag.ts`; add `STATUS_LIGHT = "neutral-light"` and `STATUS_STRONG = "neutral-muted"` there and use them at every site above. "Restore pending" (`DeletedInCopySection.tsx:6,58`) becomes `neutral-muted` explicitly. "Original has changes" (copy drawer) uses `STATUS_LIGHT`. In the strip, flag count Tags take the variant of their kind ("Moved by sync · n" lighter, "Changed by sync · n" stronger, `CopyTreeReview.ts:80-90`). "Not set" (`SettingsSections.ts:72`, same site as "Uses defaults") is lighter too.
4. **C11 language display.** Lists and pickers show "<name> (<code>)": menu list language filter, New menu language Select, create-copy language Select, editor language switcher items. Sentences use the name alone and say "for <name>" instead of "the <name> website". One value object `LanguageOptionText` in `nm/admin/domain/` builds "<name> (<code>)" (name missing → code), used only where Select options are built; `MenuLanguageOption.label` and `CreateCopyForm.languageLabel` stay the bare name (sentences use them). `MoveInCopyDialog.tsx:11-13` sentence: "This node came from the <source name> original." (keep the rest).
5. **125 picker language name.** `NodeDataFormProps` gains `languageLabel(code: string | null): string` (the editor's `languageLabel`, name or code). `WbPageForm` uses it in the "<path> · <language>" description and the mismatch Tag.
6. **B1 pending labels.** While the request runs the button is disabled and its label changes; afterwards the label returns: settings code-changed "Rebuild all menus" → "Starting the rebuild…"; "Sync now" (toolbar and drawer) and the sync error "Try again" → "Syncing…". The list row "Rebuild" item keeps its toast (menu items have no label state).
7. **B4 inherited values.** An inherited setting input's description is "From <level label>: <value label>" (value via `SettingValueText` with the row's `valueLabels`; empty value → "From <level label>: not set"), replacing the field's own description while inherited. Action texts stay as they are.
8. **C16 stop reason (API).** Owner record gains `stoppedRequestId?: string` (`NavigationMenuGroupOwner` domain, model text field, transformer, repository merge like `handledRequestId`). `StopMenuBuildUseCase` reads the group request (`GroupRequestRepository.get`) and writes `stoppedRequestId: request.requestId` with the stop. `GetMenuBuildStatusUseCase` output gains `stopReason: "stopped" | "interrupted" | null`: null unless `outdated`; "stopped" when `owner.stoppedRequestId === request.requestId`, else "interrupted". Stop with no request record writes no `stoppedRequestId`. GraphQL `NavigationMenuBuildStatus.stopReason: String`. Admin `MenuBuildStatus.stopReason`, selection, gateway mapping; `BuildStatusPresenter` shows "Build didn't finish · live menu not updated" for "interrupted" and "Stopped · live menu not updated" for "stopped"; both keep "Rebuild".
9. **126 published-title search (API, wb).** `SearchNavigationPagesRepository`: (a) published search under `withoutAuthorization` (`ListPublishedEntriesUseCase` with `search`, the language where mapped through `CmsWhereMapper` as `ListPagesRepository.ts:21-24` does (new dependency), `limit: query.limit`; the use case already adds `wbyDeleted_not`) → entry ids only (the limit applies before the access filter, so a search can return fewer than `limit` — accepted); (b) those ids through the existing by-ids path (`ListPagesUseCase` with `where: { entryId_in }`, caller identity — access, own records and folders apply); (c) union with today's latest-title search, dedupe by entryId, cap at `query.limit`, latest-search hits first. Three reads per search (latest search, published id search, one by-ids list + its published read is merged into one `NavigationPageView.list` call): no reads in a loop.
10. **Not built (DS):** C6 permissions description, C2 expand-toggle label (app-admin / admin-ui). Added to the roadmap DS list with the designer's DS request list.
11. **127 parts.** `MenuSettingsPresenter` returns the override label parts `OverrideLabelParts { field: string; segment: string | null }` (field = the wildcard field's label, segment = the segment label, i.e. the model name); the missing list holds `MissingSetting { field: string; segment: string }` (named interfaces, segment falls back to the node type label). Sentence: "<segment> has no <field> set, so this node has no URL. Set one in navigation settings or override it here."
12. **C4.** The check-failure note is a New-menu-only prop of `IdentifierField` (`checkFailedNote?: string`), not shared with the settings identifier or Detach. `NewMenuPresenter.canSubmit` accepts check state `"error"` (the server checks again on create).
13. **C7.** Cancel only on the no-edits dialog; that dialog is dismissible (Escape and the close button act as Cancel); the with-edits dialog stays non-dismissible. New presenter method `closeStaleDialog()`; the token stays stale, so the next write opens the dialog again (accepted).
14. **B1 editor rebuild.** The editor "Rebuild" and build-details "Rebuild menu" already switch at once to "Building…" + Stop (`markBuilding` before the request) — that covers B1 there; no change. "Starting the rebuild…" (settings) and "Syncing…" (toolbar, drawer, sync error "Try again") need a `syncing` flag of their own (not the shared `busy`, which also covers `setSyncMode`).
15. **C9 count.** The generated-rows presenter (owner of `GeneratedRows { rows; showAllCount }`, `toTreeNodes.ts:29-32`) keeps `lastCounts: Record<string, number>` (observable) with n = `showAllCount ?? rows.length`, kept when a collapse drops the rows (`MenuEditorPresenter.ts:1481`), cleared on a type change (:1537), node removal and a data change. A collapsed list node with a known count shows "<n> generated" (`STATUS_STRONG`); never loaded → no Tag.
16. **C14 keys.** Alt+←/→ are checked before the plain arrows, and the tree always calls `preventDefault` for Alt+←/→ (and Alt+↑/↓) when the focus area has the event, even when the move is impossible, so Windows/Linux browser Back/Forward never fires from the tree.
17. **C12 / I5.** "Roll back" to the latest revision is a publish (`RevisionWrites.ts:36-38`) and keeps no confirm. The unpublish dialog does not say "Its language copies in publishing modes switch to Draft." (the API only switches the copy being unpublished, not an original's copies); designer note added. The mode-switch confirm of copies is merged into the unpublish / rollback dialogs: when the copy switches to Draft, the body adds "Its sync mode switches to Draft." — one dialog, confirm labels "Unpublish" / "Roll back". `modeSwitchText.ts` keeps only what the merged dialog and the info toast still use.
18. **C13 current revision.** "Current" = the revision viewed in the editor, else the latest. The live and the current revision cannot be deleted: reasons "The live revision can't be deleted." / "You're editing this revision." (placeholders, designer list). `RevisionWrites` branches for deleting the viewed / latest revision that become unreachable are removed.
19. **C8 details.** n = direct children. No field labels and children move: "Its <old type> settings are cleared, and its <n> child nodes move up one level." Confirmation also shows when only children move (designer note). In a copy the type-change confirm is the only dialog (no move-in-copy dialog for the lifted children). No undo exists: "Cancel leaves the tree unchanged".
20. **C26 not built.** admin formModel has no display-only required marker (`.required()` always validates, `app-admin` FieldBuilder); per the answer, ship without it and log it (roadmap DS list). Task 11 keeps only the preview retry.

## Global Constraints

- Code style: `ai-context/code-style/` (every rule); 7g/8 constraints apply (one class/component per file, no inline types, no free-standing helpers, Result pattern, no use-case wrapper helpers, no stateless private methods, no multi-line ternaries, no nested call arguments, one import per line).
- Never change `packages/api-headless-cms`, `packages/api-website-builder`, `packages/admin-ui`, `packages/app-admin`. No custom CSS / arbitrary values; admin-ui components and token utilities only (`gap-sm` = 8 px, `gap-lg` = 24 px).
- Texts verbatim from the answers; the ellipsis is `…`; user-facing "CMS".
- Admin imports no API code; no storage or network calls in loops.
- Tests one file at a time, by path, one test command at a time, pass = exit 0 with no "Unhandled Errors". API tests reading CMS storage: ddb, os, sql. Admin: `yarn test:ddb <path>`.
- Type gates: `yarn build -p @webiny/navigation-menus` (+ cms / wb when touched).
- Before each commit: `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5`. Conventional Commits, attribution line.

## Review Focus

1. **Delete from the editor never loses work or strands the user**: disabled while dirty or duplicating; an original with copies shows the blocked state, not a failed delete; after success the leave guard does not prompt and the list opens (Task 10 tests).
2. **Type change with children keeps every node**: lifting children of a node at the root, nested, and with grandchildren keeps order and all ids; Cancel leaves the tree unchanged (Task 9 tests).
3. **Publishing modes**: no publish permission → disabled everywhere with the permission note; unsaved changes only → enabled with the state note; both → disabled with the permission note (Task 2 tests).
4. **Stop reason**: Stop → "stopped"; a dead build (owner token kept, heartbeat stale) → "interrupted"; an edit after a stop → new request, not "stopped"; a finished build → null (Task 12 tests).
5. **Published search respects access**: a published-only title match the caller cannot read (own records) is not returned; a match in both searches appears once (Task 13 tests).

---

### Task 1: Texts (112, 113, 127, C2, C10 text, C22 text)

**Files:** `nmp/MenuEditor/components/ListPreviewRowItem.tsx:11-12`; `nmp/MenuEditor/CopyEditor/CopyControls.ts:18-23` (+ `CopyControlsInput` gets `sourceLanguageLabel`); `nmp/MenuEditor/components/NodeOverridesSection.tsx:15-16` + `nmp/MenuEditor/NodeForm/NodeFormPresenter.ts:519` (missing list per Decision 11); `nmp/MenuEditor/MenuSettings/MenuSettingsPresenter.ts:334-358` (Decision 11 parts); `nmp/MenuList/components/DeleteMenuBlockedDialog.tsx:12-13,38`; `nmp/MenuEditor/components/NodeTreeRow.tsx:42-45`; `nmp/MenuEditor/components/NodeTreePanel.tsx:40-41`. Tests next to each.

- [ ] **Step 1: Failing tests** for each text: "This item's URL isn't safe to link to."; manual "Syncs only when you use Sync now", draft "Changes from Deutsch arrive as a draft" (source label empty → "Changes arrive as a draft"); "Article has no Entry URL set, so this node has no URL. Set one in navigation settings or override it here." (link "Open settings"); (no other texts in this task) blocked delete with 1 copy "<title> is the original of 1 language copy. Delete it, or detach it to keep it as its own menu. Then delete <title>." and with 3 "<title> is the original of 3 language copies. Delete each copy, or detach it to keep it as its own menu. Then delete <title>."; unknown type "Hidden on the website." / "Hidden on the website with its 3 child nodes."; empty tree "Add the first node of this menu.".
- [ ] **Step 2:** Run: FAIL. **Step 3:** Implement. **Step 4:** Run: PASS; nm build.
- [ ] **Step 5: Commit** — `fix(navigation-menus): round 2 texts`

### Task 1b: New menu errors and stale dialog (C4, C7 — Decisions 12, 13)

**Files:** `nmp/NewMenu/components/NewMenuDialog.tsx:20-21,84-88`, `nmp/NewMenu/NewMenuPresenter.ts:49,102`, `nmp/IdentifierCheck/components/IdentifierField.tsx`; `nmp/MenuEditor/components/StaleSaveDialog.tsx:28-46`, `nmp/MenuEditor/staleSaveText.ts`, `MenuEditorPresenter.ts` (`closeStaleDialog`); tests.

- [ ] **Step 1: Failing tests:** identifier check failure is a field note "Couldn't check this identifier. You can still create the menu; it's checked again when you do." (no Alert, Create enabled); the settings identifier and Detach do not show it; create failure Alert at the top of the body "Couldn't create the menu: <message>", input kept; stale dialog without edits has Cancel (closes, editor unchanged) and Reload menu, body "<cause sentence> Reload to see the current version, then try again."; with edits it stays non-dismissible.
- [ ] **Step 2–4:** FAIL → implement → PASS; build.
- [ ] **Step 5: Commit** — `fix(navigation-menus): new menu errors and stale dialog cancel`

### Task 2: Publishing modes by permission (120)

**Files:** `nmp/LanguageCopies/CopyLine.ts:166-187`, `nmp/LanguageCopies/CreateCopyForm.ts:73-78`, `nmp/sharedReasons.ts` (new `SHARED_REASONS.publishingNotAllowed = "You can't publish menus, so publishing modes are off."`; `notAllowedToPublish` stays for the Publish button), `nmp/MenuEditor/CopyEditor/CopyEditorPresenter.ts` (`setSyncMode`), `nmp/LanguageCopies/LanguageCopiesPresenter.ts` (`setSyncMode`); tests `CopyLine.test.ts`, `CreateCopyForm` tests, `nmp/LanguageCopies/components/LanguageCopiesDrawer.test.tsx`, `CopyEditorPresenter.test.ts`.

- [ ] **Step 1: Failing tests** (Review Focus 3).
- [ ] **Step 2–4:** FAIL → implement (split `publishingDisabledReason` into permission and state; `SyncModeSelectOptionVm` gains `disabled`, set for publishing options by the permission block; fix the "never disabled" comment at `CopyLine.ts:186`; `blockedSyncModes` only for state) → PASS; build.
- [ ] **Step 5: Commit** — `feat(navigation-menus): publishing modes off without publish permission`

### Task 3: Language display (125, C11 — Decisions 4, 5)

**Files:** create `nm/admin/domain/LanguageOptionText.ts` (+ test); modify the menu list language filter (`nmp/MenuList/MenuSummaryDataSource.ts:106-109`), New menu language Select, create-copy language Select, editor language switcher; `nmp/MenuEditor/components/MoveInCopyDialog.tsx:11-13` and any other "the <name> website" / "the <name> original" sentence outside `modeSwitchText.ts` (grep "website"; Task 8 owns `modeSwitchText.ts`); `nm/admin/config/NodeDataFormProps.ts` (`languageLabel`), `nmp/MenuEditor/components/NodeFormPanel.tsx` (DataForm passes it), `wb/admin/nodeTypes/WbPageForm.tsx`; tests for each.

- [ ] **Step 1: Failing tests:** options read "Deutsch (de-DE)"; a language without a name reads its code; sentences read "…for Deutsch"; picker description "/about · Deutsch" and mismatch Tag "Deutsch".
- [ ] **Step 2–4:** FAIL → implement → PASS; builds nm + wb (+ cms if its test harnesses pass `NodeDataFormProps`).
- [ ] **Step 5: Commit** — `feat(navigation-menus): language names in lists, pickers and sentences`

### Task 4: Pending buttons (B1 — Decision 6)

**Files:** (Decision 14: editor rebuild unchanged) `nmp/NavigationSettings/components/CodeChangedAlert.tsx` + `NavigationSettingsPresenter.ts`, `nmp/LanguageCopies/LanguageCopiesPresenter.ts` + `CopyLine.ts` (`syncing` flag and VM field), `nmp/MenuEditor/CopyEditor/CopyEditorPresenter.ts` (`syncing`), `nmp/MenuEditor/components/CopySyncControls.tsx`, `nmp/LanguageCopies/components/CopyLineItem.tsx`, `CopySyncError.tsx`; tests next to each.

- [ ] **Step 1: Failing tests:** while each request is pending the button is disabled with its pending label; after it settles the label returns (success and failure).
- [ ] **Step 2–4:** FAIL → implement → PASS; build.
- [ ] **Step 5: Commit** — `feat(navigation-menus): pending labels on rebuild and sync buttons`

### Task 5: Settings fields (B4, B8, B9, B10 — Decision 7)

**Files:** `nmp/Settings/components/InheritedSettingField.tsx`, `nmp/Settings/SettingRow.ts` (`inheritedDescription: string | null`), `nm/admin/presentation/ListQuery/FilterModeSwitch.tsx` (Text sm "This rule can only be edited in Raw." under the control when Conditions is off), `nmp/NavigationSettings/components/SettingsScopeList.tsx` (Heading level 6), `nmp/Settings/components/SettingsSectionsView.tsx:82-83,135` and `nmp/MenuEditor/components/NodeOverridesSection.tsx:~44` (separator + section body in a `gap-sm` stack, sections `gap-lg`); tests.

- [ ] **Step 1: Failing tests:** inherited trailing slash shows "From site-wide: Keep as built" as its description; an unset inherited value "From site-wide: not set"; an owned value keeps the field description; the Raw note shows only when Conditions is off; "Applies to" is a level 6 heading; the separator and the first field share a `gap-sm` stack.
- [ ] **Step 2–4:** FAIL → implement → PASS; builds nm (+ cms / wb if FilterModeSwitch tests live there).
- [ ] **Step 5: Commit** — `feat(navigation-menus): inherited value source, raw note and settings spacing`

### Task 6: Menu list states (C3)

**Files:** `nmp/MenuList/components/MenuListView.tsx:128-150` only, using what exists: `vm.list.error` (`ListPresenter.ts:181-183`), `actions.refresh`, `filter.clearAll` + `search.clear`, `ListView.Content` `searchEmpty` (`app-admin` `ListViewContent.tsx:11,38`, used, not edited); tests.

- [ ] **Step 1: Failing tests:** a failed load shows a danger Alert "Couldn't load the menus." with "Try again" (reloads) and no rows; a search/filter with no match shows an `EmptyState` "No menus match your search or filters." with "Clear filters" (clears search and filters) and no footer.
- [ ] **Step 2–4:** FAIL → implement → PASS; build.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu list load error and filtered-empty states`

### Task 7: Tree tags and keyboard (C9, C10, C14 — Decision 3)

**Files:** `nmp/statusTag.ts`, `nmp/MenuEditor/rowFlags.ts`, `nmp/MenuEditor/CopyEditor/CopyTreeReview.ts`, `nmp/Settings/SegmentItemSummary.ts:80`, `nmp/Settings/SettingScopeTexts.ts:48`, `nmp/LanguageCopies/CopyLine.ts` (Original has changes), `nmp/MenuEditor/components/DeletedInCopySection.tsx:6,58`, `nmp/Settings/SettingsSections.ts:72`, the generated-rows presenter (`lastCounts`, Decision 15), `nm/admin/domain/menuTree/toTreeNodes.ts` / `rowFlags.ts` ("<n> generated"), `nmp/MenuEditor/components/NodeTreeFocusArea.tsx:47-67`; tests.

- [ ] **Step 1: Failing tests:** variants per Decision 3 at each site; a list node whose generated count was 7 shows "7 generated" after collapsing, expanded shows none, never loaded shows none; Alt+← at the root calls preventDefault (no browser Back); Tab / Shift+Tab are not handled by the tree (default focus moves), Alt+→ indents, Alt+← outdents, Alt+↑/↓ reorder, plain ←/→ collapse/expand unchanged.
- [ ] **Step 2–4:** FAIL → implement → PASS; build.
- [ ] **Step 5: Commit** — `feat(navigation-menus): tag weights, generated count and tree keys`

### Task 8: Unpublish and rollback confirmations (C12, C25 — Decision 17)

**Files:** `nmp/MenuEditor/RevisionWrites.ts:36-58,205-215`, `nmp/MenuEditor/modeSwitchText.ts`, `nmp/MenuEditor/components/ModeSwitchDialog.tsx`, `nmp/MenuEditor/components/EditorDialogs.tsx`, the dialog kinds in `nmp/MenuEditor/abstractions.ts`, a new confirm dialog component for unpublish / rollback (own file) reusing the editor `vm.dialog` pattern; tests.

- [ ] **Step 1: Failing tests:** unpublish asks "Unpublish <title>?" / "The menu is removed from the website." with Cancel / Unpublish (no copies sentence, Decision 17); a copy switching to Draft adds "Its sync mode switches to Draft." in the same dialog; rollback asks "Roll back to revision <n>?" / "The live menu is replaced with revision <n>. Later revisions stay in the list." with Cancel / Roll back; Cancel writes nothing; success toasts "<title> unpublished." / "Rolled back to revision <n>." (the sync-mode toast still shows when it applies); the existing mode-switch confirm for copies is merged into these dialogs (one confirm, not two).
- [ ] **Step 2–4:** FAIL → implement → PASS; build.
- [ ] **Step 5: Commit** — `feat(navigation-menus): confirm unpublish and rollback`

### Task 8b: Revisions drawer (C13 — Decision 18)

**Files:** `nmp/MenuEditor/Revisions/RevisionsPresenter.ts:21-28,174-193`, `nmp/MenuEditor/components/RevisionsDrawer.tsx`, `nmp/MenuEditor/RevisionWrites.ts:94-123` (remove the dead branches); tests.

- [ ] **Step 1: Failing tests:** Tags "Live" (success) on the published revision, "Current" (neutral-muted) on the viewed revision (else the latest), "Draft" on an unpublished one; ⋯ items "Open", "Roll back to this revision", separator, "Delete revision" (destructive); the live and the current revision are not deletable with the Decision 18 reasons.
- [ ] **Step 2–4:** FAIL → implement → PASS; build.
- [ ] **Step 5: Commit** — `feat(navigation-menus): revision tags and actions`

### Task 9: Type change with field labels and lifted children (C8 — Decision 2)

**Files:** `nm/admin/config/types.ts`, `nm/admin/config/NodeType.tsx`, `nm/admin/nodeTypes/CoreNodeTypes.tsx`, `cms/admin/NavigationMenusCmsAdmin.tsx`, `wb/admin/NavigationMenusWbAdmin.tsx`, `nm/admin/domain/menuTree/treeEdits.ts` (`liftChildren`), `nmp/MenuEditor/MenuEditorPresenter.ts:165-172,622-671,1508-1546`; tests `nm/admin/domain/menuTree/menuTree.test.ts`, MenuEditorPresenter type-change tests, registration tests in cms / wb.

- [ ] **Step 1: Failing tests** (Review Focus 2) and the dialog texts.
- [ ] **Step 2–4:** FAIL → implement → PASS; builds nm, cms, wb.
- [ ] **Step 5: Commit** — `feat(navigation-menus): type change lists cleared fields and lifts children`

### Task 10a: Delete menu presenter (116 part 1 — Decision 1)

**Files:** create `nmp/Lifecycle/DeleteMenu/` (abstractions, presenter, feature, `BlockedCopy.ts`, tests); register `DeleteMenuPresenterFeature` in `nmp/MenuList/feature.ts` (10b registers it in the editor feature); move `DeleteMenuDialog.tsx` / `DeleteMenuBlockedDialog.tsx` to `nmp/Lifecycle/components/`; `nmp/MenuList/MenuListPresenter.ts:192-222,263-309,505-521` and `MenuSummaryDataSource.ts:293` (list uses the presenter and `menuActionState` delete rule), `nmp/menuActionState.ts`; tests: the list tests keep passing unchanged in behaviour.

- [ ] **Step 1:** Move the list's delete tests to the presenter where they test its logic; add presenter tests for `open` with and without copies.
- [ ] **Step 2–4:** FAIL → implement → PASS (list delete tests green); build.
- [ ] **Step 5: Commit** — `refactor(navigation-menus): delete menu presenter shared by list and editor`

### Task 10b: Editor menu actions (116 part 2 — Decision 1)

**Files:** rename `nmp/MenuEditor/components/CopyActionsMenu.tsx` → `MenuActionsMenu.tsx` (+ test); `nmp/MenuEditor/feature.ts` (register `DeleteMenuPresenterFeature`), `MenuEditorPresenter.ts` / abstractions (`delete`), `MenuEditorView.tsx` (mount dialogs, navigate after delete); tests.

- [ ] **Step 1: Failing tests** (Review Focus 1): menu shows for originals ("Menu actions") and copies ("Copy actions"), not in a revision view; Duplicate opens the duplicate dialog; Delete confirm → success → list route, no leave prompt; original with copies → blocked dialog; disabled reasons.
- [ ] **Step 2–4:** FAIL → implement → PASS; build.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu actions in the editor`

### Task 11: Preview retry (C22)

**Files:** `nmp/MenuEditor/components/ListPreviewWidget.tsx:23,59-60` (+ presenter retry); tests. (C26 not built, Decision 20.)

- [ ] **Step 1: Failing tests:** preview error shows "Couldn't load the preview." with "Try again" that reloads.
- [ ] **Step 2–4:** FAIL → implement → PASS; build.
- [ ] **Step 5: Commit** — `feat(navigation-menus): preview retry`

### Task 12: Build stop reason (C16 — Decision 8, API)

**Files:** `nm/api/domain/NavigationMenuGroupOwner.ts`, `nm/api/models/NavigationMenuGroupOwnerModel.ts`, its transformer, `GroupOwners/GroupOwnerRepository.ts`, `nm/api/features/StopMenuBuild/StopMenuBuildUseCase.ts`, `nm/api/features/GetMenuBuildStatus/` (use case, abstractions), `nm/api/graphql/NavigationBuildSchema.ts`, admin `nm/admin/domain/MenuBuildStatus.ts`, `nm/admin/features/GetMenuBuildStatus/` (selection, gateway), `nmp/MenuEditor/BuildStatus/BuildStatusPresenter.ts:27,327`; tests: `packages/navigation-menus/__tests__/graphql/build.test.ts`, `__tests__/useCases/buildStatus.test.ts`, admin presenter test.

- [ ] **Step 1: Failing tests** (Review Focus 4) on ddb.
- [ ] **Step 2–4:** FAIL → implement → PASS (API on ddb, os, sql); build.
- [ ] **Step 5: Commit** — `feat(navigation-menus): tell a stopped build from one that did not finish`

### Task 13: Published-title page search (126 — Decision 9, API)

**Files:** `wb/api/features/SearchNavigationPages/SearchNavigationPagesRepository.ts` (dependencies: `ListPublishedEntriesUseCase`, `CmsWhereMapper`, the by-ids path); test `packages/navigation-menus-wb/__tests__/navigationPagesGraphql.test.ts`.

- [ ] **Step 1: Failing tests** (Review Focus 5): a page published "About" with draft "Company" is found by "About" and by "Company", once; an own-records caller does not get another user's page matched only by its published title; `limit` caps the union.
- [ ] **Step 2–4:** FAIL → implement → PASS on ddb, os, sql; wb build.
- [ ] **Step 5: Commit** — `feat(navigation-menus-wb): page search matches published titles`

### Task 14: Static chain, tests, docs

- [ ] **Step 1:** `yarn format:check`, `yarn adio`, `yarn check-ts-configs`, `yarn lint`, `yarn check:node-modules:ci`, `yarn webiny-scripts validate-webiny-package`; protected packages untouched.
- [ ] **Step 2:** Every touched test file once more, by path, by exit code.
- [ ] **Step 3:** Roadmap: plan 9 status and notes; DS list adds C6, C2 expand label, C26 required marker and the designer's DS requests; designer notes: Decision 17 (copies sentence), Decision 18 reason texts, Decision 19 (confirm when only children move, children wording); decisions doc round 2 lines → DONE with commit. Commit `docs: navigation menus plan 9 status`.

### Task 15: Dev deploy and browser check

- [ ] **Step 1:** builds, `yarn webiny deploy api --env dev`, `yarn webiny deploy admin --env dev`.
- [ ] **Step 2:** agent-browser checks per task area, screenshots to the scratchpad, looked at by the controller; writes only on a throwaway menu (created and deleted).
- [ ] **Step 3:** Fixes as their own commits; redeploy and recheck.
