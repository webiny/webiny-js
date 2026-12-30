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

Update the `validateRaw` doc line (it no longer "never applies").

Tests: `ListQueryState.test.ts`: valid text is applied after the pause and `onRawCommit` runs once; invalid text is not applied (existing); type, pause, type more, pause: the second text wins and the form echo never resets `rawText` mid-typing; empty text clears the filter on the pause. Both presenter tests: after typing and the pause, the form `onChange` receives the new `where`.

Commit: `fix(navigation-menus): raw filter applies while typing`.

## Task 2: URL preview follows the trailing-slash setting

Cause: `PreviewUrl.from` (`packages/navigation-menus/src/admin/presentation/UrlTemplateInput/PreviewUrl.ts:~8-15`) joins base and path only; the API's `buildMenuUrl` (`packages/navigation-menus/src/api/domain/urls.ts:~15-49`) also applies add/remove, leaves file segments alone and keeps a `?`/`#` suffix.

Change:
- One rule for both sides: move the URL rule from `urls.ts` (it imports only the `TrailingSlashMode` type) and `TrailingSlashMode` itself to `packages/navigation-menus/src/shared/` (admin already imports `~/shared/*`). `api/domain/settings.ts`, `nodeUrl.ts` and `__tests__/domain/urls.test.ts` import from there; `buildMenuUrl` and `isAbsoluteMenuValue` stay as thin API wrappers. `PreviewUrl` uses the shared rule.
- `PreviewUrl.from` must match the build with no base URL too: drop its early return on an empty base URL (`PreviewUrl.ts:~9`); the API builds `/path` and applies the slash rule.
- The admin reads no `trailingSlash` today. New `EffectiveTrailingSlash` value object: the most specific valid `leave | add | remove` along the same cascade the API uses (`settings.value("trailingSlash")`, `nodeUrl.ts:~27`); it cannot reuse `EffectiveBaseUrl` (that skips empty strings, this is an enum).
- `PreviewUrl.from(baseUrl, path, trailingSlash)`. `trailingSlash` travels next to `baseUrl` through `config/SettingInputProps.ts` (optional field), `settingsFields/UrlTemplateSettingInput.tsx` (~33-55), `UrlTemplateInput/abstractions.ts`, `UrlTemplateInputPresenter.ts`, `Settings/SettingRowInput.ts`, `SettingRowVm.ts`, `SettingRow.ts`, `Settings/components/InheritedSettingField.tsx` (~95), `SettingsSectionsInput.ts`, `SettingsSections.ts`; values from `MenuSettingsPresenter` (`trailingSlashFor(node)` beside `baseUrlFor`, both call sites ~374 and ~571; declare it in `MenuSettings/abstractions.ts` ~117), `NodeFormPresenter` (~593), `NavigationSettingsPresenter` (~596-613).

Tests: `PreviewUrl` unit test (add, remove, leave, file segment, `?q` / `#x` suffix, absolute value, no base URL with `add`); `EffectiveTrailingSlash` test (cascade, invalid values skipped); one `UrlTemplateInputPresenter` case; the existing `urls` and `nodeUrl` API tests still pass (run them).

Commit: `fix(navigation-menus): url preview follows the trailing slash setting`.

## Task 3: OpenSearch and SQL runs, two missing tests

Run each on `yarn test:os <path>` and then `yarn test:sql <path>`, one at a time:
- `packages/navigation-menus-wb/__tests__/navigationPagesGraphql.test.ts`
- `packages/navigation-menus/__tests__/build/menuBuilder.test.ts`
- `packages/navigation-menus/__tests__/graphql/preview.test.ts`
- `packages/navigation-menus/__tests__/graphql/build.test.ts`
- `packages/navigation-menus/__tests__/useCases/buildStatus.test.ts`
- `packages/navigation-menus-cms/__tests__/build/cmsNodes.test.ts`

Not added (ruling): a build-level limit-area case (a limit over the max cannot be saved through `publishMenu`; the node-type test covers the area) and a folder-access test (the WB test harness has no ACO or folder-level permissions; record-level access is covered by the `own` test). CI configs (`ci.config.json`) stay as they are.

A failure on OpenSearch or SQL is a real difference: fix it in the navigation-menus packages (never in the never-edit packages, never by weakening the test); if the fix needs a never-edit package, stop and report.

Commit (only if a fix was needed): `fix(navigation-menus): <storage difference>`. If every run passes, record the results in the roadmap; no code commit.

## Task 4: close-out

My own sweep of touched files, static chain, deploy api and admin to dev, browser check (raw filter enables Save while typing; preview with trailing slash add/remove), roadmap (questions 142–144), memory.

## Review Focus

- Half-typed but valid raw text (`{}`) reaches the preview but is only saved by Save.
- The preview never shows a URL the build would not produce.
- No test is weakened to pass on OpenSearch or SQL.
- Empty raw text clears the filter on the pause.

Review (2026-12-14, architect): Needs fixes; applied (shared URL rule and type, PreviewUrl without base URL, EffectiveTrailingSlash, full file list, extra raw tests; folder-access and build-level limit tests dropped as infeasible).
