# Navigation Menus 7g — Design Changes (designer answers 1–111) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

Review 1 applied (2026-12-11, architect, "Ready with fixes"): I1–I9, M1–M11. Review 2 applied (same reviewer, "Ready with fixes"): R1–R11.

**Goal:** Ship the CHANGE items of `docs/.bruno/specs/2026-12-11-navigation-design-decisions.md` screen by screen (menu list → menu editor → menu settings drawer → settings page → URL template input → language copies drawer → copy editor), with the user's conflict rulings, and check each screen on dev against the artboards and the answers.

**Architecture:** Admin-only work in `packages/navigation-menus/src/admin` (nm), `packages/navigation-menus-cms/src/admin` (cms) and `packages/navigation-menus-wb/src/admin` (wb). Most items are text, variant and layout swaps in existing views, value objects and presenters. Five items add a small contract: a node type `leadForm` slot (A6), `EditorNotifier.errorWithAction` (A45), a setting field `valueLabels` registration option (A22), `ISettingKeySegments.loadErrorText` / `defaultsNote` (A25, A34), and a review mode for originals in `CopyEditorPresenter` (A93). Detach moves into the editor and the copies drawer by reusing `DetachCopyPresenter` and `DetachCopyDialog` (A63).

**Tech Stack:** TypeScript (ESM, `.js` suffixes), `@webiny/feature/admin`, `@webiny/admin-ui` (`Alert`, `Alert.Action`, `Button`, `DropdownMenu`, `Link`, `Loader`, `SegmentedControl`, `Separator`, `Tag`, `Text`, `TimeAgo`, `Tooltip`, `Kbd`, `DelayedOnChange`), `@webiny/icons`, mobx / mobx-react-lite, vitest + @testing-library/react (jsdom).

**Spec:** `docs/.bruno/specs/2026-12-11-navigation-design-decisions.md` (the CHANGE lines; each task names its refs). Exact texts: `docs/.bruno/specs/2026-12-11-navigation-menus-designer-answers-111.md` (A<n>), `2026-12-11-navigation-menus-decisions-after-brief.md` (Dec), `2026-12-11-navigation-ui-brief.md`. Artboards (git-excluded): `docs/.bruno/navigation-menus/design/*.dc.html`. Code style: `ai-context/code-style/` (every rule). Line numbers below are from the code at `71a9797b42`; the spec's numbers drifted in places.

Path prefixes: `nm/` = `packages/navigation-menus/src/admin/`, `nmp/` = `nm/presentation/`, `cms/` = `packages/navigation-menus-cms/src/admin/`, `wb/` = `packages/navigation-menus-wb/src/admin/`, `aui/` = `packages/admin-ui/src/`.

## User decisions (2026-12-11, conflict rulings)

1. Settings `LeftPanel` keeps `maxSize={300}` (caps, not exact widths).
2. The admin left navigation stays as admin-ui does it.
3. "Rebuild all menus" lives only in the Code changed alert (A49 header button: no).
4. `SimpleFormHeader` is not changed; the settings description stays the form's first line (A94: no).
5. Originals get the strip, "Next flagged" and the Flagged filter (A93 overrides 7f User decision 3).

## Decisions

1. **Moved out of this plan.** These CHANGE lines need API work and go to the API plan (handoff "What might come next" 2): Dec "Rule invalid: <area>" (line 61; the area is not in `MenuNodeIssue`), A9b labels (line 86), A15 language filter (`WbPagesListWhereInput` has no language; spec assumption false), A41 model-named override label (needs A107). Interim for "Rule invalid": the reason suffix stays and is reworded (Task 2).
2. **Moved to the DS list.** Dec ListViewHeader "Applies to" (line 126): `ListViewHeader` renders an `h1` level 4, a fixed `w-5/12` title, an empty actions row and its own Separator, and has no description; the page would get a second `h1`. The custom heading stays; the gap goes to the designer (Task 14).
3. **Strong text** (A3 Alert title, A54 language): admin-ui `Text` has no weight prop; use `Text size="md" className="font-semibold"` (the utility admin-ui itself uses, 41 times). No other new utilities.
4. **"neutral-outline"** in the answers (A53, A73, A80) is admin-ui `neutral-base-outline`. Add `SYNC_OUTLINE = "neutral-base-outline"` next to the shared tag constants in `nmp/statusTag.ts` (both MenuEditor and LanguageCopies import it; no cross-feature import); do not change `MUTED`.
5. **Focus without bridge changes** (A31 "Set base URL", A89 "Pick a page/entry"): the view that owns the field wrapper keeps a `ref` on it; the action calls `ref.current?.querySelector<HTMLElement>("input,textarea,[role=combobox]")?.focus()`. No new props on `SettingInputProps` or `NodeDataFormProps`.
6. **Placeholder copy** (goes to the designer list, Task 14): A3 tooltips "This item has no URL." / "This item's URL is not safe to link to."; A70 mode notes: manual "Syncs when you use Sync now", draft "Changes arrive as a draft", publish "Publishes with the original", publishWhenTranslated "Publishes by itself at 100%" (existing).
7. **A59 selectable modes.** Publishing options are never `disabled`. Picking one while `publishingDisabledReason()` is set does not call the API; the Select keeps the current value and the note shows the reason; the "dirty" reason text becomes "Publishing modes need your changes saved first." (new `SHARED_REASONS.publishingNeedsSave`; `saveOrDiscardFirst` stays for other uses).
8. **A93 review mode.** `CopyEditorPresenter` gets `vm.reviewActive` = `viewingRevision === null` (any menu); `vm.active` keeps meaning "copy editor". Originals: flag Tags over the shared kinds only (Broken, URL not built, Rule invalid, Unknown type, Fix errors), "Next flagged" + J + Shift+J, filter items All / Flagged, node form "Node i of n flagged" walk (no marks). No translation bar, no mode note, no "Changed by sync", no checkboxes. Strip hidden in an original with no flags; a copy keeps its strip (it has the bar).

9. **A6 lead form for the CMS list type only.** Entry and Model types already render their data form before Title (`NodeFormPanel.tsx:392-397`), so they need no slot and keep `ModelSelect` in their form (A17 hooks into `CmsEntryForm`). `CmsEntryListFormPresenterFeature` is transient (`cms/presentation/CmsEntryListForm/feature.ts:5`): `leadForm` and `form` get different presenters, so the model lives only in `data.modelId` (already there, `CmsEntryListFormPresenter.ts:46,172-174`). The lead form writes `modelId` through `onChange`; the reset of `setModel` (`:186-198`, default sort, drop `where`) moves into a value object `ListModelChange` both use; the lead form renders `ModelSelect` with `errors.modelId` from its props only (no presenter, so no second describe / folders read, `CmsEntryListFormPresenter.ts:246-261`); the main form shows its describe error as an `Alert` where Filter would be.
10. **A45 only for settings errors.** `FIX_ERRORS_TEXT` covers every API validation error today (`MenuEditorPresenter.ts:1271-1282`). The new toast "Fix the errors in Menu settings before saving." + "Open" shows only when the mapped errors have a menu title or settings issue; node errors keep "Fix the errors before saving.". The count is `MenuSettingsVm.errorCount`, replacing `hasErrors` (`MenuSettingsPresenter.ts:142`; read at `EditorToolbar.tsx:76,118`).
11. **A21 link targets.** The chain popover shows only on chains over two levels (`InheritedSettingField.tsx:39`), so only the drawer and node overrides have it. `Routes.Settings` gains an optional `scope` param (`routes.ts:20-23`, as other routes in that file define params); the settings view reads the param and passes it as `init({ scope })`; `NavigationSettingsPresenter` selects that scope when it is a known scope id, else site-wide. "Open <level> settings" navigates with the winning level's scope id, mapped with `SettingsScopeId.GLOBAL` / `SettingsScopeId.language(code)`; `SettingsScopeId` moves from `nmp/NavigationSettings/` to `nm/domain/settings/` (used by the drawer and the settings page; no cross-feature import).
12. **A89 picker text from the bridges.** `NodeTypeConfig` / `NodeTypeProps` gain `pickText?: string` ("Pick a page" set in the wb `wbPage` registration, "Pick an entry" in the cms `cmsEntry` registration); core never names bridge type ids.
13. **A85 in-session Tag.** A85: the line in the "Deleted in this copy" section shows Tag "Restore pending" and no Restore button. Restore drops the tombstone at once, so `CopyEditorPresenter` keeps the restored entries (`RestoredEntry { id: string; title: string }`) for the session; `DeletedInCopySection` lists them after the tombstones with the Tag (`neutral-base-outline`) and no button, until the next adopted reload or build end clears them. Rows and `rowFlags` unchanged. Persistence across reloads stays in the API plan.

## Known limits

- A16 "Home" folder relies on root pages carrying `location.folderId = "root"`; Task 5 checks the build filter first and moves A16 to the API plan if the build needs a change.
- A33 insert at the cursor needs the input's selection at click time; the placeholder menu (Radix) takes focus, but the input keeps `selectionStart/End`.

## Global Constraints

- 7a–7f Global Constraints apply unchanged (`docs/.bruno/plans/2026-12-10-navigation-menus-7f-copy-editor.md` "Global Constraints"): one abstraction / implementation / feature / class / component per file; named interfaces, no inline object types (tests too); no `Impl` / `Abstraction` suffix; minimal barrels; Result pattern; no free-standing helpers, derived values in value objects; no inline conditional spreads, no multi-line ternaries, no nested call arguments, one import per line, comments end with a period. Read `ai-context/code-style/` before coding.
- No API change: `git diff --stat <plan base> -- packages ':!packages/navigation-menus/src/admin' ':!packages/navigation-menus-cms/src/admin' ':!packages/navigation-menus-wb/src/admin' ':!docs'` prints nothing. `<plan base>` = `HEAD` when Task 1 starts.
- Never edit `packages/admin-ui` or `packages/app-admin`. No custom CSS, style props or arbitrary values; admin-ui / app-admin components and props, layout `flex` / `gap` / `ml-auto` utilities, existing token utilities (`border-sm`, `border-neutral-dimmed`, `rounded-lg-plus`, `p-md`, `gap-sm-extra`, `gap-xs`, `text-neutral-strong`, `font-semibold`, `contents`). A bar width uses a cap token class only if one exists; else leave it to flex (Decision 3 of the user rulings: caps, not widths).
- User-facing text says "CMS", never "Headless CMS". The ellipsis is the single character `…`.
- Admin desktop only, mouse and keyboard.
- No storage or network calls in loops.
- Tests one file at a time, by path, one test command at a time: `yarn test:ddb <path> 2>&1 | tail -50`. `.tsx` tests start with `// @vitest-environment jsdom`.
- Type gate per task: `yarn build -p @webiny/navigation-menus 2>&1 | tail -30` (binding), plus `-p @webiny/navigation-menus-cms` / `-p @webiny/navigation-menus-wb` when touched.
- Before each commit: `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5`. Conventional Commits, scope `navigation-menus` (or `navigation-menus-cms` / `-wb`); attribution line at the end.

## Review Focus

1. **Text swaps leave no stale copy**: after Task 2 and Task 6, `grep -rnE "Query invalid|could not load|Saving\.\.\.|Publishing\.\.\.|Leave as built|Check query|too complex for conditions" packages/navigation-menus*/src` prints only test names that assert absence (Task 2, 6 steps).
2. **Inert editor cannot be typed into**: while saving, the editor content has `inert` and J / Shift+J do nothing (`useEditorHotkeys` returns early on `vm.savingText`); the overlay stays outside the inert node (Task 3 test).
3. **A59 never writes a blocked mode**: picking "Publish (with original)" while dirty or without publish permission makes no `changeMenuSyncMode` call, in the drawer and the toolbar; the note shows the reason (Task 9 tests).
4. **Shift+J and capital J**: Shift+J walks back; `J` with Caps Lock and no Shift walks forward; Shift+J in an input does nothing (Task 11 test).
5. **Originals review mode stays read-only for marks**: an original shows no checkbox, no dismiss, no "Changed by sync" item and no mode note; a copy in a revision view shows nothing (Task 12 tests).

---

### Task 1: Menu list (A64, A66, A50 list part)

**Files:**
- Modify: `nmp/Lifecycle/DuplicateMenu/DuplicateMenuPresenter.ts:58` (+ test `:62`); `nmp/MenuList/components/DeleteMenuBlockedDialog.tsx:85`; `nmp/MenuList/MenuListPresenter.ts` (+ its `.test.ts`), its abstractions (vm), `nmp/MenuList/components/MenuListView.tsx` (+ `MenuListView.test.tsx`).
- Create: `nmp/MenuList/components/CodeChangedLine.tsx`.

**Interfaces:**
- Consumes: `GetCodeChangesUseCase` (registered app-wide, `nm/NavigationMenusAdmin.tsx:38,90`), `CodeChanges` (`nm/domain/settings/CodeChanges.ts`), `CodeChangedText` (`nmp/NavigationSettings/CodeChangedText.ts`), `NavigationMenuPermissions.canEdit("settings")`, `Routes.Settings`.
- Produces: `MenuListVm.codeChanged: string | null` (the one-line text = `CodeChangedText` title).

- [ ] **Step 1: Failing tests.** Duplicate prefill `"Main (copy)"`. `MenuListPresenter`: with `canEdit("settings")` and `outdatedMenus: 2`, `vm.codeChanged` is the title text; without `canEdit("settings")` the use case is not called and `vm.codeChanged` is `null`; a failed read leaves `null`. `MenuListView`: a subtle small warning `Alert` with the text and an `Alert.Action` "Open settings" (goes to `Routes.Settings`) when set; none when `null`.
- [ ] **Step 2:** Run each file: FAIL.
- [ ] **Step 3: Implement.** Prefill `` `${input.title} (copy)` ``. Blocked dialog per-copy "Delete" `variant={"secondary"}`. Presenter `init()` calls `GetCodeChangesUseCase.execute()` once when `canEdit("settings")`. `CodeChangedLine` renders `<Alert type="warning" variant="subtle" size="sm" actions={<Alert.Action …/>}>` above the list content (beside the 1,000 alert, `MenuListView.tsx:142-146`).
- [ ] **Step 4:** Run each file: PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu list copy prefill, blocked delete button, code-changed line`

### Task 2: Menu editor texts (A2, A3 failure, A3 Alert title, A7, A8 texts, A9a wording, A11, A40, A44, A31 drawer)

**Files:**
- Modify: `nmp/MenuEditor/rowFlags.ts:43,59-75`; `nmp/MenuEditor/NodeForm/queryInvalidState.ts:7,11,13-14`; `nmp/MenuEditor/components/ListPreviewWidget.tsx:23`; `nmp/MenuEditor/components/NodeFormPanel.tsx:38,320,339,376-379`; `nmp/MenuEditor/MenuEditorPresenter.ts:150-151`; `nmp/NavigationSettings/components/NavigationSettingsView.tsx:31`; `nmp/ListQuery/ListQueryState.ts:21`; `nmp/MenuEditor/MenuSettings/DownstreamOverridesText.ts:25-26`; `nmp/MenuEditor/MenuSettings/MenuSettingsPresenter.ts` (`failLoad`, ~354-372); `nmp/MenuEditor/components/MenuSettingsUrlsTab.tsx:33`.
- Tests to update (they assert old text): `rowFlags.test.ts` (139,161,180,195-197,211,299,325), `CopyEditor/CopyTreeReview.test.ts:89`, `NodeForm/queryInvalidState.test.ts:25,80,83`, `NodeForm/NodeFormPresenter.test.ts:997`, `components/NodeFormPanel.test.tsx` (667,1178,1235,1243,1253,1263,1265,1272,1273), `components/ListPreviewWidget.test.tsx`, `components/MenuEditorView.test.tsx` (873,877,890,914,918), `ListQuery/ListQueryState.test.ts`, `ListQuery/RawWhereEditor.test.tsx`, `MenuSettings/MenuSettingsPresenter.test.ts` (569,572 and the load-error tests), `MenuSettingsDrawer.test.tsx`.

**Interfaces:** Produces `RULE_INVALID_TEXT = "Rule invalid"` (renamed export of `QUERY_INVALID_TEXT`; update `CopyTreeReview.ts` import), `MENU_SETTINGS_LOAD_FAILED_TEXT = "Couldn't load the menu settings."`.

- [ ] **Step 1: Update tests first** to the new texts: "Rule invalid", "Rule invalid: field <x> removed" (and the two other reason suffixes with the new prefix), "Check rule", "…because its rule stopped working…" (keep the rest of the sentence), "Couldn't load the preview.", "This node type has no settings." (muted `Text`, no info `Alert` role), "Saving…", "Publishing…", "These conditions can't be shown as a list. Edit them here.", "4 nodes override this further: Alpha, Beta, Entry and 1 more", "Couldn't load the menu settings." (load failure, drawer tab and node overrides), base URL alert in the drawer has the subtle small classes. `NodeFormPanel`: the rule-invalid Alerts contain no `heading` role; their first line is the title text.
- [ ] **Step 2:** Run each changed test file: FAIL.
- [ ] **Step 3: Implement** the swaps. Alert title: `<Text size="md" className="font-semibold" as="div">{title}</Text>` then the body `div` (Decision 3). `failLoad` stores `MENU_SETTINGS_LOAD_FAILED_TEXT` instead of `error.message` (one place feeds all three views). Drawer base URL `Alert` gets `variant="subtle" size="sm"`.
- [ ] **Step 4:** Run each file: PASS; `grep -rnE "Query invalid|Check query|query stopped working|The preview could not load|has no form in the admin yet|Saving\.\.\.|Publishing\.\.\.|too complex for conditions" packages/navigation-menus/src/admin` prints nothing; type gate.
- [ ] **Step 5: Commit** — `fix(navigation-menus): menu editor texts from the designer answers`

### Task 3: Menu editor behaviour (A3 no-URL rows, A8 inert, A9a one button, A10, A14, A43, A45)

**Files:**
- Modify: `nmp/MenuEditor/components/ListPreviewRowItem.tsx:5-27`; `nmp/MenuEditor/components/MenuEditorView.tsx:177`; `nmp/MenuEditor/components/useEditorHotkeys.ts`; `nmp/MenuEditor/components/ListPreviewWidget.tsx:96-113` and its caller `NodeFormPanel.tsx:~464`; `nmp/ListQuery/ConditionBuilder.tsx:28-30,52-60`; `nmp/ListQuery/ListQueryState.ts:295-310`; `nmp/ListQuery/RawWhereEditor.tsx:35-43`; `cms/presentation/CmsEntryListForm/CmsEntryListFormPresenter.ts`, wb `presentation/WbPageListForm/WbPageListFormPresenter.ts` (dispose; type gates for cms and wb); `nmp/MenuEditor/components/NodeOverridesSection.tsx:28-32,57-61`; `nmp/MenuEditor/EditorNotifier.ts`; `nmp/MenuEditor/components/useEditorNotifier.tsx`; `nmp/MenuEditor/MenuEditorPresenter.ts` (~1282, vm); `nmp/MenuEditor/components/EditorToolbar.tsx:24,118`.
- Move: `nmp/MenuList/components/DisabledWithReason.tsx` → `nmp/components/DisabledWithReason.tsx` (update imports).
- Tests: `ListPreviewWidget.test.tsx`, `MenuEditorView.test.tsx` (+1040-1058), `useEditorHotkeys.test.tsx`, `ConditionBuilder.test.tsx`, `ListQueryState.test.ts`, `RawWhereEditor.test.tsx`, `NodeOverridesSection.test.tsx` (243,257), `MenuEditorPresenter.save.test.ts:711`, `MenuEditorPresenter.draft.test.ts`, every mock `EditorNotifier`.

**Interfaces:**
- Produces: `EditorNotifier.errorWithAction(message: string, action: EditorNotifierAction): void` (`EditorNotifierAction` is the existing `{ text, onClick }` type of `infoWithAction`); `MenuSettingsVm.errorCount: number` replacing `hasErrors` (Decision 10); `ListPreviewWidget` prop `hideLoad: boolean`; `ListQueryState.validateRaw(): void` (sets `rawError` from `parseRawWhere`, never applies) and a 400 ms debounce of it inside `ListQueryState` (`setRawText` stays per keystroke; the timer is cleared on `commitRaw` and by a new `ListQueryState.dispose()`, called from the owners' `dispose` — `cms/presentation/CmsEntryListForm/CmsEntryListFormPresenter.ts:78,222` and `wb` `WbPageListFormPresenter.ts:49`; no `DelayedOnChange`).
- Texts: `FIX_SETTINGS_ERRORS_TEXT = "Fix the errors in Menu settings before saving."`, action "Open" (settings errors only; node errors keep `FIX_ERRORS_TEXT`); toolbar Tag `` `${n} errors` `` (`1 error` singular); `MAX_CONDITIONS_TEXT = "A rule can have up to 50 conditions."`.

- [ ] **Step 1: Failing tests.**
  - No-URL row: Tag text "No URL" / "Unsafe URL" (destructive-light); hovering the Tag shows the tooltip "This item has no URL." / "This item's URL is not safe to link to." (Decision 6).
  - Inert: while `vm.savingText` is set the editor content element has the `inert` attribute and the overlay is not inside it; J does nothing while saving.
  - One button: with an unconfirmed rule-invalid state, the widget renders no "Load preview" button and the Alert action does.
  - Add condition at 50 rows: disabled with tooltip text; read-only: disabled without it.
  - Raw: typing invalid JSON shows the error after 400 ms (fake timers) without blur; the query is not applied until blur; valid JSON clears the error while typing.
  - Overrides: "Open settings" is a `link` role inside the Alert text, navigates to `Routes.Settings`.
  - Save answering with a menu settings error: `notifier.errorWithAction` called with the new text and action "Open", whose `onClick` opens the menu settings drawer; the drawer does not open by itself; toolbar Tag "2 errors". Save answering with only node errors: `notifier.error("Fix the errors before saving.")`.
  - Ctrl+S while saving, also with the menu settings drawer open: `preventDefault` called, no second save.
- [ ] **Step 2:** Run each file: FAIL.
- [ ] **Step 3: Implement.** Inert: wrap the editor's sibling content (`MenuEditorView.tsx:146-178`, not the overlay) in a `div className="contents"` with `inert={vm.savingText !== null}` (React 19 boolean; `contents` keeps today's layout); drawers portal out, so while `vm.savingText` is set J / Shift+J return before every other check, and the save key calls `event.preventDefault()` first (as today, `useEditorHotkeys.ts:62-63`) and then returns, before the drawer checks. Widget `hideLoad` from `vm.queryInvalid?.confirmed === false`. `ConditionBuilder` wraps the button in `DisabledWithReason` only when the cap is the cause. `RawWhereEditor` unchanged except the note text; `onBlur` still commits. `NodeOverridesSection`: admin-ui `Link` with `to` from `useRouter().getLink(Routes.Settings)` and `onClick` preventDefault + `goToRoute` (pattern `ListPreviewWidget.tsx:86-94`). `useEditorNotifier.errorWithAction` = warning toast with `Toast.Actions` (as `infoWithAction`).
- [ ] **Step 4:** Run each file: PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu editor behaviour from the designer answers`

### Task 4: Node form order slot and CMS order labels (A6, A13)

**Files:**
- Modify: `nm/config/types.ts:6-21,36-52` (`NodeTypeConfig`, `NodeTypeProps`), the `NavigationMenusConfig.NodeType` registration that copies props into config, `nmp/MenuEditor/components/NodeFormPanel.tsx:164-191,380-398`; `cms/nodeTypes/CmsEntryListForm.tsx:25-46,83-90`, `cms/presentation/CmsEntryListForm/CmsEntryListFormPresenter.ts:148,186-198`, the cms `cmsEntryList` registration.
- Create: `cms/nodeTypes/CmsEntryListLeadForm.tsx` (renders `ModelSelect` for the list type from props only, Decision 9); `cms/domain/ListModelChange.ts` (value object: the next data for a new model — `modelId`, default sort, `where` dropped — used by the presenter's `setModel` and the lead form).
- Tests: `NodeFormPanel.test.tsx`, `cms/nodeTypes/CmsEntryListForm.test.tsx:196-227`, `cms/presentation/CmsEntryListForm/CmsEntryListFormPresenter.test.ts`, new `ListModelChange.test.ts`, new `CmsEntryListLeadForm.test.tsx`.

**Interfaces:**
- Produces: `NodeTypeConfig.leadForm?: React.ComponentType<NodeDataFormProps>`; `NodeTypeProps.leadForm` (same). Rendered right after the type `Select`, before Title and placement, with the same props as `form`. `ListModelChange.from(data, modelId).next(): NodeData` — the full next data object (`onChange` replaces the whole data); the same model returns `data` unchanged (same reference).

- [ ] **Step 1: Failing tests.** `NodeFormPanel`: a type with `leadForm` renders, in DOM order, Node type → lead form → Title → placement → form; a type without it is unchanged. CMS list type: Node type → Model → Title → Show items → Filter / Order / Limit; picking a model in the lead form calls `onChange` with `ListModelChange.next()` and the form's Filter / Order show for that model; the describe error shows as an `Alert` in the main form; the lead form resolves no presenter; after a model change the old preview rows are gone (`follow` → `query.sync(undefined)`, `:233`). `ListModelChange`: new model drops `where`, sets the default sort; same model is a no-op. A13 order options: date "Newest first" / "Oldest first" (unchanged), number "Smallest first" / "Largest first", text and choice "A to Z" / "Z to A" (boolean is not sortable, `cms/api/domain/cmsListFields.ts:86`).
- [ ] **Step 2:** Run each file: FAIL.
- [ ] **Step 3: Implement** (Decision 9). Entry and Model types unchanged.
- [ ] **Step 4:** Run each file: PASS; type gate for nm and cms.
- [ ] **Step 5: Commit** — `feat(navigation-menus): node type lead form, CMS list model first, order labels by field type`

### Task 5: Pickers (A15 loading, A16, A17)

**Files:**
- Modify: `wb/nodeTypes/WbPageForm.tsx:13,~137` (+ presenter `shownValue`), `cms/nodeTypes/CmsEntryForm.tsx:14,~83,158-163` (+ presenter), `wb/nodeTypes/WbPageListForm.tsx:33-42`, `cms/ModelSelect.tsx` only if A17 needs the name signal.
- Tests: `wb/nodeTypes/WbPageForm.test.tsx`, `cms/nodeTypes/CmsEntryForm.test.tsx:319`, `wb/nodeTypes/WbPageListForm.test.tsx`, `WbPageListFormPresenter.test.ts`.

- [ ] **Step 1: Check A16 first.** Trace how the build lists pages for a WB page list node with `extra.folderId` (`packages/navigation-menus-wb/src/api`): if `folderId: "root"` returns root-level pages with no API change, continue; else drop A16 from this task, add it to the API plan list (Task 14) and say so in the report.
- [ ] **Step 2: Failing tests.** Loading placeholder "Loading…" in both forms; while loading a stored page / entry the field shows the stored id, replaced by the title or the missing text once read. Folder options: "All folders", "Home" (value `"root"`: a constant `ROOT_FOLDER_ID = "root"` in the wb admin with a comment naming `@webiny/shared-aco` `ROOT_FOLDER`; the wb package has no aco dependency and gets none; Website Builder names it "Home", `app-website-builder` `DocumentList.tsx:154`), then folders. Entry with a model the list lacks: a warning `Alert` "The model of this entry no longer exists." with action "Change", which clears the model and entry so the Model select is editable; no "<id> (not available)" option for the entry type.
- [ ] **Step 3:** Run each file: FAIL.
- [ ] **Step 4: Implement.** `CmsEntryForm` stops ignoring `ModelSelect.onNameChange`: a `null` name after models load sets `modelMissing` on its presenter.
- [ ] **Step 5:** Run each file: PASS; type gate for wb and cms.
- [ ] **Step 6: Commit** — `feat(navigation-menus): picker loading text, Home folder, missing model card`

### Task 5c: Dev check — menu list and menu editor

- [ ] **Step 1:** `yarn build -p @webiny/navigation-menus 2>&1 | tail -30` (and cms, wb), `yarn webiny deploy admin --env dev 2>&1 | tail -20`.
- [ ] **Step 2:** agent-browser, profile `webiny-dev-admin`, 1440 × 1040, admin layout visible; data "Webiny main" and "Webiny footer". Screenshot to the scratchpad and look at each one yourself, next to `MenuList.dc.html`, `Main.dc.html`, `NodeList.dc.html`, `PageList.dc.html`, `PageListStates.dc.html`, `ChooseType.dc.html`, `States.dc.html`: Task 1–5 items (code-changed line only as a settings editor; duplicate prefill; blocked delete button; no-URL row Tag + tooltip; saving overlay and the editor layout unchanged around the inert wrapper; node form order for CMS list/entry; CMS list order labels; Home folder; loading text; rule texts; "2 errors" Tag + toast "Open").
- [ ] **Step 3:** Fixes in this task, each its own commit, then redeploy and recheck.

### Task 6: Settings page texts and looks (A19, A20, A23, A25, A31 settings, A33 text, A35, A37, A47, A48, A50 settings, A96, Dec Separator margin, A106)

**Files:**
- Modify: `nmp/Settings/components/SettingSourceChain.tsx:30`; `nmp/Settings/components/InheritedSettingField.tsx:37-43`; `nmp/NavigationSettings/components/SettingsScopeList.tsx:9,51` + `NavigationSettingsPresenter.scopeItems()`; `nm/features/SettingKeySegments/abstractions.ts`, `cms/settings/CmsModelSegments.ts`, `nmp/Settings/SettingSegmentsLoader.ts:79`; `nmp/NavigationSettings/components/NavigationSettingsView.tsx:47`; `nmp/UrlTemplateInput/previewMessages.ts:3-4`; `nm/settingsFields/TrailingSlashSettingInput.tsx:6`; `nmp/NavigationSettings/CodeChangedText.ts:6,19,44-46`, `CodeChangedVm.ts`, `components/CodeChangedAlert.tsx`; `NavigationSettingsPresenter.ts:458-465`; `nmp/Settings/components/SettingsSectionsView.tsx:71-77`; `nmp/Settings/components/SegmentToolbar.tsx:54-59`.
- Tests: `InheritedSettingField.test.tsx` (121,155-161), `SettingScopeTexts.test.ts`, `NavigationSettingsView.test.tsx` (313), `NavigationSettingsPresenter.test.ts` (617-629), `SettingSegmentsLoader.test.ts:43`, `SettingsSectionsView.test.tsx` (288,438), `UrlTemplateInputPresenter.test.ts` (122,478-479,519), `CoreSettingsFields.test.tsx` (86,90), `CodeChangedText.test.ts` (29,45), `CodeChangedAlert.test.tsx:82`, `cms/settings/CmsModelSegments.test.ts`.

**Interfaces:**
- Produces: `ISettingKeySegments.loadErrorText?: string` (CMS: "Couldn't load the models."; loader falls back to the raw message when unset); `SettingsScopeItemVm.errorCount: number` (`NavigationSettings/abstractions.ts:10`, replaces `hasErrors`); `CodeChangedVm.note: string | null` (the 500-builds line, out of `lines`); without `canEdit("settings")` the presenter makes no `getCodeChanges` call and `vm.codeChanges` is `null`; `NavigationSettingsPresenter.focusSetting(key: string): void` + `vm.focusKey: string | null` (cleared through `focusDone()` after the view focuses).

- [ ] **Step 1: Failing tests.** "Used" Tag has a check icon (`@webiny/icons/check.svg`); "Reset" / "Use inherited" are ghost small buttons (role and name unchanged); scope list Tag "3 errors" / "1 error"; CMS segments load failure shows "Couldn't load the models." with "Try again"; settings base URL Alert is subtle small with action "Set base URL", which focuses the base URL input (Decision 5: the field wrapper ref in `InheritedSettingField`, triggered by `vm.focusKey`); "Couldn't load the placeholders."; "Couldn't load the preview."; "Keep as built"; code-changed lines without "Content the menus use", 500 line rendered as `Text size="sm"` note; a reader without `canEdit("settings")` sees no banner; section Separator has `margin="sm"` and its description sits in an inner `flex flex-col gap-xs` with the Separator (Text sm `text-neutral-strong`); segment toolbar `SegmentedControl label="Show"` and the toolbar row aligns items to the end.
- [ ] **Step 2:** Run each file: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run each file: PASS; type gate for nm and cms.
- [ ] **Step 5: Commit** — `fix(navigation-menus): settings page texts and looks from the designer answers`

### Task 7: Settings page behaviour (A21, A22, Dec warnings under the focused field, A98)

**Files:**
- Modify: `nmp/Settings/components/SettingSourceChain.tsx`; `nm/domain/settings/SettingValueText.ts:5-11` (+ callers `SegmentItemSummary.ts:45`, `SettingRow.ts:47`, `SettingSourceChain.tsx:22`); `nm/config/SettingsField.tsx:7-45`, `nm/config/types.ts:25-79`, `SettingsFieldRegistry.ts`, `nmp/Settings/SettingRow.ts`, `SettingRowInput.ts`; `nm/routes.ts:20-23`; `NavigationSettingsPresenter.ts` (scope from the route); `nm/settingsFields/TrailingSlashSettingInput.tsx` registration; `nmp/Settings/components/InheritedSettingField.tsx:69-73`; `nm/settingsFields/UrlTemplateSettingInput.tsx` (preview warnings) + `UrlTemplateInputPresenter` vm; `nmp/NavigationSettings/SegmentItemsState.ts:22-62`, `nmp/Settings/SegmentItemSummary.ts:32-41`, `SegmentItemSummaryInput.ts`.
- Tests: `SettingValueText.test.ts`, `InheritedSettingField.test.tsx` (150-161,197), `UrlTemplateSettingInput.test.tsx:286`, `SegmentItemsState.test.ts`, `SegmentItemSummary.test.ts`, `MenuSettingsDrawer.test.tsx`, `NodeOverridesSection.test.tsx`.

**Interfaces:**
- Produces: `SettingsField` prop `valueLabels?: Record<string, string>` (added to `SettingsFieldProps` and `SettingsFieldConfig`, `nm/config/types.ts:25-79`, kept by `SettingsFieldRegistry`; `valueLabels` sits once on `SettingRowVm` (via `SettingRowInput`) and is passed to `SettingSourceChain` as a prop and to `SegmentItemSummaryInput`; `SettingChainEntry` unchanged) (Trailing slash: its `OPTIONS` array turned into the map, value → label, so "Keep as built" / "Always add" / "Always remove" come from one source); `SettingValueText.from(value, valueLabels)` — a label when the value is a key of `valueLabels`, else today's rule, never JSON for a labelled value; `SettingSourceChain` prop `onOpenLevel: ((scopeId: string) => void) | null` — the link "Open <level label> settings" at the popover bottom, only when the winning (`used`) level is site-wide or a language and the callback is set; drawer and node overrides pass `goToRoute(Routes.Settings, { scope })` (Decision 11: new optional `scope` route param, selected by `NavigationSettingsPresenter` on load when known); `SegmentItemsState.isChanged(draft, scopeId): boolean`; `SegmentItemSummary` input `changed: boolean` → description "Unsaved changes".
- Warnings: row warnings (`InheritedSettingField`) show only while focus is inside the field wrapper: one visual `useState` flag in `InheritedSettingField` (allowed by `presenter-owns-component-state`, the hover-flag case), set by `onFocus` / `onBlur` on the wrapper with `relatedTarget` containment. Preview warnings use `UrlTemplateInputPresenter`'s existing `focused`, exposed as `vm.focused`.

- [ ] **Step 1: Failing tests.** Chain popover (drawer, chain over two levels) with a site-wide winner shows "Open site-wide settings" and navigates with the site-wide scope id; a language winner with that language's scope id; the settings page opened with a `scope` param selects that scope, an unknown one falls back to site-wide; a menu-level winner shows no link; Trailing slash chain row and summary show "Always add", not `"always"`; an object value without labels keeps JSON (unchanged rule); row warning hidden until the field's input gets focus, shown while focused, hidden after blur outside; preview warnings same; open item description is the summary until a value changes, then "Unsaved changes", back to the summary after Cancel.
- [ ] **Step 2:** Run each file: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run each file: PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus): settings chain link, value labels, focused warnings, unsaved item text`

### Task 8: URL template input (A33 cursor, A34, A103, A105, A110, A111)

**Files:**
- Modify: `nmp/UrlTemplateInput/UrlTemplateInputPresenter.ts:22,86,89,97-101,193-198`; `nmp/UrlTemplateInput/abstractions.ts:4-12` (`UrlTemplateInputInit`); `nm/config/SettingInputProps.ts`; `nmp/Settings/SettingRow.ts`, `SettingRowInput.ts`, `SettingsSectionsInput.ts` (`baseUrl` per row); `nmp/Settings/components/InheritedSettingField.tsx:57-68`; `nm/settingsFields/UrlTemplateSettingInput.tsx`; `NavigationSettingsPresenter` and `MenuSettingsPresenter` (effective base URL per scope); `nm/features/SettingKeySegments/abstractions.ts` + `cms/settings/CmsModelSegments.ts` (`defaultsNote`); `nmp/Settings/components/SettingsSectionsView.tsx` / `SegmentItem.tsx` (defaults note).
- Tests: `UrlTemplateInputPresenter.test.ts` (171-175, 274-284, preview line tests), `UrlTemplateSettingInput.test.tsx` (139, 292, 327, 355), `SettingsSectionsView.test.tsx`, `NavigationSettingsPresenter.test.ts`, `MenuSettingsPresenter.test.ts`.

**Interfaces:**
- Produces: `UrlTemplateInputPresenter.insert(key: string, start: number, end: number): number` (replaces the selection with `{key}`, returns the caret after it; the view sets `setSelectionRange` after the value updates; `start === end === value.length` appends); `SettingInputProps.baseUrl: string | null` (effective base URL of the field's scope: site-wide draft value, overridden by the language scope value when set; drawer and node overrides: `MenuSettingsPresenter`'s cascade, `MenuSettingsPresenter.ts:521-531`); `previewLine` = `"Preview: " + PreviewUrl.from(baseUrl, path).text()` (value object `nmp/UrlTemplateInput/PreviewUrl.ts`: one slash between, none doubled; the path alone without a base URL); `SettingInputProps` is built in `InheritedSettingField.tsx:57-68`, which receives `baseUrl` from its row; `ISettingKeySegments.defaultsNote?: string` (CMS: "Each model that uses this shows its own preview."), shown as `Text size="sm"` in the defaults item; the defaults item's URL fields get no preview (A34); `QuickPlaceholders.from(placeholders): SettingPlaceholder[]` value object — order: keys ending in `.slug` (or `uniquePerEntry` text), then `entry.entryId`, then `entry.firstPublishedOn:date:YYYY` (the `:date:` format is supported, `api/contracts/urlTemplate/parseUrlTemplate.ts:93`; a date key without it fails validation, so only offer it when `entry.firstPublishedOn` is in the list), then API order, max 5, no duplicates. A placeholder with `kind === "date"` (`api/contracts/urlTemplate/types.ts:8`) is always inserted as `{key:date:YYYY}`, from the quick buttons and the full placeholder menu alike (`insert` adds the suffix).
- `{key}` buttons wrapped in `Tooltip content={placeholder.label}`; while `vm.previewLoading`, the note shows `Loader size="xs"` + "Updating preview…".

- [ ] **Step 1: Failing tests** for each Produces line: insert at caret / replacing a selection / at the end; base URL join with and without slashes and with no base URL; language-scope override wins; defaults item note and no preview line; quick order with `entry.values.slug`, `entry.entryId`, `entry.firstPublishedOn` among others, max 5; tooltip shows the label on hover; loader text while loading.
- [ ] **Step 2:** Run each file: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run each file: PASS; type gate for nm and cms.
- [ ] **Step 5: Commit** — `feat(navigation-menus): URL template input cursor insert, base URL preview, quick placeholder order`

### Task 8c: Dev check — settings page and menu settings drawer

- [ ] Steps as Task 5c, against `Settings.dc.html` and `MenuSettings.dc.html`: Tasks 6–8 items, as a settings editor and (if a dev user exists) a reader; base URL unset and set; Trailing slash labels; chain link; focused warnings; Unsaved changes; quick placeholders and cursor insert; "Updating preview…".

### Task 9: Language copies drawer (A53, A54, A55, A57, A58, A59, A68)

**Files:**
- Modify: `nmp/LanguageCopies/CopyLine.ts:103-135,158-190`; `nmp/LanguageCopies/components/CopyLineItem.tsx:18-80`; `nmp/LanguageCopies/components/SourceChangesItem.tsx:30-38`; `nmp/sharedReasons.ts`; `nmp/MenuEditor/CopyEditor/CopyEditorPresenter.ts:~224` (`setSyncMode`); `nmp/LanguageCopies/LanguageCopiesPresenter.ts` (`setSyncMode`); `nmp/MenuEditor/components/RevisionsDrawer.tsx:117`; `nmp/statusTag.ts` (`SYNC_OUTLINE`).
- Tests: `CopyLine.test.ts` (52,71-105,125,139-185), `LanguageCopiesDrawer.test.tsx`, `LanguageCopiesPresenter.test.ts`, `CopyEditorPresenter.test.ts`, `RevisionsDrawer.test.tsx:185-191`.

**Interfaces:**
- Produces: `CopyLineVm.syncError: SyncErrorVm | null` with `SyncErrorVm { message: string; at: string }` (view: new component file `components/CopySyncError.tsx`: "Sync failed " `<TimeAgo datetime={at}/>` ": " message, plus `Alert.Action` "Try again" calling the drawer's `syncNow(menuId)`, disabled by the same `syncNowDisabledReason`); revisions row vm `syncedFrom: string | null` ("Synced from <source language label>", from the host's source language label; `Revisions/abstractions.ts:13` keeps `bySync`); `SHARED_REASONS.publishingNeedsSave = "Publishing modes need your changes saved first."`.

- [ ] **Step 1: Failing tests.** Tag order: Original has changes (`neutral-base-outline`), Sync recommended, Sync requested, Publish pending, Live with n untranslated (last); "Live with 1 untranslated title"; sync failure vm and "Try again"; empty source changes list shows "No changes since the last sync."; publishing options never `disabled`; dirty note is the new text; picking a publishing mode while blocked calls no use case, in the drawer and in the copy editor toolbar (Review Focus 3); revisions row "Synced from <source language label> · <time>". Drawer block: each copy is a `div` with `border-sm border-neutral-dimmed rounded-lg-plus p-md`, blocks in a `flex flex-col gap-sm-extra`; row 1 language (`font-semibold`) + Tags left, "Sync now" `secondary` `sm` + "Open" `tertiary` `sm` right; row 2 bar; row 3 Select + description; Alert last; no `Separator`.
- [ ] **Step 2:** Run each file: FAIL.
- [ ] **Step 3: Implement** (Decision 7 for A59).
- [ ] **Step 4:** Run each file: PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus): language copies drawer layout and texts from the designer answers`

### Task 10: Detach in the editor and the drawer (A63)

**Files:**
- Modify: `nmp/MenuEditor/components/EditorToolbar.tsx:81-130` (copy ⋯ `DropdownMenu`), `nmp/MenuEditor/MenuEditorPresenter.ts` (host for detach: open, done → reload as an original), `nmp/MenuEditor/components/MenuEditorView.tsx` (mount `DetachCopyDialog`), `nmp/LanguageCopies/components/CopyLineItem.tsx` (⋯ menu per copy), `nmp/LanguageCopies/LanguageCopiesPresenter.ts` (after detach: re-read copies), `nmp/LanguageCopies/components/LanguageCopiesDrawer.tsx` (mount the dialog), `nmp/LanguageCopies/abstractions.ts:9-16` (`copyDetached` on the listener), `nmp/MenuList/MenuListPresenter.ts` (listener).
- Create: `nmp/MenuEditor/components/CopyActionsMenu.tsx` (toolbar ⋯), `nmp/LanguageCopies/components/CopyLineActionsMenu.tsx` (drawer ⋯), `nmp/Lifecycle/detachCopyText.ts` (the toast text moved out of `useDetachCopy.ts`, which is typed to `IMenuListPresenter`).
- Register: `DetachCopyPresenterFeature` in `nmp/MenuEditor/feature.ts:22-36` and in `LanguageCopiesPresenterFeature.register` (today only `MenuList/feature.ts:14`).
- Reuse: `nmp/Lifecycle/DetachCopy/*`, `nmp/Lifecycle/components/DetachCopyDialog.tsx`, `nmp/MenuList/menuActionState.ts:47-65` (`canDetach`, `detachDisabledReason`; move to a shared place if the editor needs it, no copy of the logic), the icon `link_off.svg` and the toast of `useDetachCopy.ts`.
- Tests: `EditorToolbar` / `MenuEditorView.test.tsx`, `LanguageCopiesDrawer.test.tsx`, `LanguageCopiesPresenter.test.ts`.

- [ ] **Step 1: Failing tests.** A copy's editor toolbar has a ⋯ `IconButton` with "Detach"; disabled with the same reason as the list row; confirming detaches, toasts the list's text and the editor reloads with no copy parts (`isCopy` false). An original's toolbar has no ⋯ entry for Detach. Drawer: each copy block has a ⋯ menu with "Detach"; after it, the copy is gone from the drawer list (one copies re-read) and the drawer calls a new `LanguageCopiesListener.copyDetached(menuId)`: the menu list calls its existing `detached(menuId)` (`MenuListPresenter.ts:391`); the editor re-reads its copies, and reloads as an original when the detached copy is the one open. Dirty editor: Detach disabled with "Save or discard your changes first." (`SHARED_REASONS.saveOrDiscardFirst`).
- [ ] **Step 2:** Run each file: FAIL.
- [ ] **Step 3: Implement.** One `DetachCopyPresenter` per mount (transient, like the list); no logic copied from `MenuListPresenter`.
- [ ] **Step 4:** Run each file: PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus): detach a copy from its editor and the copies drawer`

### Task 11: Copy editor (A70, A72, A73 variants, A74, A76, A77, A80, A81, A88, A89)

**Files:**
- Modify: `nmp/MenuEditor/components/CopyProgressStrip.tsx:8,23-31,55-70`; `CopyEditorPresenter.ts:92` (`modeNote: string | null` replaces `publishesAtFull`); `CopyEditor/CopyTreeReview.ts:81-82`; `rowFlags.ts:132-138`; `components/useEditorHotkeys.ts:19-34`; `components/NodeTreePanel.tsx:161-181`; `components/NodeTreeRow.tsx:110-119,132-138`; `components/NodeCopyHeader.tsx:4-5`; `components/NodeCopyProblemAlert.tsx:16-18` + `NodeFormPanel.tsx` (wrapper ref, Decision 5); `nm/config/types.ts` and `nm/config/NodeType.tsx` (`pickText`), wb `wbPage` registration (`NavigationMenusWbAdmin.tsx:43`), cms `cmsEntry` registration (`NavigationMenusCmsAdmin.tsx:58`); `components/DeletedInCopySection.tsx`, `CopyEditorPresenter.ts` (restored entries).
- Tests: `CopyProgressStrip.test.tsx` (87-91), `CopyEditorPresenter.test.ts:251`, `CopyTreeReview.test.ts` (62-63,73), `rowFlags.test.ts` (73,79,228), `useEditorHotkeys.test.tsx` (85-98), `NodeTreePanel.test.tsx` (517-537,576-583,922), `NodeCopyHeader.test.tsx`, `NodeCopyProblemAlert` tests (create if none).

- [ ] **Step 1: Failing tests.**
  - Mode note per mode (Decision 6 texts) at the strip's end; strip is one wrapping row: bar, Tags, `ml-auto` spacer, note, "Next flagged".
  - Strip and row variants: "Moved by sync" `neutral-base-outline`; "Changed by sync" `neutral-base-outline` in the strip, `neutral-muted` on rows; rows "Moved by sync" `neutral-base-outline`.
  - Shift+J selects the previous flagged node; J (no Shift, `key` "J" or "j") the next; modifiers Ctrl/Meta/Alt still ignored; Shift+J in an input ignored.
  - "Next flagged" button has `aria-keyshortcuts="J"`; the `Kbd` has `aria-hidden="true"`.
  - A search with no match in any menu shows `No nodes match "<query>".`
  - In an editable copy, a non-checkable row renders an empty spacer where the checkbox would be (same width wrapper `span`, no checkbox role); read-only copy: none.
  - Dismiss icon label "Mark as reviewed" (update queries at 576-583).
  - Prev/next icons `arrow_upward` / `arrow_downward`.
  - Not-live warning has action "Pick a page" (WB page type) / "Pick an entry" (CMS entry type), which focuses the picker input; the missing-translation info alert has no action. The text comes from the node type's `pickText` (Decision 12), carried as `NodeCopy.pickText: string | null`.
  - After Restore, the section still lists the restored nodes with Tag "Restore pending" and no Restore button; a build end clears them (Decision 13).
- [ ] **Step 2:** Run each file: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run each file: PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus): copy editor strip, keys and rows from the designer answers`

### Task 12: Originals get the strip (A93, user decision 5)

**Files:**
- Modify: `CopyEditor/CopyEditorPresenter.ts` (`isActive` 318-321 split, `vm` 78, `setFilter` 153, `selectFlagged` 167, `flagCounts`), its abstractions (`ICopyEditorVm`), `CopyTreeReview.ts` (`flagCounts(scope: "copy" | "original")`), `components/CopyProgressStrip.tsx`, `components/CopyTreeFilterBar.tsx:11,21`, `components/useEditorHotkeys.ts:41-44,58`, `NodeForm/NodeFormPresenter.ts:637` (walk header for originals without marks), `components/NodeCopyHeader.tsx`, `components/NodeTreePanel.tsx:162`, `MenuEditorPresenter.ts:1345,1356` only if needed.
- Tests: `CopyEditorPresenter.test.ts`, `CopyProgressStrip.test.tsx:62`, `CopyTreeFilterBar` test, `useEditorHotkeys.test.tsx`, `NodeTreePanel.test.tsx:580-584`, `NodeFormPresenter.test.ts`, `NodeCopyHeader.test.tsx`.

**Interfaces:** Produces `ICopyEditorVm.reviewActive: boolean`, `ICopyEditorVm.filterItems: CopyTreeFilter[]` (`["all", "flagged"]` for originals, all three for copies), `ICopyEditorVm.progress` `null` in an original.

- [ ] **Step 1: Failing tests** (Decision 8 and Review Focus 5): original with a Broken node shows the strip with "Broken · 1", no bar, no mode note, "Next flagged" and J work, filter All / Flagged only, node form shows "Node 1 of 1 flagged" with prev/next and no marks; original without flags shows no strip; copy unchanged; revision view of either shows nothing.
- [ ] **Step 2:** Run each file: FAIL.
- [ ] **Step 3: Implement.** Keep `MenuEditorPresenter.ts` changes to call sites.
- [ ] **Step 4:** Run each file: PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus): flag strip, next flagged and flagged filter in originals`

### Task 12c: Dev check — copies drawer and copy editor

- [ ] Steps as Task 5c, against `LanguageCopies.dc.html`, `CreateCopy.dc.html`, `Lifecycle.dc.html`, `Translation.dc.html`: Tasks 9–12 items; use a copy of "Webiny main" (create a German copy if none; record it for Task 14); edit while a publishing mode is picked; Detach from the editor and from the drawer on a throwaway copy only (create one; never detach an existing copy); Shift+J; original with a flagged node (if none, none: say so).

### Task 13: Static chain and final review gate

- [ ] **Step 1:** One command at a time: `yarn format:check 2>&1 | tail -5`, `yarn adio 2>&1 | tail -5`, `yarn check-ts-configs 2>&1 | tail -5`, `yarn lint 2>&1 | tail -5`, `yarn check:node-modules:ci 2>&1 | tail -5`, `yarn validate-webiny-package 2>&1 | tail -5`; the Global Constraints `git diff --stat` prints nothing.
- [ ] **Step 2:** Every test file touched by Tasks 1–12 once more, by path, one at a time. Fix and commit with its own message if anything fails.

### Task 14: Roadmap, decisions status, API and designer lists

**Files:**
- Modify: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` (Status 7g, Notes from 7g, dev data), `docs/.bruno/specs/2026-12-11-navigation-design-decisions.md` (each shipped CHANGE line → DONE with the commit; moved lines → API / DS with "moved by 7g").

- [ ] **Step 1:** Write the status, the new contracts (`leadForm`, `pickText`, `errorWithAction`, `valueLabels`, `loadErrorText`, `defaultsNote`, `reviewActive`, `Routes.Settings` `scope` param, `ListModelChange`), the API plan additions (Decision 1, plus A16 if moved), the DS additions (Decision 2) and the placeholder copy (Decision 6) for the designer list.
- [ ] **Step 2: Commit** — `docs: navigation menus plan 7g status, API and designer lists`
