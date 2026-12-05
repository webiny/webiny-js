# Navigation Menus 7a — Admin Foundation and Menu List Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

Review 1 applied (2026-12-05): `2026-12-05-navigation-menus-7a-review-1.md` C1–C2, I1–I8, M1–M12, Decisions and designer questions; user decisions of 2026-12-05 (C2, I1, I8, Q5, Q15) and controller ruling (I2).
Review 1 scoped check applied (2026-12-05): `2026-12-05-navigation-menus-7a-review-1-check.md` N1–N8, C1 and I8 completed; controller rulings on N3 (built-in `ListView.BottomBar`, wording to the designer, truncation as an admin-ui `Alert`) and N4 (seed only what the public API can reach).
Designer answers applied (2026-12-05): `docs/.bruno/specs/2026-12-05-navigation-menus-7a-design-answers.md` answers 1–16; controller ruling: the "New menu" dialog (answer 3) is in 7a (Task 20).

**Goal:** The Navigation app appears in the admin behind the `navigationMenus` flag: its own nav section, routes, permissions UI and the menu list (language copies grouped under their original, status / build / translation columns, filters, empty state, open and delete actions, the "New menu" dialog), plus the three API additions the admin needs (menu list summaries, code-change status, list-node preview), the admin extension point that the bridges use from plan 7b on (registration of type / icon / description and settings key only), and a committed seed script that puts a deployed environment into the list states the public API can reach.

**Architecture:** API additions live in `packages/navigation-menus/src/api` and follow plans 1–6 (features with `abstractions.ts` / use case / `feature.ts`, registered from `NavigationMenusFeature`, GraphQL in the existing schema files, every read batched). The list preview reuses each node type's `expand` through a new optional `NavigationNodeExpansion.totalCount` in `api-core`, filled by the two bridges. The admin lives in `packages/navigation-menus/src/admin`, mounted by `<Admin.Extension>` in `NavigationMenus.tsx`, and follows `packages/webhooks/src/admin` for structure: `features/<UseCase>/{abstractions.ts,<Name>UseCase.ts,<Name>Gateway.ts,feature.ts}`, `presentation/<Screen>/{abstractions.ts,<Name>Presenter.ts,feature.ts,components/*View.tsx}` with mobx presenters and `observer` views, `createFeature` from `@webiny/feature/admin`, `RegisterFeature`, `AdminConfig` routes / menu / `Security.Permissions`. Gateways call the API through `MainGraphQLClient`, as `background-tasks/src/admin/features/updateBackgroundTaskSettings/UpdateBackgroundTaskSettingsGateway.ts:35-50` does (webhooks uses `WebinySdk`; the SDK gets no admin methods). The list screen is the shipped list stack: `@webiny/app-admin` `ListView` (`Header`, `Filters`, `Content`, `BottomBar`, `app-admin/src/components/ListView/index.ts:9-18`) driven by `ListPresenter` with a `LocalDataSource` (`app-admin/src/presentation/listPresenter/LocalDataSource.ts`), as the webhooks list uses `ListPresenter` + a data source (`webhooks/src/admin/presentation/WebhookList/`). The extension point is a `createConfigurableComponent` config (`NavigationMenusConfig.NodeType`, `NavigationMenusConfig.SettingsField`) inside `@webiny/navigation-menus`, the same mechanism as `app-website-builder` `RedirectListConfig`; nothing navigation-menus-related goes into `app-admin`.

**Tech Stack:** TypeScript (ESM, `.js` suffixes), `@webiny/feature/api` + `/admin`, `@webiny/api-graphql`, CMS repositories (as the existing navigation menus repositories), `@webiny/app-admin` (`AdminConfig`, `AdminLayout`, `Route`, `RegisterFeature`, `ListView`, `ListPresenter`, `LocalDataSource`, `createPermissionSchema`, `createPermissionsAbstraction`, `createHasPermission`, `useConfirmationDialog`), `@webiny/admin-ui` (`DataTable` with `getSubRows`, `Tag`, `Loader`, `ProgressBar`, `SegmentedControl`, `Select`, `EmptyState`, `Dialog`, `Alert`, `Text`, `Input`, `Code`, `DropdownMenu`, `Tooltip`), `@webiny/app` (`MainGraphQLClient`, `useFeature`), `@webiny/react-properties`, `@webiny/languages` (optional `ListLanguagesUseCase`), mobx 7 + `mobx-react-lite`, zod 4, vitest (+ `@testing-library/react` with jsdom for the config and view tests).

**Spec:** `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` sections 5.5, 5.10–5.12. Roadmap: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` (notes from plans 2, 3, 5, 6 into plan 7). Designer brief: `docs/.bruno/specs/2026-12-03-navigation-menus-ui-implementation-brief.md` (ground rules, "Confirmed backend behaviour", screen 1 "Menu list"). Design canvas: artboard `MenuList` and the empty state on the `States` board (summary in the plan 7 requirements research). Template: plan 6 (`2026-12-04-navigation-menus-6-language-copies-and-lifecycle.md`). Admin pattern: `packages/webhooks/src/admin`; list stack: `app-admin` `ListView` + `listPresenter` (used by the CMS entries, WB pages and redirects lists).

Plan 7 is split into 7a–7e (user, 2026-12-05): **7a** foundation and menu list (this plan); **7b** menu editor (tree, node forms, core node types, save / publish, stale dialogs, build status); **7c** list node editors, list preview UI, WB / CMS bridge admins; **7d** settings page and menu settings drawer; **7e** language copies and lifecycle UI.

## Decisions

1. **Menu list data** (proposed): a new query `listMenuSummaries` returns every menu of the tenant (cap `MAX_MENU_SUMMARIES = 1000`; the use case lists with `limit: MAX_MENU_SUMMARIES` and sets `truncated = meta.hasMoreItems`) with everything a row needs, read in seven batched storage calls (`ListMenusRepository` makes two: latest menus, then published by `entryId_in`; then settings records, sync states, groups, owners, builds). Search, status / language filters, sort and copy grouping run in the admin over the loaded set (a group must stay together; server paging by entry would split groups and cannot filter derived states). A copy whose root is not in the loaded set (OpenSearch index lag, or cut off by the cap) is a top-level row. Task 4 measures 1000 menus × 200 nodes against a stated budget; over budget, the cap is lowered or the builds are read without parsing `resolvedTree`. The existing paged `listMenus` stays unchanged. Task 5 adds `duplicate.running` for the "Duplication incomplete" status (designer answer 12): one more batched task read, only when a loaded group is duplicating. (Tasks 3, 4, 5, 18)
2. **"Needs attention"** (confirmed by the designer, answers 8 and 16) = identifier conflict (`slugConflict`) or a build error of this menu or a sync error of this menu or any node issue in this menu's own build (`notLive`, `urlNotBuilt`, `generatedUrlNotBuilt`, `unknownType`, `queryInvalid`) or, for a copy, `missingTranslation > 0`. `needsTranslation` alone is normal copy work and does not count. (Tasks 3, 4)
3. **"Building…" in the list** (proposed) is the owner heartbeat alone (`ownerToken` set and `heartbeatAt` younger than `OWNER_STALE_AFTER_MS`), without the per-owner task lookup of `isOwnerAlive` (that would be one task read per group). A build task that died shows "Building…" for at most `OWNER_STALE_AFTER_MS`; the editor's `getMenuBuildStatus` stays exact. (Tasks 3, 4)
4. **"Sync" as last modifier** (proposed): build-task writes carry the triggering user's `savedBy` (task identity = task creator, `background-tasks/src/api/runner/TaskControl.ts:88-95`), and editor saves keep the stored `systemStamp`, so neither tells who wrote last. The sync state gains `systemSavedOn` (the `savedOn` of the last system-written revision; `SyncStateRepository.update` merges field by field, so the field is added there too); a summary is `modifiedBySync` when it equals the latest revision's `savedOn`. A crash between the stamped write and the `done` update is healed by the next pass, which sets `systemSavedOn` from the latest revision. (Tasks 2, 4)
5. **Code-change status** (proposed): a new query `getCodeChanges` reads one page of up to `MAX_CODE_CHANGE_SCAN = 500` builds and their published menus (two batched calls), computes the current fingerprint once (`BuildFingerprint.computeCurrent`: node type hashes of every registered type, node field and settings hashes, and one `fingerprint` call per node type over all scanned trees), and compares each build with `BuildFingerprint.diffStored`: node types over the stored keys plus the registered types that menu's published tree uses, collected inside `BuildFingerprint` from the menu passed in (a type that was missing at build time and is registered again is a change, as `GetMenuBuildStatusUseCase.ts:109-110` reports it); contributions over the stored keys only (limit written in the spec). It returns `builtMenus`, `outdatedMenus`, the union of changes and `truncated`. Task 7 measures 500 builds against the same budget as Task 4. `rebuildAllMenus` needs no change. (Tasks 6, 7)
6. **List preview** (permission accepted by the user 2026-12-05; rest proposed): a new query `previewListNodes(input: { menuId, language, nodes })` takes 1..`MAX_LIST_NODES` (20) unsaved list nodes (the zod schema checks only the count; node shape comes from `MenuTreeValidator`), validates them with the editor-mode `MenuTreeValidator`, calls each node type's `expand` once for its nodes with the menu's cascaded settings, and returns per node the generated nodes (title, URL or reason `noUrl` / `unsafeUrl`), the match count and the validation / query errors. It needs `canEdit("menu")`, the same as saving: the query runs arbitrary filtered reads through `expand`, which reads without authorization, so a read-only user must not reach it. In 7b a read-only user does not see generated rows. One batched call serves the 7c form preview and the 7b tree's generated rows. With `menuId` the saved menu settings apply; unsaved drawer edits (7d) are ignored — 7d adds an optional `settings` override if it needs one (roadmap note). The count needs a new optional `NavigationNodeExpansion.totalCount` in `api-core`, filled from the list meta by `wbPageList` and `cmsEntryList`. (Tasks 1, 8, 9, 10)
7. **Admin errors and transport** (controller ruling, reversible): admin gateways call the API through `MainGraphQLClient`, citing `background-tasks/src/admin/features/updateBackgroundTaskSettings/UpdateBackgroundTaskSettingsGateway.ts:35-50`; `sdk/src/NavigationMenusSdk.ts` stays website-read only and gets no admin methods. `@webiny/feature/admin` has no `Result`, so gateways throw `NavigationMenuGatewayError` (a `BaseError` carrying the API's `code` and `data`; `BaseError.code` is abstract, `feature/src/admin/BaseError.ts:10`, so the class sets `code` in its constructor), and presenters branch on `code` (`NAVIGATION_MENU_HAS_COPIES` → `data.copyIds`). Use cases pass the gateway result through. (Tasks 15, 16, 18)
8. **Extension point** (accepted by the user 2026-12-05): the admin registry lives in `@webiny/navigation-menus` (`src/admin/config`), not in `app-admin`; nothing navigation-menus-related goes into `app-admin`. Spec 5.5 is amended in Task 22. `NavigationMenusConfig` from `createConfigurableComponent("NavigationMenus")` with `NavigationMenusConfig.NodeType` (`type`, `icon`, `description`) and `NavigationMenusConfig.SettingsField` (`key` or `*` pattern), read with `useNavigationMenusConfig()`. 7a registers these only: the component prop contracts (node form, settings input) and the public export (`src/exports/admin/navigation-menus.ts`) land with their first consumer (7b, 7d). Bridges register from their own `Admin.Extension` from 7c on and then depend on `@webiny/navigation-menus` at runtime. (Task 13)
9. **Routes and nav** (proposed): `Routes.List` `/navigation/menus`, `Routes.Editor` `/navigation/menus/editor` with required `menuId` and optional `language` (7b), `Routes.Settings` `/navigation/settings` (7d); the editor and settings routes render a placeholder until their plan. List and editor routes sit inside `<HasPermission entity="menu">`, the settings route inside `<HasPermission entity="settings">`. Nav: top-level `Menu.Item` "Navigation" (icon `account_tree`, designer answer 9) with child `Menu.Link` "Menus" (pinnable), as Website Builder does (`app-website-builder/src/Extension.tsx:105-136`); the "Settings → Navigation" entry (`parent="settings.system"`, as `webhooks/src/admin/WebhookRoutes.tsx:88-94`) lands in 7d with the settings screen. "New menu" opens the create dialog (designer answer 3, Task 20); after create the editor route opens (its placeholder until 7b). Every route renders inside `AdminLayout`. (Tasks 14, 19, 20)
10. **List layout** (proposed): the list is an `app-admin` `ListView` (props `list`, `actions`, `namespace`, `header`, `filters`, `content`, `bottomBar`, `ListView.tsx:6-18`; `Header` with title, icon, search and actions; `Filters` always shown; `Content` holding the truncation `Alert` and the `DataTable`; the built-in `BottomBar` "Showing x out of y menus." with `meta.itemLabel`, unchanged) driven by `ListPresenter` with `MenuSummaryDataSource extends LocalDataSource<MenuListRow>`: it loads every summary once and answers search and sort from the loaded rows. `LocalDataSource` reloads on any filter change and keeps its query private (`LocalDataSource.ts:79-117`), so the data source overrides `query(params)`: it keeps `params.filters` in its own observable and calls `super.query({ ...params, filters: undefined })`; `items` applies the kept status and language filters (as `LocalDataSource.ts:18-19` prescribes), a filter change does not load, a refresh (same query repeated) does. The built-in bottom bar is the only count; the language copies count is not shown (designer answer 10). Rows are roots (and orphan copies, Decision 1); copies are `DataTable` sub-rows (`getSubRows`). A status or language filter keeps a group when its root or any copy matches and hides the copies that do not match; a root that does not match itself stays as context (designer answer 5): title and cells in muted text (`textColor-neutral-strong`, applied as Task 19 says), no status tag, and the group expanded so the matching copies show. The language filter lists the languages, then "No language" last; language-less menus show under "All languages" and "No language" (designer answer 6). The status filter counts "Unpublished" as Draft (designer answer 4). Search runs over the titles and slugs of the root and its copies, so a match keeps the whole group. The package writes no layout class: layout comes from `ListView` and `admin-ui` props. (Tasks 18, 19)
11. **Delete in 7a** (wording by the designer, answers 1 and 11): a menu without copies → confirm dialog → `deleteMenu`; a root with copies (Delete stays enabled) (from the summary, or `NAVIGATION_MENU_HAS_COPIES` from the server, which also covers a `copyCount` that is too low on OpenSearch) → the blocked dialog listing its copies with "Delete menu" disabled and the reason; per-copy Detach / Delete in that dialog arrive in 7e. After a delete the row is removed locally, stays hidden for the session and the list refreshes (OpenSearch would show it again). Rows of a duplicating group cannot be opened or deleted; a stopped duplicate shows the "Duplication incomplete" status in 7a, and its Retry (status cell and row menu) and delete land in 7e (designer answer 12; the server already allows the delete, plan 6 Decision 5). (Tasks 5, 16, 18, 19)
12. **Deployed-environment seed instead of admin fixtures** (accepted by the user 2026-12-05): the API is verified only by tests (CI has no deployed environment). For the browser check and for designer review, a committed seed script under `packages/navigation-menus/__tests__/deployed/` creates the list states the public GraphQL API can reach (API URL and API key from environment variables, no secrets in the repo), with a README for the next agent; states the public API cannot reach (failed language, duplicating group, slug conflict) are listed there as "not seedable, covered by tests". The brief's "all states reachable with mock data (fixtures)" deliverable is out of scope: there is no admin mock-data or fixtures mode. (Task 21)
13. **Empty state and permissions wording** (accepted by the user 2026-12-05): the empty state has no "Read the docs" button until a docs page exists; the permissions section is titled "Navigation menus" with description "Manage navigation menu permissions.". (Tasks 12, 19)

## Global Constraints

- Plan 1–6 conventions apply to API code: one abstraction / implementation / feature per file (`features/<Feature>/{abstractions.ts,<Name>UseCase.ts|<Name>Repository.ts,feature.ts}`), registered from `NavigationMenusFeature`; named interfaces and types only (no inline object types, casts and tests included); no `Impl` / `Abstraction` suffix on exports, files or test classes; non-exported implementation classes follow the package convention (`…Impl`) (alias only an abstraction import as `XAbstraction` when the names clash); `Result` inline, no helper functions or private methods wrapping a use case, repository or logger call; minimal barrels; `Object.hasOwn` for user-keyed maps (menu ids, node ids).
- No storage or network calls in loops. API: every new read is one batched call per record kind (`getMany`, `listByMenuIds`, `ListPublishedMenusRepository`, one `listPage`), node types are called once per type. Admin: the list makes one `listMenuSummaries` call per load; no per-row request (no `getMenuCopies`, `getMenuBuildStatus` or `getMenuGroupDuplicateStatus` per row).
- `navigation-menus` never references a bridge; bridges self-register. `api-headless-cms`, `api-website-builder` and `app-admin` get no change. Check: `grep -rn "navigation-menus-wb\|navigation-menus-cms" packages/navigation-menus/src` is empty; `git diff --stat aba33e8ab2 -- packages/api-headless-cms packages/api-website-builder packages/app-admin packages/sdk` is empty. Bridge changes in this plan are limited to Tasks 9 and 10 (`totalCount`).
- Storage: only the new `systemSavedOn` field on the private model `navMenuSyncState` (Task 2). No CMS storage key or format change (DDB / DDB-ES formats are frozen). Storage-form data never leaves a repository.
- New GraphQL types are marked "new" in their task with their fields; responses use the existing `{ data, error: NavigationMenuError }` shape. Every new operation is called through GraphQL in its task's GraphQL test (happy path plus one error shape).
- Permissions: `listMenuSummaries` needs `canRead("menu")`, `previewListNodes` needs `canEdit("menu")` (Decision 6), `getCodeChanges` needs `canRead("settings")`; each gets a "not authorized" case in `packages/navigation-menus/__tests__/useCases/permissions.test.ts`, and `previewListNodes` also "read-only (menu `r`) → not authorized". The admin schema (`src/admin/permissions.ts`) is identical to the API schema (`src/api/permissions.ts`): prefix `navigationMenus`, entities `menu` (`rwd`, `pw`) and `settings` (`rwd`).
- Admin code follows `packages/webhooks/src/admin` (structure above), with the naming rule above; transport per Decision 7; lists per Decision 10. Views are `observer` components that read only `presenter.vm` and call presenter methods; presenters hold no React. Visuals come only from `@webiny/admin-ui` / `app-admin` components and their props: no colours, spacing values, layout classes, fonts or custom CSS. One named exception (designer answer 5): the muted context text uses the theme token `textColor-neutral-strong`; admin-ui `Text` has only `size` variants and no colour prop (`admin-ui/src/Text/Text.tsx:6-15`), so the token is applied only as its theme utility class `text-neutral-strong` (`--text-color-neutral-strong`, `admin-ui/src/theme.css:263`) through `Text`'s `className`, as `background-tasks/src/admin/presentation/TaskExecutions/components/TaskExecutionsView.tsx:353` does; no CSS is written. A component or state the design needs that `admin-ui` lacks goes to the designer (designer answer 13), not ours to build. Desktop only, mouse and keyboard: no touch, tablet or mobile behaviour. Sentence case; status always as a word (`Tag`), never colour alone; disabled actions stay focusable and explain why in a `Tooltip`. Every admin screen renders inside `AdminLayout` (main navigation visible).
- Admin wording comes from the design, the brief and the designer answers; text none of them gives goes to the designer (design-ask) and the task uses a stated placeholder meanwhile.
- Tests: one file at a time, by path. API: `yarn test:ddb <path>`; `yarn test:os <path>` once where a task says so (OpenSearch runs locally; record the outcome). Admin tests are colocated under `src/admin` (`*.test.ts` node, `*.test.tsx` with the `// @vitest-environment jsdom` docblock); the Task 11 spike ran both with the package's unchanged `vitest.config.ts` (storage presets load fine under jsdom): node `yarn test:ddb packages/navigation-menus/src/admin/<path>.test.ts 2>&1 | tail -50`, jsdom `yarn test:ddb packages/navigation-menus/src/admin/<path>.test.tsx 2>&1 | tail -50`. The path is a substring filter, so `X.test.ts` also runs a sibling `X.test.tsx`; never give a `.test.ts` and a `.test.tsx` the same base name. Admin modules import `@webiny/app-admin` sub-paths (as `WebhookDeliveriesPagePresenter.test.ts:8-10`), never the root barrel; `ListView` comes from `@webiny/app-admin/components/ListView/index.js` (resolves through the package's `"./*"` export). `__tests__/exports.test.ts` stays API-only. Bridges: `yarn test:ddb packages/navigation-menus-cms/__tests__/<file>`, `yarn test:ddb packages/navigation-menus-wb/__tests__/<file>`.
- Type gate: `yarn check:test:types -p navigation-menus --report cli` (0 errors; it keeps only errors under `__tests__/`, `scripts/typecheckTests/typecheckPackage.ts:22-25`, so it covers the API tests and the seed script, not `src/admin/**/*.test.ts(x)`), then `yarn build -p @webiny/navigation-menus 2>&1 | tail -30` (its `tsconfig.build.json` includes `src`, so the build is the type check of the colocated admin tests; they are emitted to `dist` as in `webhooks`); same for `api-core`, `navigation-menus-wb`, `navigation-menus-cms` when touched (build a changed dependency before its importer's gate; `api-core` has 17 pre-existing test type errors, roadmap "Pre-existing, not plan 6": its gate must not add any). After `package.json` changes: `yarn > /dev/null 2>&1`, `node scripts/generateTsConfigsInPackages.js`, `yarn adio 2>&1 | tail -5`, `yarn webiny sync-dependencies 2>&1 | tail -5`. Before each commit: `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5` (files under `__tests__/build/` are not formatted by `format:fix`: `yarn oxfmt <file>`). Conventional Commits.
- Test fixtures: `TestListNodeType` (`packages/navigation-menus/__tests__/helpers/buildNodeTypes.ts:129-177`) gains `data.totalCount` (Task 1) and records the context of each `expand` call next to its nodes (Task 8; today it records nodes only, `buildNodeTypes.ts:154-156`); the fingerprint fixture at `buildNodeTypes.ts:109` is reused by Task 6; `testList`, `testLink` and `testPage` serve every API test of this plan.

## Review Focus

1. **Batched reads**: `listMenuSummaries` makes at most seven storage calls for any number of menus (plus one task list when a group is duplicating, Task 5), `getCodeChanges` two plus one `fingerprint` call per node type, `previewListNodes` at most three plus one `expand` per node type (Tasks 4, 7, 8). Tests assert call counts through the recording node types and repository decorators. The measured time and heap at the caps are within the stated budget (Tasks 4, 7, 22).
2. **Grouping is exact**: copies sit under their root by `rootMenuId`; a copy whose root is not loaded is a top-level row; `copyCount` counts the group's other listed members; a root missing its record (half-written duplicate, roadmap plan 6 I1) lists with `groupId: ""` and is deletable; a duplicating group reports `created` / `total` with `total >= created` (Tasks 4, 18).
3. **Row states**: status priority (duplicating > identifier in use > changes pending > published > unpublished > draft), build priority (duplicating > building > failed > built > not built) per row, the group failure summary on the original only (designer answer 7), "Duplication incomplete" for a stopped duplicate, translation cell rules (`nodes: 0` is up to date); `modifiedBySync` true only after a system write and false after the next editor save (Tasks 2, 3, 17).
4. **Code changes**: a build whose stored fingerprint matches the current one is not outdated even when other menus use more models; a removed node type, a type registered again after the build and a changed CMS model are reported; builds without a published menu are skipped (Tasks 6, 7).
5. **List preview** matches the build: the same `resolveNodeUrl` rule and cascade (node overrides included), duplicate keys skipped, invalid or non-list nodes are not expanded and carry issues, `totalCount` is `null` for a type that does not report it; only `canEdit("menu")` reaches it (Tasks 8–10).
6. **Admin permissions** mirror the API schema exactly; list / editor routes and the menu render only with `menu` read access, the settings route with `settings` read access; delete is disabled with a reason without `canDelete`, "New menu" without `canCreate` (Tasks 12, 14, 18, 19, 20).
7. **Delete flow**: blocked dialog for a root with copies before any request; a server `NAVIGATION_MENU_HAS_COPIES` (a copy created meanwhile) switches the open confirm dialog to the blocked one with the server's copy ids; other errors stay in the dialog; a deleted row stays hidden after the refresh (Tasks 16, 18).
8. **New menu dialog**: the identifier follows the title until edited, the check is debounced and a stale check result never overwrites a newer one, Create is disabled while the identifier is missing, being checked or taken, a server `NAVIGATION_MENU_SLUG_TAKEN` shows the taken state, success opens the editor route (Task 20).
9. **List stack reuse**: search, sort, empty states, debounce and assistant context come from `ListPresenter` / `LocalDataSource`, not re-implemented; a filter change does not reload; filters keep groups together; `ListView` gets the list presenter's own actions and the built-in bottom bar is used unchanged (Tasks 18, 19).
10. **Extension point** registrations are additive, ordered and removable (`remove`, `before`, `after`), readable before 7b exists, and not yet public (Task 13).
11. **Nothing outside the allowed packages changes** (Global Constraints greps), every screen is inside `AdminLayout`, and the seed script is neither run by the test runner nor shipped (Tasks 14, 19, 21).

---

### Task 1: `totalCount` on node expansions (api-core)

**Files:**
- Modify: `packages/api-core/src/features/navigationMenus/NodeType/types.ts` (`NavigationNodeExpansion`)
- Modify: `packages/navigation-menus/__tests__/helpers/buildNodeTypes.ts` (`TestListNodeType.expand` returns `totalCount` from `data.totalCount` when it is a number)
- Test: `packages/navigation-menus/__tests__/build/menuBuilder.test.ts`

**Interfaces:**
- Produces:

```ts
export interface NavigationNodeExpansion {
    nodeId: string;
    nodes: NavigationGeneratedNode[];
    error?: NavigationNodeQueryError;
    /** How many items match the query, beyond `limit`; omitted when the type cannot tell. Read by the admin preview only. */
    totalCount?: number;
}
```

- [ ] **Step 1: Write the failing test** in `menuBuilder.test.ts`: the registered `testList` type's `expand` for a node with `data: { items: [a, b], totalCount: 7 }` returns an expansion carrying `totalCount: 7`; the builder output for that node is the same two generated nodes as without `totalCount`. Run `yarn test:ddb packages/navigation-menus/__tests__/build/menuBuilder.test.ts` — FAIL (no `totalCount` on the expansion).
- [ ] **Step 2: Implement** the optional field and the fixture; run — PASS; `yarn build -p @webiny/api-core 2>&1 | tail -30`; type gates `api-core` (no new errors) and `navigation-menus`.
- [ ] **Step 3: Commit** — `feat(api-core): optional match count on navigation node expansions`

---

### Task 2: `systemSavedOn` on the sync state

**Files:**
- Modify: `packages/navigation-menus/src/api/domain/NavigationMenuSyncState.ts` (`systemSavedOn?: string` on the state, `systemSavedOn?: string | null` on the patch), `models/NavigationMenuSyncStateModel.ts` (datetime field `systemSavedOn`), `features/Transformers/NavigationMenuSyncStateTransformer/*`, `features/SyncStates/SyncStateRepository.ts` (`update` merges field by field, `SyncStateRepository.ts:167-173`: add `systemSavedOn`, `null` clears it), `features/SyncCopyInBuild/SyncCopyInBuild.ts` (every successful `WriteMenuBySystemUseCase.execute` puts `systemSavedOn: written.savedOn` into the next `syncStates.update` of that menu in the same step; no extra write; the healing pass of a stamp written without its `done` update, `SyncCopyInBuild.ts:252-291`, sets `systemSavedOn` from the latest revision)
- Test: `packages/navigation-menus/__tests__/records/syncStates.test.ts`, `__tests__/build/copySync.test.ts`, `__tests__/models/transformers.test.ts`

**Interfaces:**
- Consumes: `SyncStateRepository.update(menuId, patch)` (plan 6 Task 2), `WriteMenuBySystemUseCase` (returns the written `NavigationMenu`).
- Produces: `NavigationMenuSyncState.systemSavedOn?: string`; `NavigationMenuSyncStatePatch.systemSavedOn?: string | null`.

- [ ] **Step 1: Write the failing tests:** `syncStates.test.ts` — a patch with only `systemSavedOn` stores it and keeps `systemWatchIds`; `null` clears it. `copySync.test.ts` — after a build syncs a `draft` copy, `syncState.systemSavedOn === latest(copy).savedOn`; after an editor save of the copy they differ; an adopt (stamp-only write) also sets it; crash case: stamp written, `done` update lost (decorated `update` throws once) → the next pass sets `systemSavedOn` to the latest revision's `savedOn`. Transformers round-trip the field. Run each file — FAIL.
- [ ] **Step 2: Implement**; run the three files, `build/languageCopies.test.ts` and `copies/systemWrites.test.ts` — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): sync state records the last system write`

---

### Task 3: Summary domain helpers (pure)

**Files:**
- Create: `packages/navigation-menus/src/api/domain/isOwnerHeartbeatFresh.ts`, `domain/countNodeIssues.ts`, `domain/menuNeedsAttention.ts`
- Modify: `domain/isOwnerAlive.ts` (calls `isOwnerHeartbeatFresh` first, then the task check, behaviour unchanged), `domain/translationFlags.ts` (`TranslationFlagCounts.translated`: nodes with neither flag; tombstones still skipped)
- Test: `packages/navigation-menus/__tests__/domain/menuSummary.test.ts` (new), `__tests__/domain/isOwnerAlive.test.ts`, `__tests__/domain/copyDomain.test.ts`

**Interfaces:**
- Produces:

```ts
export const isOwnerHeartbeatFresh = (owner: NavigationMenuGroupOwner | null | undefined, now: Date): boolean;
export interface MenuNodeIssueCounts { broken: number; urlNotBuilt: number; unknownType: number; queryInvalid: number; }
/** Counts nodes, not issues: notLive → broken; urlNotBuilt or generatedUrlNotBuilt → urlNotBuilt. */
export const countNodeIssues = (issues: NavigationNodeIssues): MenuNodeIssueCounts;
export interface MenuAttentionInput {
    slugConflict: boolean; buildError: boolean; syncError: boolean;
    issues: MenuNodeIssueCounts; missingTranslation: number;
}
export const menuNeedsAttention = (input: MenuAttentionInput): boolean;   // Decision 2
export interface TranslationFlagCounts { nodes: number; translated: number; needsTranslation: number; missingTranslation: number; }
```

- [ ] **Step 1: Write the failing tests:** heartbeat fresh at `OWNER_STALE_AFTER_MS - 1`, stale at `OWNER_STALE_AFTER_MS`, false without `ownerToken`; `isOwnerAlive` cases unchanged; `countNodeIssues({ a: [notLive], b: [urlNotBuilt, generatedUrlNotBuilt], c: [unknownType], d: [queryInvalid] })` → `{ broken: 1, urlNotBuilt: 1, unknownType: 1, queryInvalid: 1 }`; `menuNeedsAttention` true for each single cause of Decision 2, false for all-zero input; a node with both flags counts once as not translated; `translated` of a three-node tree with one flagged node is 2. Run `yarn test:ddb packages/navigation-menus/__tests__/domain/menuSummary.test.ts` — FAIL.
- [ ] **Step 2: Implement**; run the three files and `copies/getMenuCopies.test.ts` — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): summary helpers for the menu list`

---

### Task 4: `ListMenuSummaries` use case

**Files:**
- Create: `packages/navigation-menus/src/api/features/ListMenuSummaries/{abstractions.ts,ListMenuSummariesUseCase.ts,feature.ts}`
- Modify: `domain/constants.ts` (`MAX_MENU_SUMMARIES = 1000`), `NavigationMenusFeature.ts` (register)
- Test: `packages/navigation-menus/__tests__/useCases/listMenuSummaries.test.ts` (new), `__tests__/useCases/permissions.test.ts`, `__tests__/useCases/listMenuSummaries.measure.test.ts` (new; `describe.skipIf(!process.env.NAV_MENUS_MEASURE)`, so the normal run skips it)

**Interfaces:**
- Consumes: `NavigationMenuPermissions`, `ListMenusRepository` (`limit: MAX_MENU_SUMMARIES`, sorted `title_ASC`, returns `publishedRevisionId` and `meta.hasMoreItems`, `ListMenus/abstractions.ts:16-20`; two storage calls, `ListMenusRepository.ts:40-73`), `MenuSettingsRecordRepository.getMany`, `MenuGroupRepository.getMany`, `GroupOwnerRepository.getMany`, `MenuBuildRepository.getMany`, `SyncStateRepository.getMany`, Task 3 helpers, `countTranslationFlags`.
- Produces:

```ts
export interface MenuSummaryBuild {
    building: boolean;                       // Decision 3, group owner
    builtAt?: string;                        // this menu's own build (build.menuId === menuId)
    error?: NavigationMenuBuildError;        // owner.buildErrors[menuId]
    failedLanguages: number;                 // group members with a build error
    languages: number;                       // group members listed
}
export interface MenuSummaryDuplicate { created: number; total: number; }   // records of the group / of duplicateOf, total floored at created
export interface NavigationMenuSummary {
    menuId: string; title: string; language?: string; status: NavigationMenuStatus; version: number;
    savedOn: string; savedBy: NavigationMenuIdentity; modifiedBySync: boolean;
    groupId: string; slug: string; isRoot: boolean; rootMenuId: string | null; copyCount: number;
    syncMode?: NavigationMenuSyncMode; publishedRevisionId: string | null; changesPending: boolean;
    slugConflict: boolean; duplicating: boolean; duplicate?: MenuSummaryDuplicate;
    build: MenuSummaryBuild; issues: MenuNodeIssueCounts; translation?: TranslationFlagCounts;
    syncError?: NavigationMenuBuildError; needsAttention: boolean;
}
export interface ListMenuSummariesOutput { items: NavigationMenuSummary[]; truncated: boolean; }
export interface IListMenuSummariesUseCase {
    execute(): Promise<Result<ListMenuSummariesOutput, ListMenuSummariesUseCase.Error>>;
}
// Error = NavigationMenuNotAuthorizedError | NavigationMenuPersistenceError
```

  Rules: `truncated = meta.hasMoreItems`; `changesPending = publishedRevisionId !== null && status !== "published"`; `translation` only for copies (record has `source`); `copyCount` = listed records of the group minus one, roots only (may be low on OpenSearch; the server delete check covers it, Decision 11); `rootMenuId` = `group.rootMenuId` (null without a group); a menu without record or group lists with `groupId: ""`, `slug: ""`, `isRoot: false`, empty build; `duplicate.total = max(total, created)` (the source group may not be in the loaded set, as `GetMenuGroupDuplicateStatusUseCase.ts:42-49`); `modifiedBySync = syncState?.systemSavedOn === savedOn`. Reads: list (two calls), then `Promise.all([records.getMany(ids), syncStates.getMany(ids)])`, then `Promise.all([groups.getMany(groupIds), owners.getMany(groupIds)])`, then `builds.getMany(keys)` — seven calls whatever the menu count; no task-status call. Budget (Decision 1): 1000 menus × 200 nodes on `test:ddb` under 5 s and under 512 MB heap growth; over it, lower the cap or read the builds without parsing `resolvedTree` (issues only), and record the choice.

  Designer answers (2026-12-05), already covered by this output: "Unpublished" as its own status counted as Draft (answer 4: `status`, `publishedRevisionId`); per-row own build status plus the group summary on the original (answer 7: `build.builtAt` / `build.error` per menu, `failedLanguages` / `languages`); "Needs attention" as confirmed (answers 8, 16: `needsAttention`, `translation.missingTranslation`); "n to translate" (answer 16: `translation.needsTranslation + missingTranslation`). The stopped-duplicate state (answer 12) needs `duplicate.running`, which Task 5 adds; Task 4 is not changed for it.

- [ ] **Step 1: Write the failing test** `listMenuSummaries.test.ts`: root `en` (slug `main`) published then edited → `changesPending`; copy `de` with one `needsTranslation` node → `translation: { nodes: 3, translated: 2, needsTranslation: 1, missingTranslation: 0 }`, `rootMenuId` = root id, root `copyCount: 1`; after a build both have `build.builtAt`, `building: false`; a `testList` node whose query fails → `issues.queryInvalid: 1`, `needsAttention: true`; an owner with `buildErrors[de]` → `failedLanguages: 1`, `languages: 2` on both rows; owner `slugConflict` → `slugConflict: true`; a duplicating group (plan 6 helper `runDuplicateGroupTask` stopped after one copy) → `duplicating: true`, `duplicate: { created: 1, total: 2 }`; the same with the source group hidden from the list → `total >= created`; a sync-written copy → `modifiedBySync: true`; a decorated `ListMenusRepository` that caps `limit` at 2 with three menus → two items, `truncated: true`; a list decorator that hides the root (as plan 6 did for index lag) → the copy still lists with its `rootMenuId`; a recording decorator on each repository asserts seven calls in total. Permission case in `permissions.test.ts`. Run `yarn test:ddb packages/navigation-menus/__tests__/useCases/listMenuSummaries.test.ts` — FAIL.
- [ ] **Step 2: Implement**; run both files — PASS; `yarn test:os packages/navigation-menus/__tests__/useCases/listMenuSummaries.test.ts` once (record); type gate.
- [ ] **Step 3: Measure:** `listMenuSummaries.measure.test.ts` seeds 1000 menus × 200 nodes with builds directly through the storage layer, not the use cases (menu entries with `Promise.all` batches of the CMS storage `create`, groups / records / owners / sync states through their repositories, builds through `MenuBuildRepository.save`; no build task, no triggers), with an explicit timeout on the seeding `beforeAll` and the test (600 000 ms; the default is 30 s, `testing/vitest.config.ts:131-132`), and logs the time and heap growth of one `execute()`; run `NAV_MENUS_MEASURE=1 yarn test:ddb packages/navigation-menus/__tests__/useCases/listMenuSummaries.measure.test.ts` once; record the numbers for Task 22; apply the budget rule above if over.
- [ ] **Step 4: Commit** — `feat(navigation-menus): menu list summaries in batched reads`

---

### Task 5: GraphQL `listMenuSummaries`

**Files:**
- Modify: `packages/navigation-menus/src/api/graphql/NavigationMenuSchema.ts`
- Modify: `packages/navigation-menus/__tests__/graphql/menuQueries.ts` (`LIST_MENU_SUMMARIES`)
- Modify (designer answer 12, stopped duplicate): `src/api/features/BuildTaskStatus/{abstractions.ts,BuildTaskStatus.ts}` (`listActive(taskIds)`: one `ListTasksUseCase` call with `where: { id_in: taskIds }`, `IListTaskParamsWhere` has `id` filters, `background-tasks/src/api/types.ts:93-100`; same active rule as `isActive`; no call for an empty list; `src/testing/FakeBuildTaskStatus.ts` implements it from its active set), `src/api/features/ListMenuSummaries/{abstractions.ts,ListMenuSummariesUseCase.ts}` (`MenuSummaryDuplicate.running`: `group.duplicating && duplicateTaskId` is in the active set; one `listActive` call over the duplicating groups after the group read)
- Test: `packages/navigation-menus/__tests__/graphql/menuSummaries.test.ts` (new), `__tests__/useCases/listMenuSummaries.test.ts`

**Interfaces:**
- Produces (new types):

```graphql
type NavigationMenuSummaryBuild { building: Boolean! builtAt: String error: NavigationMenuBuildError failedLanguages: Int! languages: Int! }
type NavigationMenuSummaryDuplicate { created: Int! total: Int! running: Boolean! }
type NavigationMenuSummaryIssues { broken: Int! urlNotBuilt: Int! unknownType: Int! queryInvalid: Int! }
type NavigationMenuSummaryTranslation { nodes: Int! translated: Int! needsTranslation: Int! missingTranslation: Int! }
type NavigationMenuSummary {
    menuId: ID! title: String! language: String status: String! version: Int!
    savedOn: String! savedBy: NavigationMenuIdentity! modifiedBySync: Boolean!
    groupId: String! slug: String! isRoot: Boolean! rootMenuId: String copyCount: Int!
    syncMode: String publishedRevisionId: String changesPending: Boolean!
    slugConflict: Boolean! duplicating: Boolean! duplicate: NavigationMenuSummaryDuplicate
    build: NavigationMenuSummaryBuild! issues: NavigationMenuSummaryIssues!
    translation: NavigationMenuSummaryTranslation syncError: NavigationMenuBuildError needsAttention: Boolean!
}
type NavigationMenuSummaryList { items: [NavigationMenuSummary!]! truncated: Boolean! }
type NavigationMenuSummaryListResponse { data: NavigationMenuSummaryList error: NavigationMenuError }
extend type NavigationMenusQuery { listMenuSummaries: NavigationMenuSummaryListResponse! }
```

  `NavigationMenuBuildError` is defined in `NavigationBuildSchema.ts`; both schemas are registered together, so the reference resolves.

  `export interface MenuSummaryDuplicate { created: number; total: number; running: boolean; }`.

- [ ] **Step 1: Write the failing tests:** root + copy → two items with the fields above (`translation` null on the root); a caller without menu read gets `NAVIGATION_MENU_NOT_AUTHORIZED`. In `listMenuSummaries.test.ts`: a duplicating group whose task `FakeBuildTaskStatus` reports active → `duplicate.running: true`; inactive (stopped) → `false`; no duplicating group → no task call (call count stays seven); two duplicating groups → one `listActive` call. Run `yarn test:ddb packages/navigation-menus/__tests__/graphql/menuSummaries.test.ts` and the use case file — FAIL.
- [ ] **Step 2: Implement** `listActive`, `running` and the types and the resolver (`ErrorResponse` on failure, `Response(result.value)`); run both files — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): listMenuSummaries query`

---

### Task 6: Current fingerprint across menus

**Files:**
- Modify: `packages/navigation-menus/src/api/features/BuildFingerprint/{abstractions.ts,BuildFingerprint.ts}`
- Test: `packages/navigation-menus/__tests__/build/fingerprint.test.ts`

**Interfaces:**
- Produces:

```ts
export interface IBuildFingerprint {
    compute(menu: NavigationMenu): Promise<NavigationBuildFingerprint>;
    diff(stored: NavigationBuildFingerprint, current: NavigationBuildFingerprint): FingerprintChange[];
    /** Hashes of every registered type, node field and settings hashes, and one `fingerprint` call per type over all menus' nodes. */
    computeCurrent(menus: NavigationMenu[]): Promise<NavigationBuildFingerprint>;
    /**
     * Node types: the stored keys plus the registered types `menu`'s tree uses (collected inside BuildFingerprint with its
     * private `collectNodesByType`, `BuildFingerprint.ts:15`, so a type registered again after the build is a change). Contributions: the stored keys only. A stored key missing from `current` is a change.
     */
    diffStored(stored: NavigationBuildFingerprint, current: NavigationBuildFingerprint, menu: NavigationMenu): FingerprintChange[];
}
```

- [ ] **Step 1: Write the failing test** (fingerprint fixture of `buildNodeTypes.ts:109`, contributions keyed per model `{ [data.model]: hash }`): two menus using `testList`; `computeCurrent([m1, m2])` calls the type's `fingerprint` once with the nodes of both; `diffStored(compute(m1), computeCurrent([m1, m2]), m1)` is `[]`; a changed contribution for m1's model → `[{ part: "contributions", names: ["testList:<model>"] }]`; a node type unregistered after the build → `nodeTypes` change; a type the menu uses that was missing at build time and is registered afterwards → `nodeTypes` change; node field and settings changes as in `diff`. Run `yarn test:ddb packages/navigation-menus/__tests__/build/fingerprint.test.ts` — FAIL.
- [ ] **Step 2: Implement**; run — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): current build fingerprint across menus`

---

### Task 7: `GetCodeChanges` use case and query

**Files:**
- Create: `packages/navigation-menus/src/api/features/GetCodeChanges/{abstractions.ts,GetCodeChangesUseCase.ts,feature.ts}`
- Modify: `domain/constants.ts` (`MAX_CODE_CHANGE_SCAN = 500`), `NavigationMenusFeature.ts`, `graphql/NavigationBuildSchema.ts`, `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/useCases/codeChanges.test.ts` (new), `__tests__/graphql/build.test.ts`, `__tests__/useCases/permissions.test.ts`, `__tests__/useCases/codeChanges.measure.test.ts` (new, skipped without `NAV_MENUS_MEASURE`)

**Interfaces:**
- Consumes: `NavigationMenuPermissions.canRead("settings")`, `MenuBuildRepository.listPage(undefined, MAX_CODE_CHANGE_SCAN)`, `ListPublishedMenusRepository.execute(menuIds)`, `BuildFingerprint.computeCurrent` / `diffStored(stored, current, publishedMenu)` (each build with its published menu; used types collected in memory inside `BuildFingerprint`).
- Produces:

```ts
export interface CodeChangesStatus {
    builtMenus: number;          // scanned builds whose menu is published
    outdatedMenus: number;       // of those, with a non-empty diffStored
    changes: FingerprintChange[];// union per part, names merged, unique, sorted
    truncated: boolean;          // the page had a cursor
}
export interface IGetCodeChangesUseCase { execute(): Promise<Result<CodeChangesStatus, GetCodeChangesUseCase.Error>>; }
// Error = NavigationMenuNotAuthorizedError | NavigationMenuPersistenceError (a throwing `fingerprint` → NavigationMenuPersistenceError.from)
```

  New GraphQL: `type NavigationCodeChanges { builtMenus: Int! outdatedMenus: Int! changes: [NavigationMenuCodeChange!]! truncated: Boolean! }`, `type NavigationCodeChangesResponse { data: NavigationCodeChanges error: NavigationMenuError }`, `extend type NavigationMenusQuery { getCodeChanges: NavigationCodeChangesResponse! }`.

- [ ] **Step 1: Write the failing tests:** two built published menus, nothing changed → `{ builtMenus: 2, outdatedMenus: 0, changes: [] }`; the fixture contribution of one menu changes → `outdatedMenus: 1` with that contribution name; a node field registered after the build → both outdated, `nodeFields` once in `changes`; a type registered after the build that one menu uses → that menu outdated; an unpublished menu's leftover build is skipped; a recording type sees one `fingerprint` call; `truncated` with a `listPage` decorator returning a cursor; the GraphQL query returns the same and `NAVIGATION_MENU_NOT_AUTHORIZED` without settings read. Run `yarn test:ddb packages/navigation-menus/__tests__/useCases/codeChanges.test.ts` — FAIL.
- [ ] **Step 2: Implement**; run the three files — PASS; type gate.
- [ ] **Step 3: Measure** 500 builds × 200 nodes once with `NAV_MENUS_MEASURE=1` (seeded and timed out as in Task 4 Step 3; same budget; over it, lower `MAX_CODE_CHANGE_SCAN`); record for Task 22.
- [ ] **Step 4: Commit** — `feat(navigation-menus): code change status across built menus`

---

### Task 8: `PreviewListNodes` use case and query

**Files:**
- Create: `packages/navigation-menus/src/api/features/PreviewListNodes/{abstractions.ts,schema.ts,PreviewListNodesUseCase.ts,feature.ts}`
- Modify: `NavigationMenusFeature.ts`, `graphql/NavigationNodeTypesSchema.ts`, `__tests__/graphql/menuQueries.ts`, `__tests__/helpers/buildNodeTypes.ts` (`TestListNodeType` records the context of each `expand` call)
- Test: `packages/navigation-menus/__tests__/useCases/previewListNodes.test.ts` (new), `__tests__/graphql/menus.test.ts` (or a new `graphql/preview.test.ts`), `__tests__/useCases/permissions.test.ts`

**Interfaces:**
- Consumes: `NavigationMenuPermissions.canEdit("menu")` (Decision 6), `GetMenuUseCase` (latest, only with `menuId`), `GetNavigationSettingsRepository`, `MenuTreeValidator` (mode `"editor"`, tree = the input nodes with `children: []`; node shape is checked here), `NodeTypeRegistry`, `SettingsCascade.forMenu` / `forNode`, `resolveNodeUrl`, Task 1 `totalCount`.
- Produces:

```ts
export interface PreviewListNodesInput { menuId?: string; language?: string; nodes: NavigationMenuNode[]; }
export type ListPreviewUrlReason = "noUrl" | "unsafeUrl";   // type gave no URL | URL failed resolveNodeUrl
export interface ListPreviewNode { key: string; title: string; url: string | null; path: string | null; reason: ListPreviewUrlReason | null; }
export interface ListNodePreview {
    nodeId: string;
    nodes: ListPreviewNode[];                 // in expand order, empty or repeated keys skipped
    totalCount: number | null;
    queryError: NavigationNodeQueryError | null;
    issues: NavigationMenuValidationIssue[];  // validator issues of this node, plus type issues
}
export interface IPreviewListNodesUseCase {
    execute(input: PreviewListNodesInput): Promise<Result<ListNodePreview[], PreviewListNodesUseCase.Error>>;
}
// Error = NotAuthorized | Validation (schema.ts: `nodes` is an array of 1..MAX_LIST_NODES items, as `UpdateMenu/schema.ts:16` uses `z.array(z.any())`) | NotFound (menuId) | Persistence (expand throws)
```

  Settings: with `menuId` the menu's latest saved `settings` and `language` (input `language` ignored; unsaved drawer edits are not seen, Decision 6); without it `language` from the input and empty menu settings. A node whose type is unknown gets issue `{ path: "type", code: "unknownType" }`, a type without `expands` gets `{ path: "type", code: "notAList" }`; nodes with any issue are not expanded. One `expand` call per type, types in parallel. New GraphQL: `input NavigationListNodesPreviewInput { menuId: ID language: String nodes: [JSON!]! }`, `type NavigationListPreviewNode { key: String! title: String! url: String path: String reason: String }`, `type NavigationNodeQueryError { code: String! field: String! message: String! }`, `type NavigationMenuValidationIssue { path: String! nodeId: String code: String! message: String! }`, `type NavigationListNodePreview { nodeId: String! nodes: [NavigationListPreviewNode!]! totalCount: Int queryError: NavigationNodeQueryError issues: [NavigationMenuValidationIssue!]! }`, `type NavigationListNodePreviewResponse { data: [NavigationListNodePreview!] error: NavigationMenuError }`, `extend type NavigationMenusQuery { previewListNodes(input: NavigationListNodesPreviewInput!): NavigationListNodePreviewResponse! }`.

- [ ] **Step 1: Write the failing tests:** a menu with `baseUrl` `https://example.com`; preview of two unsaved `testList` nodes (`items` `/a`, `/b`, `javascript:x`, an item without URL, a repeated key; `totalCount: 9`) → URLs `https://example.com/a`, paths `/a`, the unsafe item `reason: "unsafeUrl"`, the URL-less item `reason: "noUrl"`, the repeat skipped, `totalCount: 9`; a `testList` without `totalCount` → `null`; `data.error` → `queryError` and no nodes; a node failing editor validation (missing title in `children` placement) → its issue, not expanded; `testLink` → `notAList`; unknown type → `unknownType`; the recording type sees one `expand` call holding both list nodes; without `menuId` and with `language: "de"` the recorded context has `language: "de"`; 0 nodes and 21 nodes → `NAVIGATION_MENU_VALIDATION_ERROR`; GraphQL returns the same shape; permissions: no menu access → not authorized, read-only (menu `r`) → not authorized. Run `yarn test:ddb packages/navigation-menus/__tests__/useCases/previewListNodes.test.ts` — FAIL.
- [ ] **Step 2: Implement**; run the files — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): list node preview query`

---

### Task 9: CMS entry lists report their match count

**Files:**
- Modify: `packages/navigation-menus-cms/src/api/features/ListPublishedCmsEntries/{abstractions.ts,ListPublishedCmsEntriesRepository.ts,ListPublishedCmsEntriesUseCase.ts}` (output `{ entries, totalCount }` from the CMS list `meta.totalCount`), `nodeTypes/CmsEntryListNodeType.ts` (`expand` sets `totalCount`)
- Test: `packages/navigation-menus-cms/__tests__/listPublishedCmsEntries.test.ts`, `__tests__/cmsEntryListNodeType.test.ts`

**Interfaces:**
- Produces:

```ts
export interface ListPublishedCmsEntriesOutput { entries: NavigationCmsEntry[]; totalCount: number; }
IListPublishedCmsEntriesRepository.execute(input: ListPublishedCmsEntriesInput): Promise<Result<ListPublishedCmsEntriesOutput, CmsNavigationEntriesError>>
```

- [ ] **Step 1: Write the failing tests:** five published entries, `limit: 2` → two entries, `totalCount: 5`; `expand` of a list node with `limit: 2` → two nodes, `totalCount: 5`; an invalid query → no `totalCount`. Run each file — FAIL.
- [ ] **Step 2: Implement**; run both files and `__tests__/build/cmsNodes.test.ts` — PASS; `yarn test:os` once for `listPublishedCmsEntries.test.ts` (record); type gate `navigation-menus-cms`.
- [ ] **Step 3: Commit** — `feat(navigation-menus-cms): entry lists report their match count`

---

### Task 10: Page lists report their match count

**Files:**
- Modify: `packages/navigation-menus-wb/src/api/features/ListPublishedPages/{abstractions.ts,ListPublishedPagesRepository.ts,ListPublishedPagesUseCase.ts}` (output `{ pages, totalCount }`), `nodeTypes/WbPageListNodeType.ts` (`expand` sets `totalCount`)
- Test: `packages/navigation-menus-wb/__tests__/listPublishedPages.test.ts`, `__tests__/wbPageListNodeType.test.ts`

**Interfaces:**
- Produces: `export interface ListPublishedPagesOutput { pages: NavigationPage[]; totalCount: number; }`; the repository and use case return it.

- [ ] **Step 1: Write the failing tests** as in Task 9 for pages (`path_startsWith: "/blog/"`, three matching pages, `limit: 1` → `totalCount: 3`). Run each — FAIL.
- [ ] **Step 2: Implement**; run both files and `__tests__/build/websiteBuilderNodes.test.ts` — PASS; `yarn test:os` once for `listPublishedPages.test.ts` (record); type gate `navigation-menus-wb`.
- [ ] **Step 3: Commit** — `feat(navigation-menus-wb): page lists report their match count`

---

### Task 11: Admin package wiring and admin test spike

**Files:**
- Modify: `packages/navigation-menus/package.json` (`exports` gains `"./admin/*": "./admin/*"` before `"./*"`; dependencies `@webiny/admin-ui`, `@webiny/app`, `@webiny/app-admin`, `@webiny/icons`, `@webiny/languages`, `@webiny/react-properties`, `mobx`, `mobx-react-lite`, `react-dom`, versions as in `packages/webhooks/package.json`; devDependency `@testing-library/react` as in `packages/app-admin/package.json`), `src/NavigationMenus.tsx` (`<Admin.Extension src={import.meta.dirname + "/admin/Extension.js"} />` inside `FeatureFlag.CanUseNavigationMenus`, comment updated to "API or Admin build")
- Create: `src/admin/Extension.tsx` (`export { NavigationMenusAdmin as Extension } from "./NavigationMenusAdmin.js";`), `src/admin/NavigationMenusAdmin.tsx` (empty fragment for now; Tasks 12–19 fill it), spike files `src/admin/spike.test.ts` and `src/admin/spike.test.tsx` (deleted in Step 3)
- Regenerated: `tsconfig*.json` (`node scripts/generateTsConfigsInPackages.js`)

**Interfaces:**
- Produces: `export const NavigationMenusAdmin: () => React.JSX.Element`.

- [ ] **Step 1:** Edit; `yarn > /dev/null 2>&1`; `node scripts/generateTsConfigsInPackages.js`; `yarn adio 2>&1 | tail -5`; `yarn webiny sync-dependencies 2>&1 | tail -5`.
- [ ] **Step 2: Spike** (I7): `spike.test.ts` (node) imports `createPermissionSchema` from `@webiny/app-admin/exports/admin/security.js` and asserts it is a function; `spike.test.tsx` (`// @vitest-environment jsdom`) renders `ListView` from `@webiny/app-admin/components/ListView/index.js` with a real `ListPresenter` (`@webiny/app-admin/presentation/listPresenter/ListPresenter.js`) over a two-row `LocalDataSource` subclass and finds both rows with `@testing-library/react` (Tasks 18 and 19 depend on both loading under jsdom). Run each with `yarn test:ddb <path>`. If either fails because of the storage presets' setup files or the environment, find the working command (for example a separate vitest project / config for `src/admin` without presets, as `app-file-manager/vitest.config.ts`) and add it; record the working command for node and jsdom admin tests in this plan's Global Constraints "Tests" line (plan edit in the same commit) so Tasks 12–19 use it.
- [ ] **Step 3:** Delete the spike files; type gate; `yarn build -p @webiny/navigation-menus 2>&1 | tail -30`; `yarn test:ddb packages/navigation-menus/__tests__/exports.test.ts` (unchanged, API-only) — PASS.
- [ ] **Step 4: Commit** — `feat(navigation-menus): admin extension wiring`

---

### Task 12: Admin permissions

**Files:**
- Create: `src/admin/permissions.ts` (`NAVIGATION_MENU_PERMISSIONS_SCHEMA` via `createPermissionSchema` from `@webiny/app-admin/exports/admin/security.js`, same config as `src/api/permissions.ts`), `src/admin/features/NavigationMenuPermissions/{abstractions.ts,feature.ts}` (`createPermissionsAbstraction` / `createPermissionsFeature`), `src/admin/presentation/security/HasPermission.tsx` (`createHasPermission`), `src/admin/presentation/security/usePermissions.ts` (`createUsePermissions`)
- Modify: `src/admin/NavigationMenusAdmin.tsx` (`RegisterFeature` of the permissions feature; `AdminConfig` `Security.Permissions name="navigationMenus" title="Navigation menus" description="Manage navigation menu permissions." icon=<nav icon of Task 14> schema=...` — wording per Decision 13)
- Test: `packages/navigation-menus/src/admin/permissions.test.ts` (new)

**Interfaces:**
- Produces: `NAVIGATION_MENU_PERMISSIONS_SCHEMA`; `NavigationMenuPermissions` (abstraction; `Interface = Permissions<typeof NAVIGATION_MENU_PERMISSIONS_SCHEMA>`: members per the schema — `canRead`, `canCreate`, `canEdit`, `canDelete` for `"menu" | "settings"`, `canPublish` / `canUnpublish` for `"menu"` only, since `settings` has no `pw`, `api/permissions.ts:14-19`); `HasPermission`; `usePermissions`.

- [ ] **Step 1: Write the failing test:** the admin schema `toEqual` the API schema (`~/api/permissions.js`). Run it with the Task 11 admin command — FAIL.
- [ ] **Step 2: Implement**; run — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): admin permissions`

---

### Task 13: Admin extension point (registration only, not public)

**Files:**
- Create: `src/admin/config/NavigationMenusConfig.tsx` (`createConfigurableComponent<NavigationMenusConfigData>("NavigationMenus")`; exports `NavigationMenusConfig` = scoped `Config` with `NodeType`, `SettingsField`; `NavigationMenusWithConfig` = `base.WithConfig`), `src/admin/config/NodeType.tsx`, `src/admin/config/SettingsField.tsx` (each `makeDecoratable` + `Property` tree + `createDecoratorFactory`, as `app-website-builder/src/presentation/redirects/RedirectList/configs/Browser/Filter.tsx`), `src/admin/config/useNavigationMenusConfig.ts`, `src/admin/config/types.ts` (the config types below)
- Test: `packages/navigation-menus/src/admin/config/NavigationMenusConfig.test.tsx` (new, `// @vitest-environment jsdom`)
- Not in 7a (Decision 8): `src/exports/admin/navigation-menus.ts`, `form` / `input` component props and their prop types; `__tests__/exports.test.ts` is not changed.

**Interfaces:**
- Produces:

```ts
export interface NodeTypeConfig { type: string; icon?: React.ReactElement; description?: string; }   // 7b adds the form contract
export interface SettingsFieldConfig { key: string; }   // exact or with `*` segments, as the API settings keys; 7d adds the input contract
export interface NodeTypeProps { type: string; icon?: React.ReactElement; description?: string; remove?: boolean; before?: string; after?: string; }
export interface SettingsFieldProps { settingKey: string; remove?: boolean; }
export interface NavigationMenusConfigData { nodeTypes: NodeTypeConfig[]; settingsFields: SettingsFieldConfig[]; }
export function useNavigationMenusConfig(): NavigationMenusConfigData;   // arrays never undefined
```

- [ ] **Step 1: Write the failing test:** render `<NavigationMenusWithConfig>` with `<NavigationMenusConfig><NavigationMenusConfig.NodeType type="group" description="No link." /><NavigationMenusConfig.NodeType type="external" /><NavigationMenusConfig.SettingsField settingKey="cms.models.*.entryUrlTemplate" /></NavigationMenusConfig>` and a probe calling `useNavigationMenusConfig()` → node types `["group", "external"]` in order with the description, one settings field with its key; a second `Config` with `NodeType type="external" remove` removes it; `after="group"` places a new type after `group`; with no config both arrays are `[]`. Run it with the Task 11 jsdom command — FAIL.
- [ ] **Step 2: Implement**; run it and `__tests__/exports.test.ts` — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): admin extension point for node types and settings fields`

---

### Task 14: Routes, nav entry, placeholders

**Files:**
- Create: `src/admin/routes.ts`, `src/admin/NavigationMenusRoutes.tsx` (as `webhooks/src/admin/WebhookRoutes.tsx`: list and editor routes inside `<HasPermission entity="menu">`, the settings route inside `<HasPermission entity="settings">`; each `Route` element is `<AdminLayout title=...>` + breadcrumb root "Navigation" + view; `Menu` "Navigation" (top-level `Menu.Item`, icon `@webiny/icons/account_tree.svg` (designer answer 9; a Navigation glyph for `@webiny/icons` is a roadmap plan-later item), inside the `menu` permission) with child `Menu.Link` "Menus" `pinnable`; no "Settings → Navigation" entry until 7d, Decision 9), `src/admin/presentation/Placeholder/components/PlaceholderView.tsx` (admin-ui `EmptyState` titled with the screen name; removed by 7b / 7d), `src/admin/routes.test.ts`
- Modify: `src/admin/NavigationMenusAdmin.tsx` (`<NavigationMenusRoutes />`), `src/admin/index.ts` (new: `export { Routes } from "./routes.js";` only)

**Interfaces:**
- Produces:

```ts
export const Routes = {
    List: new Route({ name: "NavigationMenus/List", path: "/navigation/menus" }),
    Editor: new Route({ name: "NavigationMenus/Editor", path: "/navigation/menus/editor",
        params: zod => ({ menuId: zod.string(), language: zod.string().optional() }) }),
    Settings: new Route({ name: "NavigationMenus/Settings", path: "/navigation/settings" })
};
```

  The list route element is the placeholder until Task 19.

- [ ] **Step 1: Write the failing test** `routes.test.ts`: the three paths; `Editor` accepts `{ menuId: "m1", language: "de" }` and `{ menuId: "m1" }`, rejects `{}`. Run it with the Task 11 admin command — FAIL.
- [ ] **Step 2: Implement**; run — PASS; type gate; build.
- [ ] **Step 3: Commit** — `feat(navigation-menus): admin routes and navigation entry`

---

### Task 15: Gateway error and `ListMenuSummaries` admin feature

**Files:**
- Create: `src/admin/domain/NavigationMenuGatewayError.ts`, `src/admin/domain/MenuSummary.ts` (DTO types below), `src/admin/features/ListMenuSummaries/{abstractions.ts,ListMenuSummariesGateway.ts,ListMenuSummariesUseCase.ts,feature.ts,index.ts}`
- Test: `src/admin/features/ListMenuSummaries/ListMenuSummariesGateway.test.ts`, `ListMenuSummariesUseCase.test.ts`

**Interfaces:**
- Consumes: `MainGraphQLClient` (`@webiny/app/features/mainGraphQLClient/index.js`; call shape as `background-tasks/src/admin/features/updateBackgroundTaskSettings/UpdateBackgroundTaskSettingsGateway.ts:35-50`), Task 5 query.
- Produces:

```ts
export interface NavigationMenuGatewayErrorInput { code: string; message: string; data: Record<string, unknown> | null; }
export class NavigationMenuGatewayError extends BaseError<Record<string, unknown> | null> {
    readonly code: string;                                  // abstract in BaseError: assigned in the constructor from input.code
    constructor(input: NavigationMenuGatewayErrorInput);
}
// src/admin/domain/MenuSummary.ts: MenuSummary, MenuSummaryBuild, MenuSummaryDuplicate, MenuSummaryIssues, MenuSummaryTranslation, MenuSummaryIdentity, MenuSummaryBuildError — the Task 5 GraphQL fields, optional ones as `T | null`
export interface MenuSummaryList { items: MenuSummary[]; truncated: boolean; }
export interface IListMenuSummariesGateway { execute(): Promise<MenuSummaryList>; }      // throws NavigationMenuGatewayError
export interface IListMenuSummariesUseCase { execute(): Promise<MenuSummaryList>; }
```

  Abstraction names `NavigationMenus/ListMenuSummariesGateway`, `NavigationMenus/ListMenuSummariesUseCase`; feature `NavigationMenus/ListMenuSummaries` registers the use case and the gateway (`inSingletonScope`) and resolves `{ useCase }`.

- [ ] **Step 1: Write the failing tests:** gateway with a fake `MainGraphQLClient` — sends the `listMenuSummaries` query, maps `data`; an envelope `error: { code: "NAVIGATION_MENU_NOT_AUTHORIZED", ... }` throws `NavigationMenuGatewayError` with that `code`; a transport error is rethrown as `NavigationMenuGatewayError` with a non-empty `code`. Use case passes the gateway result through. Run each with the Task 11 admin command — FAIL.
- [ ] **Step 2: Implement**; run — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): admin menu summaries gateway`

---

### Task 16: `DeleteMenu` admin feature

**Files:**
- Create: `src/admin/features/DeleteMenu/{abstractions.ts,DeleteMenuGateway.ts,DeleteMenuUseCase.ts,feature.ts,index.ts}`
- Test: `src/admin/features/DeleteMenu/DeleteMenuGateway.test.ts`

**Interfaces:**
- Produces: `IDeleteMenuGateway.execute(menuId: string): Promise<void>` and `IDeleteMenuUseCase.execute(menuId: string): Promise<void>` (mutation `navigationMenus { deleteMenu(menuId) { data error { code message data } } }` through `MainGraphQLClient`; an envelope error throws `NavigationMenuGatewayError`).

- [ ] **Step 1: Write the failing test:** success resolves; `NAVIGATION_MENU_HAS_COPIES` with `data: { copyIds: ["c1"] }` throws an error whose `code` and `data.copyIds` survive. Run with the Task 11 admin command — FAIL.
- [ ] **Step 2: Implement**; run — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): admin delete menu gateway`

---

### Task 17: Row state helpers (pure, admin)

**Files:**
- Create: `src/admin/presentation/MenuList/menuStatusState.ts`, `menuBuildState.ts`, `menuTranslationState.ts`, `menuRowState.test.ts`

**Interfaces:**
- Produces:

```ts
export type MenuStatusKind = "duplicationIncomplete" | "duplicating" | "identifierInUse" | "changesPending" | "published" | "unpublished" | "draft";
export const menuStatusState = (summary: MenuSummary): MenuStatusKind;   // that priority order; duplicationIncomplete = duplicating && !duplicate.running (designer answer 12)
export type MenuBuildState =
    | { kind: "duplicating"; created: number; total: number }
    | { kind: "building" }
    | { kind: "failed" }                                                 // this menu's own build.error
    | { kind: "built"; builtAt: string }
    | { kind: "notBuilt" };                                              // that priority order, per row (designer answer 7); named interfaces per variant in the file
export const menuBuildState = (summary: MenuSummary): MenuBuildState;
export interface MenuGroupBuildFailures { failed: number; total: number; }
/** Originals only (root with copies and failedLanguages > 0), else null: the group summary is not repeated on every row (designer answer 7). */
export const menuGroupBuildFailures = (summary: MenuSummary): MenuGroupBuildFailures | null;
export type MenuTranslationState =
    | { kind: "notEditableYet" }            // duplicating
    | { kind: "original" }                  // root with copies
    | { kind: "noCopies" }                  // root without copies
    | { kind: "broken"; count: number }     // copy, issues.broken > 0
    | { kind: "progress"; percent: number; toTranslate: number }   // copy, nodes > 0 and needs + missing > 0; percent = round(translated / nodes * 100); "n to translate" also for a live publish-mode copy (designer answer 16)
    | { kind: "upToDate" };                // copy, otherwise (needs + missing = 0, or nodes = 0); named interfaces per variant in the file
export const menuTranslationState = (summary: MenuSummary): MenuTranslationState;
```

- [ ] **Step 1: Write the failing test** with one case per variant and the priority overlaps (a duplicating row with a slug conflict → `duplicating`; a stopped duplicate (`running: false`) → `duplicationIncomplete`; a building group with a failure → `building`; a copy with its own `build.error` → `failed`, its sibling → `built`; `menuGroupBuildFailures` → `{ failed: 1, total: 3 }` on the original, `null` on its copies and on an original without failures; a copy with a broken node and untranslated nodes → `broken`; `nodes: 40, translated: 28` → `percent: 70`, `toTranslate: 12`; a copy with `nodes: 0` → `upToDate`, no `NaN`). Run with the Task 11 admin command — FAIL.
- [ ] **Step 2: Implement**; run — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): menu list row states`

---

### Task 18: Menu list data source and presenter

**Files:**
- Create: `src/admin/presentation/MenuList/{abstractions.ts,MenuSummaryDataSource.ts,MenuListPresenter.ts,feature.ts,index.ts,MenuListPresenter.test.ts}`

**Interfaces:**
- Consumes: `ListPresenter` (`@webiny/app-admin/presentation/listPresenter/abstractions.js`, injected as in `webhooks/src/admin/presentation/WebhookList/WebhookListPresenter.ts`), `LocalDataSource` (`.../listPresenter/LocalDataSource.js`), `ListMenuSummariesUseCase`, `DeleteMenuUseCase`, `NavigationMenuPermissions`, `[ListLanguagesUseCase, { optional: true }]` (`@webiny/languages/admin/features/listLanguages/abstractions.js`), Task 17 helpers.
- Produces:

```ts
export type MenuStatusFilter = "all" | "draft" | "published" | "changesPending" | "needsAttention";
export interface MenuListFilters { status?: MenuStatusFilter; language?: string; }   // ListPresenter filter keys; "all" / "All languages" clear the key (ListPresenter.ts:67-69)
export const NO_LANGUAGE_FILTER = "none";                            // the "No language" option, last in the list (designer answer 6)
export interface MenuModifiedState { bySync: boolean; name: string | null; savedOn: string; }
export interface MenuListRow {
    id: string; title: string; slug: string; savedOn: string;        // sort / search fields
    summary: MenuSummary; languageLabel: string;                      // "Any language" without a language; LanguageDto name when known, else the code
    status: MenuStatusKind; build: MenuBuildState; groupBuildFailures: MenuGroupBuildFailures | null; translation: MenuTranslationState;
    context: boolean;                                                 // root kept only as context by a filter: muted, no status tag (designer answer 5)
    modified: MenuModifiedState; canOpen: boolean; canDelete: boolean; deleteDisabledReason: string | null;
    copies: MenuListRow[];                                            // roots only; [] on copies and orphan copies
}
export class MenuSummaryDataSource extends LocalDataSource<MenuListRow> {
    query(params: IDataSourceQuery): Promise<void>;                   // keeps params.filters in its own observable, then super.query({ ...params, filters: undefined }):
                                                                      // a filter change does not load (LocalDataSource.ts:79-117), a repeated query (refresh) does
    protected get items(): MenuListRow[];                             // grouped rows after the kept status / language filters, minus hidden ids
    protected load(): Promise<void>;                                  // one listMenuSummaries call; languages in parallel, once
    protected searchIn(row: MenuListRow): Array<string | null | undefined>;   // titles and slugs of the root and its copies
    hide(menuId: string): void;                                       // for the session
    readonly truncated: boolean;
    readonly languageOptions: MenuLanguageOption[];                   // known languages, then { code: NO_LANGUAGE_FILTER, label: "No language" }
}
export interface MenuLanguageOption { code: string; label: string; }
export interface MenuDeleteBlockedCopy { menuId: string; title: string; languageLabel: string; }
export interface MenuDeleteConfirmState { kind: "confirm"; menuId: string; title: string; deleting: boolean; error: string | null; }
export interface MenuDeleteBlockedState { kind: "blocked"; menuId: string; title: string; copies: MenuDeleteBlockedCopy[]; }
export type MenuDeleteDialogState = MenuDeleteConfirmState | MenuDeleteBlockedState;
export interface MenuListPermissions { canRead: boolean; canCreate: boolean; canDelete: boolean; canReadSettings: boolean; }
export interface MenuListViewModel {
    list: IListViewModel<MenuListRow>;                                // rows, search, sort, filters, empty, emptyWithFilters, loading, error from ListPresenter
    truncated: boolean; languageOptions: MenuLanguageOption[];
    permissions: MenuListPermissions; deleteDialog: MenuDeleteDialogState | null;
    expanded: Record<string, boolean>;                                // DataTable `expanded` (controlled, `DataTable.subRows.test.tsx:106-126`); groups with a context root are expanded
}
export interface IMenuListPresenter {
    vm: MenuListViewModel;
    actions: ListPresenter.Actions;                                   // the list presenter's own object, passed to ListView as is (it calls loadMore, filter.clear, ...)
    refresh(): Promise<void>;
    requestDelete(menuId: string): void; confirmDelete(): Promise<void>; closeDeleteDialog(): void;
    setExpanded(expanded: Record<string, boolean>): void;
}
```

  Pinned behaviour: one `listMenuSummaries` call per load and refresh, none on search, filter or sort (search and sort answered by `LocalDataSource`, filters by the `query` override); `ListPresenter` config `itemLabel: { singular: "menu", plural: "menus" }`; a language list failure leaves codes as labels; roots = summaries that are roots or have no group, plus copies whose `rootMenuId` matches no loaded summary (top-level, Decision 1); copies attach by `rootMenuId`, sorted by language label; filters per Decision 10 (`draft` = status kind `draft` or `unpublished`, designer answer 4; `published` = published without pending changes; language `de` keeps groups with a `de` member and excludes language-less menus; `NO_LANGUAGE_FILTER` keeps language-less menus; a kept root that does not match itself gets `context: true` and its group is expanded, designer answer 5); search per Decision 10 (case-insensitive, title and slug of root and copies); default sort `title` `ASC` via `initialSort`; `canOpen = !duplicating`; delete needs `canDelete("menu")` (reason "You are not allowed to delete menus.") and not duplicating (reason "This menu is being duplicated."); a root with `copyCount > 0` opens `blocked`; `confirmDelete` on success hides the row (`dataSource.hide`), closes and refreshes; on `NAVIGATION_MENU_HAS_COPIES` switches to `blocked` with copies from `data.copyIds` (an id not in the summaries shows its id as title); on another error keeps the dialog with `error` = message. Assistant context through `ListPresenter`'s `assistant` config (`view: () => "Navigation menus"`, `rowTitle`, `rowId`), not by hand.

- [ ] **Step 1: Write the failing test** (as `webhooks/src/admin/presentation/WebhookDeliveriesPage/WebhookDeliveriesPagePresenter.test.ts`: real `ListPresenter`, fake use cases with `vi.fn`): grouping; `vm.list.meta.totalCount` counts shown roots; an orphan copy is a top-level row; each status filter on a fixture of six summaries (an `unpublished` menu under Draft); a copy-only status match keeps its root with `context: true`, expands the group and hides the other copies; language filter `de`; "No language" keeps only language-less menus and is the last option; search on a copy's slug keeps the group; sort by `savedOn` `DESC`; the list use case called once across search / filter / sort (through `presenter.actions`), and again on `refresh()`; status "all" clears the key and `emptyWithFilters` stays false; `empty` vs `emptyWithFilters` from the list view model; language labels with and without `ListLanguagesUseCase`; delete: confirm → success → the row stays hidden after a refresh whose fake still returns it; root with copies → blocked without a request; server `NAVIGATION_MENU_HAS_COPIES` → blocked with server ids; other error stays; delete disabled reasons. Run with the Task 11 admin command — FAIL.
- [ ] **Step 2: Implement** (`makeAutoObservable(this, { vm: computed })`); run — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): menu list data source and presenter`

---

### Task 19: Menu list views

**Files:**
- Create: `src/admin/presentation/MenuList/components/{MenuListView.tsx,MenuListTable.tsx,MenuStatusCell.tsx,MenuBuildCell.tsx,MenuTranslationCell.tsx,MenuModifiedCell.tsx,MenuRowActions.tsx,MenuListFilters.tsx,MenuListEmpty.tsx,DeleteMenuDialog.tsx,DeleteMenuBlockedDialog.tsx}`, `MenuListView.test.tsx` (jsdom)
- Modify: `src/admin/NavigationMenusAdmin.tsx` (`RegisterFeature` for `ListMenuSummariesFeature`, `DeleteMenuFeature`, `MenuListPresenterFeature`), `src/admin/NavigationMenusRoutes.tsx` (list route renders `MenuListView`)

**Interfaces:**
- Consumes: Task 18 presenter (`useFeature(MenuListPresenterFeature)` as `WebhookListView.tsx`), `ListView` (`@webiny/app-admin/components/ListView/index.js`: `ListView` with `list={vm.list}`, `actions={presenter.actions}`, `namespace="navigationMenus.menuList"`, `showingFilters={true}` (filters always shown, no toggle), and the parts as its `header` / `filters` / `content` / `bottomBar` props: `ListView.Header`, `ListView.Filters`, `ListView.Content`, `ListView.BottomBar`), admin-ui `Alert`, `Routes`, `HasPermission`, `@webiny/admin-ui` components named in the Tech Stack, `TimeAgo` for relative times, `useConfirmationDialog` only if it can host the blocked list (else admin-ui `Dialog`). No layout class is written in the package.
- Produces: `export const MenuListView: () => React.JSX.Element` (an `observer`).

  Layout and words from the `MenuList` artboard: `ListView.Header` title "Menus" with `title.icon` = the nav icon of Task 14, no `filtersToggle`, search placeholder "Search menus", actions settings `IconButton` "Navigation settings" (→ `Routes.Settings`, shown with `canReadSettings`) and primary "New menu" (opens the Task 20 dialog; without `canCreate` disabled with the tooltip "You are not allowed to create menus."); no table settings cog (designer answer 2); `ListView.Filters`: form-bound filter elements (`{ name, element }` inside its `@webiny/form` `Form`, `ListViewFilters.tsx:21-45`): `status` → `SegmentedControl` "Status" All / Draft / Published / Changes pending / Needs attention, `language` → `Select` ("All languages" first, the languages, "No language" last, designer answer 6); "All" and "All languages" clear the key; `ListView.Content`: when `vm.truncated`, an admin-ui `Alert` (`type="info"`, `variant="subtle"`) above the `DataTable` with "Showing the first 1,000 menus. Search or filter to find the others." (designer answer 10), then the `DataTable` columns Title (sortable; root: bold title + `Tag` "n copies"), Identifier (`Code`), Language, Status (`Tag`: Draft, Unpublished (neutral, same variant as Draft, designer answer 4), Published, Changes pending, Identifier in use, Duplicating…, Duplication incomplete (designer answer 12; its ghost "Retry" button in the same cell lands in 7e); none on a `context` row), Build (per row, designer answer 7: `Tag` "Built <time>" / `Loader` + "Building…" / `Loader` + "Duplicating… n of m" / `Tag` "Build failed" / text "Not built"; the original additionally shows `groupBuildFailures` as "n of m languages failed"), Translation (text "Original" / `ProgressBar` + "n to translate" (also a live publish-mode copy with untranslated titles, designer answer 16) / `Tag` "Up to date" / `Tag` "n broken" / text "No copies" / "Not editable yet"), Modified ("<name> · <time>" or "Sync · <time>"; sortable); a `context` row renders its title and cells as `Text className="text-neutral-strong"` (Global Constraints exception, designer answer 5); row menu "Menu actions" `DropdownMenu` (designer answer 1): Open → `Routes.Editor` `{ menuId }`, then Delete last with `variant="destructive"` (`admin-ui/src/DropdownMenu/components/DropdownMenuItem.tsx:14`); on an original with copies Delete stays enabled and opens the blocked dialog; the later items arrive with their features (Menu settings 7d; Language copies, originals only, 7e; Rebuild 7b; separator; Duplicate as new menu 7e; Detach, copies only, 7e; separator before Delete; "Retry duplicate" first on a stopped duplicate, 7e); copies via `getSubRows`, `expanded={vm.expanded}` / `onExpandedChange={presenter.setExpanded}`; `ListView.BottomBar meta={{ itemLabel: { singular: "menu", plural: "menus" } }}` unchanged (its built-in "Showing x out of y menus."; no copies count, designer answer 10); empty `EmptyState` "No menus yet", description from the design, action "New menu" (as in the header; no "Read the docs", Decision 13). Colors are `Tag` variants named in the design only. Dialog texts: blocked dialog title "<title> can't be deleted yet", body and footer hint from the Lifecycle artboard; confirm dialog (designer answer 11): title "Delete <Menu title>?", body "This permanently deletes the menu and all its revisions. If it's published, it's removed from the website, and anything that loads `<identifier>` gets no menu. This can't be undone." (`<identifier>` in `Code`), actions Cancel / "Delete menu" (`Button variant="destructive"`).

- [ ] **Step 1: Write the failing test** `MenuListView.test.tsx` (jsdom, Task 11 command, fake use cases): a root with two copies renders collapsed and shows both copies after the expand toggle; a truncated list shows the info `Alert` with the designer text; a status filter matching only a copy shows the original without a status tag and with muted text, expanded; the row menu lists Open then Delete; without `canDelete` the row menu's Delete is disabled and its tooltip says "You are not allowed to delete menus."; the confirm dialog shows the designer title, body with the identifier and "Delete menu"; a stopped duplicate shows "Duplication incomplete". Run — FAIL.
- [ ] **Step 2: Implement** the views; run — PASS; `yarn build -p @webiny/navigation-menus 2>&1 | tail -30`; type gate; rerun the Task 17 and 18 test files — PASS.
- [ ] **Step 3: Commit** — `feat(navigation-menus): menu list screen`

---

### Task 20: "New menu" dialog

Designer answer 3; in 7a by controller ruling (a list-screen action).

**Files:**
- Create: `src/admin/features/CreateMenu/{abstractions.ts,CreateMenuGateway.ts,CreateMenuUseCase.ts,feature.ts,index.ts}`, `src/admin/features/CheckMenuSlug/{abstractions.ts,CheckMenuSlugGateway.ts,CheckMenuSlugUseCase.ts,feature.ts,index.ts}`, `src/admin/domain/slugFromTitle.ts`, `src/admin/presentation/NewMenu/{abstractions.ts,NewMenuPresenter.ts,feature.ts,index.ts,NewMenuPresenter.test.ts}`, `src/admin/presentation/NewMenu/components/NewMenuDialog.tsx`, gateway tests `CreateMenuGateway.test.ts`, `CheckMenuSlugGateway.test.ts`
- Modify: `src/admin/NavigationMenusAdmin.tsx` (`RegisterFeature` for the three features), `src/admin/presentation/MenuList/components/MenuListView.tsx` (header and empty-state "New menu" open the dialog)

**Interfaces:**
- Consumes: `MainGraphQLClient` (Decision 7), the existing API operations `checkMenuSlug(slug: String!, groupId: ID)` → `{ available, takenBy { groupId rootMenuId title } }` (`canRead("menu")`) and `createMenu(input: { title, slug, language })` → `NavigationMenuWriteResult` (`canCreate("menu")`, `NAVIGATION_MENU_SLUG_TAKEN` on a race, `CreateMenuUseCase.ts:42, 84-89`), `[ListLanguagesUseCase, { optional: true }]` directly (no own gateway, as Task 18), `NavigationMenuPermissions`, `SLUG_PATTERN` (`src/api/domain/constants.ts:14`, pure).
- Produces:

```ts
export interface CreateMenuInput { title: string; slug: string; language: string | null; }
export interface ICreateMenuGateway { execute(input: CreateMenuInput): Promise<string>; }        // the new menuId; throws NavigationMenuGatewayError
export interface ICreateMenuUseCase { execute(input: CreateMenuInput): Promise<string>; }
export interface MenuSlugCheck { available: boolean; takenByTitle: string | null; }
export interface ICheckMenuSlugGateway { execute(slug: string): Promise<MenuSlugCheck>; }
export interface ICheckMenuSlugUseCase { execute(slug: string): Promise<MenuSlugCheck>; }
export const slugFromTitle = (title: string): string;   // lowercase, non [a-z0-9] runs → "-", trimmed, max 64; matches SLUG_PATTERN or is ""
export type NewMenuIdentifierState =
    | { kind: "missing" } | { kind: "invalid" } | { kind: "checking" }
    | { kind: "available" } | { kind: "taken"; takenByTitle: string } | { kind: "error"; message: string };
export interface NewMenuViewModel {
    open: boolean; title: string; identifier: string; identifierEdited: boolean;
    identifierState: NewMenuIdentifierState; language: string | null; languageOptions: MenuLanguageOption[];
    creating: boolean; error: string | null; canSubmit: boolean;
}
export interface INewMenuPresenter {
    vm: NewMenuViewModel;
    open(): void; close(): void;
    setTitle(title: string): void; setIdentifier(identifier: string): void; setLanguage(language: string | null): void;
    submit(): Promise<string | null>;                                  // the new menuId, null on failure
}
```

  Dialog (designer answer 3): admin-ui `Dialog size="md"` (admin-ui has no `Modal`; `md` is its medium width, `DialogContent.tsx:15-24`), title "New menu", description "The website loads a menu by its identifier."; fields Title (required), Identifier (required; filled with `slugFromTitle(title)` until the user edits it, then left alone; below it "Checking…" / "Available" / "<Menu> already uses this identifier." with `<Menu>` = `takenByTitle`), Language (optional `Select`, default "Any language" = `null`, then the languages; note "Pick a language if you'll make language copies later."; without `ListLanguagesUseCase` only "Any language"); actions Cancel / "Create menu" (primary), disabled while the identifier is missing, invalid, being checked or taken (`canSubmit`). The check runs 300 ms after the last identifier change and only for an identifier that matches `SLUG_PATTERN`; a response for an older identifier is ignored. Text not given by the designer (placeholders, to the designer through design-ask): invalid identifier "Use lowercase letters, numbers and hyphens."; a failed check or create shows the error message in a danger `Alert` inside the dialog. A `NAVIGATION_MENU_SLUG_TAKEN` from `createMenu` re-runs the check (to name the owner) and shows the taken state. On success the dialog closes and the view calls `goToRoute(Routes.Editor, { menuId })` (`useRouter`, as `webhooks/src/admin/presentation/WebhookList/components/CreateWebhookButton.tsx:9-15`), the 7b placeholder until then. "New menu" needs `canCreate("menu")` (Task 19 tooltip otherwise).

- [ ] **Step 1: Write the failing tests:** gateways with a fake `MainGraphQLClient` — `checkMenuSlug` maps `takenBy.title`; `createMenu` sends `{ title, slug, language }` and returns `menu.menuId`; an envelope error throws `NavigationMenuGatewayError` with its `code`. `slugFromTitle("Main menu – EN!")` → `"main-menu-en"`, `""` for `"!!"`. `NewMenuPresenter.test.ts` (fake timers, fake use cases): typing a title fills the identifier; after editing the identifier a title change leaves it; states missing → checking → available, taken ("<Menu>" from `takenByTitle`), invalid (no check call), check error; two quick edits → one check call for the last identifier; a slow response for an old identifier does not overwrite the newer state; `canSubmit` false while missing / invalid / checking / taken, true when available with a title; language default `null` and options with and without `ListLanguagesUseCase`; submit success returns the `menuId` and closes; `NAVIGATION_MENU_SLUG_TAKEN` → taken; another error stays open with `error`. Run each with the Task 11 admin command — FAIL.
- [ ] **Step 2: Implement** (`makeAutoObservable`; the debounce timer lives in the presenter and is cleared on close); run — PASS; build; type gate; rerun `MenuListView.test.tsx` — PASS.
- [ ] **Step 3: Commit** — `feat(navigation-menus): new menu dialog`

---

### Task 21: Deployed-environment seed, checks and browser verification

**Files:**
- Create: `packages/navigation-menus/__tests__/deployed/seedMenuListStates.ts` (not a `*.test.ts`, so `testing/vitest.project.ts`'s pattern `/{__tests__,src}/**/*.{test,test-d}.[jt]s?(x)` never picks it up; not shipped, because the build compiles `src` only, `tsconfig.build.json` `include: ["src"]`, and the package publishes from `dist`), `packages/navigation-menus/__tests__/deployed/README.md`

**Interfaces:**
- Produces: a script run with `WEBINY_API_URL=<graphql url> WEBINY_API_KEY=<key> yarn tsx packages/navigation-menus/__tests__/deployed/seedMenuListStates.ts [--prefix <p>]` that calls the deployed GraphQL API (`createMenu`, `updateMenu`, `publishMenu`, `createMenuCopy`) and prints the ids it created. No secret, URL or key in the file; it exits with a message when either variable is missing. Every title and slug carries the prefix (default `seed-<timestamp>`) so runs do not collide.
- States it creates (all reachable through the public API): a root with two language copies; a published menu with unpublished changes (`changesPending`); a published menu with a list node whose query is invalid (`queryInvalid` node issue → "Needs attention"; an invalid query is a node issue, not a build error, `MenuBuilder.ts`); a languageless menu; a plain draft.
- Not seedable, covered by tests (the README says so): a failed language (`buildErrors[menuId]` is written only when a build throws or its save fails, or for same-language losers, `BuildGroupTask.ts:479-486, 543-575` — Task 4 test); a duplicating group (`duplicateMenuGroup` finishes on a deployed environment before a script can observe it; stopping it is not in the public API — Task 4 test); a slug conflict (`createMenu` rejects a taken slug, `CreateMenuUseCase.ts:84-89`; the conflict is set only when another group holds the build key, `BuildGroupTask.ts:458-463` — Task 4 test). Step 1 re-checks each against the API first; one found reachable after all moves to the seeded list.
- README: what the script is for (browser and designer checks of 7a–7e; CI has no deployed env, the API is verified by tests), prerequisites (deployed API and Admin with the `navigationMenus` flag, an API key with navigation menus full access and the languages it needs), the command, the states and how to find them in the list, how to clean up (delete by prefix in the list, copies before roots), and that it must never hold credentials.

- [ ] **Step 1:** Check which of the states above the public GraphQL API reaches (read the resolvers and use cases); write the script and README accordingly; `yarn check:test:types -p navigation-menus --report cli` covers it (0 errors); `yarn test:ddb packages/navigation-menus/__tests__/exports.test.ts` still runs only test files.
- [ ] **Step 2:** `yarn adio 2>&1 | tail -5`, `yarn check-ts-configs 2>&1 | tail -5`; builds and type gates of `api-core`, `navigation-menus`, `navigation-menus-wb`, `navigation-menus-cms`; rerun every test file this plan touched, one at a time; the Global Constraints greps are empty; `ls packages/navigation-menus/dist | grep -c deployed` is 0 after the build.
- [ ] **Step 3:** Deploy to dev (navigation menus exception): `yarn format:fix > /dev/null 2>&1`, `yarn lint:fix 2>&1 | tail -5`, build, targeted deploy of API and Admin; run the seed against dev. In the browser: the "Navigation" nav entry, the list inside the admin layout with the root and its two copies (expand / collapse), each filter, search, sort, every seeded row state (only those; the unseedable ones are covered by tests), the empty state (a tenant without menus), delete of a copy (stays gone after refresh), the blocked dialog on the root, the "New menu" dialog (identifier follows the title, "Checking…" / "Available" / taken by a seeded menu, create opens the editor placeholder), a user without menu access sees no nav entry, the permissions UI section "Navigation menus". Screenshot the list and compare it with the rendered `MenuList` artboard and the empty state on the `States` board; record deviations as designer questions or fixes.
- [ ] **Step 4: Commit** — `test(navigation-menus): deployed environment seed for the menu list`; fixes, if any, with their task's message style.

---

### Task 22: Roadmap and spec

**Files:**
- Modify: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` (table row 7 split into 7a–7e with their scopes; status of 7a; notes for 7b–7e: `previewListNodes` contract, its `canEdit("menu")` permission and its use for the tree's generated rows (read-only users see none), the optional preview `settings` override for 7d (unsaved drawer edits), `getCodeChanges` fields, `truncated` and the contributions-by-stored-keys limit, `listMenuSummaries` fields and the `MAX_MENU_SUMMARIES` cap, the measured time and heap of Tasks 4 and 7 and any budget action taken, `NavigationMenusConfig` form / settings input prop contracts and its public export to add in 7b / 7d, `Routes` (editor needs `menuId`; the "New menu" dialog opens the editor after create), the "Settings → Navigation" nav entry for 7d, the code-changed banner question (deploy date, "Rebuild all n menus" count) for 7d, Retry ("Retry" in the status cell, "Retry duplicate" first in the row menu) and delete of a stopped duplicate for 7e, the later row menu items (designer answer 1), the gateway error and `MainGraphQLClient` convention, the admin test command of Task 11, the deployed seed script and its README, Decisions 1–13 as accepted or changed, OpenSearch outcomes of Tasks 4, 9, 10, any designer question raised during 7a)
- Modify: `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` (5.5: the admin registry (label, icon, node form) lives in `@webiny/navigation-menus`, and nothing navigation-menus-related goes into `app-admin`; bridges depend on `@webiny/navigation-menus` for their admin registration; 5.10: `systemSavedOn` on the sync state; 5.11: code-change status endpoint and its contributions limit; 5.12: menu list summary, list preview endpoint and its `canEdit` permission, admin extension point; api-core `totalCount`)

- [ ] **Step 1:** Update both files.
- [ ] **Step 2: Commit** — `docs: navigation menus plan 7a outcome`

---

## Open questions for the designer

All answered 2026-12-05, see `docs/.bruno/specs/2026-12-05-navigation-menus-7a-design-answers.md`. Questions raised during 7a go to the designer through design-ask.
