# Navigation Menus 7c Browser-Check Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix what the plan 7c Task 14 browser check on dev found, extend the deployed seed so the unchecked items can be checked, and finish Task 14.

**Architecture:** All code changes stay in `packages/navigation-menus/src/admin` (core admin) and `packages/navigation-menus/__tests__/deployed` (seed). No existing package changes. The menu editor drops its `loadSequence` counter: writes block the editor with an overlay, and each route (`menuId` + `revision`) gets its own presenter through the existing per-view child container.

**Tech Stack:** React, mobx / mobx-react-lite, `@webiny/admin-ui`, `@webiny/di` child containers, vitest + Testing Library.

**Spec:** `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` (5.5, 5.12), plan `docs/.bruno/plans/2026-12-07-navigation-menus-7c-list-node-forms.md` (Decisions 4, 5, 9; Task 14), plan `docs/.bruno/plans/2026-12-05-navigation-menus-7b-menu-editor.md` (Decision 22, which this plan changes). Artboards: `NodeList`, `PageList`, `PageListStates` (rendered copies in the session scratchpad; the designer's canvas is the source).

## Findings this plan answers

Browser check on 2026-12-07, dev, 1440 × 1040:

1. Selecting a "CMS model" node hangs the editor: React error #185 (maximum update depth) from a mobx autorun. Render loop: `DataForm` passes a new `onTargetTitle` each render (`NodeFormPanel.tsx:144`), `ModelSelect` has it in its effect dependencies (`navigation-menus-cms/src/admin/ModelSelect.tsx:47`) and calls it, and `NodeFormPresenter.setTargetTitle` (`NodeFormPresenter.ts:214-220`) always stores a new object, which renders the form again.
2. User decision: no `loadSequence` counter. Writes show an overlay that blocks the editor; a route change gets a new presenter.
3. A list node's form header shows a disabled "Add child" and the type name Tag; the `NodeList` artboard shows no "Add child" and the Tag "Updates by itself".
4. The preview widget wraps under the form at 1440 (expected: the right panel is narrower than 520 + 300 px), but the wrapped widget is wider than the form card: the card sits inside `SimpleForm size="lg"`, the widget does not.
5. The unavailable-row error reads "region is is no longer allowed." (operator label "is" doubles the verb).
6. Not checked, the seed lacks the data: the copy note (no language copy of a menu with list nodes), a read-only list form (no second revision), a date "on or before" condition (no date field), folder path labels (no nested folder), "Show all (n)" (no list with more than 5 rows).
7. The node selection flipped on its own during the check; the agents' parallel browser sessions interfered, so it is rechecked alone in Task 7.

## Global Constraints

- Admin code follows `ai-context/code-style/admin-use-cases-return-result.md` and `error-codes-are-app-entity-error.md`: check every Result, no try/catch around use cases.
- No changes to existing packages (`admin-ui`, `app-admin`, `api-core`, ...). `packages/webiny/src` is generated.
- No custom colours or visuals: admin-ui components only. Placeholder wording is listed for the designer in plan 7c Task 15.
- One abstraction / implementation / feature per file; no `Impl` suffix on exports or files; no inline object types.
- Tests run per file (`yarn test <path>`), one test command at a time.
- Before each commit: `yarn format:fix`, `yarn lint:fix`, `yarn adio`, `node scripts/generateTsConfigsInPackages.js`, then `git add` again.

## Review Focus

1. A custom node type form that calls `onTargetTitle` or `onChange` from an effect on every render: the editor must not loop (Task 1 test with a form that calls `onTargetTitle` in an unguarded effect).
2. Language switch, revision "Open", browser Back while a load is in flight: the editor shows the route's menu, never the older response (Task 2 view test: two route changes, the first response resolves last).
3. Unmount while a load or a quiet reload is in flight: no build polling, reaction or request starts afterwards (Task 2 presenter test: `dispose()` then resolve).
4. A click on the language switch, revisions, tree or toolbar while a save or publish runs: nothing happens (Task 2 view test: the overlay is shown while `vm.saving`).
5. A failed save or publish: the overlay goes away and the editor stays editable (Task 2 view test).

---

### Task 1: Stable node form callbacks

**Files:**
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/components/NodeFormPanel.tsx` (`DataForm`, around line 131-147)
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/NodeForm/NodeFormPresenter.ts` (`setTargetTitle`, around line 214)
- Modify: `packages/navigation-menus/src/admin/config/NodeDataFormProps.ts` (doc comments)
- Test: `packages/navigation-menus/src/admin/presentation/MenuEditor/NodeForm/NodeFormPresenter.test.ts`, `packages/navigation-menus/src/admin/presentation/MenuEditor/components/NodeFormPanel.test.tsx`

**Interfaces:**
- Produces: `NodeDataFormProps.onChange` and `onTargetTitle` are stable for one node id (same function across renders). `setTargetTitle(nodeId, title)` writes only when `{ type, title }` differs from the stored entry.

- [ ] **Step 1: Failing tests.**
  - `NodeFormPresenter.test.ts`: "setTargetTitle keeps the stored entry when the title did not change": call `setTargetTitle(id, "Articles")` twice; the second call leaves the same entry object in `targetTitles` (`toBe` the first), and a mobx `reaction` on the form vm fires once.
  - `NodeFormPanel.test.tsx`: "a data form that reports its target title from an effect renders and settles": register a node type whose `config.form` runs `useEffect(() => props.onTargetTitle("Articles"), [props.onTargetTitle])`; select its node; expect the form to render, the Title placeholder "Articles", and the form component to render at most 3 times.
  - `NodeFormPanel.test.tsx`: "keeps onChange and onTargetTitle stable across renders of one node": record the props across two renders (change the title field); `toBe` the first render's functions.
- [ ] **Step 2: Run** `yarn test packages/navigation-menus/src/admin/presentation/MenuEditor/NodeForm/NodeFormPresenter.test.ts` and `yarn test packages/navigation-menus/src/admin/presentation/MenuEditor/components/NodeFormPanel.test.tsx`. Expected: the three new tests FAIL (the effect test fails with a maximum update depth error).
- [ ] **Step 3: Implement.** `DataForm` builds both callbacks with `useCallback`, deps `[presenter, node.id]`. `setTargetTitle` returns early when the stored entry has the same `type` and `title`. `NodeDataFormProps` documents both callbacks as stable for one node.
- [ ] **Step 4: Run** both test files. Expected: PASS.
- [ ] **Step 5: Commit** — `fix(navigation-menus): stable node form callbacks end the CMS model form render loop`

### Task 2: Editor writes block the editor; one presenter per route; no load counter

**Files:**
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/components/MenuEditorView.tsx`
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/MenuEditorPresenter.ts` (`loadSequence`, `load`, `save`, `publish`, `dispose`, `reset`)
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/QuietReload.ts`, `QuietReloadHost.ts`, `RevisionWrites.ts`, `RevisionWritesHost.ts`
- Test: `MenuEditorPresenter.load.test.ts`, `MenuEditorPresenter.reload.test.ts`, `components/MenuEditorView.test.tsx` (same folder), and the `RevisionWrites` tests that read `loadSequence`

**Interfaces:**
- Produces: `MenuEditorPresenter.disposed: boolean` (read by `QuietReload` through `QuietReloadHost.disposed`); `loadSequence` is removed from the presenter, `QuietReloadHost` and `RevisionWritesHost`.
- Changes Decision 22 of plan 7b: "one transient presenter per visit, loaded again on every change of the route params" becomes "one transient presenter per route (`menuId` + `revision`)".

- [ ] **Step 1: Failing tests.**
  - `MenuEditorView.test.tsx`: "shows a new editor for a new route and ignores the older load": render with `menuId` A, change props to B before A's load resolves, resolve B then A; expect B's title and tree.
  - `MenuEditorView.test.tsx`: "blocks the editor while a save runs": start a save with a pending update; expect `OverlayLoader` text "Saving..." and the language switch not reachable (`pointer-events` blocked: clicking it opens nothing); resolve; overlay gone.
  - `MenuEditorView.test.tsx`: "removes the overlay after a failed save": the update fails; overlay gone, the error shown, the tree still editable.
  - `MenuEditorView.test.tsx`: publish shows "Publishing..." the same way.
  - `MenuEditorPresenter.load.test.ts`: "a load that ends after dispose changes nothing": start `load`, `dispose()`, resolve; `vm.loading` stays as it was, no build status read and no generated-rows read after dispose (mock call counts unchanged).
  - `MenuEditorPresenter.reload.test.ts`: "a quiet reload that ends after dispose adopts nothing".
- [ ] **Step 2: Run** the three test files one at a time. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.**
  - `MenuEditorView` renders `<MenuEditorScope key={`${menuId}:${revision ?? "latest"}`} ... />`; `MenuEditorScope` holds today's `useMemo` child container, `DiContainerProvider` and `MenuEditorContent`.
  - `MenuEditorContent` renders `OverlayLoader` from `@webiny/admin-ui` while `vm.saving` is true: text "Saving..." or "Publishing..." (placeholders). Add `savingLabel: "save" | "publish" | null` to the editor vm if the existing state cannot tell them apart.
  - Presenter: remove `loadSequence` and every check of it in `load`, `save`, `publish`, `QuietReload` and `RevisionWrites` (incl. `sequence + 1 === host.loadSequence` in `deleteRevision`: reopen the drawer when it was open). Add `disposed = false`; `dispose()` sets it; `load` and `QuietReload.run` return right after their await when `disposed`. `QuietReload` keeps its `tree` / `token` / `canReloadQuietly()` checks.
  - Delete the tests that only proved the counter: "drops the result of a load a newer load superseded" (`load.test.ts:577`) and "when a newer load started meanwhile" (`reload.test.ts:388`); the new view test covers the case.
- [ ] **Step 4: Run** the three test files and the `RevisionWrites` tests one at a time. Expected: PASS.
- [ ] **Step 5: Commit** — `refactor(navigation-menus): one editor presenter per route, writes block the editor`

### Task 3: List node form header

**Files:**
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/components/NodeFormPanel.tsx` (`HeaderActions`, card `title`)
- Modify: the node form vm that provides `typeLabel` (`NodeForm/NodeFormPresenter.ts` or its vm type)
- Test: `packages/navigation-menus/src/admin/presentation/MenuEditor/components/NodeFormPanel.test.tsx`

**Interfaces:**
- Produces: node form vm `headerTag: string` — "Updates by itself" for a registration with `expands`, else the type label.

- [ ] **Step 1: Failing tests:** for a `cmsEntryList`-like registration with `expands`: no "Add child" button in the form header, the header Tag reads "Updates by itself", the "Node actions" menu stays; for a plain type: "Add child" and the type label Tag unchanged; the "Query invalid" Tag still shows next to "Updates by itself".
- [ ] **Step 2: Run** `yarn test packages/navigation-menus/src/admin/presentation/MenuEditor/components/NodeFormPanel.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement:** `HeaderActions` leaves out the "Add child" button for `expands` types; the card title uses `vm.headerTag`. "Updates by itself" is the artboard text.
- [ ] **Step 4: Run** the test file. Expected: PASS.
- [ ] **Step 5: Commit** — `fix(navigation-menus): list node header matches the NodeList artboard`

### Task 4: Preview widget width when it wraps

**Files:**
- Modify: `packages/navigation-menus/src/admin/presentation/MenuEditor/components/NodeFormPanel.tsx` (around line 343-379)
- Test: `packages/navigation-menus/src/admin/presentation/MenuEditor/components/NodeFormPanel.test.tsx`

- [ ] **Step 1: Failing test:** for a list node, the `SimpleForm` wraps the whole flex row (form card and widget are both inside one `SimpleForm`); for a plain node the card stays in its own `SimpleForm`.
- [ ] **Step 2: Run** the test file. Expected: FAIL.
- [ ] **Step 3: Implement:** for a list node, render `SimpleForm size="lg"` around the `flex flex-wrap` row and the `Card` without its own `SimpleForm`, so the wrapped widget has the card's width.
- [ ] **Step 4: Run** the test file. Expected: PASS.
- [ ] **Step 5: Commit** — `fix(navigation-menus): the list preview lines up with the node form when it wraps`

### Task 5: Unavailable row wording

**Files:**
- Modify: `packages/navigation-menus/src/admin/presentation/ListQuery/unavailableRowText.ts`
- Test: `packages/navigation-menus/src/admin/presentation/ListQuery/listQueryTexts.test.ts`

- [ ] **Step 1: Failing test:** `unavailableRowText` for field label "region", operator `eq` returns `The condition "region is" is no longer allowed.`; for `not_contains` on "title": `The condition "title does not contain" is no longer allowed.` (placeholder wording; replaces "<label> <operator label> is no longer allowed.").
- [ ] **Step 2: Run** `yarn test packages/navigation-menus/src/admin/presentation/ListQuery/listQueryTexts.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the new text; update other tests asserting the old text (grep `is no longer allowed.` in `packages/navigation-menus*/src`).
- [ ] **Step 4: Run** each changed test file. Expected: PASS.
- [ ] **Step 5: Commit** — `fix(navigation-menus): the unavailable condition text no longer doubles the operator`

### Task 6: Seed covers the unchecked states

**Files:**
- Modify: `packages/navigation-menus/__tests__/deployed/seedMenuListStates.ts`, `packages/navigation-menus/__tests__/deployed/README.md`

**Interfaces:**
- Consumes: the seed's existing `createMenu`, `publishMenu`, `createCopy`, `updateMenu`, `createThrowawayModel`, `createPublishedEntry`, `waitForBuild`.

- [ ] **Step 1:** Extend the seed:
  - the throwaway model gets a `releasedOn` date field; three published entries with `releasedOn` 2026-01-10, 2026-01-15, 2026-01-20;
  - two nested ACO folders for the throwaway model ("Seed parent" / "Seed child"), one entry in the child folder;
  - a menu `<prefix>-list-extra` with a `cmsEntryList` on the throwaway model (no conditions, limit 10, children placement) over at least 6 entries, so "Show all (n)" appears; published; then a de-de copy (`createCopy`); then an `updateMenu` on the original, so it has a second revision.
  - The README lists the new menu, what each state is for, and that a rerun needs a new `--prefix`.
- [ ] **Step 2:** Run against dev with `--prefix seed7cfix` (`WEBINY_API_URL`, `WEBINY_API_KEY` from the user). Expected: the script prints the new menu ids, no errors.
- [ ] **Step 3: Commit** — `test(navigation-menus): seed the copy, revision, date and folder states`

### Task 7: Deploy and finish the browser check

- [ ] **Step 1:** `yarn build -p @webiny/navigation-menus`, `-p @webiny/navigation-menus-cms`, `-p @webiny/navigation-menus-wb`, then deploy Admin to dev (API unchanged).
- [ ] **Step 2:** One agent-browser session, no parallel sessions, 1440 × 1040, login profile `webiny-dev-admin`. Check and screenshot to the scratchpad, look at each one:
  - the CMS model node form opens, picks a model, the inherited title shows;
  - save and publish show the overlay; a language switch and a revision "Open" show the right menu;
  - the selection stays put for 60 s with the editor open after a build ended;
  - list node header (no "Add child", "Updates by itself"), the wrapped preview lines up with the form;
  - the unavailable row text on `seed7c-invalid`;
  - on `seed7cfix-list-extra`: "Show all (n)" in the preview and in the tree, the de-de copy's list node with the copy note, the older revision's list form read-only, "Released on" "on or before" 2026-01-15 includes the 2026-01-15 entry (review M8), the folder options show "Seed parent / Seed child".
- [ ] **Step 3:** Mark plan 7c Task 14 complete in the plan and the SDD ledger; list any new findings in the ledger. Commit — `docs: navigation menus plan 7c browser check done`
