# Navigation Menus — plan roadmap

Spec: `docs/.bruno/specs/2026-12-02-navigation-menus-design.md`
UI brief, answers, notes: `docs/.bruno/specs/2026-12-02-navigation-menus-ui-design-*.md`

The spec is split into seven plans. Each plan ends with working, tested software. Later plans build on the interfaces of earlier ones; a plan is written in detail only when the plan before it is done or its interfaces are fixed.

| # | Plan | Delivers | Spec sections | Depends on |
|---|------|----------|---------------|------------|
| 1 | Foundation: package, menus, nodes | `@webiny/navigation-menus` package (feature flag, permissions, events), `NavigationMenu` + `NavigationMenuGroup` + `NavigationMenuSettings` models, menu CRUD / publish / unpublish / delete with revisions, node tree shape and validation, node type registry with `group` and `external`, node fields code API, stale-form guard, manage GraphQL | 5.1–5.6 (core parts) | — |
| 2 | Settings and URLs | `NavigationSettings` singleton, settings field registry, cascade (node → menu → language → global), `baseUrl`, `trailingSlash`, URL rule, URL template engine with date modifier, validation, warnings | 5.8 | 1 |
| 3 | Build pipeline and website API | Group request / owner records, trigger, build task (resolve, expand, URL rule, hidden / live / URL-less rules), `NavigationMenuBuild`, Stop, staleness, per-menu build errors, "Rebuild all" dispatcher with cleanup sweep, fingerprint, read GraphQL, SDK method | 5.10, 5.11 | 1, 2 |
| 4 | Website Builder node types | Node type abstraction in `api-core` exercised by a second package; `wbPage`, `wbPageList`; `ListPublishedPagesByEntryIds`, `ListPublishedPages`, `ListPageTranslations`; page events → watch ids | 5.5, 5.7 (WB) | 3 |
| 5 | CMS node types | `cmsEntry`, `cmsModel`, `cmsEntryList`; `describe` / `validate` for queries; CMS settings fields (URL templates per model); template placeholder list and preview endpoint; entry and model events → watch ids; fingerprint contribution | 5.5, 5.7 (CMS) | 2, 3 |
| 6 | Language copies and lifecycle | Clone with preflight, sync, re-map, sync modes, stamps and pending publish, forced sync, tombstones and restore, mark as translated, "what changed" diff, Detach, "Duplicate as new menu", slug lock, blocked root delete | 5.3 (sync state), 5.9 | 3, 4 |
| 7 | Admin UI | Menu list, menu editor (tree, node form, list node form), settings and menu settings, language copies, flags, build status, dialogs | 5.12, UI brief | 1–6 APIs; final designs |

Order of work: 1 → 2 → 3 → (4 and 5 in either order) → 6 → 7. The branch is merged only when all seven plans are done, so the `navigationMenus` feature flag is on by default (opt-out, like `webhooks`) from plan 1 on. Plan 7 waits for the designer's second pass; its API needs feed back into plans 1–6 as small additions.

Plan files: `docs/.bruno/plans/2026-12-02-navigation-menus-<n>-<name>.md`.

## Status

- Plan 1 (Foundation): implemented and reviewed on 2026-12-03, commits `daa969f3ff`..`c086a0c743` on `bruno/feat/headless-cms/tree-structure-field`. All tests green on DynamoDB. **Open:** run `createMenu`, `getListMenus` and `publishMenu` tests with `yarn test:os` where OpenSearch is available.
- Plan 2 (Settings and URLs): implemented on 2026-12-03, commits `d87e57b8fa`..`efc691d67e` on `bruno/feat/headless-cms/tree-structure-field`. All tests green on DynamoDB. The placeholder list and the preview endpoint moved to plan 5: they need a model and an entry.
- Plan 3 (Build and website API): implemented on 2026-12-03, commits `0cf121b760`..`bd7cde21e6` on `bruno/feat/headless-cms/tree-structure-field`. All tests green on DynamoDB. **Open:** the OpenSearch and SQL runs of the watch-id queries (`<field>_in`) were not done; Task 8's OpenSearch attempt failed in setup, likely because no local backend was running.
- Plan 4 (Website Builder node types): implemented on 2026-12-04 on `bruno/feat/headless-cms/tree-structure-field`, in the new bridge package `@webiny/navigation-menus-wb`. All bridge tests green on DynamoDB; `listPublishedPages` also on SQL. **Open:** OpenSearch was not run for any of it (no local OpenSearch). See "Notes from plan 4" below.

## Note: Website Builder page model and filtering (2026-12-03)

Website Builder stores a page's `title`, `path`, `language` and `sourcePage` inside `properties`, a searchable-JSON field (`packages/api-website-builder/src/domain/page/page.model.ts`). CMS operators on keys inside searchable JSON (`startsWith`, `contains`, `in`) are read differently per storage: OpenSearch takes the operator from the outer key (`api-headless-cms-utils-os/.../CmsEntryOpenSearchExecFiltering.ts:97`), DynamoDB and SQL from the inner key (`api-headless-cms-storage/src/handlers/searchableJsonFilterCreateHandler.ts:30-40`), and the CMS's own tests for them are skipped (`api-headless-cms/__tests__/contentAPI/fields/searchableJson.read.test.ts`). Searchable-JSON keys also cannot be sorted on any storage. Giving pages real model fields for these four values would fix both, but it is a Website Builder model change outside navigation menus. Decision (user, 2026-12-03): keep the page model as it is; plan 4 works within it.

## Notes from plan 4 into later plans

- Bridge packages (user decision, 2026-12-03): `@webiny/navigation-menus-wb` registers itself through `<NavigationMenusWb />` behind `FeatureFlag.CanUseNavigationMenus`, mounted in `project-template-base` `DefaultExtensions`. `navigation-menus` and `api-website-builder` do not reference it. Plan 5 goes to `@webiny/navigation-menus-cms` with the same layout and self-registration; copy `WbNavigationMenusFeature` and `Extension`.
- Plan 5: use the same `folderId` key, the same `group` (`"Headless CMS"`) and the same `describe` shape as `wbPageList`.
- Plan 7 builds from two contracts. The `wbPageList` query format: `data: { where?, sort?, limit }`; `where` keys `path`, `path_startsWith`, `title`, `title_contains`, `folderId`, plus `AND` / `OR` (depth at most 3); `sort` at most one of `publishedOn_ASC` / `publishedOn_DESC`; `limit` 1-100, default 10. The `describe` shape: `{ fields: [{ id, label, valueType, operators, sortable }], maxLimit: 100 }`.
- `describeNodeType` gates only on menu read permission. Plan 5's `describe({ modelId })` must check model access itself.
- `wbPageList` reports stored data that no longer parses as `operatorNotAllowed` (closed code union in api-core) with `field` set to `where`, `sort` or `limit`, whichever holds the first failing key.
- Path prefix rule (Task 5, DynamoDB and SQL): `path_startsWith: "/blog/"` matches `/blog/a` only; `"/blog"` also matches `/blog` and `/blogger`. Matching is case-insensitive.
- Task 0 (OpenSearch inner-key operators): the query-building unit test passes; the OpenSearch end-to-end run was not done. The CMS read test passes on DynamoDB with all previously skipped cases un-skipped.
- Task 6: the `sourcePage` "in" filter works through the CMS mappers unchanged on DynamoDB and SQL. OpenSearch was not run.
- `ListLanguagesUseCase` is optional in `wbPageList` (projects without the `languages` licence flag); `NavigationMenuWatchTrigger` is required by the bridge.
- Title and path sort needs CMS storage work: searchable-JSON keys cannot be sorted, so `wbPageList` sorts by `publishedOn` only.
- Test helpers (`NoopTaskService`, `FakeBuildTaskStatus`, `runBuildTask`) were copied into the bridge's tests. Plan 5 will copy them again: decide then whether `navigation-menus` ships a `testing` entry.
- OpenSearch risk: the CMS list turns `search_phase_execution_exception` / `index_not_found_exception` into an empty result (`packages/api-headless-cms-utils-os/src/operations/entry/elasticsearch/shouldIgnoreEsResponseError.ts:3-6`, `DdbEsListEntries.ts`), so a wrong searchable-JSON filter on OpenSearch would build an empty page list with no build error. Before plan 4 is trusted on OpenSearch, run `yarn test:os` on listPublishedPages, listPageTranslations, wbPageListNodeType, build/websiteBuilderNodes and `api-headless-cms/__tests__/contentAPI/fields/searchableJson.read.test.ts`.
- OpenSearch staleness: `wbPageList.expand` reads the search index, which updates asynchronously. A watch-triggered build can start before the index catches up and miss a just-published page, or keep a just-trashed one until the next page event. Decide in the build pipeline (for example a delayed follow-up build for watch-triggered requests; cost: one extra build per page event).
- Plan 6: `mapToLanguage` has no caller yet. Copying a list into the source language rewrites `/de/blog/` to `/en/blog/`, but root pages normally have no language prefix (`TranslatePageUseCase.ts:61-65` prefixes translations only), so that copy lists nothing. Decide in plan 6.
- Question for the designer: the page list form needs a folder picker. How should it look for a folder filter (`folderId`, exact folder, no subfolders)?

## Notes carried from plan 3 into later plans

- Rebuild all keeps an orphan menu's sync state when another group has since saved a build under the same key. That sync state is dead data: it can match watch ids, but a deleted menu has no settings record, so nothing is triggered. Clean it up when sync states get their patch `update` (plan 6).
- A build left under an old slug after a rename is found only through the group's build list, so OpenSearch list lag can keep it for one more pass.

- Plans 4 and 5: node types call `NavigationMenuWatchTrigger` (`api-core`; a required dependency of the bridge package) from their own event handlers, set `linkless` where nodes never link, and implement `fingerprint` where they depend on runtime data (CMS models).
- Plan 6: sync writes publish with `origin: "system"`, which does not trigger a build. The build task gains the sync steps of spec 5.11 step 3. The request and owner records gain `syncRequestedAt`, `syncSuggestedAt` and `syncHandledAt` through `update` patches. Detach, clone and mode switches call `TriggerGroupBuild`. Detach triggers both groups: the old group's pass deletes the detached copy's build under the old slug.
- Plan 6: enforce one language per group. Two published menus with the same language in one group share a build key today, and the later one wins.
- Plan 6: the sync state holds only `systemWatchIds` until then; plan 6 adds its fields.
- Plan 7: build status (`building`, `outdated`, per-language `builtAt` and `error`), `nodeIssues`, `codeChanges` and `slugConflict` drive the admin. A group stuck in `slugConflict` is resolved by the editor changing the slug, which triggers a build.
- Build task behaviour for reference: it retries storage failures by returning `continue` (bounded by `maxIterations` 50) and uses the `released` flag after the owner is released. `isOwnerAlive` is the single liveness rule.
- Open: run the watch-id queries on OpenSearch and SQL, and verify `_in` on list fields there. A `yarn test:os packages/navigation-menus/__tests__/build/watchTrigger.test.ts` attempt (2026-12-03) got past setup, but every menu create failed with `NAVIGATION_MENU_PERSISTENCE_ERROR: Connection Error` (no OpenSearch reachable locally).
- Plan 6: the sync state needs a patch `update` before plan 6 adds fields: `BuildGroupTask` writes it whole today.
- Later: `o-` and `r-` records of a deleted group are never removed; "Rebuild all" could sweep them.
- Later: "Rebuild all" may start up to 50 group tasks per page; check this on large installs.
- Tests: `FakeBuildTaskStatus` defaults to inactive, while a real just-triggered task is active.
- Later: a task that continues after a storage failure retries at once, with no backoff.

## Notes carried from plan 1 into later plans

- Plan 2 (start): move the duplicated test helpers (`publishLatest`, `getLatestEntry`, `tokenOf`, `groupNode`) into `packages/navigation-menus/__tests__/helpers`. Override keys on nodes get validated here (today unknown override keys are preserved untouched).
- Plan 3: the build must apply `isSafeMenuUrl` to every resolved and generated URL and trim URLs on output. A system publish needs either an internal use case without a permission check or a task identity that has `canPublish` (`PublishMenuUseCase` checks permission before it looks at `origin`). The slug lock is swapped by replacing the registration in `MenuGroupSlugLock/feature.ts`. The after-delete event fires after the settings record is gone, so a failed handler has no retry anchor: the "Rebuild all" sweep must cover it; the payload has no slug. Verify the `editorWatchIds` "contains" query on DDB, OpenSearch and SQL.
- Plan 5: a node type's `validate` receives only nodes whose data passed `dataSchema`.
- Plan 6: sync needs its own write path (`UpdateMenuRepository` never writes `systemStamp`; validator mode `"system"` and `NavigationMenuStorageInput.systemStamp` are ready). Decide which sync fields the server preserves from the previous tree on editor saves (today the client can set `sourceNodeId`, `excludedFromSync`, `needsTranslation`, …). On OpenSearch, list queries are eventually consistent: do not rely on `listByGroup` alone to block a root delete, and a double-submitted create can produce a duplicate slug (the build-side "slug conflict" check is the safety net).
- From the designer's implementation brief (`docs/.bruno/specs/2026-12-03-navigation-menus-ui-implementation-brief.md`, 2026-12-03):
  - Before plan 7 (plan 1 follow-up): `NavigationMenuStaleError` with cause `editor` must carry who saved and when (`savedBy` display name, `savedOn`): the rejected-save dialog says "Marko P. saved this menu 30 s ago". Today its data is only `{ cause }` (`packages/navigation-menus/src/api/domain/errors.ts:92-105`).
  - Plan 4: node types gain a group for the type picker, labelled by the providing app (Basic / Website Builder / Headless CMS / other apps); `listNodeTypes` returns it. Core `group` and `external` are "Basic".
  - Plans 4 and 5: `describe` returns per filterable field `id`, `label`, `valueType` (`text` | `number` | `boolean` | `date` | `choice` with `options`), `operators[]`, `sortable`, plus the maximum limit. Raw-mode validation errors are `[{ path, message }]`.
  - Plan 7 (designer answer, 2026-12-03): types of a turned-off app do not appear in the type picker; only list-node types are disabled, with the reason, at the 20-list-node limit.
  - Plans 3 and 7 (designer answer, 2026-12-03): one "Rebuild menu" action for the whole group, no per-language rebuild; the build reports status per language (a failed language keeps its previous build).
- Anytime: `NavigationMenuPersistenceError.from` copies the original (CMS) message into the public error; `language` and `systemStamp` are full-text searchable in the menu list; deletes take no edit token.

## Notes carried from plan 2 into later plans

- Plan 3: the build reads `NavigationSettings` once per build through `GetNavigationSettingsRepository`. It calls `SettingsCascade.forMenu` once per menu and `forNode(menuResolved, node)` per node. A resolved value must pass `isSafeMenuUrl` before `buildMenuUrl`. Otherwise `javascript:x` becomes the harmless-looking path `/javascript:x` instead of "URL could not be built". The result must pass `isSafeMenuUrl` again. When `buildMenuUrl` returns `undefined`, the node has no URL. Use `value("baseUrl")` and `value("trailingSlash")`. Subscribe to `NavigationSettingsAfterUpdate` for "rebuild all". Its payload carries `settings` (after the write) and `original` (before it), so the handler can limit the rebuild to what changed. A no-op save (nothing given, or identical values) writes nothing and publishes no event.
- Plan 5: CMS registers these `NavigationSettingsField`s: `cms.entryUrlTemplate`, `cms.modelUrlTemplate`, `cms.models.*.entryUrlTemplate` and `cms.models.*.modelUrlTemplate`. The schema is a string where `validateUrlTemplate(...).errors` is empty. `validate` checks the keys against the model for per-model keys, and returns warnings from `UrlTemplateKey.warning` and `uniquePerEntry`. CMS also sets `overridableSettings` on its node types. The template walk per level uses `NavigationResolvedSettings.levels`. Template field schemas must require a leading `/`, or deliberately allow only `http://` / `https://` besides it: `validateUrlTemplate` alone accepts `//host/{x}` and `javascript:{x}`, because it reads them as literal text. `overridableSettings.settingKey` is static per node type, so a node override uses one fixed key (for example `cms.entryUrlTemplate`), never a per-model key. To pick the template for a node, rank the fixed key against the per-model key (`cms.models.<modelId>.entryUrlTemplate`) by checking `source(key) === "node"` first. Default templates validate with `allowUnknownKeys: true`, entry templates with `requireUniqueKey: true`, and model templates with the keys `modelId` and `language` only. The placeholder list and the preview endpoint (template plus a real entry) belong to this plan. The preview also returns the template's warnings, because a save only returns warnings for the keys it changed.
- Plan 7: a settings field has no admin input type in the API (`key`, `label`, `group`, `description`). The admin registry decides the input per key. Settings page sections come from `group`. Warning fix actions key off `code`.
