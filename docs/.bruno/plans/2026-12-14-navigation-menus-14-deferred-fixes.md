# Navigation menus plan 14: deferred fixes

> For agentic workers: use superpowers:subagent-driven-development. One implementer per task, a task review after each.

**Goal:** fix what is still worth fixing from the deferred lists: the Raw filter applies while typing, the URL preview follows the trailing-slash setting, and the API tests that never ran on OpenSearch and SQL run there (plus two missing tests).

**Source:** triage of the roadmap's deferred sections against the code (2026-12-14). Everything else is already fixed or a ruling that holds; three items go to the designer (questions 142–144 in the roadmap).

## Global Constraints

- Never edit `packages/admin-ui`, `packages/app-admin`, `packages/api-headless-cms`, `packages/api-website-builder`. admin-ui components and existing Tailwind token utilities only.
- Read `ai-context/code-style` first. No inline types, one import per line, one class/component per file, no multi-line ternaries, no nested call arguments, no stateless private methods, no free-standing helpers.
- No code comments that cite plans, decisions, answers or rulings; no comments that restate code. Test names never cite them.
- Tests one file at a time by path, after `format:fix`; pass only on exit 0 and no "Unhandled Errors". DDB: `yarn test:ddb`; OpenSearch: `yarn test:os`; SQL: `yarn test:sql`.
- Never push, never switch branches. Commit all work; never commit `.superpowers/`.

## Task 1: Raw filter applies while typing

Cause: `ListQueryState.setRawText` (`packages/navigation-menus/src/admin/presentation/ListQuery/ListQueryState.ts:~310-321`) only validates after the pause; the forms write the query on blur only (`navigation-menus-cms/src/admin/nodeTypes/CmsEntryListForm.tsx:~165-169`, `navigation-menus-wb/src/admin/nodeTypes/WbPageListForm.tsx:~133-137`), so Save stays disabled while the textarea has focus.

Change: `ListQueryStateOptions` (`:~23-28`) gets `onRawCommit?: () => void`. In `validateRaw`, when the text parses, apply and remember it the way `commitRaw` does, then call `onRawCommit`. `CmsEntryListFormPresenter` (`:~77`) and `WbPageListFormPresenter` (`:~49`) pass `onRawCommit` that writes the query. Commit on blur stays. Invalid text is never applied.

Tests: `ListQueryState.test.ts`: valid text is applied after the pause and `onRawCommit` runs once; invalid text is not applied (existing). Both presenter tests: after typing and the pause, the form `onChange` receives the new `where`.

Commit: `fix(navigation-menus): raw filter applies while typing`.

## Task 2: URL preview follows the trailing-slash setting

Cause: `PreviewUrl.from` (`packages/navigation-menus/src/admin/presentation/UrlTemplateInput/PreviewUrl.ts:~8-15`) joins base and path only; the API's `buildMenuUrl` (`packages/navigation-menus/src/api/domain/urls.ts:~15-49`) also applies add/remove, leaves file segments alone and keeps a `?`/`#` suffix.

Change:
- One rule for both sides: if the slash logic in `urls.ts` has no API-only dependencies, move it to `packages/navigation-menus/src/shared/` (as `settingsKeys.ts` was) as a value object or class, and use it from `buildMenuUrl` and `PreviewUrl`. Otherwise copy the rule into `PreviewUrl` with a note naming `urls.ts`.
- `PreviewUrl.from(baseUrl, path, trailingSlash)`. `trailingSlash` travels next to `baseUrl` through `config/SettingInputProps.ts` (optional field), `UrlTemplateInput/abstractions.ts`, `UrlTemplateInputPresenter.ts`, `Settings/SettingRowInput.ts`, `SettingRowVm.ts`, `SettingRow.ts`, `SettingsSectionsInput.ts`, `SettingsSections.ts`; values from `MenuSettingsPresenter` (a `trailingSlashFor(node)` like `baseUrlFor`), `NodeFormPresenter`, `NavigationSettingsPresenter`.

Tests: `PreviewUrl` unit test (add, remove, leave, file segment, `?q` / `#x` suffix, absolute value); one `UrlTemplateInputPresenter` case; if the rule moved to `shared/`, the existing `urls` API tests still pass (run them).

Commit: `fix(navigation-menus): url preview follows the trailing slash setting`.

## Task 3: OpenSearch and SQL runs, two missing tests

Run each on `yarn test:os <path>` and then `yarn test:sql <path>`, one at a time:
- `packages/navigation-menus-wb/__tests__/navigationPagesGraphql.test.ts`
- `packages/navigation-menus/__tests__/build/menuBuilder.test.ts`
- `packages/navigation-menus/__tests__/graphql/preview.test.ts`
- `packages/navigation-menus/__tests__/graphql/build.test.ts`
- `packages/navigation-menus/__tests__/useCases/buildStatus.test.ts`
- `packages/navigation-menus-cms/__tests__/build/cmsNodes.test.ts`

Add: a limit-area case at build level in `cmsNodes.test.ts` (next to the conditions-area case); a folder-access test in `navigationPagesGraphql.test.ts` (a page in a folder the caller cannot read is returned by neither `searchPages`, the published-title path included, nor `getPagesByEntryIds`).

A failure on OpenSearch or SQL is a real difference: fix it in the navigation-menus packages (never in the never-edit packages, never by weakening the test); if the fix needs a never-edit package, stop and report.

Commit: `test(navigation-menus): opensearch and sql runs, folder access and limit area`.

## Task 4: close-out

My own sweep of touched files, static chain, deploy api and admin to dev, browser check (raw filter enables Save while typing; preview with trailing slash add/remove), roadmap (questions 142–144), memory.

## Review Focus

- Half-typed but valid raw text (`{}`) reaches the preview but is only saved by Save.
- The preview never shows a URL the build would not produce.
- No test is weakened to pass on OpenSearch or SQL.
