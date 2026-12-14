# Navigation menus plan 16: Webiny admin skill conventions

> For agentic workers: use superpowers:subagent-driven-development. One implementer per task, a task review after each. Starts only after plan 15 is committed (several plan 15 files are targets here).

**Goal:** bring the admin code of `packages/navigation-menus`, `navigation-menus-cms` and `navigation-menus-wb` in line with the Webiny MCP skill `webiny-admin-architect` (copy: `.superpowers/webiny-skills/webiny-admin-architect.md`, "React Component Rules" and "Key Rules"). No behaviour change.

**Source:** survey of the three packages and of core admin packages (2026-12-14).

## Global Constraints

- Only `src/admin` of the three packages. Never edit `packages/admin-ui`, `packages/app-admin`, `packages/api-headless-cms`, `packages/api-website-builder`. The API trees are out of scope.
- No behaviour change: tests are not rewritten except where a test asserts the exact code shape being replaced.
- No code comments that cite plans, rules or skills; no comments that restate code.
- Tests one file at a time by path, after `format:fix`; pass only on exit 0 and no "Unhandled Errors". If port 8001 is busy (another worktree), wait and re-run; never kill other processes. Leave no background process running.
- Never push, never switch branches. Commit all work; never commit `.superpowers/`.

## Decisions

1. **R2, `createReactiveComponent`.** Core's newest packages use it only (app-workflows, the workflows bridges, notifications, collaboration); it is a pure alias of `observer` (`packages/app-admin/src/presentation/createReactiveComponent.ts:4`), so the swap is an import rename. Every `import { observer } from "mobx-react-lite"` in the three packages' admin source becomes `import { createReactiveComponent } from "@webiny/app-admin"`, and `observer(` becomes `createReactiveComponent(`. Test files that import `mobx-react-lite` stay as they are. Afterwards drop `mobx-react-lite` from a package.json only if `yarn adio` says it is unused.
2. **R1, no `cond && <JSX>`.** Skill rule (core is mixed; the user chose the skill as the guide). About 22 lines in 8 files: a one- or two-line block becomes `cond ? <X /> : null`; a larger block becomes a child component (its own file) that returns null. Files: `config/SettingsField.tsx`, `settingsFields/UrlTemplateSettingInput.tsx`, `presentation/Settings/components/` (SettingSourceChain, SettingsSectionsView, InheritedSettingField, SegmentItem, SegmentItemFooter), `navigation-menus-wb/src/admin/nodeTypes/WbPageForm.tsx`, plus any new hits after plan 15.
3. **R3, `resolve` on every `createFeature`.** Three admin features have none and are DI-only (registered via `RegisterFeature`, never `useFeature`): `navigation-menus/src/admin/features/MenuBuildMessages/feature.ts`, `navigation-menus/src/admin/presentation/MenuEditor/PendingRevisionIssues/feature.ts`, `navigation-menus-cms/src/admin/settings/CmsModelSegmentsFeature.ts`. Each gets a `resolve` that returns its main service from the container (as the other features of these packages do).
4. **R5, `useFeature`.** Already followed: the three `useContainer()` calls (`MenuEditorView`, `MenuListView`, `NavigationSettingsView`) build per-route child containers, which `useFeature` cannot do (core does the same, e.g. `FileManagerView`, `ContentEntriesView`). No change.
5. **R4, no state derivation in components.** No obvious cases found; out of scope.

## Task 1: R2 in navigation-menus MenuEditor components

Files: every non-test `.tsx` under `packages/navigation-menus/src/admin/presentation/MenuEditor/` importing `observer` (~33). Check no helper or variable is named `observer` before replacing. Tests: every test file next to a changed component, plus MenuEditorView, NodeFormPanel, NodeTreePanel, EditorDialogs. Build `-p @webiny/navigation-menus --no-cache`.

Commit: `refactor(navigation-menus): createReactiveComponent in the menu editor`.

## Task 2: R2 in the rest, R3

Files: the remaining non-test `observer` files in `navigation-menus` (Lifecycle, LanguageCopies, NavigationSettings, MenuList, NewMenu, Settings, config, settingsFields), `navigation-menus-cms` (ModelSelect, CmsEntryForm, CmsEntryListForm), `navigation-menus-wb` (WbPageForm, WbPageListForm); the three R3 features. `yarn adio`; drop `mobx-react-lite` where unused. Tests next to every changed file. Builds for all three packages.

Commit: `refactor(navigation-menus): createReactiveComponent and feature resolve`.

## Task 3: R1

Files from Decision 2 (re-grep `&& (\?<` in non-test `.tsx` first). Tests next to every changed file plus the Settings view tests. Builds for touched packages.

Commit: `refactor(navigation-menus): explicit null rendering`.

## Task 4: close-out

My own sweep of touched test files, static chain, builds, deploy admin to dev, a short browser smoke check (editor, settings, list), roadmap, memory.

## Review Focus

- No runtime change (same function, same render output).
- No `observer` import left in non-test admin source of the three packages.
- No `&&` JSX left.
- `mobx-react-lite` removed only where nothing uses it.
