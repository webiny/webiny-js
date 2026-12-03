# Navigation Menus 4 — Website Builder Node Types Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Editors can put Website Builder pages into menus, one by one (`wbPage`) or by rule (`wbPageList`), and menus rebuild when those pages change.

**Architecture:** Both node types live in `@webiny/api-website-builder` and implement the `NavigationNodeType` abstraction from `@webiny/api-core`; Website Builder never depends on `@webiny/navigation-menus`. Page reads for menus are new internal use cases that read **published** pages without authorization (menus are public output). Page events call `NavigationMenuWatchTrigger`, resolved as an optional dependency, so projects without navigation menus are unaffected. Node types gain a `group` (the providing app) for the admin type picker.

**Tech Stack:** TypeScript (ESM, `.js` suffixes), `@webiny/feature/api`, `@webiny/api-core` navigation menus contract, `@webiny/api-headless-cms` entry use cases and where/sort mappers, zod 4, vitest.

**Spec:** `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` section 5.7 (Website Builder) and 5.5. Roadmap notes from plans 1–3: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md`.

## Global Constraints

- Plan 1–3 conventions apply (one abstraction / implementation / feature per file, named interfaces only, `Result` inline, no wrappers around single use case calls, no storage calls in loops, minimal barrels, `Object.hasOwn` for user keys). In `api-website-builder`, follow its own layout (`src/features/<area>/<Feature>/{abstractions,<Name>UseCase|Repository,feature}.ts`, registered from `src/WebsiteBuilderFeature.ts`).
- New code lives under `packages/api-website-builder/src/features/navigationMenus/`. Website Builder must not import `@webiny/navigation-menus`; only `@webiny/api-core/features/navigationMenus/index.js`.
- Page facts: model `PageModelProvider` (`features/pages/PageModelProvider.ts`); `title`, `path`, `language`, `sourcePage` live under `properties` (searchable JSON); folder is `location.folderId`; trash is the entry's deleted state. The translation root of a page is `properties.sourcePage ?? entryId` (`TranslatePage/TranslatePageUseCase.ts:50-52`).
- Page reads for menus run inside `identityContext.withoutAuthorization(...)` (precedent `features/folders/EnsureWbPageFolderIsEmptyOnDelete/EnsureWbPageFolderIsEmptyOnDelete.ts:27`) and return only published, not deleted pages.
- Conditions on `properties.*` keys are written one key per condition, combined with `AND` (OpenSearch rejects several keys per searchable-JSON condition; precedent `features/layouts/GetLayoutUsage/CountLayoutPagesRepository.ts:17-21`). Every list `where` and `sort` goes through `CmsWhereMapper` / `CmsSortMapper`.
- Node type ids `wbPage` and `wbPageList`; `group: "Website Builder"`; core `group` and `external` get `group: "Basic"`; a type without `group` is listed as `"Other apps"`.
- Watch ids: `wbPage:<entryId>`, `wbPage:<rootEntryId>`, `wbPages:any`.
- `wbPageList` query format (node `data`), decided here (the spec says "the pages' own list format"; the admin builds it from `describe`):
  - `where`: object of conditions; keys `path`, `path_startsWith`, `title`, `title_contains`, `folderId`; plus `AND` / `OR` arrays of such objects, nesting depth at most 3; values are non-empty strings up to 200 characters.
  - `sort`: array of at most one of `title_ASC`, `title_DESC`, `path_ASC`, `path_DESC`, `publishedOn_ASC`, `publishedOn_DESC`.
  - `limit`: integer 1–100, default 10 (`WB_PAGE_LIST_DEFAULT_LIMIT = 10`, `WB_PAGE_LIST_MAX_LIMIT = 100`).
  - Mapping to the CMS where: `path`/`title` → `properties` key equality; `path_startsWith` → `properties.path` `startsWith`; `title_contains` → `properties.title` `contains`; `folderId` → exact `location.folderId` (this folder only, no subfolders); language from the menu (`properties.language`, omitted when the menu has none); each `properties` key its own condition under `AND`. `publishedOn` sorts by the entry's last-published date.
- `describe` output (spec 5.5, designer brief): `{ fields: [{ id, label, valueType, operators, sortable }], maxLimit: 100 }` with fields `path` (text, `["eq","startsWith"]`, sortable), `title` (text, `["eq","contains"]`, sortable), `folderId` (text, `["eq"]`, not sortable), `publishedOn` (date, `[]`, sortable).
- Tests: one file at a time, by path (`yarn test:ddb <path>`). Type gate: `yarn check:test:types -p <package> --report cli` (0 errors) for every changed package; then `yarn build -p <package>`. Before each commit: `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5`. Conventional Commits.

## Review Focus

1. **A trashed or unpublished page**: a `wbPage` node pointing at it resolves not live, and a page list never lists it (Tasks 3, 6).
2. **A translation chain**: `mapToLanguage` for a node that points at a translation (not the root) still finds the `de` version through the root (Task 5).
3. **Path prefix on every storage**: `path_startsWith: "/blog"` matches `/blog` and `/blog/a`, not `/blogger` only if the prefix is written `/blog/`; behaviour is spiked and pinned by a test (Task 4).
4. **A list query with a forbidden key** (`wbyDeleted`, `published`, `entryId`, `location`) is rejected on save (Task 6).
5. **Projects without navigation menus**: page events still succeed when no watch trigger is registered (Task 7).

---

### Task 1: Node type group

**Files:**
- Modify: `packages/api-core/src/features/navigationMenus/NodeType/types.ts` (`readonly group?: string`, doc: "label of the providing app for the type picker, e.g. 'Website Builder'")
- Modify: `packages/navigation-menus/src/api/nodeTypes/{GroupNodeType,ExternalNodeType}.ts` (`group = "Basic"`), `src/api/graphql/NavigationNodeTypesSchema.ts` (`group: String!`, resolver `type.group ?? "Other apps"`)
- Test: `packages/navigation-menus/__tests__/graphql/menus.test.ts` (extend the `listNodeTypes` assertion)

- [ ] **Step 1:** Extend the test: `listNodeTypes` returns `group: "Basic"` for `group` and `external`, `"Other apps"` for a registered test type without `group`. Run `yarn test:ddb packages/navigation-menus/__tests__/graphql/menus.test.ts` — FAIL.
- [ ] **Step 2:** Implement; build `api-core`; run — PASS; type gate for both packages.
- [ ] **Step 3: Commit** — `feat(navigation-menus): node type groups`

---

### Task 2: Published pages by entry ids

**Files:**
- Create: `packages/api-website-builder/src/features/navigationMenus/ListPublishedPagesByEntryIds/{abstractions.ts,ListPublishedPagesByEntryIdsUseCase.ts,feature.ts}`
- Create: `packages/api-website-builder/src/features/navigationMenus/domain/NavigationPage.ts`
- Create: `packages/api-website-builder/src/features/navigationMenus/feature.ts` (`WbNavigationMenusFeature`, registers this and later navigation features); Modify: `src/WebsiteBuilderFeature.ts`
- Test: `packages/api-website-builder/__tests__/navigationMenus/listPublishedPagesByEntryIds.test.ts`

**Interfaces:**
- Produces:

```ts
export interface NavigationPage {
    entryId: string; rootEntryId: string; title: string; path: string; language?: string;
    lastPublishedOn?: string;
}
ListPublishedPagesByEntryIdsUseCase.execute(entryIds: string[]): Promise<Result<NavigationPage[], WbNavigationPagesError>>
```

  Internal (no permission check). One call to CMS `GetPublishedEntriesByIdsUseCase` (`@webiny/api-core`-style import path `@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js`) inside `withoutAuthorization`; drops deleted entries; empty input → `[]` without a call. `WbNavigationPagesError` wraps storage errors (follow WB's error pattern).

- [ ] **Step 1: Write the failing test** (create, publish, trash and draft pages through WB use cases): returns the published page with `title`, `path`, `language`, `rootEntryId` (own id for a root, the root's id for a translation made with the translate use case); a draft-only page and a trashed page are absent; an identity without page permissions still gets results; `[]` input makes no storage call.
- [ ] **Step 2: Run** `yarn test:ddb packages/api-website-builder/__tests__/navigationMenus/listPublishedPagesByEntryIds.test.ts` — FAIL.
- [ ] **Step 3: Implement**; register.
- [ ] **Step 4: Run** — PASS; type gate `api-website-builder`.
- [ ] **Step 5: Commit** — `feat(website-builder): published pages for navigation menus`

---

### Task 3: `wbPage` node type

**Files:**
- Create: `packages/api-website-builder/src/features/navigationMenus/nodeTypes/WbPageNodeType.ts`; register in `features/navigationMenus/feature.ts`
- Test: `packages/api-website-builder/__tests__/navigationMenus/wbPageNodeType.test.ts`

**Interfaces:**
- Consumes: Task 2; Task 5's `ListPageTranslationsUseCase` is added to `mapToLanguage` in Task 5.
- Produces: `NavigationNodeType` implementation: `type = "wbPage"`, `label = "Website page"`, `group = "Website Builder"`, `languageAware = true`, `expands = false`, `dataSchema = z.object({ entryId: z.string().min(1), rootEntryId: z.string().min(1) }).strict()`, `titleRequired() → false`, `allowsChildren() → true`, `watchIds(node) → ["wbPage:<entryId>", "wbPage:<rootEntryId>"]` (deduplicated), `resolve(nodes)` one `ListPublishedPagesByEntryIds` call for all nodes → `{ nodeId, title, url: page.path, live: true }`, missing page → `{ nodeId, live: false }`.

- [ ] **Step 1: Write the failing test** (resolve the node type from the WB test container with `container.resolveAll(NavigationNodeType)`): resolve returns title and path for a published page; a trashed and an unpublished page are not live; one storage call for three nodes; `watchIds` of a root page has one entry.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; type gate.
- [ ] **Step 5: Commit** — `feat(website-builder): wbPage navigation node type`

---

### Task 4: Published page list query and the path prefix spike

**Files:**
- Create: `packages/api-website-builder/src/features/navigationMenus/domain/pageListQuery.ts` (zod schema of the query format, `mapPageListWhere(where, language?)` → CMS where, `mapPageListSort(sort)`)
- Create: `packages/api-website-builder/src/features/navigationMenus/ListPublishedPages/{abstractions.ts,ListPublishedPagesUseCase.ts,feature.ts}`
- Test: `packages/api-website-builder/__tests__/navigationMenus/listPublishedPages.test.ts`, `__tests__/navigationMenus/pageListQuery.test.ts`

**Interfaces:**
- Produces:

```ts
export interface PageListQuery { where?: PageListWhere; sort?: PageListSort[]; limit: number; }
export interface ListPublishedPagesInput extends PageListQuery { language?: string; }
ListPublishedPagesUseCase.execute(input): Promise<Result<NavigationPage[], WbNavigationPagesError>>
```

  Internal; one `ListPublishedEntriesUseCase` call inside `withoutAuthorization`, where/sort through the CMS mappers.

- [ ] **Step 1: Write the failing tests.** `pageListQuery.test.ts` (pure): `{ path_startsWith: "/blog", title_contains: "x" }` with language `de` maps to separate `AND` conditions, one `properties` key each; `folderId` maps to `location.folderId`; `OR` nests; depth 4 and unknown keys fail the schema; `limit` 101 fails. `listPublishedPages.test.ts` (DDB): three published pages `/blog`, `/blog/a`, `/blogger` and a draft `/blog/b` → `path_startsWith: "/blog/"` returns `/blog/a` only; `path_startsWith: "/blog"` returns the three published ones (document the result as the prefix rule); `de` language filter; `folderId` exact; `sort: ["title_ASC"]`; `limit: 2`.
- [ ] **Step 2: Run** both — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS. If an OpenSearch run is possible (`yarn test:os`), run `listPublishedPages.test.ts` once and record the result; if not, say so.
- [ ] **Step 5: Commit** — `feat(website-builder): published page list query for navigation menus`

---

### Task 5: Page translations and `wbPage.mapToLanguage`

**Files:**
- Create: `packages/api-website-builder/src/features/navigationMenus/ListPageTranslations/{abstractions.ts,ListPageTranslationsUseCase.ts,feature.ts}`
- Modify: `nodeTypes/WbPageNodeType.ts` (`mapToLanguage`)
- Test: `packages/api-website-builder/__tests__/navigationMenus/listPageTranslations.test.ts`

**Interfaces:**
- Produces: `ListPageTranslationsUseCase.execute({ rootEntryIds: string[], language: string }) → Result<Record<string, NavigationPage>, WbNavigationPagesError>` (root id → the published page in that language). Two calls at most: published translations with `properties.sourcePage` in the roots and `properties.language` = language, and published roots themselves with `entryId` in the roots and `properties.language` = language (a root counts as its own language's version). Several matches for one root → the most recently published wins. `mapToLanguage(nodes, language)` → per node `{ nodeId, data: { entryId: page.entryId, rootEntryId } }` or `data: null`.

- [ ] **Step 1: Write the failing test**: a root `en` with published `de` and draft `fr` translations → `de` found, `fr` not; the root found for `en`; two published `de` translations → the later published wins; `mapToLanguage` on a node pointing at the `de` translation with language `en` returns the root; one storage call per query (two total) for many roots.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** (verify the `sourcePage` "in" filter works through the mappers; if it does not, add what the mapper needs and say so). **Step 4: Run** — PASS; also rerun `wbPageNodeType.test.ts`.
- [ ] **Step 5: Commit** — `feat(website-builder): page translations for navigation menus`

---

### Task 6: `wbPageList` node type

**Files:**
- Create: `packages/api-website-builder/src/features/navigationMenus/nodeTypes/WbPageListNodeType.ts`; register
- Test: `packages/api-website-builder/__tests__/navigationMenus/wbPageListNodeType.test.ts`

**Interfaces:**
- Produces: `type = "wbPageList"`, `label = "Page list"`, `group = "Website Builder"`, `languageAware = false`, `expands = true`, `dataSchema` = Task 4's query schema with `limit` defaulting to 10, `titleRequired(node) → node.expandPlacement !== "inline"`, `allowsChildren() → false`, `watchIds() → ["wbPages:any"]`, `describe()` (Global Constraints output), `validate(nodes)` (schema issues mapped to `{ nodeId, path, message }`; forbidden keys such as `wbyDeleted`, `published`, `entryId`, `location` anywhere in `where` are already rejected by the strict schema — test them), `expand(nodes, context)` one `ListPublishedPages` call per node (bounded concurrency 5) with `language: context.language` → generated nodes `{ key: entryId, type: "wbPage", title, url: path, watchIds: ["wbPage:<entryId>", "wbPage:<rootEntryId>"] }`, a failed query → `{ nodeId, nodes: [], error: { code: "operatorNotAllowed", field: "where", message } }`. `mapToLanguage` returns data unchanged.

- [ ] **Step 1: Write the failing test**: expand returns published `/blog/*` pages in the menu's language, capped by `limit`; inline vs children title rule; `describe` returns the four fields and `maxLimit: 100`; `validate` rejects `{ wbyDeleted: false }`, `{ location: { folderId: "x" } }` (use `folderId`), depth 4, `limit: 0`; two list nodes → two queries.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; type gate.
- [ ] **Step 5: Commit** — `feat(website-builder): wbPageList navigation node type`

---

### Task 7: Page events trigger menu rebuilds

**Files:**
- Create: `packages/api-website-builder/src/features/navigationMenus/handlers/{OnPagePublished,OnPageUnpublished,OnPageDeleted,OnPageTrashed,OnPageRestored,OnPageMoved,OnPageRevisionDeleted}.ts`; register in `features/navigationMenus/feature.ts`
- Test: `packages/api-website-builder/__tests__/navigationMenus/pageEvents.test.ts`

**Interfaces:**
- Consumes: `NavigationMenuWatchTrigger` as `[NavigationMenuWatchTrigger, { optional: true }]` (precedent `packages/api-core/src/features/encryption/EncryptionService.ts:71`); page event handler abstractions from `src/exports/api/website-builder/page.ts` (payload `event.payload.page`).
- Each handler: no trigger registered → return; else `execute(["wbPage:<entryId>", "wbPage:<rootEntryId>", "wbPages:any"])` (deduplicated); `execute` never rejects, so handlers never throw.

- [ ] **Step 1: Write the failing test** (register a recording fake `NavigationMenuWatchTrigger` through the WB test handler's registration hook; if the harness has none, add the smallest one): publish, unpublish, delete, trash, restore, move and revision delete each call the trigger once with the expected ids; with no trigger registered, publishing a page still succeeds.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; type gate.
- [ ] **Step 5: Commit** — `feat(website-builder): rebuild navigation menus on page changes`

---

### Task 8: End-to-end build with pages

**Files:**
- Modify: `packages/navigation-menus/package.json` (devDependency `@webiny/api-website-builder`), test helper wiring so the navigation menus test handler can include Website Builder
- Test: `packages/navigation-menus/__tests__/build/websiteBuilderNodes.test.ts`

- [ ] **Step 1: Write the failing test**: create and publish two pages (`/about`, `/blog/a`), a menu with a `wbPage` node for `/about` and a `wbPageList` node (`path_startsWith: "/blog/"`, children placement), publish the menu, run the build task (`runBuildTask`) → the website read returns `/about` and a label with one generated child `/blog/a`; trash `/about`, call the watch trigger with its ids, run the task → `/about` is gone.
- [ ] **Step 2: Run** — FAIL. **Step 3:** Wire Website Builder into the navigation menus test handler (find how other packages' tests compose WB; if it cannot be done without large harness changes, stop and report NEEDS_CONTEXT with what blocks it). **Step 4: Run** — PASS; type gates.
- [ ] **Step 5: Commit** — `test(navigation-menus): end-to-end build with Website Builder pages`

---

### Task 9: Exports, checks, roadmap

**Files:**
- Modify: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` (plan 4 status; notes: the `wbPageList` query format and `describe` shape are the contract plan 7's admin builds from; the path prefix rule found in Task 4; the OpenSearch result; CMS node types in plan 5 follow the same group/describe shape), `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` (5.7 WB: query format, `describe` output, group)
- Check whether anything in `api-website-builder` exports must change (expected: nothing; node types and handlers are registered, not exported).

- [ ] **Step 1:** `yarn adio 2>&1 | tail -5`, `yarn check-ts-configs 2>&1 | tail -5`, builds of `api-core`, `api-website-builder`, `navigation-menus`, type gates for all three.
- [ ] **Step 2:** Update the roadmap and spec.
- [ ] **Step 3: Commit** — `docs: navigation menus plan 4 outcome`
