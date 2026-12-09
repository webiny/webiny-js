# Navigation Menus 4 — Website Builder Node Types Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Editors can put Website Builder pages into menus, one by one (`wbPage`) or by rule (`wbPageList`), and menus rebuild when those pages change.

**Architecture:** Both node types live in a new bridge package `@webiny/navigation-menus-wb` (`packages/navigation-menus-wb`), the same idea as `api-website-builder-scheduler`: the bridge depends on `@webiny/api-website-builder` and on the `NavigationNodeType` contract in `@webiny/api-core`. `@webiny/api-website-builder` gets no navigation menus code, and `@webiny/navigation-menus` does not know the bridge exists (not even as a dev dependency). The bridge registers itself: like `@webiny/navigation-menus` it ships a project extension component (`<NavigationMenusWb />`, wrapped in `FeatureFlag.CanUseNavigationMenus`, with an `Api.Extension`), mounted in `project-template-base/src/DefaultExtensions.tsx` next to `<NavigationMenus />`. Page reads for menus are bridge use cases that read **published** pages without authorization (menus are public output). Page events call `NavigationMenuWatchTrigger` as a required dependency (the bridge only loads when navigation menus loads). Node types gain a `group` (the providing app) for the admin type picker, and navigation menus exposes a node type's `describe` through GraphQL. Plan 5 does the same for the CMS in `@webiny/navigation-menus-cms`.

**Decisions made here (review 1, `docs/.bruno/plans/2026-12-02-navigation-menus-4-review-1.md`):**
- Page lists sort only by first publish date (`publishedOn_ASC|DESC` → `firstPublishedOn`, default `publishedOn_DESC`): CMS storage cannot sort by a searchable-JSON key such as title or path. Alphabetical page lists need CMS storage work (later).
- A `wbPageList` copied into another language gets its path filters rewritten to that language (`PagePath.setLanguageCode`), because translated pages carry a `/<code>/` path prefix.
- A menu with a language lists only pages with that language; a menu without a language applies no language filter. A page without a language is never anyone's translation.
- The folder filter key is `folderId` (exact folder, no subfolders) for page lists and for plan 5's CMS lists. Whether the admin shows a folder picker is a designer question.

**Decision (user, 2026-12-03, after Tasks 0–2 were built):** navigation menus code never goes into `api-website-builder` or `api-headless-cms`; it goes into bridge packages `@webiny/navigation-menus-wb` and `@webiny/navigation-menus-cms`. Features register themselves; `@webiny/navigation-menus` does not know about the bridges. Tasks 3–10 were rewritten for this; Tasks 0–2 are unaffected.

**Decisions made here (review 2, `docs/.bruno/plans/2026-12-02-navigation-menus-4-review-2.md`, 2026-12-03):**
- Website Builder is imported by package path and `api-website-builder` gets no change at all (Global Constraints).
- `wbPageList` consumes `ListLanguagesUseCase` as optional: without the `languages` flag navigation menus must keep working (Task 7).
- The bridge test harness registers a no-op `NavigationMenuWatchTrigger`; Task 8 swaps in a recording fake; Task 9 has its own harness order; dependencies are listed in Task 3.

**Tech Stack:** TypeScript (ESM, `.js` suffixes), `@webiny/feature/api`, `@webiny/api-core` navigation menus contract, `@webiny/api-headless-cms` entry use cases and where/sort mappers, `@webiny/languages` (`ListLanguagesUseCase`), zod 4, vitest.

**Spec:** `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` section 5.7 (Website Builder) and 5.5. Roadmap notes from plans 1–3: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md`.

## Global Constraints

- Plan 1–3 conventions apply (one abstraction / implementation / feature per file, named interfaces only, `Result` inline, no wrappers around single use case calls, no storage calls in loops, minimal barrels, `Object.hasOwn` for user keys). In `navigation-menus-wb`, follow the `navigation-menus` package layout: `src/index.ts` exports the extension component, `src/api/Extension.ts` exports the API feature as `Extension`; domain types in `src/api/domain/…`, features as `src/api/features/<Feature>/{abstractions.ts,<Name>UseCase.ts,<Name>Repository.ts,feature.ts}`, node types in `src/api/nodeTypes/`, handlers named `On…Handler.ts` in `src/api/handlers/`, all registered from `WbNavigationMenusFeature` (`src/api/WbNavigationMenusFeature.ts`).
- The bridge imports navigation menus only through `@webiny/api-core/features/navigationMenus/index.js` at runtime; `@webiny/navigation-menus` is a dev dependency of the bridge, for tests only (test files and `__tests__/helpers` may deep-import `@webiny/navigation-menus/api/...`; production code never does). `@webiny/navigation-menus` never imports or lists the bridge.
- Website Builder is imported by package path, preferring `exports/api/website-builder/*.js`, otherwise the deep paths below (`api-website-builder/package.json:5-8` exports `"./*"`; first-party bridges already do this, e.g. `api-website-builder-workflows/src/features/target/WbPageTargetReader/WbPageTargetReader.ts:3`). `api-website-builder` gets no change at all (a new `src/exports` entry would grow the public `webiny` API). Imports, all under `@webiny/`:
  - `api-website-builder/exports/api/website-builder/page.js`: page event handler abstractions, page use cases for tests (Task 8, tests).
  - `api-website-builder/domain/page/abstractions.js`: `PageModelProvider`, `WbPage` (Tasks 3, 5, 6, 8). `.../domain/page/PagePath.js`: `PagePath` (Task 7). `.../features/pages/TranslatePage/index.js`: `TranslatePageUseCase` (tests of Tasks 3, 6). `api-website-builder`: `WebsiteBuilderFeature` (harness).
  - `api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js` (Task 3), `.../ListEntries/index.js`: `ListPublishedEntriesUseCase` (Tasks 5, 6); `api-headless-cms`: `CmsWhereMapper`, `CmsSortMapper` (Tasks 5, 6).
  - `api-core/features/security/IdentityContext/index.js` (Tasks 3, 5, 6, 7); `languages/exports/api/languages.js`: `ListLanguagesUseCase` (Task 7); `utils`: `forEachWithConcurrency` (Task 7).
  - WB test helpers (`api-website-builder/__tests__/utils/useHandler.ts`, `__tests__/mocks/page.mock.ts`) are not exported: recreate what is needed in the bridge. Harness-only: `languages/api/Extension.js` (Languages `Extension`), `languages/shared/constants.js` (`LANGUAGE_MODEL_ID`).
- Page facts: the page model comes from `PageModelProvider` (abstraction `api-website-builder/src/domain/page/abstractions.ts:72`); `title`, `path`, `language`, `sourcePage` live under `properties` (searchable JSON); folder is `location.folderId`; trash is the entry's deleted state. The translation root of a page is `properties.sourcePage ?? entryId` (`packages/api-website-builder/src/features/pages/TranslatePage/TranslatePageUseCase.ts:55`).
- Page reads for menus run inside `identityContext.withoutAuthorization(...)` (precedent `packages/api-website-builder/src/features/folders/EnsureWbPageFolderIsEmptyOnDelete/EnsureWbPageFolderIsEmptyOnDelete.ts:27`) and return only published, not deleted pages. Every list passes an explicit `limit` (CMS default is 50).
- Storage failures in page reads are returned as errors and node types **throw** on them, so the build keeps the menu's previous build and records a build error (`navigation-menus/src/api/features/BuildGroupTask/BuildGroupTask.ts:445-447`). A node type never turns a storage failure into `live: false` or a query error.
- Operators on keys inside searchable JSON use the inner-key form `values: { properties: { path_startsWith: "/blog/" } }`, the form DynamoDB and SQL already read (`api-headless-cms-storage/src/handlers/searchableJsonFilterCreateHandler.ts:29-40`) and `listPages` callers use. Task 0 makes OpenSearch read it too (user decision, 2026-12-03); the roadmap note on the Website Builder page model explains why pages keep searchable JSON.
- Conditions on `properties.*` keys are written one key per condition, combined with `AND` (precedent `packages/api-website-builder/src/features/layouts/GetLayoutUsage/CountLayoutPagesRepository.ts:17-21`). Every list `where` and `sort` goes through `CmsWhereMapper` / `CmsSortMapper`.
- Node type ids `wbPage` and `wbPageList`; `group: "Website Builder"`; core `group` and `external` get `group: "Basic"`.
- Watch ids: `wbPage:<entryId>`, `wbPage:<rootEntryId>`, `wbPages:any`.
- `wbPageList` query format (node `data`):
  - `where`: object of conditions with keys `path`, `path_startsWith`, `title`, `title_contains`, `folderId`, plus `AND` / `OR` arrays of such objects. The top-level object is depth 1; nesting depth at most 3. `AND` / `OR` arrays have at least one element, and every condition object has at least one key (storage throws `MALFORMED_*_CONDITION` on an empty array, `api-headless-cms-storage/src/filtering/values.ts:14-21`; an empty condition object filters nothing and is rejected for clarity). Values are non-empty strings up to 200 characters; any other key is rejected (strict schema). A `where` given as `{}` is rejected; leave `where` out for no filter.
  - `sort`: array of at most one of `publishedOn_ASC`, `publishedOn_DESC`; default `["publishedOn_DESC"]`.
  - `limit`: integer 1–100, default 10 (`WB_PAGE_LIST_DEFAULT_LIMIT = 10`, `WB_PAGE_LIST_MAX_LIMIT = 100`).
  - Mapping to the CMS where: `path` / `title` → `properties` key equality; `path_startsWith` → `properties.path` `startsWith` (case-insensitive prefix on every storage); `title_contains` → `properties.title` `contains`; `folderId` → exact folder, written as `wbyAco_location: { folderId }` at every nesting level (the CMS renames only a top-level `location`, `api-headless-cms/src/features/contentEntry/ListEntries/ListEntriesRepository.ts:40-43`; precedent `api-aco/src/features/folder/EnsureHcmsFolderIsEmptyOnDelete/ModelFolderBeforeDeleteHandler.ts:34`); the menu language → `properties.language` (omitted when the menu has none); each `properties` key is its own condition under `AND`. `publishedOn` → the entry's `firstPublishedOn` (stable across republishes; `lastPublishedOn` would reorder lists on every republish).
- `describe` output: `{ fields: [{ id, label, valueType, operators, sortable }], maxLimit: 100 }` with `path` (text, `["eq","startsWith"]`, not sortable), `title` (text, `["eq","contains"]`, not sortable), `folderId` (text, `["eq"]`, not sortable), `publishedOn` (date, `[]`, sortable).
- Tests: one file at a time, by path (`yarn test:ddb <path>`). Bridge tests add fakes and counting decorators through `useHandler({ legacyPlugins: [container => …] })` (plain arrow functions run last, `api-headless-cms-testing/src/createCmsTestHandler.ts:138,152-156`). Type gate: `yarn check:test:types -p <package> --report cli` (0 errors) for every changed package, then `yarn build -p <package>`. Before each commit: `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5`. Conventional Commits.

## Review Focus

1. **A trashed or unpublished page**: a `wbPage` node pointing at it resolves not live, and a page list never lists it (Tasks 4, 7).
2. **A translation chain**: `mapToLanguage` for a node that points at a translation (not the root) still finds the `de` version through the root (Task 6).
3. **Path prefix on every storage**: `path_startsWith: "/blog/"` matches `/blog/a`, not `/blogger`; pinned by a test and run on DynamoDB, OpenSearch and SQL where possible (Task 5).
4. **A list query with a forbidden key** (`wbyDeleted`, `published`, `entryId`, `location`) nested anywhere in `AND` / `OR` fails the data schema (Task 7).
5. **Bridge isolation**: `@webiny/api-website-builder` and `@webiny/navigation-menus` gain no reference to `@webiny/navigation-menus-wb` (code, `package.json`, tsconfig references); the bridge loads only through its own extension behind `FeatureFlag.CanUseNavigationMenus` (Tasks 3, 9). Check: `grep -rn "navigation-menus-wb" packages/api-website-builder packages/navigation-menus --exclude-dir=node_modules --exclude-dir=dist` is empty and `git diff --stat a1d84a665c -- packages/api-website-builder` is empty.
6. **No languages**: on a project without the `languages` flag the registry still builds every node type; `wbPageList.mapToLanguage` leaves data unchanged (Tasks 3, 7).

---

### Task 0: Operators on searchable-JSON keys in OpenSearch

OpenSearch reads the operator from the outer key and uses the inner key literally as the path (`api-headless-cms-utils-os/src/features/CmsEntryOpenSearchExecFiltering/CmsEntryOpenSearchExecFiltering.ts:97`, `.../CmsEntryOpenSearchValueSearch/fields/SearchableJsonSearch.ts:49-50,60-65`), so `properties: { title_contains: "x" }` matches nothing there while it works on DynamoDB and SQL. Searchable-JSON fields fall to `DefaultFilter` today (`CmsEntryOpenSearchFilterRegistry.ts:18-23`).

**Files:**
- Create: `packages/api-headless-cms-utils-os/src/features/CmsEntryOpenSearchFilter/fields/SearchableJsonFilter.ts` (`fieldType = "searchable-json"`); register it in `CmsEntryOpenSearchFilter/feature.ts:10-13`.
  - When the outer operator is `eq`: flatten the value like `dotFlatten` (`api-headless-cms-storage/src/handlers/searchableJsonFilterCreateHandler.ts:4-14`); split each leaf key into path and operator: the operator is the longest registered operator name in `CmsEntryOpenSearchOperatorList` that the key ends with after a `_` (so `_not_contains` wins over `_contains`; registered names include `not`, `not_contains`, `not_in`, `not_startsWith`, `not_between`, `and_in`); a key with no such ending is an equality path (keys like `first_name` stay equality on OpenSearch, as today; DynamoDB does not support underscore keys in searchable JSON). Then call `applyFiltering({ ...params, operator, value: { [dottedPath]: leaf } })` per leaf; `SearchableJsonSearch` then yields the right path and value unchanged. `parseWhereKey` is not reused (its regexp rejects dots, `api-opensearch/src/where.ts:23`).
  - When the outer operator is not `eq` (outer-key form `properties_contains: { title }`): pass through as today.
  - A negated operator OpenSearch does not register (e.g. `not_gte`) throws `PLUGIN_MISSING` (`applyFiltering.ts:22-31`); that stays as is and is documented in the filter.
- Modify: `packages/api-headless-cms-ddb-es/__tests__/filtering/mocks/fields.ts` (add a searchable-json field); Create: `packages/api-headless-cms-ddb-es/__tests__/filtering/searchableJson.test.ts` (query-building unit test, follow the other files in that folder and `mocks/filtering.ts`).
- Modify: `packages/api-headless-cms/__tests__/contentAPI/fields/searchableJson.read.test.ts` — the test data has `info.address.street = "123 Main St"` and no one-level string key (`searchableJson.read.test.ts:21-29`); add a one-level string key to `values.info` (e.g. `nickname: "Johnny"`, the type is `Record<string, any>`, `packages/api-headless-cms/__tests__/__helpers/models/authorWithSearchableJson.ts:12`). New cases (inner-key form): `info: { nickname_contains: "ohn" }`, `info: { nickname_startsWith: "John" }`, `info: { address: { street_startsWith: "123" } }`, `info: { address: { city_contains: "Any" } }` (use the real city value), `info: { age_in: [30] }`, `info: { nickname_not_contains: "x" }`. Un-skip the existing skipped cases that pass on DynamoDB; any that still fail stay skipped with a comment naming the storage and the reason.

- [ ] **Step 1:** Add the CMS test cases; run `yarn test:ddb packages/api-headless-cms/__tests__/contentAPI/fields/searchableJson.read.test.ts 2>&1 | tail -30`; record which pass on DynamoDB.
- [ ] **Step 2:** Write `searchableJson.test.ts` (query building): the inner-key form produces the same query as the outer-key form for `contains`, `startsWith`, `in`, `not`, `not_contains`, a nested path (inner `info: { address: { street_contains: "x" } }` vs outer `info_contains: { "address.street": "x" }`, a dotted literal key), and `gte`; `nickname_not_contains` splits into path `nickname` and operator `not_contains`; a key `first_name: "x"` stays an equality on `info.first_name`. Run it with `yarn test:os packages/api-headless-cms-ddb-es/__tests__/filtering/searchableJson.test.ts 2>&1 | tail -30` (query building only; should not need a running OpenSearch) — FAIL.
- [ ] **Step 3:** Implement `SearchableJsonFilter`; run the unit test — PASS. Try `yarn test:os` on the CMS test file once; if it cannot connect, record "OpenSearch end-to-end run not done (no local OpenSearch)" in the report, the commit body and (Task 10) the roadmap.
- [ ] **Step 4:** Type gates and builds for `api-headless-cms-utils-os`, `api-headless-cms-ddb-es`, `api-headless-cms`; commit — `fix(api-headless-cms): operators on searchable JSON keys in OpenSearch`

---

### Task 1: Node type group and `describe` query

**Files:**
- Modify: `packages/api-core/src/features/navigationMenus/NodeType/types.ts` (`readonly group?: string`, doc: "label of the providing app for the type picker, e.g. 'Website Builder'")
- Modify: `packages/navigation-menus/src/api/nodeTypes/{GroupNodeType,ExternalNodeType}.ts` (`group = "Basic"`)
- Modify: `packages/navigation-menus/src/api/graphql/NavigationNodeTypesSchema.ts`: `NavigationNodeTypeInfo.group: String` (nullable; the admin shows a missing group as "Other apps"); new query `describeNodeType(type: String!, input: JSON): NavigationNodeTypeDescriptionResponse!` (data `JSON`; menu read permission; unknown type or a type without `describe` → `NAVIGATION_MENU_NOT_FOUND`)
- Modify: `packages/navigation-menus/__tests__/graphql/menuQueries.ts` (`LIST_NODE_TYPES` selects `group`; add `DESCRIBE_NODE_TYPE`), `__tests__/graphql/menus.test.ts` (exact `toEqual` around lines 322-328 gains `group`)

- [ ] **Step 1:** Extend the tests: `listNodeTypes` returns `group: "Basic"` for `group` and `external` and `null` for a test type without `group`; `describeNodeType` returns a test type's `describe` output, and errors for `external` (no `describe`). Run `yarn test:ddb packages/navigation-menus/__tests__/graphql/menus.test.ts` — FAIL.
- [ ] **Step 2:** Implement; build `api-core`; run — PASS; type gates for `api-core` and `navigation-menus`.
- [ ] **Step 3: Commit** — `feat(navigation-menus): node type groups and describe query`

---

### Task 2: Shared bounded concurrency helper

**Files:**
- Create: `packages/utils/src/forEachWithConcurrency.ts` (move of `packages/navigation-menus/src/api/domain/forEachWithConcurrency.ts`; doc comment without workflows-specific callers); export from `packages/utils/src/index.ts`. The identical copy in `packages/api-workflows/src/domain/forEachWithConcurrency.ts` (importers `ReviewSaver.ts`, `DeleteTargetReviewsUseCase.ts`) is migrated too, and its test `packages/api-workflows/__tests__/domain/forEachWithConcurrency.test.ts` moves to `packages/utils/__tests__/`.
- Modify: navigation-menus imports (`TriggerGroupBuild` and any other user); delete the old file
- Test: `packages/utils/__tests__/forEachWithConcurrency.test.ts` (the moved workflows test)

- [ ] **Step 1:** Write the test; run `yarn test packages/utils/__tests__/forEachWithConcurrency.test.ts` — FAIL.
- [ ] **Step 2:** Move, export, update imports; run the test, then `yarn test:ddb packages/navigation-menus/__tests__/build/triggerGroupBuild.test.ts` — PASS; builds and type gates of `utils`, `navigation-menus` and `api-workflows`.
- [ ] **Step 3: Commit** — `refactor(utils): share forEachWithConcurrency`

---

### Task 3: Published pages by entry ids

**Files:**
- Create: `packages/navigation-menus-wb/src/api/domain/NavigationPage.ts`, `src/api/domain/errors.ts` (`WbNavigationPagesError`, follow WB's error pattern)
- Create: `src/api/features/ListPublishedPagesByEntryIds/{abstractions.ts,ListPublishedPagesByEntryIdsUseCase.ts,ListPublishedPagesByEntryIdsRepository.ts,feature.ts}`
- Create the bridge package `packages/navigation-menus-wb` (`@webiny/navigation-menus-wb`), copying the scaffolding of `packages/navigation-menus`: `package.json` (dependencies `@webiny/api-core`, `@webiny/api-headless-cms`, `@webiny/api-website-builder`, `@webiny/feature`, `@webiny/languages`, `@webiny/project`, `@webiny/project-extensions`, `@webiny/utils`, `react`, `zod`; devDependencies `@webiny/api-headless-cms-testing`, `@webiny/build-tools`, `@webiny/di`, `@webiny/navigation-menus`, `typescript`, `vitest`; `navigation-menus/package.json:33-43` lacks `@webiny/api-headless-cms-testing` and `@webiny/languages`, so do not copy its lists blindly), `tsconfig.json`, `tsconfig.build.json`, `webiny.config.ts`, `vitest.config.ts` (same CMS + api-core storage presets), `ci.config.json` (same `storageOps`), `src/index.ts` (exports `NavigationMenusWb`), `src/NavigationMenusWb.tsx` (`<FeatureFlag.CanUseNavigationMenus><Api.Extension src={import.meta.dirname + "/api/Extension.js"} /></FeatureFlag.CanUseNavigationMenus>`), `src/api/Extension.ts` (`export { WbNavigationMenusFeature as Extension }`), `src/api/WbNavigationMenusFeature.ts`, and a test `useHandler` in `__tests__/helpers/` built on `createCmsTestHandler` (shape as `packages/api-website-builder-scheduler/__tests__/__mocks/context/useHandler.ts`: params are `CmsTestHandlerParams` without `setup`, returns `handler()` → context). Its `setup` registers, in this order: `WebsiteBuilderFeature`; the Languages `Extension` from `@webiny/languages/api/Extension.js` (skipped with option `languages: false`, used by Task 7); `WbNavigationMenusFeature`; `container.registerInstance(NavigationMenuWatchTrigger, { execute: async () => {} })` (Task 8's seven handlers require one and events resolve every handler, `api-core/src/features/eventPublisher/EventPublisher.ts:12`; Task 8 replaces it with a recording fake, Task 9 registers none). Do not copy `BackgroundTasksFeature`, the mock `TaskService` or `createTestOpenSearchClient` from the precedents: Website Builder needs none of them and they are not in the dependency list. Also `__tests__/helpers/createLanguage.ts` (creates a language entry; translations need one, `packages/api-website-builder/src/features/pages/TranslatePage/TranslatePageUseCase.ts:31-34`; precedent `api-website-builder/__tests__/translatePage.test.ts:16-41`, model id `@webiny/languages/shared/constants.js:1`), used by Tasks 3, 6 and 7
- Scaffolding notes: the `navigation-menus` scaffold commit `daa969f3ff` also touched `dependency-versions/references.json`, `project-template-base` `package.json` and tsconfigs and `yarn.lock`; do the same for the bridge. Copy the `"./api"` export only if `src/api/index.ts` exists. No `packages/webiny` re-export. `project-template-base` has no tests: build the bridge first, then it
- Modify: `packages/project-template-base/src/DefaultExtensions.tsx` (mount `<NavigationMenusWb />` after `<NavigationMenus />`) and its `package.json`
- After package.json changes: `yarn > /dev/null 2>&1`, `node scripts/generateTsConfigsInPackages.js`, `yarn adio 2>&1 | tail -5`, `yarn webiny sync-dependencies 2>&1 | tail -5`. If `yarn adio` flags an unused dependency, remove it here; the task that first imports it adds it and reruns these four commands (a missing package fails the type gate, imports resolve through generated tsconfig `paths`).
- Test: `packages/navigation-menus-wb/__tests__/listPublishedPagesByEntryIds.test.ts`

**Interfaces:**
- Produces:

```ts
export interface NavigationPage {
    entryId: string; rootEntryId: string; title: string; path?: string; language?: string;
    lastPublishedOn?: string;
}
ListPublishedPagesByEntryIdsUseCase.execute(entryIds: string[]): Promise<Result<NavigationPage[], WbNavigationPagesError>>
```

  Internal (no permission check). The repository makes one CMS `GetPublishedEntriesByIds` call (`@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js`) inside `withoutAuthorization`; deleted entries are dropped; empty input → `[]` without a call.

- [ ] **Step 1: Write the failing test** (create, publish, trash and draft pages through WB use cases): the published page comes back with `title`, `path`, `language`, `rootEntryId` (own id for a root, the root's id for a translation made with the translate use case after `createLanguage`); a draft-only page and a trashed page are absent; an identity without page permissions still gets results; `[]` input makes no storage call (counting decorator).
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus-wb/__tests__/listPublishedPagesByEntryIds.test.ts` — FAIL.
- [ ] **Step 3: Implement**; register.
- [ ] **Step 4: Run** — PASS; type gate `navigation-menus-wb`; build `navigation-menus-wb`, then `project-template-base` (no type gate for it: it has no tests, and `check:test:types -p project-template-base` exits 1 with "No matching packages found").
- [ ] **Step 5: Commit** — `feat(navigation-menus-wb): bridge package and published pages for navigation menus`

---

### Task 4: `wbPage` node type

**Files:**
- Create: `packages/navigation-menus-wb/src/api/nodeTypes/WbPageNodeType.ts`; register
- Modify: `packages/navigation-menus-wb/package.json` if Task 3 removed `zod`: add it back, then run the four commands from Task 3's "After package.json changes".
- Test: `packages/navigation-menus-wb/__tests__/wbPageNodeType.test.ts`

**Interfaces:**
- Produces: `type = "wbPage"`, `label = "Website page"`, `group = "Website Builder"`, `languageAware = true`, `expands = false`, `dataSchema = z.object({ entryId: z.string().min(1), rootEntryId: z.string().min(1) }).strict()`, `titleRequired() → false`, `allowsChildren() → true`, `watchIds(node) → ["wbPage:<entryId>", "wbPage:<rootEntryId>"]` deduplicated, `resolve(nodes)`: one `ListPublishedPagesByEntryIds` call for all nodes; found → `{ nodeId, title, url: page.path, live: true }` (no `url` when the page has no path: kept as a label or dropped by the builder, spec 5.5); missing → `{ nodeId, live: false }`; a failed call → throw. `mapToLanguage` is added in Task 6.

- [ ] **Step 1: Write the failing test** (resolve the node type with `container.resolveAll(NavigationNodeType)` from the bridge test container): resolve returns title and path for a published page; a trashed and an unpublished page are not live; one storage call for three nodes; a storage failure (decorator) makes `resolve` reject; `watchIds` of a root page has one entry.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus-wb): wbPage navigation node type`

---

### Task 5: Published page list query and the path prefix check

**Files:**
- Create: `packages/navigation-menus-wb/src/api/domain/pageListQuerySchema.ts` (zod schema of the query format, `limit` default 10, `sort` default `["publishedOn_DESC"]`), `src/api/domain/mapPageListWhere.ts` (`mapPageListWhere(where, language?)` → CMS where), `src/api/domain/mapPageListSort.ts`
- Create: `src/api/features/ListPublishedPages/{abstractions.ts,ListPublishedPagesUseCase.ts,ListPublishedPagesRepository.ts,feature.ts}`
- Test: `packages/navigation-menus-wb/__tests__/listPublishedPages.test.ts`, `__tests__/pageListQuery.test.ts`

**Interfaces:**
- Produces:

```ts
export interface PageListQuery { where?: PageListWhere; sort: PageListSort[]; limit: number; }
export interface ListPublishedPagesInput extends PageListQuery { language?: string; }
ListPublishedPagesUseCase.execute(input): Promise<Result<NavigationPage[], WbNavigationPagesError>>
```

  Internal; one `ListPublishedEntriesUseCase` call inside `withoutAuthorization`, `limit` passed explicitly.

- [ ] **Step 1: Write the failing tests.** `pageListQuery.test.ts` (pure): `{ path_startsWith: "/blog", title_contains: "x" }` with language `de` maps to separate `AND` conditions, one `properties` key each; `folderId` maps to `wbyAco_location: { folderId }` at the top level and inside `OR`; `OR` nests; depth 4, unknown keys, `AND: []`, `OR: []`, `{}` inside `AND` and a top-level `where: {}` fail the schema; `limit` 101 fails; `limit` and `sort` defaults apply. `listPublishedPages.test.ts` (DDB): published pages `/blog`, `/blog/a`, `/blogger` and a draft `/blog/b` → `path_startsWith: "/blog/"` returns `/blog/a`; `path_startsWith: "/blog"` returns the three published ones (record this as the prefix rule); `de` language filter; a page without a language is excluded from a `de` list and included when no language is given; `folderId` exact, also inside `OR`; default sort newest first; `limit: 2`.
- [ ] **Step 2: Run** both — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS. Then try `yarn test:os` and `yarn test:sql` (root scripts; the vitest presets decide what runs) for `listPublishedPages.test.ts`, once each; record the outcome (passes, or the first error line).
- [ ] **Step 5: Commit** — `feat(navigation-menus-wb): published page list query for navigation menus`

---

### Task 6: Page translations and `wbPage.mapToLanguage`

**Files:**
- Create: `packages/navigation-menus-wb/src/api/features/ListPageTranslations/{abstractions.ts,ListPageTranslationsUseCase.ts,ListPageTranslationsRepository.ts,feature.ts}`
- Modify: `nodeTypes/WbPageNodeType.ts` (`mapToLanguage`)
- Test: `packages/navigation-menus-wb/__tests__/listPageTranslations.test.ts`

**Interfaces:**
- Produces: `ListPageTranslationsUseCase.execute({ rootEntryIds: string[], language: string }) → Result<Record<string, NavigationPage>, WbNavigationPagesError>` (root id → the published page in that language). Reads: published translations with `properties.sourcePage` in the roots and `properties.language` = language (one list call sorted `firstPublishedOn_DESC`, `limit` = 100 × roots, capped at 1000; above the cap the oldest translations are not seen, accepted and logged; "most recently published" means the latest `lastPublishedOn` among those read), and the roots themselves through `ListPublishedPagesByEntryIds` filtered in memory by `language` (a root counts as its own language's version; a root without a language counts for none). Several translations for one root → the most recently published wins. `mapToLanguage(nodes, language)` → per node `{ nodeId, data: { entryId: page.entryId, rootEntryId } }` or `data: null`; a failed read → throw.

- [ ] **Step 1: Write the failing test**: a root `en` (set `language: "en"`; create the language entries with `createLanguage` first) with published `de` and draft `fr` translations → `de` found, `fr` not; the root found for `en`; two published `de` translations → the later published wins; `mapToLanguage` on a node pointing at the `de` translation with language `en` returns the root; a language-less root is not returned for any language; two storage calls in total for many roots.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** (verify the `sourcePage` "in" filter through the mappers; if it fails, add what the mapper needs and say so). **Step 4: Run** — PASS; rerun `wbPageNodeType.test.ts`. Try `yarn test:os` / `yarn test:sql` once for this file and record the outcome.
- [ ] **Step 5: Commit** — `feat(navigation-menus-wb): page translations for navigation menus`

---

### Task 7: `wbPageList` node type

**Files:**
- Create: `packages/navigation-menus-wb/src/api/nodeTypes/WbPageListNodeType.ts`; register
- Modify: `packages/navigation-menus-wb/package.json` if Task 3 removed `@webiny/utils`: add it back, then run the four commands from Task 3's "After package.json changes".
- Test: `packages/navigation-menus-wb/__tests__/wbPageListNodeType.test.ts`

**Interfaces:**
- Consumes: Task 5; `forEachWithConcurrency` from `@webiny/utils`; `ListLanguagesUseCase` from `@webiny/languages/exports/api/languages.js`, consumed as `[ListLanguagesUseCase, { optional: true }]`: the Languages extension registers nothing when the `languages` flag is off (`languages/src/api/Extension.ts:21-23`) and the registry builds every node type at once (`navigation-menus/src/api/features/NodeTypeRegistry/NodeTypeRegistry.ts:51`), so a required dependency would make menu validation, `listNodeTypes` and builds throw on those projects; `PagePath` (`packages/api-website-builder/src/domain/page/PagePath.ts`, import path in Global Constraints).
- Produces: `type = "wbPageList"`, `label = "Page list"`, `group = "Website Builder"`, `languageAware = true` (its `mapToLanguage` rewrites path filters per language, spec 5.5), `expands = true`, `dataSchema` = Task 5's schema, `titleRequired(node) → node.expandPlacement !== "inline"`, `allowsChildren() → false`, `watchIds() → ["wbPages:any"]`, no `validate` (the data schema is the whole check), `describe()` (Global Constraints output), `resolve(nodes) → nodes.map(n => ({ nodeId: n.id, live: true }))`, `expand(nodes, context)`: each node's `data` parsed through the schema (defaults applied), one `ListPublishedPages` call per node with `forEachWithConcurrency` (limit 5) and `language: context.language` → generated nodes `{ key: entryId, type: "wbPage", title, url: path, watchIds: [] }` (`wbPages:any` covers every page event); stored data that no longer parses → `{ nodeId, nodes: [], error: { code: "operatorNotAllowed", field: "where", message } }`; a failed read → throw. `mapToLanguage(nodes, language)`: `path` and `path_startsWith` values (anywhere in `where`, including `AND` / `OR`) are rewritten with `PagePath.create(v).setLanguageCode(language, codes)`, then making sure the result ends with `/` when the input did (`setLanguageCode` drops it when it replaces a code, `packages/api-website-builder/src/domain/page/PagePath.ts:25-32`, and keeps it when it prepends one, `:35`); the bare root `"/"` becomes `"/<code>"` without a slash (the translated home page is `/de`, `packages/api-website-builder/src/features/pages/TranslatePage/TranslatePageUseCase.ts:61-65`). `PagePath` itself is not changed. `codes` are only enabled languages (`languages/src/api/features/ListLanguages/ListLanguagesRepository.ts:25-29`), so a path starting with a disabled language's code gets a second code prepended (accepted). `codes` are the tenant's language codes from one `ListLanguagesUseCase` call per `mapToLanguage`, made inside `withoutAuthorization` (`languages/src/api/features/ListLanguages/ListLanguagesRepository.ts:23` reads through the access-controlled `listLatestEntries`). A failed language read → throw. Without `ListLanguagesUseCase` registered, `mapToLanguage` returns every node's `data` unchanged. A `language` not in `codes`, or a rewritten value over 200 characters → that value is left unchanged. Every other value unchanged.

- [ ] **Step 1: Write the failing test**: expand returns published `/blog/*` pages in the menu's language, newest first, capped by `limit` (default 10 when the stored data has no `limit`); inline vs children title rule; `resolve` is live; `describe` returns the four fields and `maxLimit: 100`; `dataSchema` rejects `{ where: { wbyDeleted: false } }`, `{ where: { OR: [{ location: { folderId: "x" } }] } }`, depth 4, `limit: 0`; two list nodes → two queries; a read failure makes `expand` reject; `mapToLanguage` to `de` (create `en` and `de` with `createLanguage` first) turns `path_startsWith: "/en/blog/"` into `"/de/blog/"`, `"/blog/"` into `"/de/blog/"` and `"/"` into `"/de"`; with `en` disabled, `"/en/blog/"` becomes `"/de/en/blog/"` (accepted rule, pinned); a language that does not exist leaves the data unchanged; a language read failure makes it reject; with a harness without Languages (`useHandler({ languages: false })`) `container.resolveAll(NavigationNodeType)` does not throw, `expand` works and `mapToLanguage` returns the data unchanged.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus-wb): wbPageList navigation node type`

---

### Task 8: Page events trigger menu rebuilds

**Files:**
- Create: `packages/navigation-menus-wb/src/api/handlers/{OnPagePublishedHandler,OnPageUnpublishedHandler,OnPageDeletedHandler,OnPageTrashedHandler,OnPageRestoredHandler,OnPageMovedHandler,OnPageRevisionDeletedHandler}.ts`; register
- Test: `packages/navigation-menus-wb/__tests__/pageEvents.test.ts`

**Interfaces:**
- Consumes: `NavigationMenuWatchTrigger` as a required dependency (the bridge loads only with navigation menus); page event handler abstractions from `@webiny/api-website-builder/exports/api/website-builder/page.js` (payload `event.payload.page`), `PageModelProvider`/`WbPage` types from the deep path in Global Constraints.
- Each handler: `execute([...new Set(["wbPage:<entryId>", "wbPage:<rootEntryId>", "wbPages:any"])])`; `execute` never rejects. The revision-delete handler triggers only when the deleted revision was published (`page.status === "published"`).

- [ ] **Step 1: Write the failing test** (a recording fake trigger registered with `registerInstance` through `legacyPlugins`; it replaces Task 3's no-op, the latest instance wins, `@webiny/di/dist/index.js:178-180`): publish, unpublish, delete, trash, restore and move each call the trigger with the expected ids; on a page with published revision 1 and draft revision 2: deleting revision 2 does not trigger, deleting the published revision triggers.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; rerun every bridge test file under `packages/navigation-menus-wb/__tests__/`, one at a time (the handlers now require the trigger); type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus-wb): rebuild navigation menus on page changes`

---

### Task 9: End-to-end build with pages

**Files:**
- Create: `packages/navigation-menus-wb/__tests__/helpers/{NoopTaskService,FakeBuildTaskStatus,runBuildTask}.ts`: copies of the files of the same name in `packages/navigation-menus/__tests__/helpers/` (42, 10 and 79 lines); their `~/…` imports (`runBuildTask.ts:4-8`, `FakeBuildTaskStatus.ts:1`) become `@webiny/navigation-menus/api/...` deep imports (test-only, Global Constraints). `packages/navigation-menus` is not modified. Plan 5 copies the same files; decide then whether navigation menus ships a `testing` entry.
- Modify: `packages/navigation-menus-wb/__tests__/helpers/useHandler.ts` (option `navigationMenus: true`)
- Test: `packages/navigation-menus-wb/__tests__/build/websiteBuilderNodes.test.ts`

- [ ] **Step 1: Write the failing test** with `useHandler({ navigationMenus: true })`, which registers in `setup`, in this order: `registerInstance(TaskService, new NoopTaskService())`, `registerInstance(BuildTaskStatus, new FakeBuildTaskStatus())` (the real `BuildTaskStatus` needs background tasks, `navigation-menus/src/api/features/BuildTaskStatus/BuildTaskStatus.ts:1,22`; navigation menus' own harness registers both fakes, `navigation-menus/__tests__/helpers/useHandler.ts:73-74`; do not register `BackgroundTasksFeature`), `WebsiteBuilderFeature`, the Languages `Extension`, the navigation menus `Extension` (`@webiny/navigation-menus/api/Extension.js`), `WbNavigationMenusFeature`; no no-op trigger in this mode (the real watch trigger must run). The harness is tenant-scoped `createCmsTestHandler` (`api-headless-cms-testing/src/createCmsTestHandler.ts:126`), a combination the navigation menus tests never ran; production runs tenant-scoped, so it is expected to work (Website Builder precedent `packages/api-website-builder-scheduler/__tests__/__mocks/context/useHandler.ts:14-24`). Create and publish pages `/about` and `/blog/a`, a menu with a `wbPage` node for `/about` and a `wbPageList` node (`path_startsWith: "/blog/"`, children placement), publish the menu, run the build task (`runBuildTask`) → the website read returns `/about` and a label with one generated child `/blog/a`; trash `/about` → `NoopTaskService.triggered` has gained the menu's group compared with its value before the trash (publishing the menu already recorded a trigger, so compare before and after); run the task → `/about` is gone.
- [ ] **Step 2: Run** — FAIL. **Step 3:** Wire it up (if navigation menus needs harness pieces the bridge handler lacks, add the smallest ones; if that turns into large harness changes, stop and report NEEDS_CONTEXT). **Step 4: Run** — PASS; type gates.
- [ ] **Step 5: Commit** — `test(navigation-menus-wb): end-to-end build with Website Builder pages`

---

### Task 10: Checks, roadmap, spec

**Files:**
- Modify: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` (plan 4 status; notes: bridge packages decision (plan 5 goes to `@webiny/navigation-menus-cms`, same layout and self-registration); the `wbPageList` query format and `describe` shape are the contract plan 7's admin builds from; `describeNodeType` gates only on menu read, so plan 5's `describe({ modelId })` must check model access itself; the path prefix rule found in Task 5; OpenSearch/SQL outcomes of Tasks 0, 5 and 6; plan 5 uses the same `folderId` key, group and `describe` shape; title/path sort needs CMS storage work; folder picker question for the designer), `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` (5.7 WB: query format, sort rule, language rules, path rewrite in `mapToLanguage`, `describe` output, group; 5.5: `group`, `describeNodeType`)
- Fix leftover "optional trigger" wording (the trigger is a required dependency of the bridge): roadmap `navigation-menus-roadmap.md:37` and the comment in `packages/api-core/src/features/navigationMenus/WatchTrigger/abstractions.ts:11-12`. Fix stale placement wording in the spec: 5.5 (line 170, "implemented in each app's own package" → bridge packages `@webiny/navigation-menus-wb` / `-cms`) and 5.7 (line 235, "registered from Website Builder's packages" → `@webiny/navigation-menus-wb`).

- [ ] **Step 1:** `yarn adio 2>&1 | tail -5`, `yarn check-ts-configs 2>&1 | tail -5`, builds of `utils`, `api-workflows`, `api-core`, `api-headless-cms-utils-os`, `api-headless-cms-ddb-es`, `api-headless-cms`, `navigation-menus`, `navigation-menus-wb`, `project-template-base`, type gates for each that supports them; rerun every bridge test file under `packages/navigation-menus-wb/__tests__/`, one at a time; the two Review Focus 5 checks are empty.
- [ ] **Step 2:** Update the roadmap, the spec and the `abstractions.ts` comment.
- [ ] **Step 3: Commit** — `docs: navigation menus plan 4 outcome`
