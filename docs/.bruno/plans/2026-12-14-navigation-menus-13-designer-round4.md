# Navigation menus plan 13: designer answers round 4

> For agentic workers: use superpowers:subagent-driven-development. One implementer per task, a task review after each.

**Goal:** build answers 139, 140 and 141.

**Spec:** `docs/.bruno/specs/2026-12-14-navigation-menus-designer-answers-round4.md`.

Paths: `nm/` = `packages/navigation-menus/src/admin/presentation/MenuEditor/`.

## Global Constraints

- Admin only. Never edit `packages/admin-ui`, `packages/app-admin`, `packages/api-headless-cms`, `packages/api-website-builder`. admin-ui components and existing Tailwind token utilities only; no custom CSS.
- Read `ai-context/code-style` first. No inline types, one import per line, one class/component per file, no multi-line ternaries, no nested call arguments, no stateless private methods, no free-standing helpers.
- No code comments that cite plans, decisions, answers, questions or rulings; no comments that restate code. Test names never cite them either.
- Texts verbatim from the spec.
- Tests one file at a time by path (`yarn test:ddb <path>`), after `format:fix`; pass only on exit 0 and no "Unhandled Errors".
- Never push, never switch branches. Commit all work; never commit `.superpowers/`.

## Decisions

1. **Row action (139).** `nm/Revisions/RevisionsPresenter.ts` `row()` (~102-129): `publishVisible` becomes `publishAction: "publish" | "rollback" | null` (named type):
   - `"publish"`: latest, not published, not current (only while an older revision is viewed).
   - `"rollback"`: not latest, not published, not current, `status !== "draft"` (was live before).
   - `null` otherwise. An older draft that was never live and is not the latest gets no item (ruling: answer 139 keeps rollback only for revisions that were live before).
   - `RevisionsDrawer.tsx` label: "Publish this revision" or "Roll back to this revision". `RevisionWrites.publishRevision` takes the action from the row (returns on `null`).
2. **Toasts (139).** Drawer publish: "Revision <n> published." (`RevisionWriteConfirmText.published(version)`). Rollback: "Rolled back to revision <n>." (unchanged). Header Publish keeps "Menu published.". Dialog texts unchanged ("Publish revision <n>?" / "The live menu is replaced with revision <n>." / Publish; "Roll back to revision <n>?").
3. **Another-revision check (bug).** `RevisionWrites.writesAnotherRevision` (~189-192) compares the written id with `viewing?.id ?? host.token?.latestRevisionId`, so a rejected rollback from the latest editor no longer maps the older revision's issues onto the latest tree. Only `publish` and `rollback` count; `unpublish` (which also goes through `writeRevision`, ~175, with `token.publishedRevisionId`) keeps today's handling.
4. **Error pointer (140).** A `ValidationError` from writing another revision shows `EditorNotifier.errorWithAction`:
   - text `"<server message> Revision <n> has errors, so it can't be <published|rolled back to>. Open it to see them."`; with an empty server message only the pointer sentence; verb "published" for the publish action, "rolled back to" for rollback.
   - action label `"Open revision <n>"`.
   - Only for the `publish` and `rollback` actions; unpublish and other errors keep today's handling (stale dialog, plain error toast).
5. **Open with errors (140).** New `PendingRevisionIssues` (abstraction + implementation): `put(revisionId, issues)`, `take(revisionId)` (returns the issues when the id matches; always clears the entry), `clear()`. It must outlive the per-route editor scope: the editor feature is registered on a child container per `menuId:revision` scope (`components/MenuEditorView.tsx:193-208`), so register the store as its own singleton feature at app level in `packages/navigation-menus/src/admin/NavigationMenusAdmin.tsx` (next to the use-case features), never in the editor `feature.ts`, and inject it into `MenuEditorPresenter`. A successful write clears it.
   - The action calls `put` and then a revision opener the view provides: `IMenuEditorPresenter.setRevisionOpener(open: RevisionOpener)` set next to `setNotifier` in `MenuEditorView.tsx`; `open(null)` for the latest revision (normal editable editor), else the revision route.
   - `load()` calls `take(details.menu.id)` after a successful load and applies the issues the way a rejected save does (node, general, menu issues; first flagged node selected; focus request bumped; settings-only issues open Menu settings), with no toast. Extract that mapping from `showWriteError` into one method both use.
   - Focus after the reload: `NodeFormPanel` mounts only after the load (`OverlayLoader` while loading) and seeds its handled-request ref with the current request, so a bump during load would be swallowed. The presenter exposes a flag set only when `load()` applied stored issues; `NodeFormPanel` then seeds the ref with `focusErrorRequest - 1` so the effect runs once. Normal mounts and remounts still never move focus.
   - An older revision opens read-only: errors show, the first flagged node is selected, focus does not move (read-only rule stays). Ruling: the spec asks for focus, but a read-only revision cannot take it; focus works when the failing revision is the latest (opened editable). Cost if wrong: a read-only focus rule later.
   - The issues are a snapshot; a later save can make them stale until the next publish (accepted).
6. **Tags (141).** Each row gets a status tag computed in the presenter: "Live" `success-light` when published; "Unpublished" `neutral-light` (`STATUS_LIGHT`) when `status !== "draft"`; "Draft" `neutral-muted` otherwise. "Current" is an extra tag in `neutral-base-outline` (new named constant in `statusTag.ts`) on the revision open in the editor; today it uses `STATUS_STRONG` (`neutral-muted`). Do not reuse `STATUS_TAGS.unpublished` (`neutral-muted`). Drawer only; list and copy tags unchanged. `isDraft` goes. Task 1 confirms the API stores `"unpublished"` on a replaced live revision on DDB, DDB-ES and SQL (storage code or an API test); if one does not, report it.

## Task 1: row actions, toasts, tags (Decisions 1, 2, 3, 6)

Files: `nm/Revisions/RevisionsPresenter.ts`, `nm/Revisions/abstractions.ts`, `nm/components/RevisionsDrawer.tsx` (label from `publishAction`), `nm/RevisionWrites.ts` (`publishRevision`, `confirmRevisionWrite`: `published(version)` only on the drawer path, `writesAnotherRevision`), `nm/RevisionWriteConfirmText.ts`, `packages/navigation-menus/src/admin/presentation/statusTag.ts`, tests (rewrite the `publishVisible` / `isDraft` assertions in `RevisionsPresenter.test.ts`).

Tests:
- RevisionsPresenter: `publishAction` for the latest while viewing (publish), an older unpublished revision (rollback), an older never-live draft (null), the current and the live revision (null); tags Live / Unpublished / Draft and Current.
- MenuEditorPresenter.revisions: drawer publish toasts "Revision <n> published."; header publish still "Menu published."; rollback toast unchanged; a rejected rollback from the latest editor does not map issues onto the tree; a rejected unpublish keeps today's handling.
- RevisionsDrawer: "Publish this revision" and "Roll back to this revision" labels; no item on an older never-live draft; Unpublished and outline Current tags.

Commit: `feat(navigation-menus): revision actions and tags by status`.

## Task 2: error pointer and open with errors (Decisions 4, 5)

Files: `nm/RevisionWrites.ts` (+ constructor/DI wiring), `nm/RevisionWritesHost.ts`, `nm/EditorHost.ts`, `RevisionWriteAction` / dialog state types, new `PendingRevisionIssues` (abstraction, implementation, app-level feature in `NavigationMenusAdmin.tsx`), `nm/MenuEditorPresenter.ts` (`setRevisionOpener` beside `setNotifier`, `load`, extracted issue mapping, the applied-issues flag), `nm/abstractions.ts`, `nm/components/MenuEditorView.tsx`, `nm/components/NodeFormPanel.tsx`, tests incl. `MenuEditorView.test.tsx` and `NodeFormPanel.test.tsx`.

Tests:
- Pointer text with a server message and without; verb for publish and rollback; action label.
- The action stores the issues and calls the opener with `null` for the latest and the revision id for an older one.
- `load()` of the stored revision applies the issues (selection, focus bump), shows no toast and clears the store; a different revision id applies nothing.
- The store resolves to one instance from two sibling child containers.
- NodeFormPanel mounted with the applied-issues flag set focuses the first errored field; mounted without it does not move focus.
- Latest revision opened with issues: focus moves; older revision: issues shown, no focus.
- `take` with another id applies nothing and clears; a successful write clears the store.
- A rejected unpublish shows no pointer.

Commit: `feat(navigation-menus): open a revision with its errors`.

## Task 3: close-out

Sweep all touched test files myself (one at a time, exit codes), static chain, deploy admin to dev, browser check (drawer tags and labels, toasts, error pointer if reproducible), status doc, roadmap, memory.

## Review Focus

- The header Publish toast stays "Menu published.".
- An older never-live draft has no publish or rollback item.
- A stale store entry never applies to another revision.
- The pointer never doubles the sentence when the server message is empty.

Review (2026-12-14, architect): Needs fixes; applied (app-level store, focus seed flag, unpublish excluded, read-only focus ruling, tag constants, file lists, stale entry clearing).
