# Navigation menus plan 17: code style and Webiny skills across the PR

> For agentic workers: use superpowers:subagent-driven-development. One implementer per task, a task review after each. Phases run in the order below; each phase ends with a full test sweep.

**Goal:** bring every file this PR changed (1,540 `.ts`/`.tsx`, merge-base `691775dd70`) in line with `ai-context/code-style/` and the Webiny MCP skills. No behaviour change.

**Source:** audit reports `.superpowers/audit/report-*.md` (`api-aa`, `api-ab`, `api-ac`, `admin-aa`…`admin-af`, `nmtests-00`, `cms-00`, `wb-00`, `other-00`). Each implementer reads the sections for its files and re-checks the code (line numbers drift).

**Rules:** `ai-context/code-style/*.md`; skills in `.superpowers/webiny-skills/` (`webiny-admin-architect.md` for admin; `webiny-api-architect.md`, `webiny-use-case-pattern.md`, `webiny-dependency-injection.md`, `webiny-event-handler-pattern.md`, `webiny-custom-graphql-api.md` for API). Code-style wins over a skill when they differ.

## Decisions

User (2026-12-14):
1. `domain/` free functions become classes / value objects (strict `no-free-standing-helpers`, `value-objects-for-derived-values`).
2. Test fakes stay `{ ... } as unknown as X.Interface`. Other casts (`(await x) as T`, `(x as T).y`, `as any`) are fixed.
3. `abstractions.ts` files with several abstractions → `abstractions/` folder, one file per abstraction (memory rule "one per file DI").
4. `errors.ts` may hold several error classes (`admin-use-cases-return-result.md`, `webiny-api-architect`).

Controller rulings (reversible):
5. Single-line `/** */` JSDoc on declarations stays (IDE hover text; `comments.md` does not cover JSDoc); only a missing final period is added.
6. Never-edit packages win: the PR-changed lines in `packages/api-headless-cms` (`SearchableJsonCondition.ts`, two tests) are not touched; other packages from report other-00 are fixed on their changed lines only.
7. No re-export shims (`no-backwards-compat.md`; `@webiny/navigation-menus` exports `"./*"` and is unreleased): a task that moves or splits a file updates every importer in the same commit (cms, wb, webiny, sdk, tests). Splitting `abstractions.ts` changes paths to `…/abstractions/index.js` or per-file paths. `packages/webiny/src/api/navigation-menus.ts` keeps exporting the `X.Interface` forms when `I*` exports go. Run `yarn webiny validate-webiny-package` for the touched packages.
8. Nested-call exemption: one level of `Result.ok(...)` / `Result.fail(...)` around `X.from(..)`, `X.create(..)` or `new X(..)`, and `eventPublisher.publish(new XEvent({...}))`, is allowed (the rule's own examples). Two levels are not (e.g. the CMS `new CmsNavigationEntriesError(error instanceof Error ? error : new Error(String(error)))`, `NavigationMenuTransformer.ts:74-78`). `Result.ok(await this.gateway.execute(...))` is NOT the rule's example: rewrite to `const dto = await this.gateway.execute(...)` then `Result.ok(...)` (23 admin repositories).
9. JSX ternaries: a small element `cond ? <X /> : null` stays even when oxfmt wraps it (`webiny-admin-architect` rule 1); a large JSX block becomes its own component (Task 2.1). The no-multiline-ternaries fix applies to non-JSX expressions.
10. Storage in loops: `BuildGroupTask.buildMenus` per-menu loop and the per-copy loop in `SyncGroupCopies` are accepted fenced exceptions (owner token re-checked per menu, per-menu errors and timeout checks) — no batching there. Batch only `cleanUp`'s unbuilt sync-state updates (new `updateMany` on the sync-state repository) and `DetachMenuCopyUseCase`'s per-key `triggerGroupBuild` (one call with all keys; log `groupKeys`).
11. DI: no scope change for repositories injecting `IdentityContext` (api-core registers it singleton). CMS/WB use cases become transient (stateless); `MenuSlugOwner` repository becomes singleton (stateless). Feature names get the `NavigationMenus/` prefix (cosmetic; API `createFeature` does not dedupe by name).

## Global Constraints

- No behaviour change: same results, texts, rendered output; tests change only imports/names unless a task says otherwise.
- Never edit `packages/admin-ui`, `packages/app-admin`, `packages/api-headless-cms`, `packages/api-website-builder`.
- No code comments citing plans, decisions, answers, questions, checks or rulings (incl. labels like "N10", "C8", "preflight F5", "(5.9)", "step 7", "review focus 5", "(M8)", "rule N", "the spec"); no comments restating code; test names never cite them. User text says "CMS", never "Headless CMS".
- Admin: admin-ui components and existing Tailwind token utilities only; no arbitrary values, no template-literal class names.
- Tests one file at a time by path after `format:fix` + `lint:fix`; pass only on exit 0 and no "Unhandled Errors"; port 8001 busy (another worktree) → wait and re-run, never kill other processes; leave no background process. API test files a task changes also run on `yarn test:os` and `yarn test:sql`.
- Builds `yarn build -p @webiny/<pkg> --no-cache` for touched packages; `yarn adio`, `yarn check-ts-configs` when files move.
- Never push, never switch branches; commit per task; never commit `.superpowers/`.

## Phase 1: mechanical (no structure change)

For its files each task fixes: one name per import line; section labels (`// Gateway`, `// Repository`, `// Use Case`) and restating comments removed; plan/check citations removed (comments, test names); comment form (`//` single line, `/* */` multi-line, final period; JSDoc per ruling 5); "CMS" wording; non-JSX multi-line ternaries → `if`/`let`; nested call arguments → named consts (ruling 8); inline conditional spreads → build object then `if`; casts → annotation / guard / own const (ruling 2); inline object types → named interfaces; `any` → real types (`UpdateMenu/schema.ts` `z.any()` → `z.unknown()` only); remaining `&&` JSX (`SegmentItemsList.tsx:41`); missing `.js` on the `bridgeLegacyPlugins` imports (`__tests__/helpers/useHandler.ts:9`, `useGraphQLHandler.ts:9`); `__tests__/deployed/README.md` plan citations and "Headless CMS".

- 1.1a `navigation-menus/src/api` domain, contracts, graphql, models, root + `src/shared` (~90)
- 1.1b `navigation-menus/src/api/features` B–G (~100)
- 1.1c `navigation-menus/src/api/features` L–W (~160)
- 1.2a `navigation-menus/src/admin/features` (238) — incl. ruling 8 repository rewrite
- 1.2b `navigation-menus/src/admin/presentation/MenuEditor` + `Settings` (~140)
- 1.2c rest of `navigation-menus/src/admin/presentation` (~117)
- 1.2d `navigation-menus/src/admin` domain, config, settingsFields, root (~101)
- 1.3a `navigation-menus/__tests__` + `testing` (87)
- 1.3b `navigation-menus/src/admin` tests, `features/` + `domain/` (~106)
- 1.3c `navigation-menus/src/admin` tests, `presentation/` + rest (~106)
- 1.4 `navigation-menus-cms` (148)
- 1.5 `navigation-menus-wb` (98)
- 1.6 other packages' changed lines (report other-00, minus ruling 6 and the sdk `Result.fail(new ApiError(...))` item per ruling 8)

Phase 1 close: sweep all 340 test files (one at a time), builds, `validate-webiny-package`.

## Phase 2: domain classes and value objects

Every exported free function in `domain/` and the helpers the reports list become methods of a concept class or a value object with a static factory; module-level helpers move onto it; one public class per file; every importer updated in the same commit (ruling 7); tests follow the class. Repeated derivations fold into the same value objects: "group root" check (`ListMenusUseCase.ts:77` vs `ListMenuSummariesUseCase.ts:128`), "group missing" persistence error ×3, `NodesOfType` + cascade/resolve steps shared by `MenuBuilder` and `PreviewListNodes`, the sync-state patch merge ×5 in `SyncStateRepository`, the `SyncCopyInBuild` owner re-read ×6, the CMS "usable navigation model" block ×8 (one use case), `CmsNavigationEntriesError.from`, the repeated `trim() === "" ? null : x` in WB.

- 2.1 `navigation-menus/src/api/domain` trees (`tree.ts`, `cloneMenuTree`, `remapCopyTree`, `updateCopyTree`, `syncCopyTree`, `syncLinkedCopyNode`, `mergeEditorSyncFields`, `diffSourceChanges`, …)
- 2.2 `navigation-menus/src/api/domain` ids, hashes, owners, tokens (`recordIds`, `duplicateMenuId`, `menuTreeHash`, `nodeTextHash`, `MenuEditToken`, owner/heartbeat/publish checks, `BuildFingerprint` helpers, `watchIds`, `translationFlags`, `countNodeIssues`, `menuNeedsAttention`, `syncErrorMessage`, `settings`, `contracts/urlTemplate/*`) + the API repeated derivations above
- 2.3 `navigation-menus/src/admin/domain` (`listQuery/*`, `menuTree/*`, `folderPaths`, `slugFromTitle`, `describeUnsavedEdits`, `menuBuildState` / `menuStatusState` / `menuTranslationState` / `menuActionState`, …) and `src/shared` (`menuUrl`, `settingsKeys`, `movedNodeIds`)
- 2.4 `navigation-menus-cms` domain + admin helpers (`checkEntryListQuery`, `mapEntryListWhere`, `cmsListFields`, `cmsUrlTemplate*`, `cmsWatchIds`, `entryListQuerySchema`, `cmsEntryTitle`, `cmsEntrySelection`, `parseCmsSettingKey`, …) + CMS repeated blocks
- 2.5 `navigation-menus-wb` domain + admin helpers (`getPageWatchIds`, `toNavigationPage`, page-list where/sort mappers, `wbPageSelection`, `WbPageListSort`, …)
- 2.6 other packages' helpers this PR added (report other-00)

Phase 2 close: sweep (+ OS/SQL for changed API tests), builds, `validate-webiny-package`, deploy api + admin, browser smoke check.

## Phase 3: API structure

- 3.1 GraphQL resolvers only route to use cases (`NavigationNodeTypesSchema.ts`, `NavigationSettingsSchema.ts`): new use cases keep the same `canRead("menu")` check and `NavigationMenuNotAuthorizedError`. `slugLocked` stays a throwing field resolver (Boolean field, cannot return an error response).
- 3.2 `BuildGroupTask` free functions / closures (`now`, `unique`, `errorMessage`, `pendingDeletions`, `rank`, `staleErrors`) onto concepts; ruling 10 batching (`cleanUp` `updateMany`, `DetachMenuCopyUseCase` one call); step-number comments.
- 3.3 DI and naming (ruling 11): feature names `NavigationMenus/<Name>` for `MenuBuilder`, `MenuSettingsValidator`, `MenuTreeValidator`, `NodeFields`, `NodeTypeRegistry`, `SettingsCascade`, `SettingsFieldRegistry`, `SettingsValidator`; `MenuSlugOwner` repository singleton; CMS and WB use cases transient; `~` alias imports; WB and CMS handlers from `api/handlers/` into `features/<capability>/` with a `feature.ts` each; `NodeFieldBuilder.ts` one class per file. Verify whether `NavigationMenusFeature` registers in the root or the request container before touching registry scopes.
- 3.4 API `abstractions.ts` split into `abstractions/` folders (navigation-menus, cms, wb), every importer updated.
- 3.5 mixed layers in dependencies (`GetMenuBuildStatusUseCase`, `GetMenuEffectiveSettingsUseCase`, `PreviewListNodesUseCase`, BuildTriggers handlers): depend on use cases or on repositories, not both.

Phase 3 close: sweep (+ OS/SQL), builds, `validate-webiny-package`, deploy api + admin, browser smoke check.

## Phase 4: admin structure

- 4.1 one component per file: `NodeFormPanel.tsx` (12), `MenuEditorView.tsx` (4), `NavigationMenusRoutes.tsx` (`MenuEditorRoute`), `CmsEntryForm.tsx` (`EntryStatus`, `EntryOption`), `WbPageForm.tsx` (`PageTags`, `PageOption`), the other admin-ae/af items, and large JSX ternary blocks (ruling 9).
- 4.2a presenter owns state, CMS/WB forms: `CmsEntryForm`, `CmsEntryListForm` (`vm.query` mutation → presenter commands), `ModelSelect`, `WbPageForm`, `WbPageListForm`.
- 4.2b presenter owns state, MenuEditor, in four tasks: 4.2b1 tree (`NodeTreePanel`, `NodeTreeRow`, `NodeTreeFocusArea`, `treeDrop`); 4.2b2 dialogs and drawer (`AddNodeDialog`, `RevisionsDrawer`, `editorStatus`, `modeSwitchText`); 4.2b3 focus and view effects alone (`NodeFormPanel` focus, `MenuEditorView` effects; the `createChildContainer` scope stays); 4.2b4 ListQuery views (`ConditionRow`, `ConditionValueInput`, `ConditionBuilder`, `IdentifierCheck`, `BuildStatus`, `GeneratedRows`, `KeptRowsReport`).
- 4.2c presenter owns state, list / settings / dialogs: `MenuListRow`, `NewMenuDialog`, `InheritedSettingField`, `CreateCopyDialog`, `DuplicateMenuDialog`; decide the `ListSettingPlaceholdersRepository` cache against `check-the-layer-below-before-caching.md`.
- 4.2d presentation free helpers to classes (`ListQuery/*` helper files, module-level helpers in presenters, audit admin-ad/ae/af helper items).
- 4.3 `IXPresenter` → `XPresenter.Interface`; drop `I*` re-exports (keep `X.Interface` exported where public).
- 4.4 admin `abstractions.ts` → `abstractions/` folders, every importer updated.
- 4.5 remaining stateless private methods (admin-ad/ae/af lists).

Order: 4.3, 4.4, 4.1, 4.2a, 4.2b1–4, 4.2c, 4.2d, 4.5 (the `~` alias rewrite of `src/admin` is the last, separate commit). Browser check after 4.2b3.

Phase 4 close: sweep, builds, `validate-webiny-package`, deploy admin, browser smoke check; final sample re-audit (one auditor per package).

## Review Focus

- No behaviour change; tests pass with only import/name edits unless the task says otherwise.
- Every importer of a moved file updated in the same commit; no shims.
- No new free helpers introduced while removing others.
- Fenced loops (ruling 10) unchanged.
- Permission checks moved with resolver logic unchanged.

Review (2026-12-14, architect opus): Needs fixes; applied (order 1→domain→API→admin, splits, no shims, exemption wording, repository shape, JSX ternaries, JSDoc, never-edit conflict, batching limits, scopes, missing items).
