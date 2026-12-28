# Navigation menus plan 12: leftovers after round 3

> For agentic workers: use superpowers:subagent-driven-development. One implementer per task, a task review after each.

**Goal:** (1) the latest draft's "Roll back to this revision" works while an older revision is open (question 138, answer 132); (2) a rejected save also focuses the list forms' fields in error.

**Spec:** `docs/.bruno/specs/2026-12-14-navigation-menus-designer-answers-round3.md` (answers 132, 137) and its status section (question 138).

Paths: `nm/` = `packages/navigation-menus/src/admin/presentation/`.

## Global Constraints

- Admin only. Never edit `packages/admin-ui`, `packages/app-admin`, `packages/api-headless-cms`, `packages/api-website-builder`. admin-ui components and existing Tailwind token utilities only; no custom CSS.
- Read `ai-context/code-style` first. No inline types, one import per line, one class/component per file, no multi-line ternaries, no nested call arguments, no stateless private methods, no free-standing helpers.
- No code comments that cite plans, decisions, answers, questions or rulings; comment only a non-obvious reason.
- User text says "CMS", never "Headless CMS".
- Tests one file at a time by path (`yarn test:ddb <path>`); pass only on exit 0 and no "Unhandled Errors".
- Never push, never switch branches. Commit all work; never commit `.superpowers/`.

## Decisions

1. **Same call.** Rollback and publish both call `publishMenu.execute(revisionId, token)`; the API publishes the stored revision in place, and only a non-latest id is a rollback (sync-mode switch, rollback event). The viewing editor holds the latest token.
2. **Row reason.** `nm/MenuEditor/Revisions/RevisionsPresenter.ts:~124-128`: drop the `isLatest` branch; every row uses `rollbackDisabledReason(editor)` (permission, building, duplicating, saving). When not viewing, the latest row is the current row and has no rollback item, so the editor reason was never shown there. Update the test "takes the editor's reason on the latest revision" (`RevisionsPresenter.test.ts:~220-224`). The header Publish keeps "Open the latest revision to publish." (`vm.publishDisabledReason`).
3. **Routing.** `nm/MenuEditor/RevisionWrites.ts:~29`: `publishRevision` routes to `host.publish()` only when the id is the latest and the editor is not viewing a revision. While viewing, the latest goes through the dialog and `confirmRevisionWrite` (no save step needed: a viewed revision is read-only).
4. **Texts for the latest while viewing.** New `RevisionWriteConfirmText.publish(version)`: title "Publish revision <n>?", body "The live menu is replaced with revision <n>.", confirm "Publish". No Draft-switch sentence (the API does not switch on a plain publish).
   - The dialog state (`nm/MenuEditor/abstractions.ts:~106-115`) gets `action: "publish"` next to the mode-switch actions, but `"publish"` stays out of `ModeSwitchAction` (`modeSwitchText.ts:3`, feeds `syncModeDraftMessage`).
   - `confirmRevisionWrite` (`RevisionWrites.ts:~100-107`) picks the toast from the action: "Menu published." for `publish`, "Rolled back to revision <n>." otherwise. "Menu published." moves from `MenuEditorPresenter.ts:160` to one exported constant (a static on `RevisionWriteConfirmText`), imported by both.
5. **After.** No navigation; the viewed revision stays open read-only, revisions reload (existing rollback behaviour).
6. **Write errors while viewing.** `firstNodeWithIssues` already walks only the viewed tree, but ids are shared between revisions, so a rejected publish of another revision would write its node, general and menu issues onto the viewed read-only revision and move the selection. While viewing, when the failed revision id is not the viewed revision id, `showWriteError` shows only the toast: no issue mapping, no selection, no focus bump (pass the failed revision id in, or branch in `RevisionWrites.writeRevision`). Applies to rollback too.
7. **List form focus.** `NodeFormPresenter` `issueKeys` (`~:174-179`) first maps each data key to its first path segment (`where.AND.0.title_eq` → `where`, `sort.0` → `sort`), then drops `title` and removes duplicates; the title key is pushed only from `issues.title`.
   - `navigation-menus-cms` `CmsEntryListForm.tsx`: one `<div data-node-field>` each around the conditions block (raw or rows) → `where`, the "Sort by" Select → `sort`, `ListLimitField` → `limit`. Not "Order", not the "Entries matching" row.
   - `navigation-menus-wb` `WbPageListForm.tsx`: `where` on the existing `flex flex-col gap-sm` conditions div and one new div around `RawWhereEditor` (one wrapper per mode); `sort` around the SegmentedControl (not focusable; the panel falls through to the next wrapper); `limit`. Folder stays unwrapped: a folder error arrives under `where` and focuses the first condition control (accepted).
   - One wrapper per field; never one div around two siblings.

## Task 1: latest draft rollback while viewing (Decisions 1–6)

Files: `RevisionsPresenter.ts`, `RevisionWrites.ts` (`publishRevision`, `confirmRevisionWrite`, `writeRevision`), `RevisionWriteConfirmText.ts`, `nm/MenuEditor/abstractions.ts`, `MenuEditorPresenter.ts` (shared published text, Decision 6), tests (create `RevisionWriteConfirmText.test.ts`).

Tests:
- RevisionsPresenter: while viewing, the latest row's `publishDisabledReason` is null; with a build running it is the building reason; not viewing keeps the editor reason.
- MenuEditorPresenter.revisions: while viewing an older revision, `publishRevision(latestId, n)` opens the dialog with the publish texts, does not call the header publish, confirms with `publishMenu(latestId, token)`, toasts "Menu published."; on a copy in a publish sync mode, no Draft sentence.
- A rejected publish of the latest while viewing, with issues on node ids shared with the viewed tree: toast only; no node issues on the viewed tree, no selection change, no focus bump.
- While viewing, `vm.publishDisabledReason` is "Open the latest revision to publish.".
- RevisionWriteConfirmText.publish texts.
- RevisionsDrawer: the latest row's "Roll back to this revision" is enabled while viewing.

Commit: `feat(navigation-menus): publish the latest draft from an older revision`.

## Task 2: list form focus (Decision 7)

Files: `nm/MenuEditor/NodeForm/NodeFormPresenter.ts` (or where `issueKeys` lives), `packages/navigation-menus-cms/src/admin/nodeTypes/CmsEntryListForm.tsx`, `packages/navigation-menus-wb/src/admin/nodeTypes/WbPageListForm.tsx`, tests.

Tests:
- NodeFormPresenter: `data.where.AND.0.title_eq`, `data.sort.0`, `data.limit` give `["where", "sort", "limit"]` (plus the title key when the title has an issue); duplicates collapse.
- CmsEntryListForm and WbPageListForm: wrappers `where`, `sort`, `limit` exist in rows and raw modes; none before the description loads.
- NodeFormPanel: a nested `where` issue focuses the first control in the `where` wrapper.

Builds: `@webiny/navigation-menus`, `-cms`, `-wb`.

Commit: `feat(navigation-menus): focus list form fields in error`.

## Task 3: close-out

Static chain, deploy admin to dev, browser check (viewing revision 1 of a throwaway menu with a draft revision 2: rollback item enabled, dialog texts, toast; a CMS entry list node with an invalid condition focuses the conditions), status doc (question 138 settled), roadmap, memory.

## Review Focus

- The header Publish while viewing stays disabled with its reason.
- A copy: publishing the latest from an older revision never claims or performs a Draft switch.
- Focus never lands in Folder for a `where` issue on WB.
- Raw mode conditions still get the `where` wrapper.

Review (2026-12-14, architect): Needs fixes; applied (dialog action + toast by action, shared constant, Decision 2 simplified, Decision 6 premise corrected, issueKeys order, WB wrappers per mode, tests).
