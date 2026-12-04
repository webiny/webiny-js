# Navigation menus plan 5 — review 2 (Fable 5.2, 2026-12-04)

Plan at `35f3d16700`. Counts: Critical 0, Important 6, Minor 8. Verdict: ready after fixes. Tasks compose end to end; no accepted decision is unworkable. "l.N" = plan line at review time; paths under `packages/`.

## Important

**I1. Singleton exclusion never proven.** `siteConfig` is tagged `singleEntry` only (l.123); `isPublishingEnabled` already returns false for a singleton without `$publishing:true` (`api-headless-cms/src/domain/contentModel/isPublishingEnabled.ts:14-16`), so every `siteConfig` case passes with `!isSingletonModel` deleted. Fix: Task 3 tags `siteConfig` `singleEntry` + `$publishing:true`; pure case `isNavigationModel({ isPrivate: false, tags: ["singleEntry", "$publishing:true"] })` is false.

**I2. No test for `cmsEntryList` on a private model with published entries.** Task 11 covers the private model only via `describe`, and `validate` only for `draftOnly`; "non-eligible model → `{ nodeId, nodes: [] }`" (l.311) is untested, so a missing eligibility check in `resolve`/`expand` would publish `PrivateTestModel` titles. Fix: Task 11 — stored `{ modelId: "navCmsPrivateTest" }` with a published entry is not live, expands to no nodes, no list read (counting decorator); same for `siteConfig`. Task 14 menu gets such a node; the website read must not contain it.

**I3. Save path never checks the caller's model access — `describe` gate bypassable.** `cmsEntryList.validate` uses `ListNavigationModels` (no authorization, l.134, l.310); `cmsEntry`/`cmsModel` have no `validate`; navigation menus calls `validate` with the caller's identity (`navigation-menus/src/api/features/MenuTreeValidator/MenuTreeValidator.ts:173`). A menu editor without CMS read on a model could save list filters or a node template override on its fields and the build (no authorization) would publish titles and values — a filter oracle on unreadable data. Adds to Decision 3. Fix: all three types get `validate(nodes)` with one `ListModelsUseCase.execute({ includePrivate: false })` call as the caller, filtered by `isNavigationModel`; a changed node whose model is not in the result gets an issue at `data.modelId` ("This model cannot be used."); `Cms/Model/NotAuthorized` = empty list. Tests: an identity that reads only `product` cannot save an `article` node of each type. Trade-off: editors need CMS read on a model to add or change its nodes; unchanged nodes and task writes unaffected.

**I4. `validate` issue paths miss the `data.` prefix.** l.44/l.313 give `where.OR.0.wbyDeleted` and `modelId`; the validator builds `nodes.<id>.<issue.path>` (`MenuTreeValidator.ts:176`) while schema failures are `nodes.<id>.data.<path>` (`:197-201`); contract test uses `data.v` (`navigation-menus/__tests__/tree/validator.test.ts:100,301`). Fix: node type returns `data.where.OR.0.wbyDeleted` / `data.modelId`; `EntryListQueryIssue.path` stays data-relative, the node type adds the prefix (l.44, l.310, l.313).

**I5. Task 7 "draft-only model → `noEntry`" contradicts eligibility.** `draftOnly` is not eligible, so Decision 3 requires `CmsNavigationModelNotFoundError`; `preview` (l.231) doesn't say it checks eligibility. Fix l.231: model read as in `placeholders` (`GetModelUseCase`, must be eligible, else `CmsNavigationModelNotFoundError`); for `cms.models.<id>.*` the model id comes from the key, `context.modelId` ignored. l.233: `product` with one unpublished entry → `noEntry`; `context.modelId: "draftOnly"` → `NavigationMenusCms/Model/NotFound`.

**I6. Tasks 3 and 10 too big for one implementer turn.** Split Task 3 into scaffold (package, mount, four sync commands, builds of bridge and `project-template-base`, commit) and models (helpers, `isNavigationModel`, `ListNavigationModels`, test). Split Task 10 into pure domain + `entryListQuery.test.ts` and `ListPublishedCmsEntries` + DDB test + OS/SQL runs.

## Minor

**M1.** Task 13 misses half of Review Focus 6: add "tagging `article` `$publishing:false` still triggers `cms:modelDef:article`" and "updating `draftOnly` does not trigger"; `draftOnly` entry case must use delete or move; `siteConfig` (after I1) publishes and must not trigger.

**M2.** `previewSetting` skips the field `schema`: `isSafeMenuUrl` accepts `//host/x` (`api-core/src/features/navigationMenus/isSafeMenuUrl.ts:2,10`), no length cap. Task 2: resolver runs `field.schema.safeParse(value)` first; failure → `{ reason: "invalidTemplate", errors: [message], warnings: [] }` without `preview`; test with the test field.

**M3.** Plan-4 lessons: types flowing into `Record<string, unknown>` (`EntryListQuery`, `EntryListWhere`, node data) are `type` aliases (`dataSchema` is `ZodType<Record<string, unknown>>`, `api-core/src/features/navigationMenus/NodeType/types.ts:78`; WB precedent `navigation-menus-wb/src/api/domain/PageListQuery.ts:6,16`). Task 3: if `sync-dependencies` fails on stale workspace links, run `yarn link-workspaces` and repeat.

**M4.** `GetPreviewCmsEntryUseCase` error typed `CmsNavigationEntriesError` (l.229) but a CMS not-authorized error is returned as is: widen to include the not-authorized member of `GetPublishedEntriesByIdsUseCase.Error` (`api-headless-cms/src/features/contentEntry/GetPublishedEntriesByIds/abstractions.ts:19-25`).

**M5.** Task 10 Step 4: a setup/connection failure is recorded as "not run" and removes nothing; only a test that ran and failed removes an operator.

**M6.** `checkEntryListQuery` has no code for value-shape failures (`price_between: [1]`, array for scalar, scalar for `_in`, `null` outside `eq`/`_not`): state "all value-shape failures → `fieldTypeChanged`" in l.44 and assert it.

**M7.** A model deleted and created again (or imported after menus) triggers nothing: add `OnModelCreatedHandler` → `cms:modelDef:<id>` for eligible models (`ModelAfterCreateEventHandler`, `api-headless-cms/src/exports/api/cms/model.ts:25-28`), or record in Task 15 that the fingerprint's `"missing"` → hash change is the only signal.

**M8.** Task 5 lacks "Consumes: Task 2 (`NavigationSettingsFieldPlaceholder`)" and needs `api-core` built first; l.35 cites `BuildGroupTask.ts:445-447`, lines are 446-448; Task 15 roadmap note for plan 7: the admin derives a node's effective CMS template from `getMenuEffectiveSettings.levels` with l.41's lookup rule — no endpoint returns it.

## Verified without finding

`withoutAuthorization` uses `AsyncLocalStorage` (parallel `resolve`/`expand` safe) and bypasses CMS access control (`IdentityContext.ts:95-98`); `ListModelsUseCase`/`GetModelUseCase` behave as Tasks 7, 9, 11 expect; model cache is per request, `legacyPlugins` run after `setup`; wildcard settings keys reach the cascade as flat leaves; a throwing node type fails one menu; published entries are locked; bulk delete capped at 50; Task 1 Step 2 can run before the build; no locked-field rule blocks removing `slug`; rendered values are URL-encoded.

## Not verified

Per-operator filter support per storage; whether a DB singleton tagged `$publishing:true` can be created and its entry published (I1, M1); whether an entry with an arbitrary `folderId` can be created in a CMS-only harness without ACO.

## Scoped check (2026-12-04)

Fable re-checked the review 2 fixes (plan at `86a357e82c`): all 14 applied, renumbering clean; 0 Critical, 2 Important, 6 Minor, applied to the plan:

- A (Important): `isNavigationModel` takes `Pick<CmsModel, "isPrivate" | "tags">`, like the CMS helpers.
- B (Important): one Global Constraints rule for dependencies `yarn adio` removes in Task 3 and the task that adds each back (Tasks 4, 5, 6).
- C (Minor): twelfth handler `OnModelCreatedFromHandler` (`ModelAfterCreateFromEvent`, cloned models) → `cms:modelDef:<id>`, with a test.
- D (Minor): model tag updates go through `UpdateModelUseCase` with current `fields` and `layout`; the tag change on a model with entries is allowed, so Task 16's stop clause is gone.
- E (Minor): `PrivateTestModel` has no tags; pure case `isNavigationModel({ isPrivate: true, tags: [] })` is false.
- F (Minor): `GetPreviewCmsEntryUseCase.Error` is `CmsNavigationEntriesError | GetPublishedEntriesByIdsUseCase.Error`; only `Cms/Entry/NotAuthorized` passes through.
- G (Minor): `previewSetting` passes the schema-parsed value to `preview`.
- H (Minor): `createEntry.ts` publishes the `siteConfig` singleton entry through `GetLatestSingletonEntryUseCase` and `PublishEntryUseCase`.
- RF4: Review Focus 4 points at Tasks 2, 6, 7, 8, 9.
