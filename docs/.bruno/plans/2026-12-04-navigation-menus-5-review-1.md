# Navigation menus plan 5 — review 1 (Fable 5.2, 2026-12-04)

Plan: `docs/.bruno/plans/2026-12-04-navigation-menus-5-cms-node-types.md` (commit `59b93e557e`). Counts: Critical 0, Important 8, Minor 9. Verdict: ready after fixes. No accepted decision is unworkable; all named interfaces exist with matching signatures. "l.N" = plan line at review time. Paths under `packages/` unless stated.

## Important

**I1. System keys have two error codes.** l.44 says unknown field → `fieldRemoved`; l.285 names no code; l.307 expects stored `{ OR: [{ published: false }] }` → `operatorNotAllowed`. The code union is closed (`api-core/src/features/navigationMenus/NodeType/types.ts:48-52`). Fix: one rule — a key that is not `AND`, `OR`, `folderId` or a listed field is `fieldRemoved` with `field` = the raw key. Task 11 expectation becomes `fieldRemoved`, `field: "published"`; state the code in Task 10's test list.

**I2. Template values not limited to allowed keys → a default template can publish any field value.** Default templates validate with `allowUnknownKeys` (l.205; skips unknown placeholders, `api-core/.../urlTemplate/validateUrlTemplate.ts:31-36`); the renderer prints any value in the map (`renderUrlTemplate.ts:63,74-78`); `NavigationCmsEntry.values` holds every field (l.154). `"/{entry.values.internalNote}"` would leak into public URLs. Fix: Task 5 states `cmsEntryUrlTemplateValues` returns exactly the keys `cmsEntryUrlTemplateKeys(model)` lists. Tests: `/{entry.values.price}`, `/{entry.values.summary}`, `/{entry.values.tags}` render `missingValue`; same case in Task 8 (live, no URL).

**I3. Task 7's GraphQL test has no harness; three tasks disagree on who adds the harness option.** The WB harness returns only `handler` (`navigation-menus-wb/__tests__/helpers/useHandler.ts:51-55`); `createCmsTestHandler` returns `invoke` (`api-headless-cms-testing/src/createCmsTestHandler.ts:170-178,249-258`). l.119 says option added in Task 14, l.199 Task 6, l.348 Task 14 modifies the file. Fix: Task 3 says "option `navigationMenus` added in Task 6"; Task 6 adds it and returns `invoke`; Task 7 uses `useHandler({ navigationMenus: true }).invoke` plus a second `useHandler` with restricted `permissions` for not-authorized cases; Task 14 drops "Modify useHandler.ts".

**I4. Cross-model drop not proven by any test.** Storage already filters by model (DDB `api-headless-cms-ddb/src/operations/entry/dataLoader/getPublishedRevisionByEntryId.ts:42-44`; DDB-ES same file l.38; SQL `api-headless-cms-sql/src/operations/entry/SqlGetPublishedEntriesByIds.ts:47`), so the Task 4/8 cases pass without the bridge filter (l.34, l.160). Fix: Task 4 Step 1 and Task 7 (`GetPreviewCmsEntry`): a decorator on `GetPublishedEntriesByIdsUseCase` returns a `product` entry for an `article` request → result empty.

**I5. Node-override template validation never tested.** l.205 defines it (keys checked against `node.data.modelId`); Task 6 Step 1 tests only global and language; the node reaches `validate` through `navigation-menus/src/api/features/MenuSettingsValidator/MenuSettingsValidator.ts:96`; spec 5.8 requires it. Fix: Task 6 Step 1, calling the field's `validate` directly: node-level input with `node: { type: "cmsEntry", data: { modelId: "article" } }` — `"/x/{entry.values.nope}"` errors, `"/x/{entry.values.slug}"` passes; non-eligible model validates as generic; the models read happens only when a node-level input is present.

**I6. No endpoint gives the admin the eligible models.** Spec 5.7: pickers list non-private models with publishing enabled; Decision 4 adds singletons; UI brief needs a Model select and per-model settings (`docs/.bruno/specs/2026-12-03-navigation-menus-ui-implementation-brief.md:108,124`); `ListNavigationModelsUseCase` is internal/unauthenticated (l.130); `describe({})` throws not found (l.303). Fix: `CmsModelNodeType` (Task 9) gets `describe()` returning `{ models: [{ modelId, name }] }`, reading `ListModelsUseCase.execute({ includePrivate: false })` with the caller's identity, filtered with `isNavigationModel`. Test: identity without model access gets an empty list or the CMS not-authorized error. Task 15 records it as plan 7's contract.

**I7. DDB list test covers 5 of ~20 offered operators.** l.42 lists operators per type; Task 10 DDB cases (l.287) are `price_gte`, `title_contains`, `category_in`, `featured: true`, `publishDate_gte`, `folderId`. Long text is stored compressed (`api-headless-cms/src/features/storage/fields/LongTextStorageTransform.ts:59-72`), so `summary_contains` is riskiest; on OpenSearch a wrong filter returns empty with no error. Fix: add DDB cases `summary_contains`, `slug_startsWith`, `title_not_contains`, `category_not_in`, `price_between`, `featured_not`, `publishDate` equality, and `title: null` if `null` stays allowed. Any failing operator is removed from `cmsListFields` and recorded in Task 15.

**I8. Review Focus misses the access rule and the template values rule.** Add item 7: "`describe`, `placeholders` and `preview` never run inside `withoutAuthorization`; the model comes from `GetModelUseCase` and the preview entry is read with the caller's permissions; a caller without access gets `Cms/Model/NotAuthorized` or `Cms/Entry/NotAuthorized`, never fields, placeholders or a URL (Tasks 7, 9, 11)." Add item 8: "Public output holds only the entry title and template values from the listed keys (Tasks 5, 8, 11)."

## Minor

**M1.** l.39 "starting with `/`" does not reject `//host/{x}` (`isSafeMenuUrl` accepts it, `api-core/src/features/navigationMenus/isSafeMenuUrl.ts:2,10`). Write "starts with `/` but not `//` or `/\`, or with `http://` / `https://`".

**M2.** The test type gate resolves dependencies from `dist` (`scripts/typecheckTests/generateTsConfig.ts:7-26`). Task 1 Step 3: build `navigation-menus`, then type gates of `navigation-menus` and `navigation-menus-wb`, then build `navigation-menus-wb`. Global Constraints: "build a changed dependency before the type gate of a package that imports it".

**M3.** Decision 3 maps a missing model to `CmsNavigationModelNotFoundError`; Task 11 (l.303) throws `Cms/Model/NotFound` (`api-headless-cms/src/domain/contentModel/errors.ts:21-22`). Write "`Cms/Model/NotFound` → `CmsNavigationModelNotFoundError`; `Cms/Model/NotAuthorized` passes through; other failures thrown as they are" in Tasks 7 and 11; add a `modelId: "missing"` test.

**M4.** Corrupt stored data covered only for `fingerprint`; the builder passes raw nodes (`navigation-menus/src/api/features/MenuBuilder/MenuBuilder.ts:79-83`); the WB bridge guards (`navigation-menus-wb/src/api/nodeTypes/WbPageNodeType.ts:30-36,43-47`). Global Constraints: "`watchIds`, `resolve`, `expand` and `fingerprint` parse `node.data` with the type's schema; a node that fails watches nothing and is not live"; one test per type.

**M5.** Field property names: multi-value is `field.list` (`api-headless-cms/src/types/modelField.ts:115`); date subtype `field.settings.type`; choice `field.predefinedValues.enabled`; unique is a `validation` item named `unique`. The singleton tag `singleEntry` (`api-headless-cms/src/constants.ts:5`) is not exported from `exports/api/cms/model.js`; name it in Task 3.

**M6.** Plan 5 adds the first throwing `fingerprint`; `GetMenuBuildStatusUseCase` awaits `fingerprint.compute` without try/catch (`navigation-menus/src/api/features/GetMenuBuildStatus/GetMenuBuildStatusUseCase.ts:104-108`), so a failed models read rejects `getMenuBuildStatus`. Task 12: wrap it, return `NavigationMenuPersistenceError`, test in `navigation-menus/__tests__/useCases/buildStatus.test.ts` (or record in Task 15).

**M7.** "Two per-model keys in one save → one models read" is ambiguous: the validator calls `validate` once per field (`navigation-menus/src/api/features/SettingsValidator/SettingsValidator.ts:65-84`). Say `cms.models.article.entryUrlTemplate` and `cms.models.product.entryUrlTemplate`; count calls on `ListNavigationModelsUseCase`, not `ListModelsUseCase`.

**M8.** Interface gaps: Task 11 consumes `cmsEntryTitle` (Task 8), Task 9 consumes Tasks 3 and 5 — list them. Task 2's GraphQL item has `key`, `UrlTemplateKey` has `name` (`api-core/.../urlTemplate/types.ts:6-11`) — state the mapping. Task 2: a non-plain-object `context` is treated as `{}`.

**M9.** Task 13 has no model delete test: add "deleting an empty eligible model triggers `cms:modelDef:<id>`" (a model with entries cannot be deleted, `api-headless-cms/src/domain/contentModel/errors.ts:113`).

## Verified without finding

Node type contract, settings field, cascade, template engine options, CMS exports, `GetModelUseCase` access check, `includePrivate: false`, mapper signatures and event payloads all match. `ListPublishedEntriesUseCase` forces `published: true` and `wbyDeleted_not: true` after the caller's `where`; the by-ids decorator drops deleted entries; public code models are `$publishing:false` so Decision 4 excludes them; a thrown settings `validate` becomes an `invalidSetting` issue. Task 1 adds nothing bridge-specific and `"./*"` already exports `testing/*`. Task 14's `de` scenario needs no Languages app; fingerprint name matches `BuildFingerprint.ts:68-70`.

## Not verified

`withoutAuthorization` bypasses CMS `AccessControl` (relied on the WB precedent); `entry.status` is `"published"` in the revision-delete payload when the published revision is deleted; per-operator filter support on DynamoDB, OpenSearch and SQL (I7).

## Scoped check (2026-12-04)

Fable re-checked the review 1 fixes (commit `d2e388a640`): 16 of 17 applied fully, M4 partly; Tasks 1–3 executable. Follow-ups, applied to the plan:

- N1 (Important): a not-live `cmsEntryList` never reaches `expand` (`MenuBuilder.ts:110-111,119`); `resolve` reads raw `data.modelId` and stays live so `expand` can report unparseable stored data; test with `limit: 500` (completes M4).
- N2 (Important): `describeNodeType` accepts menu read or settings read, so `cmsModel.describe()` reaches settings-only users; test added in Task 2.
- N3 (Minor): build status test uses a `fingerprint` that starts throwing after a successful build; result `NavigationMenuPersistenceError.from(error)`.
- N4 (Minor): `fieldRemoved` `field` is the raw key with a known operator or `_ASC`/`_DESC` suffix removed, else the raw key.
- N5 (Minor): `cmsModel.describe()` tests: `permissions: []` → `Cms/Model/NotAuthorized`; read only `product` → `product` only.
- N6 (Minor): the `describe({ modelId })` constraint names `cmsEntryList`; roadmap mapping says Tasks 9, 11.
- N7 (Minor): `modelField.ts:116`.
- Nits: test file names in Task 2, `packages/dependency-versions/references.json`, DB model test precedent and the `CreateModelUseCase` tag check in Task 3.
