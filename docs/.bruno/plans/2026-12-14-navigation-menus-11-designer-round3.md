# Navigation menus plan 11: designer answers round 3

> For agentic workers: use superpowers:subagent-driven-development. One implementer per task, a task review after each.

**Goal:** build the CHANGE items of the designer's round 3 answers (128, 132, 133, 135, 136, 137).

**Spec:** `docs/.bruno/specs/2026-12-14-navigation-menus-designer-answers-round3.md`.

Paths: `nm/` = `packages/navigation-menus/src/admin/presentation/`.

## Global Constraints

- Admin only. Never edit `packages/admin-ui`, `packages/app-admin`, `packages/api-headless-cms`, `packages/api-website-builder`. admin-ui components and existing Tailwind token utilities only; no custom CSS, no arbitrary values.
- Read `ai-context/code-style` first. No inline types, one import per line, one class/component per file, no multi-line ternaries, no nested call arguments, no stateless private methods, no use-case wrapper helpers.
- User text says "CMS", never "Headless CMS". Texts verbatim from the spec.
- Tests one file at a time by path (`yarn test:ddb <path>`), never in parallel; a run passes only on exit 0 with no "Unhandled Errors".
- Never push, never switch branches. Commit all work.

## Status of the answers

- 129, 130, 131, 134: NONE (code matches; 131 at `nm/MenuEditor/components/NodeTreeRow.tsx:43-49`).
- 128, 132, 133, 135, 136, 137: tasks below.

## Decisions

1. **128.** "Its language copies stay published." follows "The menu is removed from the website." in the unpublish body only for an original (`host.record.source === null`, as `switchesToDraft` does in `nm/MenuEditor/RevisionWrites.ts:163-166`) with at least one copy. `this.copies` also holds the open copy itself, so the original guard is required. `RevisionWritesHost` gets `hasCopies` (or `copies`); `RevisionWriteConfirmText` gets a boolean input.
2. **132.** Only the row open in the editor changes: no "Roll back to this revision" when `row.isCurrent` (`publishVisible = !isPublished && !isCurrent` in `nm/MenuEditor/Revisions/RevisionsPresenter.ts:125`; `isCurrent` at :107). The other rows already match.
3. **133.** Delete toast "<title> deleted.", for a copy "<title> (<language>) deleted.". `dialog.languageLabel` already holds the language name (or the code when the language list has no entry); use it as is.
   - New value object `nm/Lifecycle/DeleteMenu/DeletedMenu.ts`: `DeletedMenu { menuId; title; languageName: string | null }` with `text()` (class, no free helper). `DeleteMenuInput.onDeleted(menu: DeletedMenu)`; `confirmDelete` builds it from the confirm state.
   - List: `requestDelete(menuId, onDeleted?: (menu: DeletedMenu) => void)`, same shape as `openDetach` (`nm/MenuList/MenuListPresenter.ts:133`); `MenuRowActions.tsx` (already has `useToast` at :36) shows the toast. The presenter's own `onDeleted` work (hide row, refresh) stays.
   - Editor: `notifier.success(menu.text())` in `MenuEditorPresenter.onDeleted`; for the open menu the toast fires, then the existing `goToRoute(Routes.List)`. The sonner Toaster is mounted at app level, so the toast survives navigation. A copy deleted from the editor's dialog toasts in the editor.
4. **135.** `DeleteMenuBlockedDialog` copy lines drop their description. Delete `statusLine` and the now-unused status and sync-mode work in `BlockedCopy` (`BlockedCopy.ts:43-58,90-99`: `STATUS_TAGS`, `SYNC_MODE_OPTIONS`, `menuStatusState` imports and params), its abstraction field, and the doc comment at `DeleteMenuBlockedDialog.tsx:20`. `DeleteMenuDialogs` is shared with the list (`MenuListView.tsx:88`), so the list's blocked dialog loses the status line too (same answer applies).
5. **136.** With unsaved edits, each cause's own reload phrase ("Reload to get them", "Reload to get their changes", "Reload to get its current state") and the edits sentence (with its count and singular variants) are replaced by one ending: "Reload to see the current version. Your unsaved edits are listed below so you can redo them." `editCount` becomes a boolean `hasEdits`. Cause sentences, titles and the no-edits ending stay.
6. **137.** Texts and error display already match. New: on a save or publish rejected with node issues, after the first flagged node is selected, focus moves to the first field in error, in DOM order.
   - Wrappers `<div data-node-field="<key>">`: Title column (`title`) in `NodeFormPanel`; `ModelSelect.tsx` wraps itself once (`modelId`, covers CmsModelForm, CmsEntryForm and the lead form); CmsEntryForm `entryId`; WbPageForm `entryId`; ExternalNodeForm `url`. Plain divs are safe in these layouts.
   - One ref on a div around the whole node form (`NodeFormFields`, covering the lead form column and the data form). The effect takes the first `[data-node-field]` whose key has an issue (`title` from title issues, others from `vm.issues.data`) and focuses its first `PICKER_SELECTOR` (`NodeFormPanel.tsx:37`) element.
   - No fallback: when no wrapper matches (override or other issues, list form fields, third-party node types), focus does not move. List form fields (conditions, sort, limit, folder) are out of scope.
   - The presenter VM carries `focusErrorRequest: number`, bumped in `showWriteError` when node issues are shown (same `runInAction` as `select`). The effect is keyed on the request only; a ref holds the last handled request, initialised to the current value at mount, so ordinary selection and remounts never move focus. Skip in read-only mode.
   - Menu settings errors keep the toast with "Open settings"; no focus there.

## Task 1: texts (128, 132, 135, 136)

Files: `nm/MenuEditor/RevisionWriteConfirmText.ts`, `nm/MenuEditor/RevisionWrites.ts`, `nm/MenuEditor/RevisionWritesHost.ts`, `nm/MenuEditor/MenuEditorPresenter.ts`, `nm/MenuEditor/Revisions/RevisionsPresenter.ts`, `nm/Lifecycle/components/DeleteMenuBlockedDialog.tsx`, `nm/Lifecycle/DeleteMenu/BlockedCopy.ts`, `nm/Lifecycle/DeleteMenu/abstractions.ts`, `nm/MenuEditor/staleSaveText.ts`, and their tests.

Tests (exact texts from the spec):
- Unpublish confirm of an original with copies has "Its language copies stay published."; without copies and for a copy it does not.
- The current (editing) non-live row has no rollback item; another non-live row has it; the live row unchanged.
- Update `BlockedCopy.test.ts` and `DeleteMenuPresenter.test.ts` for the removed `statusLine`.
- The blocked dialog copy line shows the language name, Detach and Delete, and no status text.
- Each stale cause with edits ends "Reload to see the current version. Your unsaved edits are listed below so you can redo them."; with no edits the ending stays "Reload to see the current version, then try again.".

Commit: `feat(navigation-menus): designer round 3 texts`.

## Task 2: delete toasts (133)

Files: `nm/Lifecycle/DeleteMenu/DeletedMenu.ts` (new) + test, `nm/Lifecycle/DeleteMenu/abstractions.ts`, `DeleteMenuPresenter.ts`, `nm/MenuList/abstractions.ts`, `MenuListPresenter.ts`, `MenuList/components/MenuRowActions.tsx`, `MenuEditorPresenter.ts` `onDeleted`, and their tests.

Tests: `DeletedMenu.text()` gives "Main deleted." and "Main (German) deleted."; DeleteMenuPresenter calls `onDeleted` with title and language name; list shows the toast; editor notifier gets the text before navigation for the open menu and for a copy.

Commit: `feat(navigation-menus): delete toasts`.

## Task 3: focus the first field in error (137)

Files: `nm/MenuEditor/components/NodeFormPanel.tsx`, the presenter VM (`focusErrorRequest`), `packages/navigation-menus/src/admin/nodeTypes/ExternalNodeForm.tsx`, `packages/navigation-menus-cms/src/admin/nodeTypes/CmsModelForm.tsx`, `CmsEntryForm.tsx`, `CmsEntryListLeadForm.tsx` (or `ModelSelect.tsx`), `packages/navigation-menus-wb/src/admin/nodeTypes/WbPageForm.tsx`, and tests.

Tests (`NodeFormPanel.test.tsx` and the presenter test, jsdom `document.activeElement`):
- presenter bumps `focusErrorRequest` on a rejected save with node issues, not on settings-only issues;
- an External node with URL and Title errors focuses the URL input (DOM order);
- a lead-form `modelId` error focuses the model select;
- selecting another node without a bump leaves focus unchanged; a remount does not re-focus;
- a form with no `data-node-field` and a data issue does not crash and does not move focus;
- read-only mode does not move focus.

Builds: `yarn build -p @webiny/navigation-menus`, `-p @webiny/navigation-menus-cms`, `-p @webiny/navigation-menus-wb`.

Commit: `feat(navigation-menus): focus the first field in error on save`.

## Task 4: close-out

Sweep the touched test files (one at a time, exit codes), static chain, deploy admin to dev, browser check (agent-browser profile webiny-dev-admin), roadmap and status doc lines, memory.

## Review Focus

- A copy opened in the editor must never get the 128 sentence.
- The toast must still show after the editor navigates to the list.
- The focus effect must not steal focus on ordinary node selection (only after a bump).
- A node form of another (third-party) node type without `data-node-field` must not crash (fallback).
- `languageLabel` format: no "German (de-DE)" in the delete toast.

Review (2026-12-14, architect opus): Needs fixes; all 14 findings applied (paths, languageLabel is the name, list wiring via requestDelete, DeletedMenu value object, BlockedCopy dead code, 136 endings, 128 guard, DOM order with title wrapper, whole-form container, no fallback, request-only effect, tests).
