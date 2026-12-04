# Navigation Menus 5 — CMS Node Types Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Editors can put CMS entries (`cmsEntry`), model landing pages (`cmsModel`) and entry lists by query (`cmsEntryList`) into menus, with URLs from CMS URL templates in the settings cascade, and menus rebuild when entries or models change.

**Architecture:** Everything CMS-specific lives in a new bridge package `@webiny/navigation-menus-cms` (`packages/navigation-menus-cms`), laid out and self-registered exactly like `@webiny/navigation-menus-wb`: it depends on `@webiny/api-headless-cms` and on the navigation menus contract in `@webiny/api-core`, and ships `<NavigationMenusCms />` (behind `FeatureFlag.CanUseNavigationMenus`) mounted in `project-template-base` `DefaultExtensions`. `@webiny/api-headless-cms` gets no change; `@webiny/navigation-menus` never references the bridge. The bridge registers three node types, four `NavigationSettingsField`s (`cms.*` URL templates) and twelve CMS event handlers that call `NavigationMenuWatchTrigger`. The only non-bridge changes are generic: the settings field contract gains optional `placeholders` / `preview` methods that navigation menus exposes through GraphQL (the placeholder list and preview endpoint moved here from plan 2), `describeNodeType` maps a thrown error to an error response, build status survives a failing fingerprint, and navigation menus ships its build-test helpers as a `testing` entry.

**Tech Stack:** TypeScript (ESM, `.js` suffixes), `@webiny/feature/api`, `@webiny/api-core` navigation menus contract (node types, settings fields, URL template engine), `@webiny/api-headless-cms` model and entry use cases, events, `CmsWhereMapper` / `CmsSortMapper`, `@webiny/utils` (`forEachWithConcurrency`, `parseIdentifier`), zod 4, vitest.

**Spec:** `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` sections 5.5, 5.7 (CMS), 5.8 (URL templates), 5.11 (Deploys, fingerprint). Roadmap and carried notes: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md`. Designer answers: `docs/.bruno/specs/2026-12-03-navigation-menus-ui-implementation-brief.md`, `docs/.bruno/specs/2026-12-04-navigation-menus-page-list-design-answers.md`. Template: plan 4 (`2026-12-02-navigation-menus-4-website-builder-node-types.md`).

## Decisions (accepted by the user, 2026-12-04: all nine recommendations below)

Each item is written into the tasks with the recommendation; a different answer changes only the named tasks. The user accepted all nine (2026-12-04). Review 1 (`docs/.bruno/plans/2026-12-04-navigation-menus-5-review-1.md`, I1–I8, M1–M9) is applied below; I6 adds `cmsModel.describe()` (eligible models for the admin pickers) without changing a decision. Review 2 (`docs/.bruno/plans/2026-12-04-navigation-menus-5-review-2.md`, I1–I6, M1–M8) is applied below; it adds caller-access `validate` to all three node types (Decision 3) and splits old Tasks 3 and 10, so tasks are numbered 1–17.

1. **Folder filter key.** Spec 5.7 says CMS lists allow `location` only as `location.folderId`; plan 4 review 1 and the roadmap say plan 5 uses the same `folderId` key as `wbPageList`. **Recommend `folderId`** (one admin folder picker for both list types, designer answer 1), mapped to `wbyAco_location: { folderId }` at every level like plan 4; `location` is rejected like any other system key. Spec 5.7 is updated in Task 17. (Tasks 11, 13, 17)
2. **Where the placeholder list and preview endpoints live.** The bridge cannot use navigation menus' permissions or GraphQL types without referencing `navigation-menus`. **Recommend** optional `placeholders(input)` and `preview(input)` methods on `INavigationSettingsField` (api-core, generic), exposed by navigation menus as `listSettingPlaceholders` / `previewSetting` with its own permission check, and implemented by the CMS template fields. Same pattern as `describe` / `describeNodeType`. Alternative: bridge-owned GraphQL plus a new api-core permission abstraction. (Tasks 2, 8)
3. **Access rule for `describe`, placeholders and preview.** **Recommend:** the model is read with the caller's identity through `GetModelUseCase` (checks `canAccessModel` with `rwd: "r"`); the preview entry is read with the caller's entry permissions (no `withoutAuthorization`: it is admin output, not public menu output); a model that is missing or not eligible (item 4) is `CmsNavigationModelNotFoundError`; the CMS `ModelNotAuthorizedError` passes through. These methods throw; navigation menus' resolvers turn a thrown error into an `ErrorResponse`. Build reads (`resolve`, `expand`, `fingerprint`) and settings validation run without authorization and never read a non-eligible model. (Tasks 2, 4, 8, 10, 13)
   - **Added by review 2 (I3):** all three node types get `validate(nodes)` with one caller-identity `ListModelsUseCase.execute({ includePrivate: false })` read, so a menu editor without CMS read on a model cannot save a node, list filter or template override on it (the build reads without authorization and would otherwise publish titles and values). Trade-off: editors need CMS read on a model to add or change its nodes; unchanged nodes and task writes (sync) are unaffected, because `validate` runs only on changed nodes of editor saves. (Tasks 9, 10, 13)
4. **Eligible models.** Spec: pickers list non-private models with publishing enabled. **Recommend** also excluding singleton models (`isSingletonModel`): no lists, no landing page, one entry. Eligible = `!model.isPrivate && isPublishingEnabled(model) && !isSingletonModel(model)`. The same rule gates reads, settings keys, `describe`, `validate` and event handlers. (Task 4)
5. **Filterable and sortable fields of `cmsEntryList`.** **Recommend:** root-level, single-value fields of type `text` (`choice` when predefined values are on), `long-text` (`contains`, `not_contains`), `number`, `boolean`, `datetime` (not `settings.type: "time"`), plus `folderId`; `ref`, `object`, `dynamicZone`, `rich-text`, `file`, `json`, `searchable-json` and multi-value fields are not offered in this iteration (a ref filter needs an entry picker). Sort: at most one key, from the sortable listed fields plus `createdOn`, `firstPublishedOn`, `lastPublishedOn`; default `["firstPublishedOn_DESC"]` (stable across republishes, like `wbPageList`). (Task 11)
6. **Build-test helpers.** **Recommend** a `testing` entry in `@webiny/navigation-menus` (`src/testing/`: `NoopTaskService`, `FakeBuildTaskStatus`, `runBuildTask`, moved from `__tests__/helpers`), used by navigation menus' own tests and by both bridges as a dev dependency; the Website Builder bridge's copies are deleted. It holds nothing bridge-specific. Alternative: copy the three files a third time (then Task 1 is dropped and Task 7 copies them). (Tasks 1, 7, 16)
7. **List preview endpoint** (spec 5.12: first generated nodes plus "12 of 17 matching"). Not in the roadmap's plan 5 scope and it needs a total count that `expand` does not return, for both list types. **Recommend plan 7** adds it as a generic endpoint with a contract addition. (Task 17 records it)
8. **"CMS model with list entries"** (UI brief) vs. the spec's separate `cmsEntryList`. **Recommend** keeping three API types (spec); whether the admin shows `cmsModel` + "list entries" as one form is plan 7's call, helped by `convertFrom` (`cmsModel` ↔ `cmsEntryList` keep `modelId`). (Tasks 10, 13)
9. **What the preview URL is.** **Recommend** the rendered template result only (a path or an absolute URL), checked with `isSafeMenuUrl`; no `baseUrl` or trailing slash (they depend on the level being edited and live in navigation menus; the settings screen shows the base URL next to it). (Task 8)

## Global Constraints

- Plan 1–4 conventions apply: one abstraction / implementation / feature per file; named interfaces and types only (no inline object types, casts included); no `Impl` / `Abstraction` suffix on exports, files or test classes; `Result` inline, no helper functions or private methods wrapping a use case call; no storage calls in loops (`forEachWithConcurrency` from `@webiny/utils`, limit 5, for a few independent reads); minimal barrels; `Object.hasOwn` for user keys. Types that flow into `Record<string, unknown>` (node data, `EntryListQuery`, `EntryListWhere`, `CmsEntryNodeData`) are `type` aliases, not interfaces (`dataSchema` is `ZodType<Record<string, unknown>>`, `api-core/src/features/navigationMenus/NodeType/types.ts:78`; precedent `navigation-menus-wb/src/api/domain/PageListQuery.ts:6,16`).
- Bridge layout as `navigation-menus-wb`: `src/index.ts` exports `NavigationMenusCms`; `src/NavigationMenusCms.tsx`; `src/api/Extension.ts` exports `CmsNavigationMenusFeature as Extension`; domain in `src/api/domain/…`; features `src/api/features/<Feature>/{abstractions.ts,<Name>UseCase.ts,<Name>Repository.ts,feature.ts}`; node types in `src/api/nodeTypes/`, settings fields in `src/api/settingsFields/`, handlers `On…Handler.ts` in `src/api/handlers/`; all registered from `CmsNavigationMenusFeature` (`src/api/CmsNavigationMenusFeature.ts`, name `NavigationMenusCms/Feature`).
- The bridge imports navigation menus only through `@webiny/api-core/features/navigationMenus/index.js` at runtime. `@webiny/navigation-menus` is a dev dependency for tests (`@webiny/navigation-menus/testing/index.js` and `api/...` deep imports in tests only). `@webiny/api-headless-cms` gets no change; if a CMS bug blocks a task, stop and report.
- CMS imports, all under `@webiny/api-headless-cms/`: `exports/api/cms/model.js` (`GetModelUseCase`, `ListModelsUseCase`, `ModelAfterCreateEventHandler`, `ModelAfterCreateFromEventHandler`, `ModelAfterUpdateEventHandler`, `ModelAfterDeleteEventHandler`, `CreateModelUseCase`, `isPublishingEnabled`, `isSingletonModel`, `CmsModel`, `CmsModelField`, `ModelFactory`), `exports/api/cms/entry.js` (`GetPublishedEntriesByIdsUseCase`, `ListPublishedEntriesUseCase`, `CmsWhereMapper`, `CmsSortMapper`, the eight entry event handler abstractions, entry use cases for tests), `exports/api/cms/group.js` (tests). `api-core/features/security/IdentityContext/index.js` for `withoutAuthorization`.
- Build reads (Tasks 4, 5, 12) run inside `identityContext.withoutAuthorization(...)`, read only eligible models (Decision 4; `ListModelsUseCase.execute({ includePrivate: false })` and the eligibility filter), and return only published, not deleted entries (`GetPublishedEntriesByIds` drops deleted entries through its decorator; `ListPublishedEntriesUseCase` adds `wbyDeleted_not: true`). Every list passes an explicit `limit`. Storage-form data never leaves a repository: repositories map CMS entries to `NavigationCmsEntry`.
- Entry ids share a DynamoDB partition without the model id: a by-ids read drops any returned entry whose `modelId` is not the requested model (a node `{ modelId: "article", entryId: <id from another model> }` is not live). Tests never reuse an entry id across models and run on DynamoDB (`yarn test:ddb`).
- Storage failures are returned as errors and node types **throw** on them (the build keeps the menu's previous build, `navigation-menus/src/api/features/BuildGroupTask/BuildGroupTask.ts:446-448`). A missing or non-eligible model is never an error: `cmsEntry` / `cmsModel` / `cmsEntryList` nodes are not live (spec 5.5 "broken").
- Node types: ids `cmsEntry`, `cmsModel`, `cmsEntryList`; labels "CMS entry", "CMS model", "CMS entry list"; `group: "Headless CMS"`; `languageAware = false`; `mapToLanguage` returns every node's `data` unchanged (spec 5.7); none is `linkless`.
- Node `validate` (all three types, Decision 3 addition): one `ListModelsUseCase.execute({ includePrivate: false })` call with the caller identity per `validate` call, filtered by `isNavigationModel`; a node whose `modelId` is not in the result gets an issue at `data.modelId` ("This model cannot be used."); `Cms/Model/NotAuthorized` counts as an empty list; other failures throw. Issue paths are prefixed `data.` (the validator builds `nodes.<id>.<issue.path>`, `navigation-menus/src/api/features/MenuTreeValidator/MenuTreeValidator.ts:176`; schema failures are `nodes.<id>.data.<path>`, `:197-201`).
- Watch ids: `cms:entry:<entryId>`, `cms:model:<modelId>`, `cms:modelDef:<modelId>`. Generated `cmsEntry` nodes carry `watchIds: []` (`cms:model:<modelId>` on the list node covers every entry event).
- Settings keys: `cms.entryUrlTemplate`, `cms.modelUrlTemplate` (defaults), `cms.models.*.entryUrlTemplate`, `cms.models.*.modelUrlTemplate` (per model), field `group: "Headless CMS"`. Node overrides: `cmsEntry` and `cmsEntryList` → `{ overrideKey: "entryUrlTemplate", settingKey: "cms.entryUrlTemplate" }`; `cmsModel` → `{ overrideKey: "modelUrlTemplate", settingKey: "cms.modelUrlTemplate" }`. No built-in default templates.
- Template schema (every `cms.*` field): a string, trimmed, 1–500 characters, that starts with `/` but not `//` or `/\`, or with `http://` / `https://` (case-insensitive), and `validateUrlTemplate(value).errors` empty. `validateUrlTemplate` alone accepts `//host/{x}` and `javascript:{x}` as literal text, so the prefix rule is required.
- Template keys (spec 5.8): entry templates `modelId`, `language`, `entry.id`, `entry.entryId`, `entry.values.<fieldId>` (root-level single-value `text` fields), date keys `entry.createdOn`, `entry.firstPublishedOn`, `entry.lastPublishedOn` and `entry.values.<fieldId>` of root-level single-value `datetime` fields that are not `time`; model templates `modelId` and `language` only. `uniquePerEntry`: `entry.id`, `entry.entryId`, text fields with a `unique` validator. Warnings: `entry.lastPublishedOn` → `{ code: "lastPublishedOn", message: "The URL changes on every republish." }`; the model's title field → `{ code: "titleField", message: "The URL changes when the entry is renamed." }`; the engine adds `noUniquePlaceholder`. `{language}` is the menu language; a menu without one gives no URL.
- Template lookup (spec 5.7, roadmap plan 2 note): if `settings.source("cms.<kind>UrlTemplate") === "node"`, the node override wins; otherwise walk `settings.levels` (node level skipped) and at each level take `cms.models.<modelId>.<kind>UrlTemplate` if present, else `cms.<kind>UrlTemplate`; the first level that has either wins. So a language-level default beats a global per-model template.
- `cmsEntryList` query format (node `data`, strict): `modelId`; `where?` in CMS list format (`{ price_gte: 10, title_contains: "x", folderId: "f1", OR: [...] }`), keys `<fieldId>` (equality) or `<fieldId>_<operator>`, plus `folderId`, `AND`, `OR`; depth at most 3; `AND` / `OR` non-empty arrays of non-empty objects; `{}` rejected (leave `where` out); values: string up to 200 characters, finite number, boolean, `null`, or an array of 1–50 such scalars (the value shape per operator is checked by `checkEntryListQuery`: `null` only for equality and `_not`, arrays only for `_in` / `_not_in` / `_between` / `_not_between`, the two `between` operators exactly two numbers); `sort?`: at most one `<key>_ASC|_DESC`, default `["firstPublishedOn_DESC"]`; `limit`: 1–100, default 10 (`CMS_ENTRY_LIST_DEFAULT_LIMIT`, `CMS_ENTRY_LIST_MAX_LIMIT`). Operators per value type: text `eq`, `not`, `in`, `not_in`, `contains`, `not_contains`, `startsWith`, `not_startsWith`; long text `contains`, `not_contains`; choice `eq`, `not`, `in`, `not_in`; number `eq`, `not`, `in`, `not_in`, `lt`, `lte`, `gt`, `gte`, `between`, `not_between`; boolean `eq`, `not`; date `eq`, `not`, `lt`, `lte`, `gt`, `gte` (ISO date strings); `folderId` `eq`.
- `cmsEntryList` `describe({ modelId })` output, same shape as `wbPageList`: `{ fields: [{ id, label, valueType, operators, sortable, options? }], maxLimit: 100 }`; `valueType` `text` | `number` | `boolean` | `date` | `choice` (with `options: [{ label, value }]`); `folderId` (text, `["eq"]`, not sortable) and `createdOn` / `firstPublishedOn` / `lastPublishedOn` (date, `[]`, sortable) are always listed. A model field whose id is `folderId` or one of those three is not listed.
- Query issue codes (api-core `NavigationNodeQueryError`, a closed union, `api-core/src/features/navigationMenus/NodeType/types.ts:48-52`): a `where` or `sort` key that is not `AND`, `OR`, `folderId` or a listed field (unknown field and system key alike) → `fieldRemoved` with `field` = the raw key with a trailing known operator suffix or `_ASC`/`_DESC` removed; the raw key when nothing matches (`published`, `wbyDeleted`); operator not allowed for the field's current type → `operatorNotAllowed`; every value-shape failure (wrong type for the field, such as a string for a number; an array for a scalar operator; a scalar for `_in`; `null` outside equality and `_not`; a `between` without exactly two numbers) → `fieldTypeChanged`; `field` is the field id (`where`, `sort` or `limit` for structural failures of stored data). `EntryListQueryIssue.path` is data-relative (`where.OR.0.price_gte`); node types add the `data.` prefix.
- `watchIds`, `resolve`, `expand` and `fingerprint` parse `node.data` with the type's `dataSchema` (the builder passes raw nodes, `navigation-menus/src/api/features/MenuBuilder/MenuBuilder.ts:79-83`; WB precedent `navigation-menus-wb/src/api/nodeTypes/WbPageNodeType.ts:30-36,43-47`); a node that fails watches nothing and is not live. Exception `cmsEntryList`: `resolve` reads only `data.modelId` (a string) from the raw data and is live when that model is eligible, so `expand` can report stored data that no longer parses (`operatorNotAllowed`, Task 13); the builder drops a not-live node before it reads the expansion (`MenuBuilder.ts:110-111`). One test per type.
- CMS field facts (`api-headless-cms/src/types/modelField.ts`): multi-value is `field.list` (`:116`), the date subtype is `field.settings.type`, choice is `field.predefinedValues.enabled`, unique is a `field.validation` item named `unique`.
- Dependencies: Task 3 removes every dependency `yarn adio` flags as unused (`.adiorc.js:17` checks dependencies only). The task that first imports one adds it back to `packages/navigation-menus-cms/package.json` and runs `yarn > /dev/null 2>&1`, `node scripts/generateTsConfigsInPackages.js`, `yarn adio 2>&1 | tail -5`, `yarn webiny sync-dependencies 2>&1 | tail -5` before its type gate (expected: Task 4 `@webiny/api-core`, `@webiny/api-headless-cms`; Task 5 `@webiny/utils`; Task 6 `zod`).
- Tests: one file at a time, by path (`yarn test:ddb <path>`, `yarn test:os` / `yarn test:sql` once where a task says so; record the outcome). Fakes and counting decorators through `useHandler({ legacyPlugins: [container => …] })`. Type gate: `yarn check:test:types -p <package> --report cli` (0 errors) for every changed package, then `yarn build -p <package>`. The type gate resolves dependencies from `dist` (`scripts/typecheckTests/generateTsConfig.ts:7-26`): build a changed dependency before the type gate of a package that imports it. Before each commit: `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5`. Conventional Commits.

## Review Focus

1. **A node or a list pointing at a private or system model** (`{ modelId: "navigationMenu" }`, `navCmsPrivateTest` with published entries, or an entry id that belongs to another model): never read, not live, no title or values leak into the public build (Tasks 5, 9, 13, 16).
2. **A synced or stale `cmsEntryList` query with a system key** (`published`, `latest`, `wbyDeleted`, `entryId`, `location`) at any depth: task writes skip `validate`, so `expand` re-checks the query against the model before reading and reads nothing when it fails (Tasks 11, 13).
3. **Template precedence**: a language-level `cms.entryUrlTemplate` beats a global `cms.models.article.entryUrlTemplate`; a node override beats both; a model template never accepts entry keys (Tasks 6, 9, 16).
4. **Unsafe template results**: `javascript:{x}`, `//host/{x}` and a missing leading `/` are rejected on save and in preview; a value that renders to something unsafe gives no URL (Tasks 2, 6, 7, 8, 9).
5. **Bridge isolation**: `@webiny/api-headless-cms` and `@webiny/navigation-menus` gain no reference to `@webiny/navigation-menus-cms` (code, `package.json`, tsconfig references). Check: `grep -rn "navigation-menus-cms" packages/api-headless-cms packages/navigation-menus --exclude-dir=node_modules --exclude-dir=dist` is empty and `git diff --stat a3a66dccb0 -- packages/api-headless-cms` is empty (Tasks 3, 17).
6. **Bulk delete and non-eligible-model events**: `EntryAfterDeleteMultipleEvent` maps every id; events of non-eligible models trigger nothing; a model update that makes a model non-eligible still triggers; a model created after menus reference it triggers (Task 15).
7. **Admin endpoints and saves use the caller's access**: `describe`, `placeholders`, `preview` and node `validate` never run inside `withoutAuthorization`; the model comes from `GetModelUseCase` (or `ListModelsUseCase` for `cmsModel.describe` and `validate`) and the preview entry is read with the caller's permissions; a caller without access gets `Cms/Model/NotAuthorized` or `Cms/Entry/NotAuthorized`, an empty model list, or a `data.modelId` save issue, never fields, placeholders, a URL or a saved node (Tasks 8, 9, 10, 13).
8. **Public output holds only the entry title and template values from the listed keys**: `"/{entry.values.internalNote}"` in a default template renders no URL (Tasks 6, 9, 13).

---

### Task 1: Navigation menus `testing` entry (Decision 6)

**Files:**
- Create: `packages/navigation-menus/src/testing/{NoopTaskService.ts,FakeBuildTaskStatus.ts,runBuildTask.ts,index.ts}` (moves of `packages/navigation-menus/__tests__/helpers/` files of the same name; `~/…` imports stay package-internal)
- Delete: those three files in `packages/navigation-menus/__tests__/helpers/` and in `packages/navigation-menus-wb/__tests__/helpers/`; update every importer in both packages' `__tests__` (navigation menus' own tests import `~/testing/index.js`; the WB bridge imports `@webiny/navigation-menus/testing/index.js`)
- Modify: `packages/navigation-menus/package.json` only if `yarn adio` requires it (`runBuildTask` imports `Container` as a type from `@webiny/di`, today a dev dependency); no new `exports` entry (`"./*"` already covers `testing/*`)

**Interfaces:**
- Produces: `@webiny/navigation-menus/testing/index.js` exporting `NoopTaskService`, `FakeBuildTaskStatus`, `runBuildTask`, `RunBuildTaskOptions`, unchanged signatures.

- [ ] **Step 1:** Move the files and switch the imports.
- [ ] **Step 2:** Run, one at a time: `yarn test:ddb packages/navigation-menus/__tests__/build/buildGroupTask.test.ts`, `.../build/watchTrigger.test.ts`, `packages/navigation-menus-wb/__tests__/build/websiteBuilderNodes.test.ts` — PASS; run every other file that imported a moved helper (`grep -rln "NoopTaskService\|FakeBuildTaskStatus\|runBuildTask" packages/navigation-menus/__tests__ packages/navigation-menus-wb/__tests__`).
- [ ] **Step 3:** `yarn adio 2>&1 | tail -5`; build `navigation-menus`, then the type gates of `navigation-menus` and `navigation-menus-wb`, then build `navigation-menus-wb`; `grep -rn "navigation-menus-wb\|navigation-menus-cms" packages/navigation-menus/src` is empty.
- [ ] **Step 4: Commit** — `test(navigation-menus): ship build test helpers as a testing entry`

---

### Task 2: Settings field placeholders and preview (Decisions 2, 3)

**Files:**
- Modify: `packages/api-core/src/features/navigationMenus/SettingsField/types.ts`, `.../SettingsField/abstractions.ts` (namespace types), `.../index.ts` (export the new types)
- Modify: `packages/navigation-menus/src/api/graphql/NavigationSettingsSchema.ts` (two queries), `.../graphql/NavigationNodeTypesSchema.ts` (`describeNodeType` catches a thrown error and returns `new ErrorResponse(error)`; its permission becomes menu read or settings read, as `listSettingsFields`)
- Modify: `packages/navigation-menus/__tests__/graphql/menuQueries.ts` (queries) and `__tests__/graphql/settings.test.ts` (follow the existing `listSettingsFields` test; register a test settings field implementing both methods through the harness `register` option), `__tests__/graphql/menus.test.ts` (`describeNodeType` with a test type whose `describe` throws)

**Interfaces:**
- Produces (api-core):

```ts
export interface NavigationSettingsFieldPlaceholder extends UrlTemplateKey { label: string; }
export interface NavigationSettingsFieldPlaceholdersInput { key: string; context: Record<string, unknown>; }
export interface NavigationSettingsFieldPreviewInput { key: string; value: string; context: Record<string, unknown>; }
export interface NavigationSettingsFieldPreview {
    url?: string;
    /** "invalidTemplate" | "missingValue" | "invalidDate" | "invalidValue" | "noEntry" | "unsafeUrl" | "noLanguage" */
    reason?: string;
    /** The placeholder that could not be filled. */
    placeholder?: string;
    errors: string[];
    warnings: UrlTemplateWarning[];
}
// INavigationSettingsField gains, both optional; they may throw (resolvers map to ErrorResponse):
placeholders?(input: NavigationSettingsFieldPlaceholdersInput): Promise<NavigationSettingsFieldPlaceholder[]>;
preview?(input: NavigationSettingsFieldPreviewInput): Promise<NavigationSettingsFieldPreview>;
```

- Produces (GraphQL, `NavigationMenusQuery`): `listSettingPlaceholders(key: String!, context: JSON): NavigationSettingPlaceholderListResponse!` (items `{ key, label, kind, uniquePerEntry, warning { code message } }`; `key` is `UrlTemplateKey.name`, `api-core/src/features/navigationMenus/urlTemplate/types.ts:6-11`) and `previewSetting(key: String!, value: String!, context: JSON): NavigationSettingPreviewResponse!` (data `{ url, reason, placeholder, errors, warnings { code message } }`). Permission as `listSettingsFields` (menu read or settings read). `key` must pass `isValidSettingsKey` and match a registered field (`SettingsFieldRegistry.find`) that has the method; otherwise `NAVIGATION_MENU_NOT_FOUND`. A missing or non-plain-object `context` is treated as `{}`. `previewSetting` runs `field.schema.safeParse(value)` first; a failure returns `{ reason: "invalidTemplate", errors: [<message>], warnings: [] }` without calling `preview` (`isSafeMenuUrl` alone accepts `//host/x`, `api-core/src/features/navigationMenus/isSafeMenuUrl.ts:2,10`); on success `preview` receives the parsed value.

- [ ] **Step 1: Write the failing tests:** placeholders and preview of the test field come back through GraphQL with the given `key` and `context`; a value the test field's schema rejects returns `invalidTemplate` with the schema message and does not call `preview`; an unknown key, a field without the method and an invalid key return `NAVIGATION_MENU_NOT_FOUND`; an identity without menu and settings read gets not authorized; a method that throws a `BaseError` returns that error's code; `describeNodeType` for a type whose `describe` throws returns the error instead of failing the request; an identity with settings read only can call `describeNodeType`. Run `yarn test:ddb packages/navigation-menus/__tests__/graphql/settings.test.ts` and `.../menus.test.ts` — FAIL.
- [ ] **Step 2: Implement**; build `api-core`; run — PASS; type gates for `api-core` and `navigation-menus`.
- [ ] **Step 3: Commit** — `feat(navigation-menus): settings placeholders and preview endpoints`

---

### Task 3: Bridge package scaffold

**Files:**
- Create the package `packages/navigation-menus-cms` (`@webiny/navigation-menus-cms`), copying the scaffolding of `packages/navigation-menus-wb` (`package.json`, `tsconfig.json`, `tsconfig.build.json`, `webiny.config.ts`, `vitest.config.ts`, `ci.config.json`, `src/index.ts`, `src/NavigationMenusCms.tsx`, `src/api/Extension.ts`, `src/api/CmsNavigationMenusFeature.ts` registering nothing yet). Dependencies `@webiny/api-core`, `@webiny/api-headless-cms`, `@webiny/feature`, `@webiny/project`, `@webiny/project-extensions`, `@webiny/utils`, `react`, `zod`; devDependencies `@webiny/api-headless-cms-testing`, `@webiny/build-tools`, `@webiny/di`, `@webiny/navigation-menus`, `typescript`, `vitest`. No `@webiny/languages`, no `@webiny/api-website-builder`. Scaffold commit precedent: plan 4 Task 3 (`packages/dependency-versions/references.json`, `project-template-base` `package.json` and tsconfigs, `yarn.lock`).
- Modify: `packages/project-template-base/src/DefaultExtensions.tsx` (mount `<NavigationMenusCms />` after `<NavigationMenusWb />`) and its `package.json`
- After package.json changes: `yarn > /dev/null 2>&1`, `node scripts/generateTsConfigsInPackages.js`, `yarn adio 2>&1 | tail -5`, `yarn webiny sync-dependencies 2>&1 | tail -5` (if it fails on stale workspace links, run `yarn link-workspaces` and repeat).

- [ ] **Step 1:** Create the scaffold and run the four commands.
- [ ] **Step 2:** Build `navigation-menus-cms`, then `project-template-base` (no type gate: it has no tests); the Review Focus 5 grep is empty.
- [ ] **Step 3: Commit** — `feat(navigation-menus-cms): bridge package scaffold`

---

### Task 4: Eligible models

**Files:**
- Create: `src/api/domain/isNavigationModel.ts` (Decision 4), `src/api/domain/errors.ts` (`CmsNavigationEntriesError` — storage failure, code `NavigationMenusCms/Entries/PersistenceError`, follow `navigation-menus-wb/src/api/domain/errors.ts`; `CmsNavigationModelNotFoundError` — code `NavigationMenusCms/Model/NotFound`, data `{ modelId }`)
- Create: `src/api/features/ListNavigationModels/{abstractions.ts,ListNavigationModelsUseCase.ts,ListNavigationModelsRepository.ts,feature.ts}`; register
- Create test helpers in `packages/navigation-menus-cms/__tests__/helpers/`: `useHandler.ts` (shape as the WB bridge's: `CmsTestHandlerParams` without `setup`, option `navigationMenus` added in Task 7; `setup` registers `PrivateTestModel`, `CmsNavigationMenusFeature`, then `registerInstance(NavigationMenuWatchTrigger, { execute: async () => {} })`); `PrivateTestModel.ts` (a private code model `navCmsPrivateTest` with a `title` text field, built like `packages/navigation-menus/src/api/models/NavigationMenuBuildModel.ts` but with lifecycle events on and no tags); `createModels.ts` (one group and the DB models `article` — `title` (text, title field), `slug` (text, `unique` validator), `summary` (long-text), `price` (number), `featured` (boolean), `publishDate` (datetime `date`), `startTime` (datetime `time`), `category` (text, predefined values `news`, `guide`), `tags` (text, multiple values), `author` (ref) — `product` (`name`, `slug`), `draftOnly` tagged `$publishing:false`, and a singleton model `siteConfig` tagged `singleEntry` and `$publishing:true` (so only the singleton rule excludes it: `isPublishingEnabled` is already false for a singleton without `$publishing:true`, `api-headless-cms/src/domain/contentModel/isPublishingEnabled.ts:14-16`; `singleEntry` is `api-headless-cms/src/constants.ts:5`, not exported from `exports/api/cms/model.js`, so write the literal)); `createEntry.ts` (create, optionally publish, through CMS use cases; for `siteConfig`: `GetLatestSingletonEntryUseCase`, `exports/api/cms/entry.ts:114`, then `PublishEntryUseCase` with the returned revision id). Precedent for creating a DB group and model in a test: `packages/api-audit-logs/__tests__/cmsEntryAuditLogs.test.ts:14-29`. Verify that `CreateModelUseCase` keeps the `singleEntry`, `$publishing:true` and `$publishing:false` tags on a DB model (`CreateModelRepository.ts:164` shows only `ensureTypeTag`) and that a `siteConfig` entry can be published; if not, stop and report.
- Test: `packages/navigation-menus-cms/__tests__/listNavigationModels.test.ts`

**Interfaces:**
- Produces:

```ts
export function isNavigationModel(model: Pick<CmsModel, "isPrivate" | "tags">): boolean;
ListNavigationModelsUseCase.execute(): Promise<Result<CmsModel[], CmsNavigationEntriesError>>
```

  Internal (no permission check): one `ListModelsUseCase.execute({ includePrivate: false })` inside `withoutAuthorization`, filtered by `isNavigationModel`.

- [ ] **Step 1: Write the failing test:** pure `isNavigationModel({ isPrivate: false, tags: ["singleEntry", "$publishing:true"] })` is false; pure `isNavigationModel({ isPrivate: true, tags: [] })` is false (`includePrivate: false` already drops private models, `ListModelsRepository.ts:39`); `article` and `product` are returned; `navCmsPrivateTest`, `draftOnly` and `siteConfig` are not; an identity without CMS permissions gets the same list; a storage failure (decorator on `ListModelsUseCase`) returns the error.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus-cms/__tests__/listNavigationModels.test.ts` — FAIL.
- [ ] **Step 3: Implement**; register.
- [ ] **Step 4: Run** — PASS; type gate `navigation-menus-cms`; build it.
- [ ] **Step 5: Commit** — `feat(navigation-menus-cms): eligible CMS models for navigation menus`

---

### Task 5: Published entries by ids

**Files:**
- Create: `src/api/domain/NavigationCmsEntry.ts`, `src/api/domain/toNavigationCmsEntry.ts`
- Create: `src/api/features/ListPublishedCmsEntriesByIds/{abstractions.ts,ListPublishedCmsEntriesByIdsUseCase.ts,ListPublishedCmsEntriesByIdsRepository.ts,feature.ts}`
- Test: `packages/navigation-menus-cms/__tests__/listPublishedCmsEntriesByIds.test.ts`

**Interfaces:**
- Consumes: Task 4.
- Produces:

```ts
export interface NavigationCmsEntry {
    modelId: string; id: string; entryId: string;
    createdOn: string; firstPublishedOn?: string; lastPublishedOn?: string;
    values: Record<string, unknown>;
}
export interface CmsEntriesByIdsRequest { model: CmsModel; entryIds: string[]; }
ListPublishedCmsEntriesByIdsUseCase.execute(requests: CmsEntriesByIdsRequest[]): Promise<Result<NavigationCmsEntry[], CmsNavigationEntriesError>>
```

  Internal. One `GetPublishedEntriesByIdsUseCase.execute(model, entryIds)` per request (one request per model), run with `forEachWithConcurrency` (limit 5) inside `withoutAuthorization`; requests with no ids are skipped; returned entries whose `modelId` differs from the request's model are dropped (Global Constraints); the first failure fails the whole call.

- [ ] **Step 1: Write the failing test:** published `article` and `product` entries come back with `values` and dates; a draft-only, an unpublished and a binned entry are absent; a request `{ model: article, entryIds: [<product entry id>] }` returns nothing; an entry of `navCmsPrivateTest` requested under `article` returns nothing; storage already filters by model (DDB `api-headless-cms-ddb/src/operations/entry/dataLoader/getPublishedRevisionByEntryId.ts:42-44`, SQL `api-headless-cms-sql/src/operations/entry/SqlGetPublishedEntriesByIds.ts:47`), so a decorator on `GetPublishedEntriesByIdsUseCase` that returns a `product` entry for an `article` request proves the bridge's drop (result empty); two models → two storage calls, `[]` → none (counting decorator); an identity without CMS permissions gets results; a storage failure returns the error.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus-cms): published CMS entries by ids for navigation menus`

---

### Task 6: CMS URL template rules

**Files:**
- Create: `src/api/domain/cmsUrlTemplateKeys.ts` (`cmsEntryUrlTemplateKeys(model)`, `cmsGenericEntryUrlTemplateKeys()`, `CMS_MODEL_URL_TEMPLATE_KEYS`), `src/api/domain/cmsUrlTemplateValues.ts` (`cmsEntryUrlTemplateValues(model, entry, language?)`, `cmsModelUrlTemplateValues(modelId, language?)`), `src/api/domain/pickCmsUrlTemplate.ts`, `src/api/domain/cmsUrlTemplateSchema.ts`, `src/api/domain/CmsUrlTemplateKind.ts` (`"entry" | "model"`)
- Test: `packages/navigation-menus-cms/__tests__/cmsUrlTemplates.test.ts` (pure)

**Interfaces:**
- Consumes: Task 2 (`NavigationSettingsFieldPlaceholder`; `api-core` built first), Task 5 (`NavigationCmsEntry`).
- Produces:

```ts
cmsEntryUrlTemplateKeys(model: CmsModel): NavigationSettingsFieldPlaceholder[]
cmsGenericEntryUrlTemplateKeys(): NavigationSettingsFieldPlaceholder[]   // modelId, language, entry.id, entry.entryId, the three entry dates
CMS_MODEL_URL_TEMPLATE_KEYS: NavigationSettingsFieldPlaceholder[]       // modelId, language
cmsEntryUrlTemplateValues(model: CmsModel, entry: NavigationCmsEntry, language?: string): Record<string, UrlTemplateValue>
cmsModelUrlTemplateValues(modelId: string, language?: string): Record<string, UrlTemplateValue>
pickCmsUrlTemplate(settings: NavigationResolvedSettings, kind: CmsUrlTemplateKind, modelId: string): string | undefined
cmsUrlTemplateSchema: ZodType<string>
```

  Keys, labels (field label for `entry.values.*`; "Entry ID", "Revision ID", "Created on", "First published on", "Last published on", "Model ID", "Language"), warnings and `uniquePerEntry` as in Global Constraints. `pickCmsUrlTemplate` is the lookup rule in Global Constraints, reading `settings.levels` and `settings.source`. `cmsEntryUrlTemplateValues` returns exactly the keys `cmsEntryUrlTemplateKeys(model)` lists (plus `modelId`, `language`), never other `entry.values` (default templates accept unknown keys, `api-core/src/features/navigationMenus/urlTemplate/validateUrlTemplate.ts:31-36`, and the renderer prints any value in the map, `renderUrlTemplate.ts:63,74-78`).

- [ ] **Step 1: Write the failing test:** `article` keys include `entry.values.slug` (unique), `entry.values.publishDate` (date) and the title-field warning on `entry.values.title`, and exclude `summary`, `tags`, `author`, `startTime`; values render `/blog/{entry.values.slug}` and `{entry.firstPublishedOn:date:YYYY}`; `/{entry.values.price}`, `/{entry.values.summary}` and `/{entry.values.tags}` render `missingValue`; `pickCmsUrlTemplate` with levels node (override) / menu / language (default) / global (per-model): node wins; without the node level, the language default beats the global per-model template; per-model beats default on the same level; nothing set → `undefined`; the schema rejects `javascript:{entry.id}`, `//host/{entry.id}`, `blog/{entry.id}`, `/{bad`, 501 characters, and accepts `/x/{entry.id}` and `https://shop.example.com/{entry.values.slug}`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus-cms): CMS URL template keys and lookup`

---

### Task 7: CMS settings fields

**Files:**
- Create: `src/api/settingsFields/{EntryUrlTemplateSettingsField,ModelUrlTemplateSettingsField,ModelEntryUrlTemplateSettingsField,ModelModelUrlTemplateSettingsField}.ts`; register
- Modify: `packages/navigation-menus-cms/__tests__/helpers/useHandler.ts` — add option `navigationMenus: true` (in `setup`, in this order: `registerInstance(TaskService, new NoopTaskService())`, `registerInstance(BuildTaskStatus, new FakeBuildTaskStatus())` (both from `@webiny/navigation-menus/testing/index.js`), `PrivateTestModel`, the navigation menus `Extension`, `CmsNavigationMenusFeature`; no no-op trigger in this mode) and return `invoke` from `createCmsTestHandler` (`api-headless-cms-testing/src/createCmsTestHandler.ts:170-178,249-258`) next to `handler`
- Test: `packages/navigation-menus-cms/__tests__/settingsFields.test.ts` (saves through the navigation menus `UpdateNavigationSettings` use case; node-level cases call the field's `validate` directly)

**Interfaces:**
- Consumes: Task 4 `ListNavigationModelsUseCase`, Task 6.
- Produces: keys and labels — `cms.entryUrlTemplate` "Default entry URL template", `cms.modelUrlTemplate` "Default model URL template", `cms.models.*.entryUrlTemplate` "Entry URL template", `cms.models.*.modelUrlTemplate` "Model URL template"; `schema = cmsUrlTemplateSchema`; `validate(inputs)`:
  - `cms.models.*.*`: model id = the key's third segment; one `ListNavigationModelsUseCase` call per `validate` call; a model that is not eligible → error "Model \"<id>\" cannot be linked from menus."; entry template → `validateUrlTemplate(value, { keys: cmsEntryUrlTemplateKeys(model), requireUniqueKey: true })`; model template → `{ keys: CMS_MODEL_URL_TEMPLATE_KEYS }`.
  - `cms.entryUrlTemplate`: at node level with `node.data.modelId` of an eligible model → as the per-model entry template; otherwise `{ keys: cmsGenericEntryUrlTemplateKeys(), allowUnknownKeys: true, requireUniqueKey: true }`. The models call is made only when some input is a node-level input.
  - `cms.modelUrlTemplate`: `{ keys: CMS_MODEL_URL_TEMPLATE_KEYS }` at every level.
  - Template errors → `severity: "error"`; warnings → `severity: "warning"` with the warning's `code`; a failed models read → throw.

- [ ] **Step 1: Write the failing test:** global `cms.models.article.entryUrlTemplate: "/blog/{entry.values.slug}"` saves without warnings; `"/blog/{entry.values.nope}"` fails; `cms.models.navCmsPrivateTest.entryUrlTemplate` and `cms.models.missing.entryUrlTemplate` fail; `cms.models.article.modelUrlTemplate: "/{entry.id}"` fails; `"/{entry.lastPublishedOn:date}/{entry.values.slug}"` warns `lastPublishedOn`; `"/{entry.values.title}"` warns `titleField` and `noUniquePlaceholder`; global `cms.entryUrlTemplate: "/{modelId}/{entry.values.anything}"` saves without errors; `javascript:{entry.id}` fails on the schema; a language-level value validates the same way; `cms.models.article.entryUrlTemplate` and `cms.models.product.entryUrlTemplate` in one save → one `ListNavigationModelsUseCase` call (counting decorator on it; the validator calls `validate` once per field, `navigation-menus/src/api/features/SettingsValidator/SettingsValidator.ts:65-84`). Node level (field `validate` called directly): input with `node: { type: "cmsEntry", data: { modelId: "article" } }` — `"/x/{entry.values.nope}"` errors, `"/x/{entry.values.slug}"` passes; a node of a non-eligible model validates as generic; no models read without a node-level input.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus-cms): CMS URL template settings`

---

### Task 8: Placeholders and preview for CMS templates

**Files:**
- Create: `src/api/features/GetPreviewCmsEntry/{abstractions.ts,GetPreviewCmsEntryUseCase.ts,GetPreviewCmsEntryRepository.ts,feature.ts}`
- Modify: the four settings fields of Task 7 (`placeholders`, `preview`)
- Test: `packages/navigation-menus-cms/__tests__/settingsPreview.test.ts` (GraphQL through `useHandler({ navigationMenus: true }).invoke`; not-authorized cases use a second `useHandler` with restricted `permissions`)

**Interfaces:**
- Consumes: Task 2 types; Tasks 4, 5, 6; `GetModelUseCase` (caller identity, Decision 3).
- Produces: `GetPreviewCmsEntryUseCase.execute({ model: CmsModel, entryId?: string }) → Result<NavigationCmsEntry | null, GetPreviewCmsEntryUseCase.Error>` with `Error = CmsNavigationEntriesError | GetPublishedEntriesByIdsUseCase.Error`; a CMS error with `code === "Cms/Entry/NotAuthorized"` (`api-headless-cms/src/domain/contentEntry/errors.ts:56`; `EntryNotAuthorizedError` is not exported) is returned as is, every other failure becomes `CmsNavigationEntriesError` — with the caller's permissions (no `withoutAuthorization`): `entryId` given → `GetPublishedEntriesByIdsUseCase` (dropping a different `modelId`); else `ListPublishedEntriesUseCase` with `sort: ["lastPublishedOn_DESC"]`, `limit: 1`.
- Model reads in `placeholders` and `preview` (the same rule for both): model id from the key for `cms.models.<id>.*` (`context.modelId` ignored), else `context.modelId` (string); read with `GetModelUseCase`; `Cms/Model/NotFound` or a model that is not eligible → `CmsNavigationModelNotFoundError`; `Cms/Model/NotAuthorized` passes through; other failures are thrown as they are.
- `placeholders({ key, context })`: entry keys → `cmsEntryUrlTemplateKeys(model)`, or `cmsGenericEntryUrlTemplateKeys()` with no model; model keys → `CMS_MODEL_URL_TEMPLATE_KEYS`.
- `preview({ key, value, context })` (`context.modelId`, `context.entryId`, `context.language`, all optional strings): validation result first (`errors`, `warnings`; with errors → `reason: "invalidTemplate"` and no render); entry templates need a model (`modelId` missing → `reason: "missingValue"`, `placeholder: "modelId"`) and an entry (none → `reason: "noEntry"`); render with `renderUrlTemplate`; a `{language}` without `context.language` → `reason: "noLanguage"`; a rendered value failing `isSafeMenuUrl` → `reason: "unsafeUrl"`; success → `url` (Decision 9). Warnings are always returned (a save returns warnings only for changed keys).

- [ ] **Step 1: Write the failing test:** placeholders for `cms.models.article.entryUrlTemplate` list `entry.values.slug` with its label and `uniquePerEntry: true`; `cms.entryUrlTemplate` with `context: { modelId: "product" }` lists `entry.values.name`; without a model it lists the generic keys; `navCmsPrivateTest` and `modelId: "missing"` → `NavigationMenusCms/Model/NotFound`; an identity without read access to `article` gets the CMS not-authorized error. Preview `/blog/{entry.values.slug}` renders the latest published `article` entry, and a chosen `entryId`; a model with no published entry (`product` in a test where its only entry is unpublished) → `noEntry`; `context.modelId: "draftOnly"` → `NavigationMenusCms/Model/NotFound`; `cms.models.article.entryUrlTemplate` with `context.modelId: "product"` still previews an `article` entry; `{language}` without a language → `noLanguage`; a template with an unknown key → `invalidTemplate` with the error; `/{entry.lastPublishedOn:date}/{entry.values.slug}` returns the `lastPublishedOn` warning with a URL; an identity without entry read on `article` gets the not-authorized error, not a URL; a decorator on `GetPublishedEntriesByIdsUseCase` returning a `product` entry for a chosen `entryId` → `noEntry`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus-cms): URL template placeholders and preview`

---

### Task 9: `cmsEntry` node type

**Files:**
- Create: `src/api/nodeTypes/CmsEntryNodeType.ts`, `src/api/domain/CmsEntryNodeData.ts`, `src/api/domain/cmsEntryTitle.ts`; register
- Test: `packages/navigation-menus-cms/__tests__/cmsEntryNodeType.test.ts`

**Interfaces:**
- Consumes: Tasks 4, 5, 6; `ListModelsUseCase` (caller identity, `validate` only).
- Produces: `type = "cmsEntry"`, `label = "CMS entry"`, `group = "Headless CMS"`, `languageAware = false`, `expands = false`, `overridableSettings` (Global Constraints), `dataSchema = z.object({ modelId: z.string().min(1).max(100), entryId: z.string().min(1).max(100).regex(/^[^#]+$/) }).strict()`, `titleRequired() → false`, `allowsChildren() → true`, `watchIds(node) → ["cms:entry:<entryId>", "cms:modelDef:<modelId>"]`, `mapToLanguage` → data unchanged, `validate` (Global Constraints node `validate` rule). `resolve(nodes, context)`: one `ListNavigationModels` call and one `ListPublishedCmsEntriesByIds` call (one request per eligible model) for all nodes; found → `{ nodeId, title: cmsEntryTitle(model, entry), url, live: true }` where `url` is `renderUrlTemplate(pickCmsUrlTemplate(context.settings(nodeId), "entry", modelId), cmsEntryUrlTemplateValues(model, entry, context.language)).url` (no template or a failed render → no `url`); model not eligible or entry missing → `{ nodeId, live: false }`; a failed call → throw. `cmsEntryTitle(model, entry)`: the title field's value when it is a non-empty string, else `entry.entryId`.

- [ ] **Step 1: Write the failing test** (`container.resolveAll(NavigationNodeType)`, a fake `NavigationResolvedSettings` per node): title and URL for a published entry with a global per-model template; a node override `"/x/{entry.entryId}"` wins; no template → live without URL; a binned and an unpublished entry, an entry of `navCmsPrivateTest`, a `{ modelId: "article" }` node with a `product` entry id and a `{ modelId: "navigationMenu" }` node are not live and cause no read of those models; three nodes in two models → one models read and two entry reads; a read failure makes `resolve` reject; `{language}` uses `context.language`; a global default `"/{entry.values.price}"` gives a live node without URL; `dataSchema` rejects a revision id (`abc#0001`); a node with corrupt stored data (`{ entryId: 5 }`) has no watch ids and is not live; `validate` from an identity that reads only `product` returns an issue at `data.modelId` for an `article` node and none for a `product` node; `draftOnly` → the same issue.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus-cms): cmsEntry navigation node type`

---

### Task 10: `cmsModel` node type

**Files:**
- Create: `src/api/nodeTypes/CmsModelNodeType.ts`; register
- Test: `packages/navigation-menus-cms/__tests__/cmsModelNodeType.test.ts`

**Interfaces:**
- Consumes: Tasks 4 and 6; `ListModelsUseCase` (caller identity, `describe` and `validate`).
- Produces: `type = "cmsModel"`, `label = "CMS model"`, `group = "Headless CMS"`, `languageAware = false`, `expands = false`, `overridableSettings` (Global Constraints), `dataSchema = z.object({ modelId: z.string().min(1).max(100) }).strict()`, `titleRequired() → false`, `allowsChildren() → true`, `watchIds(node) → ["cms:modelDef:<modelId>"]`, `mapToLanguage` → unchanged, `validate` (Global Constraints node `validate` rule), `convertFrom(node)` → `{ modelId }` when `node.type === "cmsEntryList"` and `node.data.modelId` is a string, else `null`. `resolve`: one `ListNavigationModels` call; eligible → `{ nodeId, title: model.name, url, live: true }` with the model template and `cmsModelUrlTemplateValues(modelId, context.language)`; otherwise not live; a failed call → throw. `describe()` (review 1 I6, the admin's model picker for all three CMS types and per-model settings): `ListModelsUseCase.execute({ includePrivate: false })` with the caller identity, filtered with `isNavigationModel` → `{ models: [{ modelId, name }] }`; a failure → throw its error.

- [ ] **Step 1: Write the failing test:** `/{language}/{modelId}` with language `de` → `/de/article`; without a menu language → live, no URL; a per-model `cms.models.article.modelUrlTemplate` beats the default on the same level; `draftOnly`, `siteConfig` and `navCmsPrivateTest` are not live; one models read for many nodes; `convertFrom` keeps `modelId`; corrupt stored data (`{ modelId: 5 }`) watches nothing and is not live; `describe()` lists `article` and `product` only, `permissions: []` → `Cms/Model/NotAuthorized`; an identity allowed to read only `product` → `product` only (`ListModelsUseCase.ts:29-45`); `validate` from that identity returns an issue at `data.modelId` for an `article` node.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus-cms): cmsModel navigation node type`

---

### Task 11: Entry list query rules

**Files:**
- Create: `src/api/domain/entryListQuerySchema.ts` (static schema, Global Constraints; exports `CMS_ENTRY_LIST_DEFAULT_LIMIT = 10`, `CMS_ENTRY_LIST_MAX_LIMIT = 100`), `src/api/domain/EntryListQuery.ts` (types), `src/api/domain/cmsListFields.ts` (`cmsListFields(model) → CmsListField[]`, the `describe` field list with operators), `src/api/domain/checkEntryListQuery.ts`, `src/api/domain/mapEntryListWhere.ts` (`folderId` → `wbyAco_location: { folderId }` at every level, everything else unchanged), `src/api/domain/parseWhereKey.ts`
- Test: `packages/navigation-menus-cms/__tests__/entryListQuery.test.ts` (pure)

**Interfaces:**
- Produces:

```ts
export type EntryListQuery = { modelId: string; where?: EntryListWhere; sort: string[]; limit: number; };
export interface CmsListField { id: string; label: string; valueType: "text" | "number" | "boolean" | "date" | "choice"; operators: string[]; sortable: boolean; options?: CmsListFieldOption[]; }
export interface EntryListQueryIssue { path: string; error: NavigationNodeQueryError; }
parseWhereKey(key: string, fieldIds: Set<string>): ParsedWhereKey | null   // { fieldId, operator }: exact field id → "eq"; else the longest known operator suffix "_<op>" whose prefix is a field id
checkEntryListQuery(model: CmsModel, query: EntryListQuery): EntryListQueryIssue[]
mapEntryListWhere(where: EntryListWhere): Record<string, unknown>
```

  `checkEntryListQuery` walks `where` (including `AND` / `OR`) and `sort` against `cmsListFields(model)`; every key other than `AND`, `OR` and a listed field (with an allowed operator and value shape) is an issue, so system keys (`published`, `latest`, `wbyDeleted`, `entryId`, `id`, `location`, `wbyAco_location`) are rejected at every depth, with the codes in Global Constraints; `path` is data-relative (`where.OR.0.price_gte`, `sort.0`).

- [ ] **Step 1: Write the failing test:** the schema applies `limit` 10 and sort `["firstPublishedOn_DESC"]`; rejects depth 4, `AND: []`, `{}` in `OR`, top-level `where: {}`, `limit` 101, two sort keys, a 201-character value, a 51-element array; `cmsListFields(article)` lists `title`, `slug` (text), `summary` (long text, not sortable), `price`, `featured`, `publishDate` (date), `category` (choice with two options), `folderId` and the three system dates, and not `tags`, `author`, `startTime`; `checkEntryListQuery` returns `fieldRemoved` for `{ nope: "x" }`, `operatorNotAllowed` for `summary_startsWith` and `featured_gt`, `fieldTypeChanged` for `price_gte: "10"`, a non-ISO date, `price_between: [1]`, `price: [1]`, `category_in: "news"` and `price_gte: null`, and `fieldRemoved` (field `wbyDeleted`, `location`, `published`, `slug2`) for `{ OR: [{ wbyDeleted: false }] }`, `{ AND: [{ location: { folderId: "x" } }] }`, `{ published: true }` and `sort: ["slug2_ASC"]`; `parseWhereKey("title_not_contains")` → `title` / `not_contains`; `mapEntryListWhere` rewrites `folderId` inside `OR`.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus-cms/__tests__/entryListQuery.test.ts` — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus-cms): CMS entry list query rules`

---

### Task 12: Published entry list

**Files:**
- Create: `src/api/features/ListPublishedCmsEntries/{abstractions.ts,ListPublishedCmsEntriesUseCase.ts,ListPublishedCmsEntriesRepository.ts,feature.ts}`; register
- Test: `packages/navigation-menus-cms/__tests__/listPublishedCmsEntries.test.ts` (DDB)

**Interfaces:**
- Consumes: Tasks 5, 11.
- Produces:

```ts
export interface ListPublishedCmsEntriesInput { model: CmsModel; where?: EntryListWhere; sort: string[]; limit: number; }
ListPublishedCmsEntriesUseCase.execute(input): Promise<Result<NavigationCmsEntry[], CmsNavigationEntriesError>>
```

  Internal: `mapEntryListWhere`, then `CmsWhereMapper` / `CmsSortMapper` with the model's fields, one `ListPublishedEntriesUseCase` call inside `withoutAuthorization`, explicit `limit`. It does not check the query; callers do (Task 13).

- [ ] **Step 1: Write the failing test** (DDB): `price_gte`, `title_contains`, `category_in`, `featured: true`, `publishDate_gte`, `summary_contains` (long text is stored compressed, `api-headless-cms/src/features/storage/fields/LongTextStorageTransform.ts:59-72`), `slug_startsWith`, `title_not_contains`, `category_not_in`, `price_between`, `featured_not`, `publishDate` equality, `title: null`, `folderId` exact (also inside `OR`), drafts and binned entries excluded, default newest first, `slug_ASC`, `limit: 2`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; type gate. Then try `yarn test:os` and `yarn test:sql` once each for this file and record the outcome (passes, or the first error line). A setup or connection failure is recorded as "not run" and removes nothing; only a test that ran and failed removes its operator from `cmsListFields` (with the Task 11 test updated), recorded in Task 17. On OpenSearch a wrong filter returns an empty list instead of an error (roadmap plan 4 note), so an empty result there counts as a failure.
- [ ] **Step 5: Commit** — `feat(navigation-menus-cms): published CMS entry list for navigation menus`

---

### Task 13: `cmsEntryList` node type

**Files:**
- Create: `src/api/nodeTypes/CmsEntryListNodeType.ts`; register
- Test: `packages/navigation-menus-cms/__tests__/cmsEntryListNodeType.test.ts`

**Interfaces:**
- Consumes: Tasks 4, 6, 11, 12; `cmsEntryTitle` (Task 9); `forEachWithConcurrency`; `GetModelUseCase` (caller identity, `describe`); `ListModelsUseCase` (caller identity, `validate`).
- Produces: `type = "cmsEntryList"`, `label = "CMS entry list"`, `group = "Headless CMS"`, `languageAware = false`, `expands = true`, `overridableSettings` (`entryUrlTemplate`), `dataSchema` = Task 11's schema, `titleRequired(node) → node.expandPlacement !== "inline"`, `allowsChildren() → false`, `watchIds(node) → ["cms:modelDef:<modelId>", "cms:model:<modelId>"]`, `mapToLanguage` → unchanged, `convertFrom(node)` → `{ modelId }` (defaults then apply) from a `cmsModel` node, else `null`.
  - `resolve(nodes)`: one `ListNavigationModels` call; live when the model is eligible. `modelId` is read from the raw data, not through `dataSchema`.
  - `describe(input)`: `input.modelId` must be a non-empty string (else `CmsNavigationModelNotFoundError`); `GetModelUseCase.execute(modelId)` with the caller identity (Decision 3); `Cms/Model/NotFound` → throw `CmsNavigationModelNotFoundError`, `Cms/Model/NotAuthorized` passes through, other failures thrown as they are; not eligible → throw `CmsNavigationModelNotFoundError`; → `{ fields: cmsListFields(model), maxLimit: 100 }`.
  - `validate(nodes)`: the Global Constraints node `validate` rule (caller-identity models read, issue at `data.modelId`); for nodes whose model passed, `checkEntryListQuery` issues as `{ nodeId, path: "data." + issue.path, message }`.
  - `expand(nodes, context)`: one `ListNavigationModels` call; each node's `data` parsed with the schema (stored data that no longer parses → `{ nodeId, nodes: [], error: { code: "operatorNotAllowed", field: "where" | "sort" | "limit", message } }`, first failing key, as `wbPageList`); non-eligible model → `{ nodeId, nodes: [] }`, no read; `checkEntryListQuery` issues → the first one's `error`, no read; else one `ListPublishedCmsEntries` call per node with `forEachWithConcurrency` (limit 5) → generated `{ key: entryId, type: "cmsEntry", title: cmsEntryTitle(...), url, watchIds: [] }` with the list node's entry template (`pickCmsUrlTemplate(context.settings(nodeId), "entry", modelId)`); a failed read → throw.

- [ ] **Step 1: Write the failing test:** `expand` lists published `article` entries newest first, capped by `limit` (10 when the stored data has none), URLs from the per-model template, a node override template wins, an entry without a slug gets no `url` (the builder counts it); inline vs children title rule; `describe({ modelId: "article" })` returns Task 11's fields and `maxLimit: 100`, `{ modelId: "navCmsPrivateTest" }`, `{ modelId: "missing" }` and `{}` throw `NavigationMenusCms/Model/NotFound`, and an identity without read access to `article` gets the CMS not-authorized error; `validate` returns `[{ nodeId, path: "data.where.OR.0.wbyDeleted", … }]`, an issue at `data.modelId` for `draftOnly`, and, from an identity that reads only `product`, an issue at `data.modelId` for an `article` node; stored `{ modelId: "navCmsPrivateTest" }` with a published entry in that model, and the same for `siteConfig`, is not live, expands to no nodes and makes no list read (counting decorator); stored data `{ modelId: "article", where: { OR: [{ published: false }] } }` (written past `validate`) expands to a `fieldRemoved` error with `field: "published"` and reads nothing; a removed field gives `fieldRemoved`; a global default `"/{entry.values.summary}"` gives generated nodes without `url`; two list nodes → two list reads and one models read; a read failure makes `expand` reject; stored `{ modelId: "article", limit: 500 }` has no watch ids, is live, and expands to `operatorNotAllowed` with `field: "limit"`, no read.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus-cms): cmsEntryList navigation node type`

---

### Task 14: Model fingerprint

**Files:**
- Create: `src/api/domain/cmsModelFingerprint.ts`
- Modify: the three node types (`fingerprint`)
- Modify: `packages/navigation-menus/src/api/features/GetMenuBuildStatus/GetMenuBuildStatusUseCase.ts:104-108` — plan 5 adds the first `fingerprint` that can throw; wrap `fingerprint.compute` and return `Result.fail(NavigationMenuPersistenceError.from(error))` (`navigation-menus/src/api/domain/errors.ts:67`) instead of rejecting
- Test: `packages/navigation-menus/__tests__/useCases/buildStatus.test.ts` (a test node type whose `fingerprint` starts throwing after a successful build → the use case returns `NavigationMenuPersistenceError.from(error)`; the build also calls `fingerprint.compute`, `BuildGroupTask.ts:446-448`, and status computes it only when a build exists, `GetMenuBuildStatusUseCase.ts:105`)
- Test: `packages/navigation-menus-cms/__tests__/fingerprint.test.ts`

**Interfaces:**
- Consumes: Task 4.
- Produces: `cmsModelFingerprint(models: CmsModel[], modelIds: string[]): Record<string, string>` → per distinct model id `model:<modelId>` → the first 16 hex characters of the SHA-256 of a stable JSON (`fast-json-stable-stringify`, as `navigation-menus/src/api/features/BuildFingerprint/BuildFingerprint.ts:12-13`; add the dependency) of `{ name, titleFieldId, fields: [{ fieldId, type, list, settingsType, predefinedValues, unique }] }`, or `"missing"` when the id is not among the eligible models. Each node type's `fingerprint(nodes)`: model ids from nodes whose `data` parses (`cmsEntryList`: raw `data.modelId`, as `resolve`), one `ListNavigationModels` call, `cmsModelFingerprint(...)`; a failed read → throw. (Navigation menus prefixes the type: `cmsEntry:model:article`.)

- [ ] **Step 1: Write the failing test:** the same model gives the same parts across calls; updating the model's title field, adding a field or tagging it `$publishing:false` (each an update through `UpdateModelUseCase` with its current `fields` and `layout` (both required, `api-headless-cms/src/domain/contentModel/schemas.ts:251-252`)) changes `model:article`; an unused model is not listed; a missing model is `"missing"`; one models read for many nodes. In `buildStatus.test.ts`: a `fingerprint` that starts throwing after a successful build makes `getMenuBuildStatus` return the persistence error, not reject.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; build `navigation-menus`, type gates of `navigation-menus` and `navigation-menus-cms`.
- [ ] **Step 5: Commit** — `feat(navigation-menus-cms): CMS model fingerprint for navigation builds`

---

### Task 15: Entry and model events trigger menu rebuilds

**Files:**
- Create: `src/api/handlers/{OnEntryPublishedHandler,OnEntryUnpublishedHandler,OnEntryRepublishedHandler,OnEntryDeletedHandler,OnEntriesDeletedHandler,OnEntryRestoredHandler,OnEntryRevisionDeletedHandler,OnEntryMovedHandler,OnModelCreatedHandler,OnModelCreatedFromHandler,OnModelUpdatedHandler,OnModelDeletedHandler}.ts`, `src/api/domain/cmsEntryWatchIds.ts`; register
- Test: `packages/navigation-menus-cms/__tests__/cmsEvents.test.ts`

**Interfaces:**
- Consumes: Task 4; `NavigationMenuWatchTrigger` (required dependency); the handler abstractions from `exports/api/cms/entry.js` and `model.js` (payload `event.payload.{ entry, model }`; delete-multiple `{ ids, model }`; model create `{ model }`; model create-from `{ model, original }` (`CreateModelFromUseCase` publishes only `ModelAfterCreateFromEvent`, `CreateModelFrom/CreateModelFromUseCase.ts:137-142`, `events.ts:15-18`); model update `{ model, original }`); `parseIdentifier` from `@webiny/utils`.
- Each handler skips non-eligible models (`isNavigationModel(model)`; model update: skip only when neither `model` nor `original` is eligible). Entry publish, unpublish, republish, delete (both `permanent` values), restore → `["cms:entry:<entryId>", "cms:model:<modelId>"]`; revision delete → the same only when `entry.status === "published"`; delete-multiple → every `parseIdentifier(id).id` as `cms:entry:` plus one `cms:model:`, deduplicated, one `execute` call; move → `["cms:model:<modelId>"]`; model create, create-from, update and delete → `["cms:modelDef:<modelId>"]` (create covers a model deleted and created again, or imported after menus reference it). `execute` never rejects.

- [ ] **Step 1: Write the failing test** (a recording fake trigger through `legacyPlugins`, replacing the harness no-op): each event calls the trigger with the expected ids; deleting a draft revision 2 of an entry with published revision 1 does not trigger, deleting the published revision does; a bulk delete of three entries triggers once with four ids; publishing a `navCmsPrivateTest` entry and a `siteConfig` entry, and deleting or moving a `draftOnly` entry, do not trigger; updating `article` triggers `cms:modelDef:article`; tagging `article` `$publishing:false` (updated through `UpdateModelUseCase` with its current `fields` and `layout` (both required, `api-headless-cms/src/domain/contentModel/schemas.ts:251-252`) and `tags: [...model.tags, "$publishing:false"]`) still triggers `cms:modelDef:article`; updating `draftOnly` does not trigger; creating an eligible model triggers `cms:modelDef:<id>`, creating a model tagged `$publishing:false` does not; cloning `article` into a new eligible model triggers `cms:modelDef:<new id>`; deleting an empty eligible model triggers `cms:modelDef:<id>` (a model with entries cannot be deleted, `api-headless-cms/src/domain/contentModel/errors.ts:113`).
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS; rerun every bridge test file under `packages/navigation-menus-cms/__tests__/`, one at a time; type gate.
- [ ] **Step 5: Commit** — `feat(navigation-menus-cms): rebuild navigation menus on CMS changes`

---

### Task 16: End-to-end build with CMS nodes

**Files:**
- Test: `packages/navigation-menus-cms/__tests__/build/cmsNodes.test.ts`

- [ ] **Step 1: Write the failing test** with `useHandler({ navigationMenus: true })` (Task 7): settings global `cms.models.article.entryUrlTemplate: "/blog/{entry.values.slug}"`, `cms.modelUrlTemplate: "/{modelId}"`, language `de` `cms.entryUrlTemplate: "/de/news/{entry.entryId}"`; published entries `a`, `b` (slugs `a`, `b`); an extra DB model `retired` (eligible, one published entry `r`); menu without a language: a `cmsEntry` node for `a`, a `cmsModel` node for `article`, a `cmsEntryList` (`where: { slug_startsWith: "b" }`, children placement, title "More"), and a `cmsEntryList` node `{ modelId: "retired" }` (children placement, title "Retired"); publish, run the build task (`runBuildTask`) → the website read returns `/blog/a`, `/article`, "More" with one child `/blog/b`, and "Retired" with `r`; update `retired` through `UpdateModelUseCase` with its current `fields` and `layout` (both required, `api-headless-cms/src/domain/contentModel/schemas.ts:251-252`) and `tags: [...model.tags, "$publishing:false"]`; it becomes non-eligible and the model update triggers `cms:modelDef:retired`; build → the website read no longer contains "Retired" or `r`; a `de` root menu of the same nodes in another group builds `/de/news/<entryId of a>` (language default beats the global per-model template); unpublish `a` → `NoopTaskService.triggered` gained the group compared with before; build → the `cmsEntry` node is gone; update `article` removing `slug` → triggered, and before the next build the build status `codeChanges` names `cmsEntryList:model:article` (the stored fingerprint is the old one); build → the list node has `queryInvalid` with `reason: "fieldRemoved"`, `field: "slug"`, and `codeChanges` is empty again.
- [ ] **Step 2: Run** — FAIL. **Step 3:** Wire it up (if navigation menus needs harness pieces the bridge handler lacks, add the smallest ones; if that turns into large harness changes, stop and report NEEDS_CONTEXT). **Step 4: Run** — PASS; type gates.
- [ ] **Step 5: Commit** — `test(navigation-menus-cms): end-to-end build with CMS nodes`

---

### Task 17: Checks, roadmap, spec

**Files:**
- Modify: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` (plan 5 status; notes: the `cmsEntryList` query format, operators per value type, `describe` output and `cmsModel.describe()` (eligible models for pickers) are plan 7's contract; operators removed in Task 12, if any; the settings placeholder / preview endpoints and their `context` keys; the access rule of Decision 3 and its review 2 addition (editors need CMS read on a model to save its nodes); eligible models (Decision 4); the `testing` entry; OpenSearch / SQL outcomes of Task 12; the OpenSearch staleness note of plan 4 applies to `cmsEntryList` too; the list preview endpoint and its count go to plan 7 (Decision 7); the admin derives a node's effective CMS template from `getMenuEffectiveSettings.levels` with the Global Constraints lookup rule (no endpoint returns it); `ref` and multi-value filters are later work)
- Modify: `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` (5.7 CMS: `folderId` instead of `location.folderId`, query format, operators, sort default, `describe` output, eligible models incl. singletons, the by-ids model check, caller-access `validate` on all three types, `convertFrom`, model-create event; 5.8: template prefix rule, keys and warnings codes, placeholder and preview endpoints with their access rule and reasons)
- Modify: `packages/api-core/src/features/navigationMenus/WatchTrigger/abstractions.ts` comment (name both bridges)

- [ ] **Step 1:** `yarn adio 2>&1 | tail -5`, `yarn check-ts-configs 2>&1 | tail -5`, builds of `api-core`, `navigation-menus`, `navigation-menus-wb`, `navigation-menus-cms`, `project-template-base`, type gates for each that supports them; rerun every bridge test file under `packages/navigation-menus-cms/__tests__/`, one at a time; the Review Focus 5 checks are empty.
- [ ] **Step 2:** Update the roadmap, the spec and the comment.
- [ ] **Step 3: Commit** — `docs: navigation menus plan 5 outcome`

---

## Roadmap notes for plan 5 and where they are handled

- Bridge package, self-registration, copy of feature and `Extension` (plan 4 note): Task 3. Same `folderId` key, `group`, `describe` shape: Tasks 11, 13 (Decision 1). `describe` checks model access: Tasks 10, 13 (Decision 3). Test helpers / `testing` entry: Task 1 (Decision 6).
- Watch trigger from own handlers, `linkless`, `fingerprint` (plan 3 note): Tasks 14, 15; no CMS type is `linkless`.
- `validate` receives only nodes whose data passed `dataSchema` (plan 1 note): Tasks 9, 10, 13 rely on it.
- `describe` field shape and raw-mode errors `[{ path, message }]` (plan 1 note, designer brief): Tasks 11, 13.
- Settings fields, schema prefix rule, per-model key checks, warnings, `overridableSettings`, fixed override key ranked by `source(key) === "node"`, `allowUnknownKeys` for defaults, `requireUniqueKey` for entry templates, model templates `modelId` / `language` only, placeholder list and preview with warnings (plan 2 note): Tasks 6, 7, 8.
- OpenSearch risk of empty results on a wrong filter (plan 4 note): Task 12 runs `test:os` once and treats an empty result as a failure.
- Deferred: OpenSearch staleness of list reads (plan 4 note: "decide in the build pipeline") is not a node type question and stays with the build pipeline; Task 17 records that it applies to `cmsEntryList` too. Title / path sort for page lists needs CMS storage work and is not CMS-node work.
