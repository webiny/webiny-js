# Navigation Menus — plan roadmap

Spec: `docs/.bruno/specs/2026-12-02-navigation-menus-design.md`
UI brief, answers, notes: `docs/.bruno/specs/2026-12-02-navigation-menus-ui-design-*.md`

The spec is split into seven plans; plan 7 is split further into 7a–7f. Each plan ends with working, tested software. Later plans build on the interfaces of earlier ones; a plan is written in detail only when the plan before it is done or its interfaces are fixed.

| # | Plan | Delivers | Spec sections | Depends on |
|---|------|----------|---------------|------------|
| 1 | Foundation: package, menus, nodes | `@webiny/navigation-menus` package (feature flag, permissions, events), `NavigationMenu` + `NavigationMenuGroup` + `NavigationMenuSettings` models, menu CRUD / publish / unpublish / delete with revisions, node tree shape and validation, node type registry with `group` and `external`, node fields code API, stale-form guard, manage GraphQL | 5.1–5.6 (core parts) | — |
| 2 | Settings and URLs | `NavigationSettings` singleton, settings field registry, cascade (node → menu → language → global), `baseUrl`, `trailingSlash`, URL rule, URL template engine with date modifier, validation, warnings | 5.8 | 1 |
| 3 | Build pipeline and website API | Group request / owner records, trigger, build task (resolve, expand, URL rule, hidden / live / URL-less rules), `NavigationMenuBuild`, Stop, staleness, per-menu build errors, "Rebuild all" dispatcher with cleanup sweep, fingerprint, read GraphQL, SDK method | 5.10, 5.11 | 1, 2 |
| 4 | Website Builder node types | Node type abstraction in `api-core` exercised by a second package; `wbPage`, `wbPageList`; `ListPublishedPagesByEntryIds`, `ListPublishedPages`, `ListPageTranslations`; page events → watch ids | 5.5, 5.7 (WB) | 3 |
| 5 | CMS node types | `cmsEntry`, `cmsModel`, `cmsEntryList`; `describe` / `validate` for queries; CMS settings fields (URL templates per model); template placeholder list and preview endpoint; entry and model events → watch ids; fingerprint contribution | 5.5, 5.7 (CMS) | 2, 3 |
| 6 | Language copies and lifecycle | Clone with preflight, sync, re-map, sync modes, stamps and pending publish, forced sync, tombstones and restore, mark as translated, "what changed" diff, Detach, "Duplicate as new menu", slug lock, blocked root delete | 5.3 (sync state), 5.9 | 3, 4 |
| 7a | Admin foundation and menu list | Admin wiring in `@webiny/navigation-menus`, nav entry and routes, permissions UI, admin extension point (registration only), menu list (grouped copies, status / build / translation columns, filters, search, empty state, open and delete, "New menu" dialog), and the API additions the admin needs: menu list summaries, code-change status, list-node preview | 5.5, 5.10–5.12 | 1–6 APIs |
| 7b | Menu editor | Tree, node forms, core node types (`group`, `external`), save / publish, stale dialogs, build status, rebuild | 5.12, UI brief | 7a |
| 7c | List node editors and bridge admins | List node forms, list preview UI, Website Builder and CMS bridge admin registrations | 5.5, 5.7, 5.12 | 7b |
| 7d | Settings | Settings page, menu settings drawer, "Navigation → Settings" nav entry, code-changed banner | 5.8, 5.12 | 7b |
| 7e | Language copies and lifecycle UI | Language copies drawer, duplicate, detach, retry and delete of a stopped duplicate, remaining row menu items | 5.9, 5.12 | 7b |
| 7f | Copy editor | The editor of a language copy (UI brief screen 6): sync mode `Select` and "Sync now" in the toolbar, progress strip, flagged filter, "Mark as translated" (bulk and per node), "Deleted in this copy" with restore, "Moved by sync" dismiss, the flags `changedBySync` and `sourceTitleBefore` | 5.9, 5.12 | 7e |

Order of work: 1 → 2 → 3 → (4 and 5 in either order) → 6 → 7 (7a–7f). The branch is merged only when all seven plans are done. (The `navigationMenus` feature flag was removed on 2026-12-09, commit `4a6a8a2a1f`: menus are free for all, no WCP, no opt-in or opt-out.) Plan 7 (7a–7e) waits for the designer's second pass; its API needs feed back into plans 1–6 as small additions.

Plan files: `docs/.bruno/plans/2026-12-02-navigation-menus-<n>-<name>.md`.

## Status

- Plan 1 (Foundation): implemented and reviewed on 2026-12-03, commits `daa969f3ff`..`c086a0c743` on `bruno/feat/headless-cms/tree-structure-field`. All tests green on DynamoDB. **Open:** run `createMenu`, `getListMenus` and `publishMenu` tests with `yarn test:os` where OpenSearch is available.
- Plan 2 (Settings and URLs): implemented on 2026-12-03, commits `d87e57b8fa`..`efc691d67e` on `bruno/feat/headless-cms/tree-structure-field`. All tests green on DynamoDB. The placeholder list and the preview endpoint moved to plan 5: they need a model and an entry.
- Plan 3 (Build and website API): implemented on 2026-12-03, commits `0cf121b760`..`bd7cde21e6` on `bruno/feat/headless-cms/tree-structure-field`. All tests green on DynamoDB. **Open:** the OpenSearch and SQL runs of the watch-id queries (`<field>_in`) were not done; Task 8's OpenSearch attempt failed in setup, likely because no local backend was running.
- Plan 4 (Website Builder node types): implemented on 2026-12-04 on `bruno/feat/headless-cms/tree-structure-field`, in the new bridge package `@webiny/navigation-menus-wb`. All bridge tests green on DynamoDB; `listPublishedPages` also on SQL. **Open:** OpenSearch was not run for any of it (no local OpenSearch). See "Notes from plan 4" below.
- Plan 5 (CMS node types): implemented on 2026-12-04 on `bruno/feat/headless-cms/tree-structure-field`, in the new bridge package `@webiny/navigation-menus-cms` (commits `02ad32ecce`..`0bd685be17`, plus the task 17 docs commit). All bridge tests green on DynamoDB; `listPublishedCmsEntries` and the CMS end-to-end build test also pass on OpenSearch and SQL. OpenSearch now runs locally, so the open OpenSearch runs of plans 1, 3 and 4 can be done. See "Notes from plan 5" below.
- Plan 6 (Language copies and lifecycle): implemented on 2026-12-05 on `bruno/feat/headless-cms/tree-structure-field`, 50 commits `5150f42aef`..`8bf3323fe3` (plus this docs commit). All 39 touched test files pass on DynamoDB; the OpenSearch runs are listed under "Notes from plan 6". See "Notes from plan 6 into plan 7" below.
- Plan 7a (Admin foundation and menu list): implemented on 2026-12-05 on `bruno/feat/headless-cms/tree-structure-field`, commits `ba39949cb7`..`HEAD` (31 commits up to `3c3c8c20df`, plus the docs commit). API tests green on DynamoDB; OpenSearch outcomes under "Notes from plan 7a". Task 21 Step 3 done on 2026-12-05 (dev deploy, seed, browser check), see "Dev check (2026-12-05)" below. **Open:** the comparison with the rendered `MenuList` artboard (needs the canvas share key); the empty state and "no nav entry without access" were not checked on dev (no empty tenant, no restricted user), only in tests. See "Notes from plan 7a into 7b–7e".
- Plan 7b (Menu editor): implemented on 2026-12-05 on `bruno/feat/headless-cms/tree-structure-field`, commits `035df40e8f`..HEAD (plus the docs commit). Final Fable review "ready with fixes", one fix wave, clean re-review. Dev deploy and browser check done on 2026-12-05, see "Dev check (7b)". **Open:** drag and drop is not verified on dev (it cannot be automated: the admin-ui `Tree` uses react-dnd HTML5 events); try it by hand. See "Notes from plan 7b into 7c–7e".
- Plan 7c (List node editors and bridge admins): implemented and checked on dev on 2026-12-07, with two follow-up plans on 2026-12-07/09 (`2026-12-07-navigation-menus-7c-browser-check-fixes.md`, `2026-12-07-navigation-menus-preview-rows-on-expand.md`, `2026-12-07-navigation-menus-preview-on-request.md`). Public admin export, condition builder and raw editor, list preview, page and CMS node forms in the two bridge packages. See "Notes from plan 7c into 7d–7e" and the one "Designer questions (from plan 7c and its follow-ups)" list at the end of this file.
- Plan 7d (Settings admin): implemented and checked on dev on 2026-12-09, commits `1d9dc36fc1`..`6608e2d9bf` on `bruno/feat/headless-cms/tree-structure-field` (plus the docs commit). The final Opus review said "ready with fixes". The fix wave `53de7ceba7`..`2bce7a5e55` passed its re-review. It fixed one important issue: "Set for <language>" and "Override for this menu" now copy the value the row shows. It also fixed nine minor issues and added a rollback test. Plan: `2026-12-09-navigation-menus-7d-settings.md`. Settings screen, main menu group, menu settings drawer, URL overrides in the node form, CMS URL template inputs, code-changed banner with "Rebuild all". **Open:** the deployed seed was not run on dev (see "Notes from plan 7d into 7e"); the 7d designer questions are at the end of this file. See "Notes from plan 7d into 7e".
- Plan 7e (Language copies and lifecycle UI): implemented and checked on dev on 2026-12-10, commits `8ff95abe45`..`56472667dc` on `bruno/feat/headless-cms/tree-structure-field` (plus the docs commits). Plan: `2026-12-10-navigation-menus-7e-copies-and-lifecycle.md`. The final Opus review said "ready with fixes", with no Critical or Important findings. The fix wave `8305268a21`..`5b4f4b666b` passed its re-review, and the CI static chain passed. The API and admin were redeployed to dev on 2026-12-10. Language copies drawer, create copy, sync mode, "Sync now", what changed, duplicate, detach, retry and delete of a stopped duplicate, blocked dialog with per-copy actions, sync rows in Revisions, identifier editing, four small API additions. Done; the final review is pending. The copy editor is plan 7f (user decision 2026-12-10). See "Notes from plan 7e into 7f" and the 7e designer questions at the end of this file.
- Plan 7f (Copy editor): implemented on 2026-12-10, commits `072f6472c4`..HEAD on `bruno/feat/headless-cms/tree-structure-field` (plus the docs commits). Plan: `2026-12-10-navigation-menus-7f-copy-editor.md`. No API change. The editor of a language copy now has: the sync mode `Select` and "Sync now" in the toolbar, a progress strip with flag counts, "Next flagged" and the J key, a tree filter All / Flagged / Changed by sync, bulk and per-node "Mark as translated" and "Mark as reviewed", dismissible "Moved by sync" and "Changed by sync" tags, "Added in this copy" rows, "Deleted in this copy" with Restore, and in the node form the original title, the "was ..." text, problem alerts and "Not translated" fields. It also says why a menu is "Not built" (list, toolbar tag, build details). Settings page layout work was done on user request (see "Notes from plan 7f"). Dev check done 2026-12-10 (browser PASS). Final review (two Opus reviewers) and one fix wave done; re-review clean (final commit `65fcc247ae`). See "Notes from plan 7f" and the 7f designer questions (70 to 95) at the end of this file.
- Settings: CMS URL patterns list (side plan): implemented on 2026-12-10, commits `43e6c923c9`..HEAD on `bruno/feat/headless-cms/tree-structure-field`. Plan: `2026-12-10-navigation-menus-settings-cms-patterns.md`. The CMS URL patterns section is a list: a Defaults item and one item per model, one open at a time, with Cancel, Use defaults and Done. A filter shows above 5 items. A placeholder row shows only on focus. The preview line runs automatically. Separators are back to the default colour. The menu settings drawer is unchanged. Final review and fix wave done (`4de128927a`); dev browser check passed. Follow-up fixes 2026-12-11: one click works on controls under a focused URL template field (`dba22494aa`, `61887fbf50`); CMS node types grouped under "CMS" (`fecc2ba3d1`, user: editors don't know "Headless CMS").
- Designer answers 1–111 received 2026-12-11: `docs/.bruno/specs/2026-12-11-navigation-menus-designer-answers-111.md`, with the user's decisions after the brief (`2026-12-11-navigation-menus-decisions-after-brief.md`) and the status of every item against the code (`2026-12-11-navigation-design-decisions.md`: 74 CHANGE, 6 API, 12 DS, 5 CONFLICT). The user approved the change list with these conflict rulings: settings LeftPanel stays a 300 px maximum; the admin left navigation stays as admin-ui does it; "Rebuild all menus" stays only in the Code changed alert; `SimpleFormHeader` is not changed (description stays in the form); originals get the strip, "Next flagged" and the Flagged filter (answer 93 overrides User decision 3 of plan 7f). **Next:** a plan for the CHANGE items (screen by screen: menu list, then settings page, then copy editor), reviewed by a subagent before execution; API items planned separately; DS gaps to the designer.
- Plan 7g (Design changes from designer answers 1–111): implemented on 2026-12-11, 27 commits `47ad5ae44c`..HEAD on `bruno/feat/headless-cms/tree-structure-field` (plus the docs commits). Plan: `2026-12-11-navigation-menus-7g-design-changes.md`. No API change. Admin only: menu list, menu editor texts and behaviour, node type lead form, pickers, settings page texts and behaviour, URL template input, language copies drawer, detach in the editor and drawer, copy editor, and the strip, "Next flagged" and Flagged filter in originals. Every shipped CHANGE line in `2026-12-11-navigation-design-decisions.md` is marked DONE with its commit. Static chain green, 82 touched test files pass by path, dev browser checks done (menu list and editor, settings page and drawer, copies drawer and copy editor). See "Notes from plan 7g", "API items after 7g" and the 7g designer questions at the end of this file.
- Plan 8 (API items after 7g): implemented on 2026-12-13, commits `fcdad8a59e`..HEAD (12 commits `18d16f61f5`..`d99d0123c0`, plus the docs commit) on `bruno/feat/headless-cms/tree-structure-field`. Plan: `2026-12-13-navigation-menus-8-api-items.md`. API and admin together in `@webiny/navigation-menus`, `-cms` and `-wb`: rule invalid area, date-only list conditions, page picker by menu language with published titles, short URL labels and model-named override labels, Restore pending that survives a reload, detach clearing the copy flags. A47 deploy date and date between are not built (Decisions 1, 2). See "Notes from plan 8", "API items after 7g" and the plan 8 designer questions at the end of this file.
- Plan 9 (Designer answers round 2): implemented on 2026-12-13, commits `8ab7f75227`..`c7f52939e6` (tasks 1 to 13, plus the docs commits) on `bruno/feat/headless-cms/tree-structure-field`. Plan: `2026-12-13-navigation-menus-9-designer-round2.md`. Admin and two API additions: texts, publishing modes without the publish permission, language names, pending labels, inherited value source, menu list load and filtered-empty states, tag weights, generated count and tree keys, confirm on unpublish and rollback, revision tags and delete rules, type change with field labels and lifted children, delete and duplicate from the editor menu, preview retry, build stop reason (API), published-title page search (wb). C6, C2 expand label and C26 are not built (DS). See "Notes from plan 9", the DS list and the plan 9 designer questions at the end of this file.
- Admin Result pattern (2026-12-07, after the rebase on `next` `7be2eefe73`): plan `2026-12-07-navigation-menus-admin-result-pattern.md`. Error codes follow `App/Entity/Error` on API and admin (`NavigationMenus/Menu/Stale`, …; `41f8a136b2`); the 17 admin features are gateway → repository → use case returning `Result` (`35e24e8900`); presenters check every result (`df2aa2ac44`); the editor opens with one `LoadMenuEditor` request (menu, copies, build status) and caches node types and fields for the session (`4f452d88f2`). Checked on dev: a reopen sends one request.
- Contracts move (2026-12-06): the menu contracts (`NodeType`, `WatchTrigger`, `SettingsField`, `urlTemplate`, `isSafeMenuUrl`) moved from `api-core` into `@webiny/navigation-menus` (`api/contracts`); the bridges depend on it. Plan: `2026-12-06-navigation-menus-contracts-out-of-api-core.md`.

## Note: Website Builder page model and filtering (2026-12-03)

Website Builder stores a page's `title`, `path`, `language` and `sourcePage` inside `properties`, a searchable-JSON field (`packages/api-website-builder/src/domain/page/page.model.ts`). CMS operators on keys inside searchable JSON (`startsWith`, `contains`, `in`) are read differently per storage: OpenSearch takes the operator from the outer key (`api-headless-cms-utils-os/.../CmsEntryOpenSearchExecFiltering.ts:97`), DynamoDB and SQL from the inner key (`api-headless-cms-storage/src/handlers/searchableJsonFilterCreateHandler.ts:30-40`), and the CMS's own tests for them are skipped (`api-headless-cms/__tests__/contentAPI/fields/searchableJson.read.test.ts`). Searchable-JSON keys also cannot be sorted on any storage. Giving pages real model fields for these four values would fix both, but it is a Website Builder model change outside navigation menus. Decision (user, 2026-12-03): keep the page model as it is; plan 4 works within it.

## Notes from plan 5 into later plans

- Bridge package: `@webiny/navigation-menus-cms` registers itself through `<NavigationMenusCms />` behind the feature flag, like plan 4. `api-headless-cms` and `navigation-menus` do not reference it. Runtime CMS imports use `@webiny/api-headless-cms/features/...` paths: the `exports/api/cms/*` barrels load a second module instance in tests.
- `navigation-menus` now ships a `testing` entry (`NoopTaskService`, `FakeBuildTaskStatus`, `runBuildTask`). The bridges' tests use it.
- Plan 7 builds from these contracts.
  - `cmsEntryList` query format: `data: { modelId, where?, sort?, limit }`. `where` is in the CMS list format: `<fieldId>` (equality) or `<fieldId>_<operator>`, plus `folderId`, `AND`, `OR` (depth at most 3, non-empty arrays). `folderId` is the exact folder, no subfolders. Values are a string up to 200 characters, a number, a boolean, `null`, or an array of 1-50 of those. `sort`: at most one `<key>_ASC` or `_DESC`, default `["firstPublishedOn_DESC"]`; a key that is not sortable gives `operatorNotAllowed`. `limit`: 1-100, default 10.
  - Operators per value type: text `eq`, `not`, `in`, `not_in`, `contains`, `not_contains`, `startsWith`, `not_startsWith`; long text `contains`, `not_contains`; choice `eq`, `not`, `in`, `not_in`; number `eq`, `not`, `in`, `not_in`, `lt`, `lte`, `gt`, `gte`, `between`, `not_between`; boolean `eq`, `not`; date `eq`, `not`, `lt`, `lte`, `gt`, `gte`; `folderId` `eq`. No operators were removed in Task 12.
  - Date `eq` and `not` need a full ISO datetime (a date-only string matches nothing, and `not` then matches everything). `lt`, `lte`, `gt`, `gte` accept date-only strings. The admin date input needs a datetime for `eq` / `not`.
  - `describe({ modelId })` returns `{ fields: [{ id, label, valueType, operators, sortable, options? }], maxLimit: 100 }`, same shape as `wbPageList`. `folderId` and the dates `createdOn`, `firstPublishedOn`, `lastPublishedOn` are always listed. Model fields named `location`, `published`, `latest` or `wbyDeleted` are not listed and not filterable in menus (CMS storage reinterprets those keys). A model field named `folderId` or one of the three dates is not listed either.
  - `cmsModel.describe()` (no model id) lists the eligible models for the pickers, with the caller's access.
  - Raw-mode errors are `[{ path, message }]`; the codes `fieldRemoved`, `operatorNotAllowed`, `fieldTypeChanged` follow the closed api-core union.
  - The settings placeholder and preview endpoints take their model, entry and language through `context`: `modelId` (optional for entry default templates: without it the generic keys are listed and a preview returns `missingValue` for `modelId`), `entryId` (optional: the latest published entry is used) and `language`. Reasons: `invalidTemplate`, `missingValue`, `noEntry`, plus the engine's. A preview returns the template's warnings too.
- Eligible models (Decision 4): not private, not singleton (tag `singleEntry`), publishing enabled (no `$publishing:false` tag). A node or list that points at another model is never read and is not live.
- Access rule (Decision 3 and review 2, replaced): Menus are not per-user. Saving a node checks only that its model is eligible and (for lists) that the query is valid; it does not check the editor's CMS access. Per-user menus are custom work: a project registers its own node type (as the Website Builder and CMS bridges do) and loads content with per-user permissions there. Admin read endpoints (`describe`, placeholders, preview) use the editor's normal CMS permissions. (User decision, 2026-12-04.)
- The admin finds a node's effective CMS template from `getMenuEffectiveSettings.levels`: if the node override key is set (`source(key) === "node"`) it wins; otherwise walk the levels, node level skipped, taking `cms.models.<modelId>.<kind>UrlTemplate` if present, else `cms.<kind>UrlTemplate`; the first level that has either wins. No endpoint returns the effective template.
- Picked URL templates are checked again at resolve time: a stored template that skipped validation (plan 6 sync writes) gives no URL.
- The list preview endpoint and its count (Decision 7) go to plan 7. `ref` fields and multi-value filters are later work.
- OpenSearch / SQL (Task 12 and 16): `listPublishedCmsEntries` and the end-to-end build test pass on DynamoDB, OpenSearch and SQL, and an empty result counted as a failure on OpenSearch. The OpenSearch staleness note of plan 4 applies to `cmsEntryList` too: `expand` reads the search index, which updates asynchronously. Still open in the build pipeline.
- Plan 6: `mapToLanguage` returns the data unchanged for all three CMS types.
- Final review of plan 5: the list where/sort mapping is copied twice; extract a bridge use case "readable entry ids for a query" if a second caller needs it. The model eligibility gate now goes through the internal `ListNavigationModels` use case.
- Final review of plan 5: normalise date values (`new Date(v).toISOString()`) in the list repository, so date-only input works with the plan 7 date input.
- `.oxfmtrc.json` ignores `**/build/`, so the `__tests__/build` dirs of `navigation-menus`, `navigation-menus-wb` and `navigation-menus-cms` are never formatted. `navigation-menus-cms` was formatted by hand; the other two still need it.

## OpenSearch verification (2026-12-04)

With a local OpenSearch available, the open OpenSearch runs from plans 1, 3 and 4 were done with `yarn test:os`, one file at a time. All pass: `api-headless-cms/__tests__/contentAPI/fields/searchableJson.read.test.ts` (22), `navigation-menus-wb` `listPublishedPages` (16), `listPageTranslations` (12), `wbPageListNodeType` (22), `build/websiteBuilderNodes` (2), and `navigation-menus` `build/watchTrigger` (5), `build/triggerGroupBuild` (13), `build/lifecycleTriggers` (8), `build/rebuildAll` (8), `useCases/createMenu` (8), `useCases/getListMenus` (19), `useCases/publishMenu` (20), `graphql/menus` (22). The earlier "OpenSearch not run" notes in this file are resolved by this. The OpenSearch staleness note (list reads see the index after a short delay) stays open: tests do not exercise it.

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

## Designer answers for plan 7 (2026-12-05)

Answers file: `docs/.bruno/specs/2026-12-05-navigation-menus-7a-design-answers.md`. Answers 1–13 and the list parts of 12 and 16 are applied in plan 7a.

- 7b (answer 14): rejected save, third cause (`NAVIGATION_MENU_STALE` cause `publish`), same dialog: title "Your changes weren't saved"; body "This menu was published or unpublished after you opened it. Reload to get its current state. Your unsaved edits are listed below so you can redo them."; actions Copy my edits / **Reload menu**.
- 7e (answer 15): no "Sync activity" tab; the Language copies drawer has no tabs and shows the copies list directly.
- 7e (answer 16): in the Language copies drawer a live publish-mode copy with untranslated titles shows a warning Tag "Live with n untranslated titles" on its line (7a renders the list's "n to translate"). It counts toward "Needs attention" only with missing translations.
- 7e (answer 12): a stopped duplicate gets a ghost xsmall "Retry" button in its status cell next to the "Duplication incomplete" Tag (7a renders the Tag), and "Retry duplicate" as the first row menu item, followed by Delete; the row opens in the editor only after duplication finishes. admin-ui `Button` sizes are `sm`–`xl` (no xsmall): ask the designer in 7e.
- 7b–7e (answer 1): row menu order Open; Menu settings (7d); Language copies, originals only (7e); Rebuild (7b); separator; Duplicate as new menu (7e); Detach, copies only (7e); separator; Delete (destructive, last). 7a ships Open and Delete; each plan adds its item in that place.
- Plan later (answer 9): add a Navigation glyph to `@webiny/icons` (the DS icon set has "nav-action", the code set does not); until then the nav uses `account_tree`.

## Notes from plan 7b into 7c–7e

### The `NodeType` registry contract (plan 7b Decision 4)

- `NavigationMenusConfig.NodeType` now takes `type`, `icon`, `description` (7a) and `form`, `titleRequired`, `linkless`, `defaultData`. `form` is a `React.ComponentType<NodeDataFormProps>` for the node's `data`. `titleRequired(node)` defaults to `() => true` once a type is registered. `linkless` defaults to `false` and hides "Open in new tab". `defaultData()` defaults to `() => ({})`; changing a node's type resets `data` to the new type's `defaultData()`.
- `NodeDataFormProps` is the form's whole contract: the `node`, its `data`, `onChange`, `errors` (keyed by the `data.<x>` issue path tail; keys may be nested paths such as `where.x`, so pass whole keys) and `readOnly`. Check `src/admin/config` for the exact shape before writing a bridge form.
- Children are allowed unless the server type `expands` or the type is unknown. A type the server lists but the admin has no registration for (a bridge whose admin lands in 7c) is listed in "Add node" and the "Node type" select with the server label, the generic `category.svg` icon and no description. Its node shows "This node type has no form in the admin yet." and stays editable otherwise; Title is not marked required.
- Core registrations (`group`, `external`) are rendered by the package's own admin extension (`CoreNodeTypes`).
- User decision (2026-12-05): the public admin export and the public name of the editor node type come in 7c. 7b creates no `src/exports/admin` file and changes nothing outside `packages/navigation-menus`. 7c adds `src/exports/admin/navigation-menus.ts`, the `packages/webiny` admin entry and `exports`, both tsconfigs and `dependency-versions/references.json`, as `b55910194c` did for the API, plus an export test of the value keys. It exports `NodeTypeConfig`, `NodeDataFormProps` and the editor node type. `EditorNode` is the internal name; api-core has `NavigationMenuNode` for the same shape, and 7c decides the public name.
- `previewListNodes` returns `totalCount`; 7b keeps it in the DTO unused, for 7c's form preview ("12 of 17 matching").

### Generated rows

- The editor calls `previewListNodes` once for all list nodes of the working tree (first `MAX_LIST_NODES` in display order), only with `canEdit("menu")`. Refresh points: load, after each adopted save, after a quiet reload. Not on every edit, so a list node edited in the form shows stale generated rows until the next save. 7c's form preview covers the live case.
- Previews also run in a revision view with `canEdit`, so they show that revision's generated rows (intended).
- A preview of a list node whose query is no longer valid shows a "Query invalid" Tag from `queryError`.

### Revisions

- Older revisions open read-only (`revision=<id>` route param). There is no branch-from-revision operation: to go back, roll back (Publish on an older revision) and edit the latest. Spec 5.12 says so in one line.
- The toolbar status Tag shows the viewed revision's own status. Publish and unpublish use the latest revision's token. A rollback or unpublish of a copy in sync mode `publish` or `publishWhenTranslated` confirms first and switches the copy to Draft mode.
- Deleting the latest revision reloads the editor with the current route params.
- Quiet reload (user decision, plan 7b Decision 5): when the build status turns from building to not building, the editor of the latest revision reads the latest revision again with one `getMenu`, without the loading overlay and without a dialog. It runs only when the editor is clean, no save, publish, rollback or unpublish is running and no dialog is open; a revision view and a dirty editor are never reloaded. The same conditions are checked again when the read returns, and the result is dropped when the token changed meanwhile (a publish adopted a newer one), the working tree changed or a newer load started. An adopted result replaces menu, group, record, token and both trees as a save does (selection and open state kept by id), then the generated rows are previewed again. A failed read changes nothing. An open revisions drawer is not read again (final review M3, parked).
- A revision written by sync carries the triggering user as `savedBy`, so 7b cannot tell it from an editor save. 7e needs a source for it (a marker on the revision or the sync state) to word those rows in the drawer.

### For 7d

- Menu title editing moves to 7d: `setTitle`, the "Menu title" item of the unsaved-edit list and `title` in the save input. 7b never edits or sends the menu title.
- 7d may add an optional `settings` override to `previewListNodes` (see the 7a notes).

### For 7e

- The mode-switch toast has an action "Change mode" that lands with the copies drawer.
- The "Rebuild" row action of the menu list is in place (7b), so 7e's items go around it as in answer 1.

### For 7f

- The copy editor needs: the kept `tombstones` of the editor state for "Deleted in this copy" and restore; a source for sync-written revisions (above); the toolbar sync mode `Select` and "Sync now"; the progress strip, flagged filter, bulk and per-node "Mark as translated", and the "Moved by sync" dismiss. 7b shows the flags read-only.

### Code size

- `MenuEditorPresenter.ts` is 1,443 lines after the 7b final fix wave (1,430 at the end of Task 23). The sub-presenters (build, revisions, generated, node form) already left it; the quiet reload and the revision writes (`publishRevision`, `unpublish`, `confirmModeSwitch`, `deleteRevision`, `writeRevision`) are separable collaborators, and the node command and dialog parts can follow. Plan the split before 7c–7e add to the file.

### Dev check (7b)

Deployed API and Admin to dev and ran the seed (prefix `seed7b`; the editor menu with an unknown `legacyWidget` node publishes and copies to `de`). Checked in the browser: the editor in the admin layout, a 4-level tree, expand / collapse, the unknown-type row, the Hidden tag and collapsed counts, the node form (type, URL, title, open in new tab, visible, breadcrumb), the server URL validation landing on the field with "Fix errors" on the row and a toast, `Ctrl+S`, the status moving to Changes pending, the "Add node" dialog, keyboard reorder (`Alt+↑`) and indent (`Tab`), Publish with "Building…" / Stop and then "Live · built …" by polling, the revisions drawer, the move confirmation in the `de` copy, the rejected-save dialog (cause `editor`, singular wording) and "Reload menu", and "Rebuild" in the list row menu. Fixed on the way: the node type and language selects showed admin-ui's Reset action (a node type could be cleared). Seen, for the designer: the menu title wraps to two lines in the toolbar and the status Tag truncates ("Publi…", "Changes …"); leaf rows show a chevron (rows that may hold children are droppable, and admin-ui `Tree` draws the trigger for every droppable row); the search input is full width with "Add node" below it; in the node form header the icon sits above the title and the type Tag, "Add child" and the actions float in the header; dev has no languages, so codes show.

Second pass the same day. API on dev with the API key: `previewListNodes` (a `wbPageList` node with the editor menu: no issues, no query error, 0 matches for `en`), `deleteMenuRevision` (published revision refused with `NAVIGATION_MENU_PUBLISHED_REVISION_DELETE`, draft deleted), `unpublishMenu` (an old token rejected with `NAVIGATION_MENU_STALE` cause `editor`, the current one unpublishes and the token's `publishedRevisionId` becomes null), `rebuildMenu` then `stopMenuBuild` (`building` true, then false with `outdated` true). UI: the toolbar shows "Stopped · live menu not updated" after that Stop; delete of a node with children confirms ("It has 4 nodes under it."); "Open" on revision 1 shows the read-only view (info alert with "Open latest", no Save, no "Add node", disabled fields); "Publish" on revision 1 rolls back (revision 1 Published, revision 2 Unpublished, build starts); in the `de` copy, publish then unpublish opens "Unpublish de?" with the Draft-mode text, and confirming shows the toast "Sync mode is now Draft" / "Unpublishing stopped automatic publishing for de."; Publish is disabled while the resulting build runs.

Third pass (user report: a build "keeps spinning" and shows "Not built" after a refresh). The build task works: the step function runs finished SUCCEEDED and a published menu rebuilt. The causes were in the admin: Rebuild was offered for menus with nothing published (a build only builds the published revision, so nothing changes); the list read the summaries once after Rebuild and never again; the list's Build cell stacked the `Loader` above "Building…" and grew the row. Fixed: Rebuild disabled with "Publish the menu first." (placeholder) in the list row menu and in the editor; the list re-reads every 5 s while a row is building or a duplicate runs; the Build cell shows a one-line `Tag` "Building…" / "Duplicating… n of m" (`neutral-muted`, placeholder for the designer, replacing the design's `Loader`). Checked on dev: the draft's Rebuild is disabled with the reason in both places; a published menu's Rebuild shows "Building…" and turns into "Built just now" without a refresh.

Design comparison (2026-12-06): the rendered `Main`, `ChooseType` and `States` artboards were compared with the editor at the same sizes; the toolbar, panel headers, node form header, two-column fields, switches, footer and dialog details were aligned with existing admin-ui / app-admin props. Gaps that need the designer or an admin-ui change: no guide lines in admin-ui `Tree`; no error / tinted row in `Tree.Item` for unknown types; tags shrink to empty boxes in narrow tree rows (`Tag` and `Text` have no shrink / truncate props); app-admin `RightPanel` has no subtle background; `Select` has no width prop (the language switcher sits centred in the toolbar instead of after the status tag); `HeaderBar` does not wrap its end group at narrow widths; `Card` is used for the node form header and the tree panel header (shadow instead of the design's border, no header divider) because `SimpleFormHeader` and `ListView.Header` lack a description and inline icon; the design pairs "Node type" with "Model", but a type's data form is one component; the build progress count and the language names ("English (US)") need data the API does not give on dev.

Build status by websocket (user decision 2026-12-06): Rebuild and Publish mark the group as building in the admin's state at once (no list reload); the group build task sends one `record.changed` message (`type: "navigationMenus.build"`, `id: groupKey`, `change: "updated"`, `identityId` = the task's creator) through api-core `NotifyRecordChangeUseCase` when its run ends (`BuildGroupTask.ts`); `SendToIdentity` reaches every open connection of that identity, so all of the user's tabs update, also tabs that never clicked Rebuild. The list re-reads the summaries quietly (no loading state; search, filters, sort and expanded groups stay) and the editor re-reads `getMenuBuildStatus` for its group. The 5 s polling is gone; a quiet 60 s fallback runs only while something shows as building or duplicating. Accepted limits: when another user's task already owns the group, the message goes to that task's creator and the requester's tabs catch up at the fallback; a task that stops at its iteration limit sends nothing (fallback); `DuplicateGroupTask` sends no message (fallback); api-core `NotifyRecordChangeUseCase` drops a failed send without a log. Checked on dev with two tabs: the clicking tab showed "Building…" at once and both tabs showed "Built just now" within 10 s, each keeping its own search.

### Open designer questions (raised during 7b, to send through design-ask)

Texts marked "placeholder" in the 7b plan (Decisions 4, 6–20, 23 and Tasks 8, 11–13, 15–21) are collected here by group; every one is a stated guess until the designer answers. Named: "Move up", "Move down", "Indent", "Outdent", "Revision <version>", "Revision actions", the revision action labels and delete reasons (the dirty latest included), "Not built", "Any language · original", "You are not allowed to rebuild menus.", "Clear the search to move nodes.", "Nothing to publish: the latest revision is live.", "Open the latest revision to publish.", "This node type has no form in the admin yet.", the type-change refusal title and body, the "Generated" Tag (`neutral-light`), the singular "Your 1 unsaved edit is listed below so you can redo it.", the "This menu changed" variant.

1. Rejected action with no unsaved edits (publish, unpublish, rollback, delete): title and body. The singular "1 unsaved edit" sentence.
2. Type change: the text that says what is lost, and its actions.
3. Collapsed list node: Tag "<n> generated" as on "News". "Show all (n)" on the fifth generated row (artboard) or as its own row (plan).
4. Unknown-type row: admin-ui `Tree` has no error row; the text for 0 children. The Tag variants `neutral-ghost-muted` and `neutral-outline` are not in admin-ui: which existing ones.
5. Language in sentences: the artboards say "English" and "the German website" beside "Deutsch (de-DE)" in titles; the languages API has one `name` and a `code`.
6. Unpublish and rollback of an original: no confirmation is designed; one click removes or replaces the live menu.
7. Revisions drawer: no artboard. Row content, status wording, a revision written by sync (not detectable from `savedBy`), the actions and their order.
8. Tab / Shift+Tab as indent / outdent takes over focus movement inside the tree: how the keyboard user leaves the tree.
9. Drag and keyboard moves while the search filter is on: off with a reason (plan), or allowed.
10. Build status after a reload when the last build was stopped or did not finish: "Stopped · live menu not updated" for both (plan, from `outdated`), or a second wording.
11. "<live> of <total> live" when a language was never published (plan: excluded from `total`).

Also from the rulings:

- Breadcrumb placement: muted `Text` at the top of the form content (`SimpleFormHeader` has no description prop); the artboard puts it in the header.
- "Turned off" tooltip on disabled "Add node" list items: a disabled `List.Item` blocks hover, so the reason stays in the description and the tooltip is missing.
- Build progress count: the artboard's "3 of 5 languages" has no API data; shown without the count.
- The "change position" link of the "Add node" dialog is left out.
- Per-node "Changed by" footer of the node form: not built.
- Empty tree state (a menu with no nodes) and preview error state (the preview call fails): no design.
- Publish saves first when the editor is dirty, one click, and publishes the saved revision.
- A stale `sync` rejection has no time (the error does not carry one), so the artboard's "30 s ago" is dropped.
- No success toast after unpublish or rollback; the text is the designer's.
- No required marker on custom fields (Decision 9: the client carries the `required` marker only).
- A revision written by sync cannot be detected (see Revisions).

### Designer answer: node form footer (2026-12-07)

- The "Node <id> · Changed by …" footer under the node form is removed: the API keeps no per-node change history and a 32-character id is noise.
- "Copy node id" is in the node ⋯ menu (form header and tree row), after the editing actions and before the separator, so Delete stays last. It copies the full id and shows the toast "Node id copied".
- Menu-level history stays under Revisions.

### Parked minor items (7b)

- Per-task review minors are in `.superpowers/sdd/2026-12-05-navigation-menus-7b-menu-editor/task-*-review.md` (local, not tracked): for example the form rebuilt twice on save, "1 nodes" in the Decision 19 text, stale and build details stacking in one dialog, the language `Select` without an accessible name, a rebuild of a vanished list row toasting success.

## Notes from plan 7a into 7b–7e

### API additions (all under `navigationMenus`, responses `{ data, error: NavigationMenuError }`)

- `listMenuSummaries`: needs `canRead("menu")`. Returns `{ items, truncated }`, at most `MAX_MENU_SUMMARIES = 1000` menus, in seven batched storage calls whatever the menu count (plus one task read when a loaded group is duplicating). Per menu: `menuId`, `title`, `language`, `status`, `version`, `savedOn`, `savedBy`, `modifiedBySync`, `groupId`, `slug`, `isRoot`, `rootMenuId`, `copyCount` (roots only, may be low on OpenSearch), `syncMode`, `publishedRevisionId`, `changesPending`, `slugConflict`, `duplicating`, `duplicate { created, total, running }`, `build { building, builtAt, error, failedLanguages, languages }`, `issues`, `translation` (copies only), `syncError`, `needsAttention`. Search, filters, sort and grouping run in the admin over this set. A cut-off set shows a truncation `Alert`.
- `previewListNodes(input: { menuId, language, nodes })`: needs `canEdit("menu")`, the same as saving, because it runs filtered reads through `expand`, which reads without authorization. 1 to `MAX_LIST_NODES` (20) unsaved list nodes; returns per node the generated nodes (title, URL or reason `noUrl` / `unsafeUrl`), `totalCount` (null when the type reports none), `queryError` and validator `issues`. One call serves the 7c form preview and the 7b tree's generated rows; a read-only user does not see generated rows in the tree. With `menuId` the saved menu settings apply and unsaved drawer edits are not seen: 7d adds an optional preview `settings` override if it needs one. The preview does not call `resolve`, so a list that is no longer live (for example a CMS model that is no longer navigation-eligible) shows 0 items without a `notLive` flag; 7c decides whether to add it. Its context construction (about 15 lines) duplicates `MenuBuilder`: extract it when either is touched next.
- `getCodeChanges`: needs `canRead("settings")`. Returns `builtMenus`, `outdatedMenus`, `changes` (union per part, names merged and unique) and `truncated`. It scans one page of up to `MAX_CODE_CHANGE_SCAN = 500` builds. Known limit: node-type contributions (CMS model hashes) are compared over the keys stored in each build only, so a model that became used after the build shows up only after that menu rebuilds; node types and node fields are compared against the menu's published tree too.
- `NavigationNodeExpansion.totalCount` (api-core, optional) is filled from the list meta by `wbPageList` and `cmsEntryList`.
- Sync state gains `systemSavedOn`; a summary is `modifiedBySync` when it equals the latest revision's `savedOn`. Known limits (Decision 4): a draft-mode crash after the stamped write is not healed (`systemSavedOn` stays stale), and an editor save between a crash and the heal is recorded as a system write.

### Measured cost

- `listMenuSummaries`, 1000 menus x 200 nodes with builds: 741 ms, +125.6 MB heap (Task 4).
- `getCodeChanges`, 500 builds x 200 nodes: 203 ms, +41.7 MB heap (Task 7).
- No budget action was taken: caps stay at 1000 and 500. The measure files are skipped unless `NAV_MENUS_MEASURE` is set.

### OpenSearch outcomes (`yarn test:os`, one file each)

- Task 4, `listMenuSummaries.test.ts`: 10 of 10 pass on OpenSearch.
- Tasks 9 and 10, the bridge list tests (`totalCount` in `navigation-menus-cms` and `navigation-menus-wb`): green on DynamoDB and OpenSearch.
- The `copyCount` and OpenSearch index lag caveats (a copy listed before its root, a low `copyCount`) are covered by the server delete check; they are not test-measured on OpenSearch.

### Admin contracts for 7b and 7d

- `NavigationMenusConfig` (inside `@webiny/navigation-menus`, `src/admin/config`; nothing navigation-menus-related is in `app-admin`) exposes `NodeType` (`type`, `icon`, `description`) and `SettingsField` (`settingKey`, exact or with `*` segments), read with `useNavigationMenusConfig()`. 7a ships registration only. 7b adds the node form component prop (and the public export `src/exports/admin/navigation-menus.ts`); 7d adds the settings input component prop. Bridges register from their own `Admin.Extension` from 7c on and then depend on `@webiny/navigation-menus` at runtime.
- `NavigationMenusWithConfig` renders no children until a registration flushes (shared `createConfigurableComponent` behavior). 7b mounts it around the editor only and ships the core node type registrations (`group`, `external`) from the package's own admin extension.
- `Routes` (`src/admin/routes.ts`): `List` `/navigation/menus`, `Editor` `/navigation/menus/editor` (required `menuId`, optional `language`), `Settings` `/navigation/settings`. Editor and settings render a placeholder until 7b and 7d. The "New menu" dialog opens the editor with the new `menuId` after create, so 7b replaces the placeholder behind that route.
- Navigation settings in the main menu (user decision 2026-12-07, overrides the `Settings` artboard and the 7a note): everything navigation-related sits under the root "Navigation" item, which becomes a group with "Menus" (the menu list) and "Settings" (the settings screen); no entry under the global Settings item. Lands with the settings screen in 7d; the menu list cog stays. Designer note: the artboards show "Settings → Navigation" and a childless "Navigation" item.
- 7d code-changed banner: wording and data come from `getCodeChanges`. Open question for the designer: whether the banner shows the deploy date and a "Rebuild all n menus" count (`outdatedMenus`).
- 7e: Retry ("Retry" ghost button in the status cell next to the "Duplication incomplete" Tag, and "Retry duplicate" first in the row menu) and delete of a stopped duplicate. 7a renders only the Tag and already allows Delete on a stopped duplicate. The blocked-delete dialog's copy status line is parked for 7e.
- Row menu order (designer answer 1): see "Designer answers for plan 7". 7a ships Open and Delete.
- Gateways call the API through `MainGraphQLClient` (as `background-tasks` `UpdateBackgroundTaskSettingsGateway`) and throw `NavigationMenuGatewayError` carrying the API `code` and `data`; presenters branch on `code`. The SDK gets no admin methods. 7b to 7e follow this.
- Admin test command: node `yarn test:ddb packages/navigation-menus/src/admin/<path>.test.ts`, jsdom `yarn test:ddb packages/navigation-menus/src/admin/<path>.test.tsx` (docblock `// @vitest-environment jsdom`); the package's unchanged `vitest.config.ts` works. The path is a substring filter, so a `.test.ts` and a `.test.tsx` never share a base name.
- Deployed seed: `packages/navigation-menus/__tests__/deployed/seedMenuListStates.ts` with a README (run with `WEBINY_API_URL`, `WEBINY_API_KEY`, optional `--prefix`; no credentials in the repo). It seeds the states the public API reaches; a failed language, a duplicating group and a slug conflict are not seedable and are covered by tests.

### Decisions 1–13 of the 7a plan

Accepted as written: 1 (list data, cap 1000), 2 (needs attention), 3 (Building from the owner heartbeat), 4 (sync as last modifier, with the known limits above), 5 (code-change status), 6 (list preview, `canEdit("menu")`), 7 (`MainGraphQLClient`, gateway errors), 8 (extension point in `@webiny/navigation-menus`; spec 5.5 amended), 9 (routes and nav), 10 (list layout), 11 (delete), 12 (deployed seed), 13 (empty state and permissions wording).
Changed or ruled during execution:
- Decision 1 gained `duplicate.running` (Task 5, `BuildTaskStatus.listActive`) for the stopped-duplicate status; `listActive` returns a `Result` and the use case treats a duplicating group as running when the read fails.
- Decision 2: "needs attention" for an original also counts a build failure in any group language, derived in the admin from `failedLanguages` (designer answer 8); a status filter filters by lifecycle only, attention is separate.
- Decision 11: a stopped duplicate is deletable (designer answer 12, overriding the task brief).
- The "New menu" dialog (designer answer 3) was added to 7a as Task 20.

### Open designer questions (raised during 7a, to send through design-ask)

- "Duplication incomplete" Tag variant; disabled Open tooltip text for duplicating rows.
- Language filter label; blocked-dialog wording for one copy; expand toggle labels "Show / Hide language copies" (admin-ui `DataTable` hardcodes Expand / Collapse).
- List load error state; filtered-empty state.
- "New menu": wording for an invalid identifier, a failed identifier check and a failed create.
- 7d: code-changed banner (deploy date, "Rebuild all n menus").
- 7e: admin-ui `Button` has no xsmall size for Retry.

- From the dev check: a search with no match shows an empty table and the footer only (no "no results" message); the delete confirmation for a copy shows the original's title (copies share it) and no language; the generic permissions renderer says "Publishing-related actions that can be performed on entries." for menus.

### Dev check (2026-12-05)

Deployed API and Admin to dev, seeded with prefix `seed7a`, checked in the browser: nav entry, list in the admin layout, group expand / collapse, status filters (Draft, Published, Changes pending, Needs attention), language filters (a copy-only match keeps its original as muted context), search by slug and title, New menu dialog (identifier follows the title, taken / Available, Create opens the editor placeholder), delete of a copy (stays gone after a reload), the blocked dialog on the original, the permissions section. Fixed on the way: seed node ids shorter than 6 characters; language filter options empty when the language list loads empty (dev has no languages; codes menus use are now always offered); Status filter cut off (app-admin `Filters` entries take an optional `span`); Status column too narrow for "Changes pending"; permission entity titles "Menus" and "Settings" (were "menu" and "settings").

### Parked minor items (final wave)

- Summary helper tests: multi-category node issue case; token without `heartbeatAt`.
- `BuildFingerprint`: `nodeFields` / `settings` checks repeated between `diff` and `diffStored`; a test for a changed hash of a used type.
- `getCodeChanges`: weak "one menu changed" fixture; no use-case-level subset-models test.
- Blocked dialog: an unknown copy id has an empty language label.
- Menu list views: the disabled-reason `sr-only` span sits inside `role=menu` as a non-item child; `Tooltip` `side` prop lost; `ProgressBar` label "Translated" cannot be set.
- "New menu": early return for an unchanged slug re-check; no retry after a failed check; silent language load failure.
- Fixed in the 7a final fix wave: `getCodeChanges` changes sorted by part; row state tests (null duplicate, duplicating beats broken on a copy, rounding); blocked dialog falls back to confirm when no copy is loaded or left; "New menu" ignores close while creating and submits on Enter.
- Branch-wide naming (resolved in the 7a final fix wave): no `Impl` / `Abstraction` suffix on exports, files or test classes; non-exported implementation classes follow the package convention (`…Impl`). The 7a plan's Global Constraints say so. `TRANSPORT_ERROR_CODE` is exported once from `src/admin/domain/NavigationMenuGatewayError.ts`.

## Notes from plan 6 into plan 7

### GraphQL operations (all under `navigationMenus`, responses `{ data, error: NavigationMenuError }`)

Queries (permission `canRead`):
- `previewMenuCopy(menuId, language)` returns `{ nodes, mapped, missingTranslation, needsTranslation, languageTaken }`: the clone preflight, a dry run of `mapToLanguage` (Task 9). The language check runs after mapping, so a mapper failure wins over "taken".
- `getMenuCopies(menuId)` returns `{ rootMenuId, copies: [{ menuId, title, language, status, syncMode, sourceHasChanges, syncPending, syncRecommended, publishPending, flags: { nodes, needsTranslation, missingTranslation }, syncError }] }` (Task 23). `syncError` is a build error shape.
- `getMenuSourceChanges(menuId)` returns `[{ kind, sourceNodeId, nodeId, title }]`, kinds added, moved, renamed, relinked and removed (Task 24).
- `checkMenuSlug(slug, groupId?)` returns `{ available, takenBy: { groupId, rootMenuId, ... } }`, the as-you-type check (Task 25).
- `getMenuGroupDuplicateStatus(groupId)` returns `{ duplicating, running, created, total }` (Task 29).

Mutations:
- `createMenuCopy(input: { menuId, language, syncMode? })` (`canCreate`; a publishing mode also needs `canPublish`; Task 8). Returns the write result.
- `changeMenuSyncMode(menuId, syncMode)` (`canEdit`; `canPublish` for publishing modes; Task 20).
- `syncMenuCopy(menuId)`, "Sync now" (`canEdit`; Task 21). Returns a boolean: the sync itself runs in the next build.
- `restoreMenuNodes(menuId, nodeIds, token)` (`canEdit`; Task 21). Returns the write result and requests a forced sync.
- `detachMenuCopy(menuId, slug)` (`canEdit`; Task 25) returns the new group.
- `duplicateMenuGroup(menuId, slug, title)` and `retryMenuGroupDuplicate(groupId)` (`canCreate`; Tasks 29, 30).
- `NavigationMenuGroup` and `NavigationMenuListItem` carry `duplicating: Boolean!`. A duplicating group refuses only a slug change (`NAVIGATION_MENU_DUPLICATING`, Decision 5); the admin makes everything else read-only.

`syncModeChanged`: the write result of `publishMenu` and `unpublishMenu` sets `syncModeChanged: "draft"` when the request switched a publishing copy to `draft` (spec 5.9). The admin says so after the action.

### Stale errors and sync errors

- `NAVIGATION_MENU_STALE` carries `data: { cause, savedBy?, savedOn? }` with cause `sync`, `editor` or `publish`. The UI brief section 8 words only two of them; `publish` needs a third wording. Answered 2026-12-05 (designer answer 14): see "Designer answers for plan 7".
- Revisions written by the build task carry the task identity's `savedBy` (`Transformers/NavigationMenuTransformer/NavigationMenuTransformer.ts:30-34`). The admin must not show it as the last editor.
- `getMenuCopies` drives the copies drawer and "n to translate". The menu list has no translation counts yet; add them there if the design wants them.
- The brief's "Sync activity" tab has no API. Answered 2026-12-05 (designer answer 15): the tab is dropped.
- The client clears `needsTranslation`, `changedBySync` and `movedBySync` only with an explicit `false`; an omitted flag is kept. The UI must never put children under a tombstone (`excludedFromSync`): the merge drops them.
- `getMenuSourceChanges` does not preview `missingTranslation` re-maps (the plan skipped them on purpose); a node may change in the next sync without being listed.
- An untranslated `publish` copy keeps the old source title live (flagged `needsTranslation`) after a root rename, because the copy keeps its own text (spec 5.9). Answered 2026-12-05 (designer answer 16): acceptable, made visible.
- `wbPage.mapToLanguage` reads a list query (`navigation-menus-wb/src/api/features/ListPageTranslations/ListPageTranslationsRepository.ts:37-65`). On OpenSearch a build triggered by a translation's publish can miss it, so `missingTranslation` re-maps and `publishWhenTranslated` wait for the next build.
- A sync result larger than `MAX_TOTAL_NODES` (2000, source plus copy-only nodes) fails validation on every pass and is recorded in `syncErrors`; the cap also applies to system writes.

### Decisions 1-5 (accepted 2026-12-04)

1. The server owns the sync fields on editor saves (`mergeEditorSyncFields`); the client can only clear the three flags, never set them; deleting a source-linked node leaves a tombstone, only restore removes it.
2. Permissions: clone `canCreate`; mode switch, sync now, restore, detach `canEdit`; publishing modes also `canPublish`; duplicate and retry `canCreate`; new queries `canRead`. Sync writes are system writes.
3. `sourceTitleBefore` comes from the source revision whose `menuTreeHash` equals `lastSyncedSourceHash`, read once per pass; none found means no "was" text.
4. Page lists copied into the default language drop a leading language code instead of adding one. Limitation: a project whose original pages are not in the default language still needs a manual edit.
5. A duplicating group blocks only its slug change.

### Rulings made during execution

- Clone and preview require `canRead` on the root (stricter than Decision 2; a create-only user cannot clone).
- Create and update run a structural validator pass (shape, structural depth, duplicate ids, size cap) on the raw client tree before `mergeEditorSyncFields`; a tombstone with children is a shape issue in every mode. `MAX_TOTAL_NODES = 2000` is a hard cap, including system mode.
- Tombstones keep the id-pattern check. Restore runs the structure validator on the resulting tree, with no merge.
- The shared lookup `MenuSlugOwner` serves create, change slug, detach, slug check and duplicate. `PrepareMenuCopy` (read, map, clone) serves clone and preview. The sync step is split into `features/SyncCopyInBuild`.
- `publishWhenTranslated` re-reads the copy's latest revision by id right before publishing, so a flagged draft is never published.
- A node linked to the same source node twice keeps the first link; the duplicates stay copy-only. A source-ungrouped child under a tombstoned source still reports as renamed or relinked in the diff, because sync updates its content.
- A system write never overwrites an editor save made after the pass read the copy (the write is checked against the base).

### OpenSearch outcomes (`yarn test:os`, one file each)

Task 7 (`GroupMembers`) 19/19, Task 8 (clone) 10/10, Task 19 (re-map, sync) 30/30, Task 20 (mode switches) 13/13, Task 25 (detach, slug) 9/9, Task 32 (end-to-end language copies) `navigation-menus` 1/1 and `navigation-menus-wb` 2/2. All pass. A double-submitted create, detach or duplicate with the same slug on OpenSearch stays deferred (see the plan 6 plan file).

### Pre-existing, not plan 6

`yarn check:test:types -p api-core --report cli` reports 17 errors in nine test files (`tenantIsolation`, `security/*`, `idp/*`, `ai/AiSdkTools`, `keyValueStore`). Plan 6 changed nothing under `packages/api-core`. Not fixed here.

### Final review fixes (2026-12-05)

Fixed after the whole-branch review (commits `8a719fc712`..`de4ce317ab`):

- I1: duplicate writes the root, its record, then the group. The group holds the slug and makes the root a visible `duplicating` root, so it is written last: a failure before it leaves a half-written root that holds no slug (listed without a group, deletable); a failure after it is healed by Retry. The duplicate task does not create the root or its record: with this order they always exist when the group does.
- I2: the sync step re-reads the owner record before creating a copy's sync state and before recording the source hash of a sync that changed nothing; not ours means released.
- M1: `systemWatchIds` — a sync write of a copy without a build replaces the ids with the written tree's; the build of a copy also watches the copy's latest tree, so an unpublished synced draft (flagged `publishWhenTranslated`) keeps its ids.
- M2 tombstones watch nothing; M3 `syncErrors` messages name the first five issues plus "(+N more)"; M7 `GetMenuCopies` reads its maps with `Object.hasOwn`; M8 one `DEFAULT_SYNC_MODE` (`domain/defaultSyncMode.ts`) used by clone, copy status and the sync step; M9 restore caps `nodeIds` at `MAX_TOTAL_NODES`; M12 duplicate needs read as well as create.
- Parked fix-now: `TriggerGroupBuild` exhaustion error names the request menus (touched, deleted, sync maps); `MenuWriteBase` lives in `domain/MenuWriteBase.ts`; plan 6 test classes drop the `Impl` suffix (pre-existing ones from plans 1-5 stay).

Final review plan-later items:
- M4: `duplicating` can stick. The duplicate request's `duplicateTaskId` write and the task's `duplicating: false` write are racing read-merge-writes on the group record; for a group with no copies the request can overwrite the task's clear. Retry heals it.
- M5: an editor unpublish or rollback of a copy in a publishing mode switches it to `draft` before the repository call; if that call fails, the copy stays published in `draft` mode and the client never sees `syncModeChanged`. Revert the mode on failure, or accept.
- M6: `DuplicateGroupTask` re-reads the group once per slice of 10 (a storage call in a loop outside the accepted exception). The final `groups.update` already handles a deleted group, so the per-slice read could go.
- M10: a half-done detach (group created, settings update failed) followed by a delete of the copy instead of a retry leaves group `<menuId>` holding its slug. A sweep in "Rebuild all" would clean it.
- M11: duplicate publishes no `NavigationMenuAfterCreateEvent` for the new root or the task-created copies, unlike create and clone. Confirm no listener depends on it.
- `UpdateMenuUseCase` compares `record.syncMode === "publishWhenTranslated"` without `DEFAULT_SYNC_MODE`, while the sync step treats a missing mode as the default (no current path creates a copy without a mode).
- `CreateMenuUseCase` (pre-plan-6) writes menu, group, record: a record failure leaves a group holding the slug with a root that has no record. Duplicate now writes menu, record, group; align create the same way.
- M13: `MenuRevisionTrees.findByTreeHashes` reads and hashes every root revision when the wanted revision was deleted; one storage call but unbounded CPU on long-lived roots.

### Parked minor items (plan-later)

- Tests missing: undefined-key vs absent-key hash in `copyDomain`; `nodeTextHash` null vs absent translatable field hash differently; `duplicateMenuId` known-answer vector; `syncMode` trigger-failure log; stale unpublish leaving the mode; `publish` to `publishWhenTranslated` switch; `getMenuCopies` with `syncPending` true, `syncError` populated and tombstones excluded; diff edge cases (duplicate-linked, null mapping vs translated, linked under copy-only parent); loser `buildErrors` surviving cleanup; no owner write on a pass without stale entries; root-wins / menuId tiebreak; WB rewrite for `/design/` with a default target, undefined `defaultCode` and the title condition; e2e fr tombstone hold and WB Contact before-state; duplicate task retry failure asserts and the new root's settings.
- Cleanups: `MenuLanguageMapper` double type lookup and non-null assertions; language codes compared case-sensitively (de vs DE) in the clone check; validator `maxDepth` / `maxListNodes` messages quote the constants after the raised limit; `translatableFieldIds` derivation duplicated in Create, Update and `PrepareMenuCopy`; `GroupMembers` re-reads the group request per pass; duplicate import in `BuildGroupTask.ts`; the loser's error is rewritten each pass and an unpublished loser keeps it; `doneMenuIds` edge on a demoted winner; diff and sync tie-break on `moved` with copy-only siblings (cosmetic).
- Duplicate task: an orphan derived menu if the old copy is deleted between iterations; log the old menu id on failures; the duplicate test task-id reset is fragile.
- Restore or update fails after a revision is written when the settings update fails; confirm it is consistent in the branch review.

## Notes from the 7c browser check and the preview change (2026-12-07)

Plans: `2026-12-07-navigation-menus-7c-browser-check-fixes.md` (done), `2026-12-07-navigation-menus-preview-rows-on-expand.md` (done). Plan 7c Task 15 takes these into its designer list.

### Decision 15 (plan 7b) changed: previews load on expand

- Opening a menu runs no list queries. A list node's results load into the tree only when the node is expanded (mouse or ArrowRight), in one batched `previewListNodes` call per expand, save or quiet reload, and only for expanded list nodes. Collapsing drops them; expanding again reads again.
- The rows are a preview, not menu nodes: an info row "Preview from <HH:mm> · may differ from the live menu" with "Refresh", then the rows tagged "Preview". The live menu is the last build; the preview is the query now.
- In-line lists show their preview rows one level in, like children lists (the tree can't draw rows beside a node it collapses).
- Without `canEdit("menu")` list nodes have no expand trigger.
- The node form's preview widget still loads on selection; its "Show all (n)" opens a dialog "<node title> · preview".
- Gone: the show-generated toggle, the generated count in the tree header, the count and "URLs not built" tags on collapsed list rows.

### Editor lifecycle (plan 7b Decision 22 changed)

- One editor presenter per route (`menuId` + `revision`, a React `key` on the scope); no load counter. A write shows `OverlayLoader` ("Saving..." / "Publishing...") over the editor. A `disposed` flag drops a load, quiet reload or revision delete that ends after unmount.

### Designer questions

Collected in "Designer questions (from plan 7c and its follow-ups)" at the end of this file.

### Parked minor items

- OpenSearch caps `aco.listFolders` at 9999 folders; `ListFolderOptions` has no paging.
- The overlay blocks the pointer only; Tab can still reach the language switch and Revisions during a write.
- `GeneratedRowsPresenter.load` applies after dispose (harmless, one presenter per route); `applyMove` and `replaceTree` change `expandedIds` without `applyExpanded`.
- The preview spinner relies on admin-ui `NodeFormatter` spreading `data` after `loading`; the public prop is `Tree` `loadingNodeIds`.
- The admin-ui `Dialog` close icon has no accessible name.

### The form preview loads on request (2026-12-07, plan `2026-12-07-navigation-menus-preview-on-request.md`)

- Selecting a list node runs no query. The widget shows "Load the preview to see what this list returns now." and "Load preview" (placeholders, designer list). After a load, edits re-run it 600 ms after the last change, until another node is selected; coming back is idle again.
- Expanding the node in the tree counts as asking: the widget shows the tree's rows without its own request, also when the tree load lands after the selection.
- Side effect: the form's preview field errors ("Use 100 or less.", unknown fields) and, on a draft, the "Query invalid" tag and alert of a skipped node show only after a load; on save the server checks the query anyway.
- Parked: a tree load of a node edited since the menu loaded is not picked up by the widget (the unchanged-node check).

### Storage calls in loops (reviewed 2026-12-09, parked)

Seven places run storage calls per item through `forEachWithConcurrency` (now in `@webiny/utils`, added by this branch; `api-workflows` keeps its own copy as on `next`):

| Place | Per item | Why it is not one call |
|---|---|---|
| `MenuLanguageMapper.ts:41` | one `mapToLanguage` per node type (at most 5) | each type has its own data source; types already batch inside |
| `TriggerGroupBuild.ts:99` | request record read + write per group | no batch write in the CMS layer |
| `TriggerGroupBuild.ts:144` | owner takeover + task start per group | no batch write; no batch task trigger |
| `DuplicateGroupTask.ts:127` | menu + settings record create per copy | no batch create in the CMS layer |
| `CmsEntryListNodeType.ts:179` | one list query per list node | each node has its own model, filter, sort, limit |
| `ListPublishedCmsEntriesByIdsRepository.ts:35` | one by-ids read per model | CMS by-ids reads are per model |
| `WbPageListNodeType.ts:95` | one page list query per list node | each node has its own filter, sort, limit |

Decision (user, 2026-12-09): no batch create/update/read in `api-headless-cms` and its storage packages. Skip for now.

Next step when picked up: collect per node type across the whole group build and run each distinct query once (the same CMS list query runs again for every language copy and for identical lists in other menus). Later, if ever: batch reads (OpenSearch `msearch`, cross-model by-ids) in the CMS layer.

Facts found: on DynamoDB without OpenSearch a list query reads the model's whole published partition and filters in memory; a page list re-reads all published pages per list node.

### Searchable JSON filter on all storages (2026-12-09, plan `2026-12-09-searchable-json-filter-all-storages.md`)

Existing packages changed, and why:

- `api-headless-cms`: new value object `SearchableJsonCondition` (`domain/contentEntry/`), the one parser for searchable-JSON `where` values. It has a fixed operator list, the longest suffix wins, `_eq` is the escape, `_not` / `_not_<op>` work for every operator, and a field-level operator throws. Limits: 10 path segments, segments of 1–100 characters from `[A-Za-z0-9_-]`, 50 keys per field, `in` up to 100 values with no null, `between` exactly 2, strings up to 256 characters, and `contains` / `startsWith` take non-empty strings. The segments `__proto__`, `constructor` and `prototype` are rejected. Error messages truncate the key and strip control characters. `InvalidWhereConditionError` moved to `domain/contentEntry/errors/` (one class per file, no shim). The read test `searchableJson.read.test.ts` now pins the same results on every storage. `@webiny/db-utils` was added as a dev dependency for the custom-operator case.
- `api-headless-cms-storage` (DynamoDB, SQL, PG): the handler uses the value object and builds the path from the field's parents, which fixes nested searchable-JSON fields. `getValue` reads only own members. The unused `filtering/plugins/searchableJsonFilterCreate.ts` was removed.
- `api-headless-cms-pg`: `key: null` now also matches a stored JSON null.
- `api-headless-cms-utils-os`: the filter uses the value object and no longer reads operators from the registry. Negation is `must_not` on every operator. `contains` / `startsWith` are case-insensitive escaped `wildcard` queries on `.keyword`, and `contains` is split into words. `null` checks `exists` on the field or on `.keyword`.
- `db-utils`: `ContainsFilter` and `StartsWithFilter` ignore non-string array elements instead of throwing.

Known limits and parked items:

- PG: the read test passes 36/36 on `pg,sql` (2026-12-09, after a restart of the local postgres, which had been blocked by a Homebrew library upgrade). That covers the compileFilter null change.
- On OpenSearch, a `contains` / `startsWith` on a string longer than 256 characters never matches, because the `.keyword` field has `ignore_above: 256` and mappings stay as they are.
- Parked, existing before this plan:
  - On PG, operators other than equality read an array value as JSON text, so `hobbies_startsWith` differs from DDB and OpenSearch.
  - The in-memory `EqFilter` uses loose `==` (`{flag: 1}` matches `true`).
- Keys with spaces, `:` or `.` (EXIF/XMP names) cannot be filtered: the segment rule allows only `[A-Za-z0-9_-]`.

## Notes from plan 7c into 7d–7e

Plan: `2026-12-07-navigation-menus-7c-list-node-forms.md`; follow-ups: the three plans named in "Notes from the 7c browser check and the preview change". Later decisions override plan 7c text: menus are free for all (no `navigationMenus` flag, no WCP), the website read keeps the menu read permission, tree previews load on expand and the form preview on request, one editor presenter per route.

### Contracts

- Widened form contract (custom node types): `NodeDataFormProps` gained `onTargetTitle(title: string | null)` (the picked target's title for the inherited-title placeholder; call it on mount and on every pick, `null` when nothing is picked or the read fails). `NodeTypeConfig` gained `placementLabel?`, `titleDescription?(node)`, `titleFallbackTag?` and `itemNoun?`. There is no `menu` prop: it arrives with its first consumer (review I8). Public admin export `@webiny/webiny/admin/navigation-menus`: `NavigationMenusConfig`, `NodeTypeConfig`, `NodeDataFormProps`, `NavigationMenuNode` (public name of `EditorNode`).
- `describeNodeType` and the condition builder are internal (core `DescribeNodeType`, `ListFolderOptions`, `domain/listQuery`, `ListQueryState`, `ConditionBuilder`, `RawWhereEditor`). A custom list type that needs them gets a public hook then; today no use case or hook is exported (review M13, minimal barrels). Admin code imports no API code (the operator list is copied into `domain/listQuery/whereOperators.ts`; the drift test lives in `packages/navigation-menus-cms/__tests__`, since core must not depend on a bridge).
- The core hosts the ACO folder query (`aco.listFolders(where: { type })`, no app-aco dependency), internal (review M14). Parked: OpenSearch caps the limit (10000 asked) at 9999 folders and the gateway does not page.
- Bridge form presenters are transient and registered by each bridge's `<RegisterFeature>`; the data forms live in `nodeTypes/`.

### Spec deviations and rulings

- Type change `cmsModel` ⇄ `cmsEntryList` does not keep `modelId` (the API's `convertFrom` has no caller). Spec 5.9 now says so (review M14).
- Date values are not normalised: a date-only value goes to the API as typed; the normalisation of plan 5 stays parked (review M8). Date "is exactly" / "is not exactly" send a full ISO datetime.
- "Not filled" is a row flag set by the editor. The presenters' `isMissing` treats `""` and `null` as absent (Task 5), so an empty value counts as a missing key in the not-ready state. Core `parseLimitText` treats a limit below 1 as not filled (also fixes the page list).
- `CmsEntryData.entryId` is optional: a model change leaves only `modelId`. The Entry field is disabled until a model is picked. An entry under a deleted or unreadable model reads as "failed", not "missing".
- Bridge wording replaces a same-key save message only when the editor found the cause; a block-level error shows `CONDITIONS_UNAVAILABLE_TEXT` in Conditions (the original stays in Raw).
- Placement `children` is stored as absent (`updateNode` deletes undefined patch values). The copy note shows only for a type with `config.form` or one that expands.
- A picked page is not read back again after a search; the stored page is read back once. The page picker's inherited title is the latest revision's, not the published one.
- The list row sits in `SimpleForm size="xl"` (1200 px), so form and preview can stand side by side.

### For 7d (overrides and settings)

- The form contract has no overrides slot: node `overrides` need a core section in the node form (the CMS template override key resolves as in "Notes from plan 5": node key wins, else the levels).
- `previewListNodes` may take an optional `settings` override (7a notes): the list previews then show URLs under unsaved settings. The widget and tree send only `{ menuId, language, nodes }` today.
- The preview widget needs the effective settings only for URLs; it reuses a tree preview only for a node in `expandedIds`.

### Final review of plan 7c (2026-12-09)

Two Opus reviewers covered the range `09924cd134..3e592935fb`: one the core, one the bridges and the other packages. Both said "ready with fixes", with no Critical or Important findings. One fix wave (`bebfb25b08`..`b10e169b91`) passed its re-review:
- The form widget picks up a tree load of an edited node.
- After "Load preview", an early edit keeps the widget loading.
- The tree spinner uses admin-ui `loadingNodeIds`.
- Dead preview members are removed.
- Deleting a node goes through `applyExpanded`.
- The bridges no longer flash "(not available)" while folders load.
- A stored `sort: []` reads as the default order.
- New tests: clearing the picker, and a Website Builder operator drift test.

Left on purpose:
- `observer` from mobx-react-lite instead of `createReactiveComponent`. This applies to the whole package family, so it is a follow-up.
- The style of the bridge selection mappers.
- The `NavigationMenusCms/Model/NotFound` string constant.
- On CMS, the Filter / Order and size section waits for the folders.
- The navigation-menus type gate has 1 error in `__tests__/deployed/seedMenuListStates.ts`. It was there before the fix wave.

The local ledger was deleted after the review. These notes and git history are the record.

### Deferred minors (ledger of plan 7c, now deleted; triaged by the final review as "leave")

- Number input accepts `1e999` (fixed to not filled in Task 4 fix 1); values cut to 50 silently; text list entries have no 200-character cap; a kept `""` on a choice field is not shown as "(not available)".
- `onValueChange` `useCallback` deps are useless in the page and entry forms; a stored page hidden after a search that omits it leaves the input text empty on blur; verified on dev that `AutoComplete` does not clear the stored page on blur.
- The test build emits `*.test.*` into `dist/admin` (the Website Builder package too); the all / any `Select` has no accessible name; the dialog close icon has no accessible name (admin-ui).
- "Raw filter text applies on blur, not while typing."
- The overlay blocks the pointer only; `applyMove` and `replaceTree` change `expandedIds` without `applyExpanded`; a tree load of a node edited since the menu loaded is not picked up by the widget.
- "Query invalid" tag and alert on a draft show only after a preview load (user decision: previews on request).

## Notes from plan 7d into 7e

Plan: `2026-12-09-navigation-menus-7d-settings.md`. The API did not change, except that `settingsKeys.ts` moved from `src/api/contracts/SettingsField/` to `src/shared/settingsKeys.ts` so the admin can use `matchesSettingsFieldKey`. The contracts index still re-exports it, so the bridges did not change.

### Contracts

- Settings field registration (`SettingsField` in `NavigationMenusConfig`) gained four optional props:
  - `input`: a component with the props `SettingInputProps`. Without it the field gets the core text input.
  - `emptyValue`: the value "Set ..." writes when nothing is inherited. The default is `""`. `trailingSlash` registers `"leave"`.
  - `previewContext(input)`: the context for the URL preview of this field, or `null` for no preview. The default is `null`.
  - `cascadeKeys(input)`: the keys a row checks at each level, most specific first. The default is the field's own key. This is the one ranking for the settings screen, the menu drawer, the node form, the downstream count and the missing-template Alert.
- A registration lookup takes an exact key first, then the first wildcard key that matches.
- `SettingKeySegments` is a core abstraction (multiple implementations, injected as `{ multiple: true }`) for fields with a `*` key. It has a `prefix`, a `label` and `list()` returning a `Result` of `{ value, label }`. The CMS bridge implements it as `CmsModelSegments` (prefix `cms.models`). A stored key whose segment is no longer listed shows as "<value> (not available)". A failed `list()` shows the stored keys only, with "Try again".
- The public admin export gained the types `SettingInputProps` and `SettingContextInput`. A project with its own API settings field needs both. `SettingsLevelName` is not exported; export it as a type when a bridge needs it. The `packages/webiny` entry was regenerated and validated.
- `UrlTemplateSettingInput` is a core component with its own presenter. The CMS bridge imports it by deep path. It is valid only inside the settings screen or the editor scope, because the placeholders repository lives in their child containers.
- Menu title and menu settings are part of the editor's working state (`MenuDraft`). They save with the tree through `updateMenu`. Publish, rollback and unpublish keep unsaved title and settings edits, as they keep the unsaved tree. The quiet reload and the language switch treat a draft-only change as unsaved. The stale dialog lists the draft edits first.
- Core registers `baseUrl` and `trailingSlash` itself (`CoreSettingsFields`). The CMS bridge registers its four template keys, its model segments and its key ranking from its own admin extension. The Website Builder bridge contributes no settings.
- `UpdateMenu` also returns `warnings`. `NodeTypeInfo` gained `overridableSettings`. One `MENU_REVISION_SELECTION` replaces the four menu selections.
- The "Navigation" main menu item is a group with "Menus" and "Settings". The route `Routes.Editor` has a new optional param `drawer: "settings"`.

### Spec deviations and rulings

- Decision 13: `previewListNodes` has no `settings` override. The form preview and the tree previews show URLs under the saved menu settings only. Unsaved menu settings show in previews after Save.
- Decision 16: the menu identifier is read-only in 7d. 7e makes it editable, with "Duplicate as new menu" as the way out once the menu was built. That needs a `slugLocked` read on the API (the lock today is `EverBuiltMenuGroupSlugLock`; no read exposes it).
- Decision 11: the code-changed banner shows on the settings screen only, because the API needs `canRead("settings")`. "Rebuild all menus" is in the screen header with `canEdit("settings")`. The banner on the menu list and in the editor's build details is a designer question.
- Decision 17: `updateMenu` warnings are shown. Menu level warnings show under the drawer row, node level warnings under the override row, until that key changes or the next save returns. This follows spec 5.8 ("decided by the backend and only displayed by the admin"). The controller ruling came from there.
- The preflight rulings F1 to F7 filled gaps in the plan text without changing a Decision:
  - F1: `getMenuSelection.ts` stays as an outer wrapper that embeds `MENU_REVISION_SELECTION`.
  - F2: the placeholders repository lives in the child containers only.
  - F3: the banner and the "Rebuild all menus" button are wired into `NavigationSettingsView`.
  - F4: without `canEdit("settings")` both rebuild buttons are absent, not disabled.
  - F5: a node row's chain has a node entry that `NodeFormPresenter` prepends.
  - F6: `MenuDraft.edits` first used the key as the label, then the field label.
  - F7: the node overrides section lives beside `NodeFormPanel.tsx`.
- "Insert placeholder" appends `{key}` at the end of the value. It does not insert at the cursor.
- A placeholder that is not valid is a validation error on save, not a warning. A value like `{entry.values.title}` gives the warning "The URL changes when the entry is renamed."
- The site-wide "Leave as built" is stored explicitly (`trailingSlash: "leave"`), because an empty site-wide value is removed but `leave` is a real value.
- An inherited `""` on a node does not count as "missing" in the overrides section. The drawer counts `""` as missing for the base URL Alert.
- The node form's override row label comes from the API field. When the API lists no field for a setting key, the key is the label.

### Dev check (2026-12-09)

Admin and API deployed to dev (the dev API had no menus yet, so the API deploy was needed). 19 browser checks passed, in two parts: no saves (11) and with saves (8). The checks found three things, fixed in `6608e2d9bf` and rechecked on dev:
- An inherited `Select` showed the raw value `leave`. It now shows the input's label ("Leave as built").
- The "Rebuild all menus" button sat mid-header. It is right-aligned now.
- The base URL Alert touched the "Website" heading. A gap was added. It was not visible again on dev because the base URL is set now, so this is covered by code only.

The deployed seed (`--prefix seed7d`, commit `1f3f073f37`) was **not run**. The API key it needs could not be created: creating one in the admin UI was blocked by auto mode and the full-access token got `NavigationMenus/Menu/NotAuthorized`. The seed-dependent checks were done through the admin UI with saves instead. A code change cannot be seeded, so the banner was checked with tests only.

Dev data left behind:
- German language settings: `cms.entryUrlTemplate` is `/de/{entry.entryId}`.
- Site-wide settings: `baseUrl` is `https://dev.example.com`, `trailingSlash` is `leave`.
- A menu with the identifier `seed7cfix-list-nodes` and the title "seed7cfix List nodes 7d".

Check on dev still open: `HasPermission any` for the "Navigation" group with a user who has only one of `menu` and `settings` (checked in tests only).

### For 7e

- The identifier edit (Decision 16) and "Duplicate as new menu".
- A `slugLocked` read on the API.
- The language copies drawer, duplicate and detach (as in the 7b notes).
- A final wave candidate from Task 11: drop node save warnings in `MenuEditorPresenter.updateNode` (as `settingChanged` does for menu warnings), not through the node form's identity set. Then delete `changedWarnings`.
- A rebuild in flight has no visual disabled state on "Rebuild all menus" and the disabled reason is not a tooltip.
- A PR check queued by the user: why static analysis fails in CI on PR 6383.

### Deferred minors (ledger of plan 7d, triaged: leave)

- Tests: some assertions are weak (gateway tests assert `toContain('settings')`); missing tests for rollback with a dirty draft, quiet reload adopting the draft, double save, dispose, the drawer's `retrySegments`, the section position in the node form, and a menu default beating a global per-model template on a node. `SettingsLevelChain.test.ts:178` says "undefined or null" and tests null only.
- Code: `LoadNavigationSettingsGateway` builds a synthetic envelope for `unwrapGraphQLResponse` (needs a comment). The placeholders repository has a pending-map delete race and returns a shared cached array. `MenuDraft.reset()` is public (the drawer must not call it). `setSetting(key, undefined)` counts as a change; callers use `removeMenuSetting`. `MenuSettingsPresenter` builds sections twice per recompute. The view capitalises the level label. The admin registry accepts duplicate keys silently. Four CMS keys are hard-coded apart from the `parseCmsSettingKey` regexes. `ScreenAlerts` and `ScopeForm` sit in a view file. Validation errors on the settings screen do not clear on edit (the menu draft does).
- Dispose leaves `previewLoading` true. An `invalidTemplate` result with no errors falls back to the generic preview failure text.

## Notes from plan 7e into 7f

Plan: `2026-12-10-navigation-menus-7e-copies-and-lifecycle.md`. Commits `8ff95abe45`..HEAD. The copy editor was moved out of 7e into plan 7f (user decision 2026-12-10).

### API additions (all inside `packages/navigation-menus`)

- `getMenuCopies` also returns `root { menuId title language status }` and `flags.translated` (Decision 3). A root without a latest revision fails the use case.
- `NavigationMenuGroup.slugLocked: Boolean!` is a field resolver over `GetMenuGroupSlugLockUseCase` (`canRead("menu")`; a failed read counts as locked). It runs only when selected (Decision 4).
- `NavigationMenuRevisionItem.bySync: Boolean!`, from the new sync state field `systemWrites` (revision id → `savedOn` of the system's last write, 50 newest). One extra `getMany([menuId])` per `listMenuRevisions`, no read in a loop (Decision 14).
- `detachMenuCopy` and `createMenuCopy` return `NavigationMenus/Menu/Duplicating` for a duplicating group; the error message is generic now (Decision 16).
- OpenSearch: `__tests__/records/syncStates.test.ts` passes with `yarn test:os` after the new field (6 of 6).

### Admin contracts

- `LanguageCopiesPresenter` (transient) is injected into `MenuListPresenter` and `MenuEditorPresenter`; both views render the same drawer. A host passes a `LanguageCopiesListener` with three members: `copiesRead(data)` after every read, `copiesChanged(data)` after a create or mode change only, `hasUnsavedChanges(menuId)`. In the editor the wiring is `EditorCopies.ts` (a plain class). The copy editor in 7f should use `EditorCopies` and the same listener. The editor takes the original's language from `data.root.language`, so a copy's editor shows "Any language · original" correctly.
- `SYNC_MODE_OPTIONS` (`src/admin/domain/syncModeOptions.ts`) is the one source for mode labels, descriptions and the `publishing` flag. `modeSwitchText.ts` reads from it. Use it for the toolbar mode `Select` of 7f.
- `IdentifierCheck` (`presentation/IdentifierCheck/IdentifierCheck.ts`) is a plain mobx class used by "New menu", Detach, Duplicate and the identifier field; states `missing`, `invalid`, `checking`, `available`, `taken`, `error`, `current`. `CheckMenuSlugUseCase.execute(slug, groupId?)` takes the group so the group's own slug is not "taken".
- The identifier changes outside Save: `changeMenuSlug` runs at once, the group record is not part of the revision, so the save token, the draft and the dirty state stay as they are. It is also the way to resolve a slug conflict (a conflicting group is never built, so its slug stays unlocked). The conflict state could not be seeded on dev; tests cover the unlocked state.
- "Sync now" and a switch into a publishing mode are disabled on the editor's own dirty copy ("Save or discard your changes first."): the build task would write a revision and the next Save would fail as stale (cause `sync`).
- Rows written by sync show "Sync · <time>" in the Revisions drawer.

### Rulings

- Preflight F1 to F7 (accepted as written): they filled plan-text gaps without changing a Decision. F5: the identifier field takes no mode props, so the 7d identifier description was lost; restoring it through an optional `IdentifierField` `description` prop is a final-wave candidate.
- `LoadMenuEditor` files outside the task's brief list were in scope for the fix in Task 8: the copy's editor needs the original's language at load, not only after the drawer opened.
- Task 4 folded two Task 3 minors in: `PreviewMenuCopy` unions add validation, `SyncMenuCopy` unions drop duplicating.
- Controller ruling 2026-12-10: detach and create refuse a duplicating group on the API (Decision 16).
- Build must pass before every commit (Task 9 committed a broken build once, fixed in the next commit).

### User decision (2026-12-10): untranslated copy titles follow the original

When the copy's node title equals `sourceTitleBefore` (its last synced source title) and the node still needs translation, sync takes the new source title and the node stays flagged. A translated title is kept. Commit `b3fc84e60c`; spec 5.9 is updated. Found in the dev check: the original was renamed, but a publish-mode German copy kept the old title, which was the old rule.

### Known limits

- Decision 14: a rolled-back sync revision reads as an editor's; a revision beyond the 50 newest system writes reads as an editor's; states written before 7e have no map, so only the latest revision can read as sync.
- The admin does not show the flags `changedBySync` and `sourceTitleBefore` yet (the API writes them). "What changed" is empty after an automatic sync by design. Both belong to the copy editor in 7f.
- The drawer's "Live with n untranslated titles" is always plural and shows in any mode (answer 16 says "publish-mode copy"; designer list).
- The drawer reads `getMenuCopies` once per open and one quiet re-read when the group's build ends; "What changed" loads when its item opens and is dropped by every copies read.
- A copy of a duplicating group is read-only in the admin; the server refuses the writes.

### Dev check (2026-12-10)

API and admin deployed to dev at `3f589b82be`, checked through the admin UI in two browser parts (no API keys: agents cannot create them, the full-access token is not authorized for menus). Part A: 7 checks passed. Part B: checks 1 to 7 passed (dirty guard, language switcher, "Change mode" toast, identifier editable, taken and available, a change keeps unsaved edits, locked with the link disabled while dirty, copy note); check 8 passed in part (the pending reason of "Sync now" was not caught, "A rebuild was started." shows). Not seen: a visible pending state of "Sync now", the duplicate's progress (too fast), a "What changed" list after the rename. The rename not reaching the German copy looked like a bug, was investigated (opus): no bug, the old rule kept the copy's title, and the user decision above changed the rule (`b3fc84e60c`, API redeployed afterwards). The controller also saw: the copy lines have no visual separation and the button reads "Create language copy" (plan text said "Create copy").

Dev data left behind: `seed7e-main` (published, node "Contact us"; its German copy was deleted and recreated, now unpublished, Draft mode), `seed7e-fresh` (identifier restored), `seed7e-main-copy` with its copies, `seed7e-fr` (a detached copy), the language `fr-fr` added. A rebuild-all was triggered.

### For 7f

- Show `changedBySync` and `sourceTitleBefore` in the copy editor (for example "changed by sync", and the title before).
- Everything in "For 7f" under "Notes from plan 7b into 7c–7e".
- Detach from the copy's editor or from the drawer is not in answer 1 (row menu only); designer question 63 below.

### Deferred minors (ledger of plan 7e, final wave candidates and leave)

- Final wave candidates: restore the 7d identifier description (optional `IdentifierField` `description` prop); the revision view's duplicate link prefills the old title (disable with a reason or use the latest title); the Duplicating branch shows the raw API message with the group id (map to the duplicating text); tests for a typed identifier surviving a quiet reload or save, for the duplicating reason and for the reaction stop on dispose; `adoptQuietReload` can roll back a just-written slug (low); the build-end test relies on a fixture groupId mismatch; test name "has no unsaved changes of its own"; `CopyLineItem` fallback option and map belong in the view model; the Tag variant is typed `string` and cast `as never` (type the union); `cloneElement` for a key.
- Leave: a write-only user selecting `slugLocked` gets a thrown non-null field (plan-mandated `canRead`); a comment on detach proceeding when the group is missing (orphan rescue); `localeCompare` for ISO strings; `syncStateReads.fail` reset without `finally`; the retry gateway throws on `data: false` (as sync does); partial per-feature error code passthrough tests; truthy `groupId` checks; no tests for late answers after dispose in `IdentifierCheck`; the unknown-mode note; the create re-read briefly shows loading; a patched `syncPending` can override a pre-write read that shows finished; `IdentifierCheck` `set()` and `followTitle()` schedule on a disposed instance until reset; no separator assertions, the blocked dialog status line not asserted in the view, a real 50 ms sleep in a view test (flaky risk); a nested ternary in `MenuRowActions.tsx` was fixed in Task 10.

## Notes from plan 7f

Plan: `2026-12-10-navigation-menus-7f-copy-editor.md`. Commits `072f6472c4`..HEAD. No API change. All text marked "placeholder" in the plan is on the designer list below (70 to 95).

### Admin contracts

All paths are under `packages/navigation-menus/src/admin/`.

- `CopyEditorPresenter` (`presentation/MenuEditor/CopyEditor/`, transient) is injected into `MenuEditorPresenter` as `copyEditor` and attached in the constructor, like `menuSettings`. `copyEditor.vm.active` is true only in a copy that is not a revision view.
- `CopyEditorHost` (`presentation/MenuEditor/CopyEditorHost.ts`) is what the editor offers the presenter: the tree, tombstones, token, build, `shownIds()`, `select`, `reveal`, `patchNodes`, `copyChanged`, `copiesRead`, `adoptPublish`, `showWriteError` and more. The editor calls `start()` after a load, `reset()` on reset and dispose, `buildEnded()` from the build-end reaction and `treeReloaded()` from an adopted quiet reload.
- `CopyTreeReview` is the one place for flags. It gives progress, flag counts, the display order of all, flagged and sync-changed ids, and the filter result (`ids`, `matchIds`, `mutedIds`, `ancestorIds`). `filter()` never reads `host.vm` (no computed cycle).
- `OriginalTitles` holds the titles and types of the original's published tree. A failed read gives an empty value, and the form shows no original row.
- `FlaggedWalk` is the walk for "Next flagged" and "Previous flagged" over flagged ids that are shown. It wraps at the ends.
- `CopyControls` builds the toolbar mode `Select` and "Sync now" state from `CopyLine`, the permissions and the read-only reason.
- `CopyTombstones` builds the "Deleted in this copy" section.
- `NodeCopy` (`NodeForm/NodeCopy.ts`) builds the copy part of the node form VM. It is `null` when the copy editor is not active.
- `RestoreMenuNodes` is the one new feature (gateway, use case, error). The editor's `MenuWriteError` union includes its error.
- `NotBuiltReason` (`presentation/NotBuiltReason.ts`) gives the reason text. `NotBuiltMembers` (`presentation/MenuEditor/NotBuiltMembers.ts`) is the editor's collaborator that reads the group's members for it; `EditorHost.notBuiltMember(menuId)` exposes it. `BuildStatusPresenter` adds `slugConflict` and `stopped` for every line.
- `searchNodes` takes a fourth parameter `only` so the search and the filter combine.
- `useEditorHotkeys` runs J. It is ignored in inputs, dialogs, menus and listboxes, with a modifier, and in an original.
- `rowFlags.ts` exports the tag texts. `RowTag.dismiss` is `"reviewed" | null`.

### Rulings

- Failed read of the original's titles gives `empty()` and no error text (Decision 10, plan text wins).
- `filter()` never reads `host.vm`. "Next flagged" walks `matchIds` that are also in `shownIds`.
- Percent of the progress strip is in the view model, not computed in the view (value-object rule).
- The J guard roles were widened after the Task 5a review (select controls, listboxes and menus).
- Marks are working-tree edits saved with Save. They are not API calls.
- Filter bar sits in its own row under the search (accepted for now; a designer point).
- A header node actions menu omits the mark items, because the form header has the mark buttons.
- A read-only editor keeps the strip, filter, "Next flagged" and original titles. The marks, Restore, the mode `Select` and "Sync now" are disabled with the read-only reason.
- `yarn build` is the binding type gate for test files; `check:test:types` misses some.
- `MenuEditorPresenter.ts` grew by about 98 lines for the copy editor and about 105 for the not-built reasons. Both are accepted.
- Task 7 found one stale entry in the test file list (`RebuildAllButton.test.tsx`, deleted by a settings commit). `admin/permissions.test.ts` imports `~/api/permissions.js`; that is old (since `057eec6f80`) and accepted.

### Known limits

- An edit made after "Sync now" or a restore, before the sync's write lands, still goes stale. The quiet reload is dropped once the tree changed, and the stale dialog reads "This menu changed" (cause `sync`). The dirty guard only stops the action itself.
- The not-built reason of another group member reads "not published" when that member has a published revision and a newer draft.
- A failed, deleted or orphaned build never shows a not-built reason; the error wins.
- The list has no `outdated` field, so the list never shows the "build stopped" reason (rule 8).
- The strip, "Next flagged" and the Flagged filter are for copies only (User decision 3). An original's flags are not walkable.

### Settings page work done on user request (2026-12-10)

The user asked for the settings page to match the design screenshot. This was side work, outside the plan's tasks. Commits `6bcd3e73a1`, `13f93b5b6c`, `32792dabda`, `85d3d358e2`, `dd1b87661f`, `313ba00cc9`, `ed9d8af115`, `95b2fcd278`.

- Layout as designed: the left panel is capped at 300px (`LeftPanel maxSize={300}`, which is pixels in this `react-resizable-panels`). The right panel has the `bg-neutral-subtle` surface and a centred white card (`SimpleForm size="lg"`, `bg-neutral-base` on the header, content and footer parts). The scope list has a compact "Applies to" header, a site-wide icon and "n set" tags on language items. Section titles are accent `Separator` labels.
- Inheritance field: an inherited value is a read-only grey input (`variant="secondary"`). A note line under it reads "<Level>: <value> ·" plus a link "Use site-wide" or "Set for <language>". "Why this value?" shows in the note only when the chain has more than two levels. The source Tag is unchanged.
- Half-width fields come from the registration: `columns: "half"` on `SettingsFieldConfig` and `SettingsFieldProps`, read by `SettingsFieldRegistry.columnsFor`, grouped by `SettingRowGroups`. The four CMS URL template fields register as half. Only the settings page uses it; the menu drawer stays full width.
- Per-model settings are plain fields after the section's rows (no accordion, no group heading). The row label is "<model>" or "<model> · <setting>".
- "Rebuild all menus" is only in the Code changed alert now. The header button is removed. This reverses the placement in 7d designer question 49.
- `SimpleFormHeader` (app-admin) is untouched, as the user asked. The title is an inline row of icon and text in the title slot.
- The Headless CMS settings group label is now "CMS URL patterns" (four label lines in `navigation-menus-cms`). The API deploy for that label is pending (Task 9).
- No custom CSS and no style props: admin-ui classes and tokens only.
- Gaps: see designer questions 94 and 95.

### Deferred minors (ledger of plan 7f, final review candidates)

- Task 1: `ISSUE_FLAG_TEXTS` is a plain-object lookup (use a `Map` or `hasOwn`), `CopyTreeReview.ts:97`; a local `add` closure at `:197`.
- Task 2: the gateway test's `.catch` cast.
- Task 3: `DIRTY_REASON` is exported from `CopyLine` (move to `sharedReasons`); the null disabled reasons while saving or restoring (views must gate on `editable` and `restoring`; consider booleans); `readCopies` has no sequence guard; the review is rebuilt two to four times per action; `toggleSelected` prunes the store; the view model builds `CopyControls` twice; the presenter is 557 lines; TDD order (tests after code).
- Task 4: no negative quiet-reload test.
- Task 5a: the title span truncation (check at Task 9); scroll in the originals; `Kbd` is not asserted; the strip percent test fixture equals the old math (use 40 for 3 of 6); `CopyLine.ts:146` has its own percent math (share with `CopyProgress`); the strip button's accessible name reads "Next flaggedJ" (the `Kbd` is inside the label).
- Task 5b: an empty filter text when the search alone empties the tree; an `isFilter` module helper; marks are hidden (not disabled) when the editor is not editable in the node menu; the dismiss x is hidden while saving; no tombstone case in the panel test.
- Task 6: the prev and next layout in the node form header (designer).
- Task 6b: a real 700 ms sleep in the built-row tooltip test; the revision view status.

## Notes from plan 7g

Plan: `2026-12-11-navigation-menus-7g-design-changes.md`. Commits `47ad5ae44c`..HEAD. Admin only, no API change. Paths are under `packages/navigation-menus/src/admin/` unless stated.

### New contracts

- `NodeTypeConfig` / `NodeTypeProps` (`config/types.ts`): `leadForm` is an optional component rendered before Title and placement (Decision 9). Only the CMS list type uses it (`navigation-menus-cms`, `CmsEntryListLeadForm`). `pickText` is the text of the "Pick a page" / "Pick an entry" action of the not-live warning (Decision 12). The wb `wbPage` and cms `cmsEntry` registrations set it; core never names bridge type ids.
- `ListModelChange` (`navigation-menus-cms/src/admin/domain/ListModelChange.ts`): value object with the next data for a new list model (`modelId`, default sort, `where` dropped). The lead form and the list form presenter both use it.
- `EditorNotifier.errorWithAction(message, action)`: like `infoWithAction`, for the "Fix the errors in Menu settings before saving." toast with "Open". `MenuSettingsVm.errorCount` replaces `hasErrors`.
- `SettingsField.valueLabels` (`Record<string, string>`, on `SettingsFieldProps` and `SettingsFieldConfig`): option labels shown in chain popovers and summaries instead of raw values. It sits once on `SettingRowVm`.
- `ISettingKeySegments.loadErrorText` and `defaultsNote` (optional): the CMS provider gives the text for "Couldn't load the models." and the note of the Defaults item ("Each model that uses this shows its own preview.").
- `Routes.Settings` has an optional `scope` param. The settings view passes it as `init({ scope })`. `NavigationSettingsPresenter` selects it when it is a known scope id, else site-wide. `SettingsScopeId.fromLevel` (`domain/settings/SettingsScopeId.ts:18`) maps the winning level to the scope id. `OpenSettingsLevel` (`presentation/Settings/OpenSettingsLevel.ts`) is only the callback type. `SettingsScopeId` moved to `domain/settings/`.
- `EffectiveBaseUrl` (`domain/settings/`), `PreviewUrl`, `QuickPlaceholders` and `PlaceholderToken` (`presentation/UrlTemplateInput/`): the preview is prefixed with the effective base URL when set, the quick buttons come in the A103 order (slug-like, `entry.entryId`, `entry.firstPublishedOn:date:YYYY`, then API order, max 5), and a token is inserted at the cursor replacing the selection.
- `CopyEditorVm.reviewActive` (`viewingRevision === null`, any menu) and `filterItems` (All / Flagged in an original, plus Changed by sync in a copy). `vm.active` still means "copy editor". `CopyEditorHost.isCopy()` tells the presenter and `CopyTreeReview` which flag kinds apply.
- `menuActionState` moved to `presentation/` root. Its dirty rule gives Detach `SHARED_REASONS.saveOrDiscardFirst` (`presentation/menuActionState.ts:62-63`). `SHARED_REASONS.publishingNeedsSave` ("Publishing modes need your changes saved first.") belongs to the `CopyLine` publishing modes (Decision 7).
- `NodeFlagHeader` (`MenuEditor/components/`) is the renamed node form header: in a copy it has the translation part, in an original only "Node i of n flagged" and prev/next.
- `SYNC_OUTLINE = "neutral-base-outline"` in `presentation/statusTag.ts` for the A53, A73 and A80 outline Tags.

### Rulings made during execution

- `SYNC_OUTLINE` is created by Task 9 (first user), Task 11 reuses it.
- The `MenuSettingsDrawer` duplicate-prefill test failure was a Task 1 leftover and fixed in Task 2 as its own test commit.
- A16 kept: the Website Builder root folder ("Home") maps from `folderId` root in the build; no move to the API plan.
- A15 "show stored id until the missing text replaces it" is satisfied by the Alert: a missing page or entry keeps its stored id in the field and the Alert carries the missing text. A failed describe gives the missing-model card.
- The picker focus of A89 takes the last input match (the CMS entry form has `ModelSelect` first). This deviates from the wording of Decision 5 and serves its intent.
- A93: the filter bar of an original is hidden when it has no flags and the filter is All (same rule as the strip). The walk and filter in an original are scoped to the shared kinds (Broken, URL not built, Rule invalid, Unknown type, Fix errors). A detached copy no longer shows copy-only tags in its rows.
- Interim for "Rule invalid": the reason suffix stays and is reworded. The area needs the API (see below).
- `Separator` ignores `margin` when it has a label: no change possible in admin-ui (DS list). The Separator keeps its default; the dead `margin` prop was removed in the final review fixes.
- The A31 and A89 actions focus the field through a `ref` on the owning wrapper (`querySelector("input,textarea,[role=combobox]")`). No new props on `SettingInputProps` or `NodeDataFormProps`.
- "Open <level> settings" shows only in the chain popover, so only the drawer and node overrides have it.

### Known limits

- Warnings of the URL template field show while focus is anywhere in the field wrapper, including its buttons and the row action or trigger (designer note below).
- The `scope` URL param stays after an in-page scope switch. An unnamed stored language links as "Open language settings" (final review fixes).
- The URL preview ignores the trailing-slash mode.
- The drawer detach of the open copy rereads the copy as its own root (the drawer then shows it as a new original). Untested.
- A detached copy keeps its `needsTranslation`, `missingTranslation`, `changedBySync` and `movedBySync` flags in the tree (API item below). The admin hides copy-only tags in an original.
- "Restore pending" lives for the editor session only (Decision 13). It does not survive a reload (API item A85).
- Dev check: not checked on dev for lack of data (covered by tests): code-changed line, Unsafe URL, Rule invalid, the no-settings text, inert while saving, the base URL Alert, the code-changed Alert, warnings focus, the scope errors Tag, "Open settings" link in overrides, copy-tag hiding in a detached original.
- Root `yarn validate-packages` crashes (`scripts/validatePackages.js`, reserved word `package`). Pre-existing, not plan 7g.

### Dev data

No data from 7g remains on dev. The Task 12c check created a throwaway French copy of the Webiny footer menu, detached it (identifier `zz-throwaway-fr`) and deleted it. A stray `01-menu-list.png` in the repo root was removed.

### Deferred minors (ledger of plan 7g)

- Task 2: the drawer base URL test checks the size only; a stale mock error string in `NodeFormPresenter.test` (~1350); "Placeholders" comments.
- Task 3: `EditorToolbar.tsx:83` comment is 101 characters (wrapped in the final review fixes); the JSX transform stderr warning predates the task.
- Task 4: the presenter test harness mirrors the lead form logic; `NodeData` naming; `query.reset` on undo or redo of a model change is tested only for the lead-form path.
- Task 7: see Known limits.
- Task 8: the preview ignores the trailing-slash mode.
- Task 10: an unhandled rejection in `MenuEditorPresenter.load.test` (`CopyEditorPresenter.ts:546`, predates the task; fixed in the final review fixes: the test's `getMenu` fake answered `ok(undefined)` for an unknown menu); a redundant `DetachCopyPresenter` registration; `detachCopyText` is a free-standing helper (matches the `*Text.ts` pattern); `CopyLine` has `duplicating: false` hard-coded.
- Task 11: `searchEmpty` is derived in the component (follows the `filterEmpty` pattern); `noSearchMatchText` is a module helper (precedent `listUsageText`).

## Notes from plan 8

Plan: `2026-12-13-navigation-menus-8-api-items.md`. Commits `fcdad8a59e`..HEAD. Paths: nm = `packages/navigation-menus/src/`, cms = `packages/navigation-menus-cms/src/`, wb = `packages/navigation-menus-wb/src/`.

### New contracts
- Rule invalid area: `NavigationNodeQueryError.area?: NavigationNodeQueryArea` (`"conditions" | "order" | "limit"`) in the nm node type contracts, also on `NavigationNodeIssue` and the admin `MenuNodeIssue`. A shared `ListQueryErrorKey` lives in the nm contracts; the admin names the type `MenuRuleArea`. Issues without `area` render the 7g text. (`18d16f61f5`, `d45211751a`)
- cms: value type `dateOnly` for datetime fields with `settings.type === "date"`; `DateOnlyCondition` expands `eq d` to `gte d` + `lt d+1` and `not d` to `OR(lt d, gte d+1)` (the stored value is `YYYY-MM-DDT00:00:00.000Z`), and adds `<field>_not: null` on lt bounds. (`18adaceac9`, `23b94eac96`)
- wb GraphQL: `navigationMenusWb.searchPages(search, language, limit)` and `getPagesByEntryIds(entryIds, language)` (max 50 ids, error `WbNavigationPagesValidationError`). `NavigationPageView` merges the latest `WbPage`, the published entry and the language into `title`, `path`, `isDraft`, `languageMismatch`. Admin `NodeDataFormProps.language` (the menu revision language). (`3777202e77`, `91237c9f72`, `28b3dbaeee`)
- Labels: the four cms URL template field labels are short ("Entry URL", "Model URL", "Default entry URL", "Default model URL"); `MenuSettingsPresenter.overrideLabel(node, settingKey)` adds " (<model>)" for wildcard fields ("Entry URL (Article)"). (`372f7d10dc`, `74a04328dc`)
- Tombstone `restorePending?: true`: restore flags the tombstone instead of removing it; sync re-adds the node and drops the tombstone; `stripSyncFields` strips the flag from live nodes; the validator rejects it without `excludedFromSync`; `diffSourceChanges` counts flagged tombstones as not excluded. (`b79a497de1`, `df246956a9`)
- Detach: the settings record update stays first, then a best-effort clear of the copy flags and tombstones from the latest tree (a failure is logged, the use case still succeeds; stale flags heal on the next editor save). (`d99d0123c0`)

### Rulings (from the ledger)
- Date-only `lt` bounds add `<field>_not: null`, so "before", "on or before" and "not on" never match entries without a date, the same on DDB, OpenSearch and SQL. Cost if wrong: undated entries are hidden from "not on".
- The language Tag shows the code (the description "<path> · <language>" already shows the code; answer 15 accepted it). Cost if wrong: a label prop on `NodeDataFormProps` later.
- Detach writes the record first and the tree second so a failed tree write never leaves a linked copy without `sourceNodeId`.

### Deferred
- Task 1: the limit-area test is at node-type level, not at `cmsNodes` build level; menuBuilder and graphql preview tests were not run on OpenSearch and SQL.
- Task 2: `mapWhere` helper style; the `9999-12-31` edge.
- Task 3: folder-access test for the picker; the published-merge block is shared by two repositories.
- Task 4: the wildcard guard test is weak (it passes on the old check).
- Task 5: test files are not type-checked by any gate (TS6310, pre-existing).
- Task 6: duplicate import in `detach.test`; no base-conflict test; no read-failure test; `sourceTitleBefore` in `hasCopyFlags`.

### Known limits
- A stale sync can overwrite `restorePending` (the sync reads the tree before the restore flag lands).
- The picker search matches the latest title while the picker shows the published title.
- The language Tag shows the code, not the language name.
- If the sync trigger after a restore fails (it is only logged), the tombstone stays "Restore pending" and a second restore is a no-op; "Sync now" recovers it.

## Notes from plan 9

Plan: `2026-12-13-navigation-menus-9-designer-round2.md`. Commits `8ab7f75227`..`c7f52939e6`. Paths: nm = `packages/navigation-menus/src/`, nmp = `nm/admin/presentation/`, wb = `packages/navigation-menus-wb/src/`.

### New contracts
- Sentences: `OverrideLabelParts { field; segment }` (from `MenuSettingsPresenter`) and `MissingSetting { field; segment }` (node form): "<Segment> has no <Field> set, so this node has no URL. Set one in navigation settings or override it here." (`377e963358`)
- New menu: `IdentifierField.checkFailedNote` (New-menu only); `NewMenuPresenter.canSubmit` accepts check state `"error"`. Stale dialog: `closeStaleDialog()`; Cancel only on the no-edits dialog, the token stays stale so the next write reopens it. (`0f1be63e78`)
- Publishing: `SHARED_REASONS.publishingNotAllowed`; `SyncModeSelectOptionVm.disabled` (permission split from state in drawer, toolbar and create dialog). (`f9abb711f7`)
- Languages: value object `LanguageOptionText` ("<name> (<code>)", name missing gives the code) used only where Select options are built; `MenuLanguageOption.label` and `CreateCopyForm.languageLabel` stay the bare name; `NodeDataFormProps.languageLabel(code)` for the bridge pickers. (`0b1509de26`, `d98653d11f`)
- Pending: `syncing` flags (own flag, not the shared `busy`) for "Sync now", sync "Try again" and the settings rebuild; `CodeChangedVm.pending`. (`8ca099c895`)
- Settings: `SettingRow.inheritedDescription` ("From <level>: <value label>", empty gives "not set"). (`a6e3070e04`)
- Tags: `STATUS_LIGHT` (`neutral-light`) and `STATUS_STRONG` (`neutral-muted`) in `nmp/statusTag.ts`; `SYNC_OUTLINE` removed. `GeneratedRowsPresenter.lastCounts` (n = `showAllCount ?? rows.length`, kept on collapse, cleared on type change, node removal and data change) feeds the "<n> generated" Tag. Tree keys: Alt+Right / Alt+Left indent and outdent, checked before plain arrows, always `preventDefault`. (`1f68526242`, `913036dde7`)
- Revisions: `RevisionWriteConfirmText` and `RevisionWriteDialog` (replaces `ModeSwitchDialog`; one dialog also announces "Its sync mode switches to Draft."). Tags "Live" (success-light), "Current" (neutral), "Draft"; the live and the current (viewed, else latest) revision cannot be deleted. (`747ae7c110`, `9427e562c4`, `6a0e9ae0e8`)
- Type change: `NodeTypeConfig.fieldLabels?: string[]` and `liftChildren` (children move up one level, order and ids kept; collapse before lift). Registrations: external URL; cmsEntry Model, Entry; cmsModel Model; cmsEntryList Model, Filter, Sort by, Order, Limit; wbPage Page; wbPageList Folder, Conditions, Order, Limit; group none. (`3cbdc00bad`, `bed1251550`)
- Delete and duplicate: `DeleteMenuPresenter` in `nmp/Lifecycle/DeleteMenu/` shared by the list and the editor, `BlockedCopy` and `resolveCopies`; `MenuActionsMenu` replaces `CopyActionsMenu` ("Copy actions" on a copy, "Menu actions" on an original; Detach, "Duplicate as new menu", "Delete menu"). `menuActionState` gained the `saveOrDiscardFirst` reason. (`1619847b69`, `e7999914d0`, `5608874bfe`, `d9f6a80dd2`)
- Build stop (API): owner `stoppedRequestId`; `StopMenuBuildUseCase` writes it from the group request; `GetMenuBuildStatus` returns `stopReason: "stopped" | "interrupted" | null` (null unless `outdated`); GraphQL and admin `MenuBuildStatus.stopReason`. (`602ab06990`)
- wb: `SearchNavigationPagesRepository` also searches published titles (ids, then the by-ids path under the caller's access, union with the latest-title search, dedupe by entryId). (`c7f52939e6`)

### Rulings (from the ledger)
- "1 child node" is singular (grammar).
- With-edits stale dialog also ends "Reload to see the current version, then try again."
- `DeleteMenuPresenter.onDeleted(menuId)` is accepted as the callback; it is skipped after a session change.
- `BlockedCopy.fromCopyItem` cannot show "changes pending" or "duplication incomplete" (`MenuCopyItem` lacks the data); the editor cannot open duplicating menus.
- Failed preview and a data change clear the generated count (a stale count is worse than none). Alt+arrows `preventDefault` even with a dialog open.
- Unpublish stays on the live revision row (the drawer is the only unpublish path); the latest draft's action is "Roll back to this revision".
- Live tag is success-light (like other Published status tags).
- Type change body when only children move: "Its <n> child nodes move up one level. The title and custom fields stay."; the confirm also shows when only children move. In a copy it is the only dialog.
- No delete toast in the editor (the list has none).
- Unpublish of an original does not switch its copies (the API only switches the copy being unpublished), so the dialog does not say so.
- "Roll back" to the latest revision is a publish and keeps no confirm.
- Not built: C6, C2 expand-toggle label and C26 required marker (DS, see the list below).

### Deferred
- New menu: `canSubmit` false for taken / checking states has no assertion. Sync: `CopySyncControls` view test for the disabled option; presenter test `setSyncMode` during `syncNow`; the "Syncing…" literal is not a shared constant.
- Tree keys: Alt+Left / Alt+Right on a focused row button still reaches the browser (target guard).
- Revisions: unpublish title comes from the viewed revision; the confirm rechecks only saving and duplicating.
- Delete: copies are not re-read after a detach from the blocked dialog (cosmetic, build status languages until the next poll); no `resolveCopies` in the editor (unknown-line fallback).
- Stop reason: a race between the request read and the owner update can label "interrupted" (label only).
- wb search: duplicate-dedupe test; the published search read is not counted.
- Port 8001 clashes with another worktree's test run made RED runs impossible for some tasks (tests passed on rerun).

## API items after 7g

The CHANGE lines that need API work, in `2026-12-11-navigation-design-decisions.md` (marked API or "API (moved by 7g)"):

- DONE (`18d16f61f5`, `d45211751a`) Rule invalid area (line 61): build issues carry `reason` / `field` only. "Rule invalid: <area>" (conditions, order, limit) needs an area in `MenuNodeIssue` (`domain/MenuBuildStatus.ts`).
- DONE except between (`18adaceac9`, `23b94eac96`; between NOT BUILT, plan 8 Decision 2) A9b: a date-only vs date-time field value type, and between / not between for dates. Then the admin labels (on, not on, between) follow.
- DONE (`91237c9f72`, `3777202e77`) A15 language filter: `WbPagesListWhereInput` has no language, so the page picker cannot list only pages of the menu's language.
- DONE (`3777202e77`, `91237c9f72`, `28b3dbaeee`) A15 published title: the picker and the inherited title need the published revision's title (WB reads return latest revisions only), plus a "Draft" Tag when never published.
- DONE (`372f7d10dc`) A41: the model-named override label "Entry URL (Article)" needs A107.
- NOT BUILT (plan 8 Decision 1: no deploy timestamp exists, needs a deployment manifest) A47 deploy date: `CodeChanges` has no deploy date.
- DONE (`b79a497de1`, `df246956a9`) A85 Restore pending: restore removes the tombstone at once and returns no pending state, so the Tag cannot survive a reload.
- DONE (`372f7d10dc`, `74a04328dc`) A107: short labels "Entry URL" / "Model URL" come from the API field registrations (`ModelEntryUrlTemplateSettingsField`, `ModelModelUrlTemplateSettingsField`).
- DONE (`d99d0123c0`) NEW: detach must clear `needsTranslation`, `missingTranslation`, `changedBySync` and `movedBySync` from the tree. `DetachMenuCopyUseCase` only resets the settings record, so a detached original keeps the flags (found in the Task 12c dev check).

## Designer questions (from plan 7c and its follow-ups)

One list, to send through design-ask. Every text is a placeholder until answered.

### Core node form and preview

1. Placement: wording per type (the `NodeList` and `PageList` artboards differ; one core wording is used: "As children" / "Under this node, which is a link or label itself." and "In line" / "In place of this node, next to its siblings."), the control label "Show items" (types override: "Show pages" / "Show entries"), and "In line" lists shown one level in, not at sibling level.
2. List node header Tag "Updates by itself" and no "Add child" (from the `NodeList` artboard); "Rule" (pages) vs "Query" (CMS) for the Tag "Query invalid" and the alert "This rule is no longer valid".
3. Preview widget states (no artboard): "Load the preview to see what this list returns now." with "Load preview"; "Nothing matches yet."; not ready (new node): "Complete the form to see a preview.", "Add a title to see a preview.", "Add a title and complete the form to see a preview."; failed: "Couldn't load the preview."; "URL could not be built" Tag with "No URL" / "Unsafe URL"; the description "<shown> of <totalCount> matching · read only" and "<n> matching · read only"; "Show all (n)" and the dialog title "<node title> · preview"; the form preview and the form in one row (side by side above about 1250 px, stacked below). Should the Alert title be Heading 6 inside the Alert (it has no title prop)?
4. Tree preview: Tag "Preview"; "Preview from <HH:mm> · may differ from the live menu"; "Refresh"; the note "Preview rows show what a list returns now. They can't be dragged or edited."; the usage line "List nodes · <n> of <MAX> in this menu" as a `ProgressBar` with a `Text` above it; the Alert "Generated nodes can't be dragged or edited. Edit their list node to change them."; the noun fallback "items" when a type sets no `itemNoun`.
5. Inherited title: the Tag texts "Uses page title", "Uses entry title", "Uses model name"; the Title descriptions "Empty, so it shows the page's title. Type to use a different one in this menu." (entry's title, model's name) and the placement-dependent "Shown only when pages appear as children." / "entries".
6. The reference card for a picked page, entry or model (Page / Entry / Model fields; the artboards pair "Node type" with "Model", the form keeps Model below placement); icons for the five types (`description`, `dynamic_feed`, `article`, `table_chart` against the artboard names `file`, `dynamic`, `cms`, `object`).
7. A node that came from the original in a copy: the note "From <language>. The next sync replaces these fields with the original's." above the placement control; and wording for a node whose type has no form.
8. Overlay texts "Saving..." (unpublish, rollback and revision delete too) and "Publishing..."; whether Tab may reach the language switch and Revisions during a write.
9. The unconfirmed skipped list node (user decision 2026-12-09): on a draft or an edited node whose last build skipped it, before any preview loads, the warning Tag "Check query" and the warning Alert "This rule may no longer be valid" / "The last build skipped this node because its query stopped working. Your changes may have fixed it." with the action "Load preview". The form then has two "Load preview" buttons (alert and widget). There is no reset button.

### Condition builder and raw mode

9. Operator labels: "is", "is not", "is any of", "is none of", "contains", "does not contain", "starts with", "does not start with", "is empty", "is not empty"; number "less than", "at most", "more than", "at least", "between", "not between"; date "before", "on or before", "after", "on or after", "is exactly", "is not exactly". Date "is exactly" / "is not exactly" with a time, and the range wording ("on or before" with a date only).
10. Multi-value input (`MultiAutoComplete` with free entry, at most 50 values) and the error "Use numbers only."; "<value> (not available)" for a stored value the input cannot show; "Add condition" disabled at 50; "Only fields the API can filter by are listed.".
11. A row whose field or operator is no longer available: 'The condition "<label> <operator>" is no longer allowed.' (replaces "region is is no longer allowed."); the sort text "This order is no longer available. Pick another order."; the limit texts "Use <maxLimit> or less. The maximum changed after this rule was saved." and "Use <maxLimit> or less."; when the whole block cannot be shown, the conditions-unavailable text with the original in Raw; a filter the builder cannot represent (the non-representable note).
12. "Is empty" / "is not empty" only on CMS fields, never on Folder or the page list; confirm.
13. Sort order wording for non-date fields ("Newest first" / "Oldest first" are date words); the "Limit" note "Default 10, up to <maxLimit>".
14. Raw mode: the page list Raw mode goes beyond the `PageList` artboard; "Filter mode" Conditions / Raw; "Raw filter (JSON)", "This is not valid JSON.", "Use a JSON object."; apply on blur or while typing.

### Pickers and folders

15. Page picker: drafts (status Tag "Published" / "Draft"), the option description "<path> · <language>"; the loading label and the bare-id label for a stored page; "No pages found."; "This page no longer exists or you can't open it."; "The page could not be loaded."; pages in another language than the menu; the inherited title is the latest revision's, not the published one.
16. Folder: "All folders", the root folder ("Home") as a choice and a folder that no longer exists ("<value> (not available)"); the note "Only pages directly in this folder. Pages in its subfolders are not included."; "Folder" for the CMS folder field.
17. CMS Entry field: status as a `Tag` like the page picker, the field disabled until a model is picked; entry under a missing model.

### Earlier lists

18. The open questions of plans 7a and 7b ("Open designer questions" in their sections above) are still open and go in the same message.

### Plan 7d: settings screen and inherited values

All texts here are placeholders until answered. The settings screen has two parts: a scope list on the left (Site-wide, then each language) and a form on the right. Every setting row can show an inherited value. The order is node, then menu, then language, then site-wide: the most specific one wins.

19. Source Tags on a setting row, which say where the shown value comes from: "From <level>" (outline, neutral) with the level named "this menu", the language name or "site-wide"; "Set for <language>" (accent) on a language row; "Set for this menu" on a menu row; "Overridden on this node" on a node row; "Not set" (muted) when nothing is set at any level; "Used" on the winning level inside the "Why this value?" popover. Are the texts and variants right?
20. The actions on a row, per scope: language scope "Set for <language>" and "Use site-wide"; menu scope "Override for this menu" and "Reset"; node scope "Override on this node" and "Use inherited". They are ghost buttons beside the input. Is the wording right, and should "Reset" and "Use inherited" be an icon button?
21. The "Why this value?" popover (a link button) lists the levels (This node / This menu / <language> / Site-wide) with the value or "Not set". The brief asked for a link from the popover to the settings of the level that wins. It is not in the artboards, so it is not built. Where should the link go, and what does it say? Which levels does the popover show on the settings screen, where the level above does not exist?
22. An inherited value shows as a read-only secondary input with the value as text. A non-text value is shown as JSON. Should the read-only input look different from a disabled one?
23. In the language scope list, each scope has the description "<n> set" (the number of keys set in that scope), and the Tag "Errors" (destructive, light) when a save found errors in it. Same Tag "Errors" on the "Menu settings" button in the editor. Right wording and variant?
24. The scope list has an info Alert: "The most specific wins: node, then menu, then language, then site-wide." Is this text right, and is an Alert the right place?
25. Per-model settings: the group is called "Per model" and has one accordion item per model, with the description "<n> set". A stored model that is no longer listed is shown as "<value> (not available)". If the model list fails to load, the group shows the error text and a "Try again" Alert action. Right wording? Is an accordion right when there are many models?
26. Section titles on the settings screen use Heading 5 (one per field group) and the per-model groups use Heading 6. Right levels?
27. Settings screen page title "Navigation settings · <scope label>", the footer buttons Cancel and Save, and the toast after Save "Settings saved. Menus rebuild in the background." Right wording?
28. The stale save dialog: title "These settings changed", text "Someone saved the navigation settings after you opened them. Reload to see them. Your edits here will be lost.", buttons Reload and Cancel. Right wording?
29. The leave guard text when the settings screen has unsaved changes: "Your changes to the navigation settings will be lost." Right wording?
30. Save errors that belong to no row (for example for a whole language) show in an Alert above the form. Right place?
31. The warnings Alert for a base URL that is not set: "Base URL is not set, so menu URLs are relative." It shows above the form on the settings screen, and at the top of the URLs tab of the menu drawer. It disappears when the value is set. On the settings screen it sat against the "Website" heading, so a gap was added. Right wording and place?

### Plan 7d: URL template input

The input is used for the entry and model URL templates (site-wide, per language, per model, per menu and per node). A template holds placeholders in braces, for example `/news/{entry.values.slug}`.

32. The template input is a plain input. Should it be monospace? We added no custom style.
33. The "Insert placeholder" menu lists each placeholder with its label and its `{key}`; a placeholder that has a warning shows the warning as its description. Picking one appends it at the end of the value, not at the cursor. Should it insert at the cursor? If the placeholders cannot load: "The placeholders could not load."
34. "Preview URL" is a ghost button. It runs the template against the latest published entry and shows the result as code. After the first preview, edits re-run it 600 ms after the last change. Warnings from the preview show in a warning Alert, with no fix actions. Right behaviour and look? There is no preview for a default template on the settings screen, because there is no model or entry in that scope (only on a node). Is hiding "Preview URL" there right, or should we show an explanation?
35. Preview reason texts: "{<placeholder>} has no value on the preview entry."; "This template uses {language}, and this level has no language."; "A date in this template can't be formatted."; "A value in this template can't be used in a URL."; "There is no published entry to preview with."; "The resulting URL is not safe."; when the template is invalid the validation errors are shown joined; when the call fails "The preview could not load.". Right wording?
36. Warning for a template that uses a value that can change: "The URL changes when the entry is renamed." (comes from the API). Do you want a different Alert level or a fix action later?

### Plan 7d: trailing slash input

37. The trailing slash setting is a select with "Leave as built", "Always add" and "Always remove". When it is inherited it shows the label of the inherited value (for example "Leave as built"). The wording follows design answer 10. Confirm the labels and the order.

### Plan 7d: menu settings drawer and node overrides

38. The drawer "Menu settings": width (we use the width of the Revisions drawer), tabs "General" and "URLs", the entry points (toolbar button "Menu settings" after "Revisions", and a list row menu item right after "Open"). Is the width right?
39. General tab: "Menu title" input (required, at most 200 characters) and "Identifier" as a read-only secondary input with the description "The website loads this menu by its identifier." The identifier becomes editable in a later release (until the first build, then "Duplicate as new menu"). Should the read-only state look different, and is the description right?
40. The URLs tab shows the menu-scope rows. Each row can say how many nodes override it further: "<n> node overrides this further: <titles>" and "<n> nodes override this further: <first 3 titles>, ...". Right wording? Is "..." right when there are more than three?
41. The node form has a new section after the data form: a separator titled "URL" and one inherited-value row per overridable setting (for example "Default entry URL template"). The row label is the field label. A node of a given model can show a per-model value that wins, while the row is labelled with the default template ("Default entry URL template" shows the Article value). Should the label name the model, for example "Entry URL template (Article)"?
42. A tree row with node overrides gets a Tag "URL override" (muted). Right wording, and is a Tag the right marker?
43. When nothing sets a template for a node, the node form shows a warning Alert: "No <field label> is set, so this node has no URL. Set one in navigation settings or override it here." with the action "Open settings" (only shown to users who can read settings). Right wording? Should the action be a link?
44. When the menu settings could not load, the URLs tab and the overrides section show the error message with "Try again". Right wording?
45. The drawer's button in the editor toolbar shows the Tag "Errors" (destructive, light) when a save found errors in the title or a setting. The drawer does not open by itself, and the toast "Fix the errors before saving." stays. Is that right, or should the drawer open?
46. Unsaved menu title and menu setting edits show in the stale dialog and in "Copy my edits" as "Menu title" with "Title: <new>", and "Menu settings" with "<label> changed" per setting. Right wording?

### Plan 7d: code-changed banner and rebuild

47. The banner above the settings form (warning Alert): the title "Code changed since the last build", one line per part ("Node types: <names>", "Node fields", "Settings", "Content the menus use: <names>"), then "<outdated> of <built> menus were built with older code.", and when the check was cut off "Only the latest 500 builds were checked." The action is "Rebuild all <outdated> menus". Right wording and structure? Does the banner show the deploy date (open since plan 7a)?
48. The "Content the menus use" line shows the names of the content types and fields the menus read. Is that useful for an editor, or should it be dropped?
49. The header button "Rebuild all menus" (secondary) is always there for users who can edit settings, even when no build is outdated, so a stopped dispatcher can be restarted. After a click both buttons are disabled for the rest of the visit, with the reason "A rebuild was started." and the toast "Rebuild started." In the header the button currently sits to the right. Right behaviour? Should the reason show as a tooltip, and should the button show a loading state while the call runs?
50. The banner only shows on the settings screen, because it needs the settings read permission. Should it also show on the menu list and in the editor's build details? If yes, for which users?

### Plan 7e: language copies drawer

51. Where does the toolbar button "Language copies" go in the editor toolbar? It is a ghost `Button` with the `language` icon after "Menu settings". Is that the right place and label?
52. The drawer title is "Language copies" and the first item is "<language> · original" with the menu title and a status Tag. Right wording and structure?
53. The copy line shows tags: the status, "Live with n untranslated titles" (warning), "Original has changes" (manual mode), "Sync recommended" (tooltip "A revision of this copy was deleted, so synced changes may be missing."), "Sync requested" and "Publish pending". Right wording, variants and order? Where does each go in the line?
54. The layout of a copy line: a Separator with the language name, then the tags, a progress bar with "<translated> of <nodes> nodes translated", the sync mode select, "Sync now" and "Open", and a failure Alert. The copy lines have no visual separation on dev. What should one copy look like?
55. "Live with n untranslated titles" is always plural ("Live with 1 untranslated titles") and shows for any mode, because a live copy with flagged titles shows the flagged tree whatever the mode. Answer 16 says "publish-mode copy". Should the text be singular for one, and should it show in any mode?
56. The progress text "<translated> of <nodes> nodes translated": right wording? It is not shown for a copy with no nodes.
57. A sync failure shows a destructive Alert "Sync failed: <message>" with the API message. Right wording, and should it say when it failed?
58. "What changed in <original language> since the last sync" is an accordion item per copy. Each row has a Tag per kind (Added, Moved, Renamed, Relinked, Removed) and the node title. Right title and Tag variants per kind? What is shown when nothing changed?
59. The mode `Select` shows the description of the selected mode below it, and admin-ui has no description per option and no disabled reason per option. Draft: "Changes from the original arrive as a draft. You publish."; Manual: "Nothing happens automatically. Use Sync now."; Publish (with original): "Publishes together with the original."; Publish when translated: "Publishes by itself once every node is translated." Right wording? How should a disabled option explain itself ("You are not allowed to publish menus.")?
60. "Save or discard your changes first." disables "Sync now" and a switch into a publishing mode on the copy that is open in the editor with unsaved changes. Right wording and place (a note under the control, a tooltip)?
61. "Sync now" shows no visible pending state on dev (it sets "Sync requested" at once and the build ends quickly). Should the button show a loading state, and for how long?
62. The create dialog "Create language copy": title, the language select, the preflight note "<mapped> of <nodes> nodes have a target in <language>. <missing> will be marked as missing a translation.", the info Alert "There are no other languages to copy into.", the text "<language> already has a copy.", the sync mode radio group with descriptions, the buttons Cancel and "Create copy" and the toast "<language> copy created." Right wording? The plan said "Create copy" for the drawer button, the build shows "Create language copy".
63. Detach and the Detach dialog: is Detach also offered in the drawer or in the copy's editor? Answer 1 puts it in the row menu only. The dialog title "Detach <language> copy?", the body "<title> (<language>) becomes its own menu under the identifier below. It stops syncing with the original. This can't be undone.", the field "New identifier", the buttons Cancel and "Detach", "This menu is no longer a copy." and the toast "<title> (<language>) is now its own menu." Right wording?
64. "Duplicate as new menu": the title prefill "<title> copy", the toast "<title> is being duplicated. It opens from the menu list once it's ready.", "Save your changes first." for the link in a dirty editor, and "This menu is still being duplicated." for disabled items. Right wording?
65. The Retry button next to "Duplication incomplete" is ghost size `sm` (admin-ui has no xsmall). The row menu item is "Retry duplicate", the stopped duplicate's blocked text is "Retry or delete this duplicate first." Right size and wording?
66. The blocked delete dialog lines each copy with the language as title and the status line "<status> · <sync mode label>", with "Detach" (secondary) and "Delete" (ghost destructive; admin-ui has no such Button variant, the code uses what exists). Right wording and variant? The per-copy Delete confirm title is "Delete <title> (<language>)?". With no copies left the zero-copies wording and "Delete menu" is enabled.
67. The identifier in the menu settings drawer: "Change identifier" button, the toast "Identifier changed. The website loads this menu as <slug>.", the locked note "Locked since the first build, so website code that loads this menu keeps working." with the link "Duplicate as new menu", and the copy note "Copies use the original's identifier." Right wording? Should the 7d description "The website loads this menu by its identifier." return?
68. The Revisions drawer shows "Sync · <time>" for a revision written by sync. Right wording?
69. "Rebuild all menus" shows "Starting the rebuild…" while it starts and "A rebuild was started." afterwards. Right wording, and should the button show a loading state?

### Plan 7f: toolbar and progress strip

70. In a copy's editor toolbar, after the language switcher, there is a ghost `Select` with the sync mode and a ghost `Button` "Sync now". The drawer shows the description of the mode below the `Select`, and the toolbar has no room for it. Right place, and where does the mode note go (a tooltip, a line, nowhere)?
71. The toolbar controls are disabled with reasons: "Save or discard your changes first." (unsaved edits), "A sync is already requested." and the read-only reasons. Right wording, and should the reason show as a tooltip as it does now?
72. The progress strip sits above the tree in a copy: a progress bar with "<translated> of <nodes> nodes translated", the flag count Tags, in "Publish when translated" mode the text "Publishes by itself at 100%", and the ghost `Button` "Next flagged" with the key hint "J". What should the strip look like, and where does each part go? The bar is left out when the copy has no nodes.
73. The flag count Tags read "<label> · <n>", in this order: "Needs translation" (warning), "Missing translation" (accent), "Broken", "URL not built", "Query invalid", "Unknown type", "Fix errors" (destructive), "Moved by sync", "Changed by sync" (neutral). Right wording, variants and order? Should a count Tag filter the tree when clicked?
74. "Next flagged" is disabled with "No flagged nodes." when no shown node is flagged. The key J walks forward and wraps at the end. There is no key for "previous". Should there be one (for example Shift+J or K)? The key hint is inside the button, so the accessible name reads "Next flaggedJ". Should the hint sit outside the label?

### Plan 7f: tree filter and selection

75. The filter `SegmentedControl` All / Flagged / Changed by sync sits in its own row under the search box, because the search is full width. Brief screen 6 shows it beside the search. Where should it go? It combines with the search: a node shows when it matches both. Ancestors of a match stay and are muted. Right behaviour?
76. Empty and blocked texts: "No flagged nodes." and "No nodes changed by sync." in the tree, and "Show all nodes to move them." as the reason moves are off while a filter is on. Right wording? When the search alone empties the tree, the filter text is empty. What should show?
77. A row of a copy shows a checkbox when the node needs translation or was changed or moved by sync. It sits before the type icon in the tree row. Is that the right place, and should the checkbox show on every row, or only on those nodes a bulk action can change?
78. With one or more rows checked, a bar above the tree shows "<n> selected", "Mark as translated", "Mark as reviewed" and "Clear selection". With the Flagged or Changed by sync filter on, the filter row has a link "Select all (<n>)". Right wording, look and place?

### Plan 7f: row markers

79. A node that exists only in the copy shows the success Tag "Added in this copy" after the translation tags. Right wording and variant?
80. A node that sync changed (title or fields, not moved) shows a neutral Tag "Changed by sync". "Moved by sync" stays neutral. Should the two have different variants, and is "Changed by sync" the right text?
81. "Moved by sync" and "Changed by sync" can be dismissed with the x of the Tag. The dismiss means "Mark as reviewed". It is a working-tree edit saved with Save. Is a dismiss on a Tag the right control, and does the x need a tooltip? The x is hidden while saving and in a read-only editor.
82. The row's node actions menu has "Mark as translated" and "Mark as reviewed", shown only when they apply. Right wording and order next to the other items?
83. The unsaved-edit list in the stale dialog shows "Marked as translated" and "Marked as reviewed". Right wording?

### Plan 7f: Deleted in this copy

84. Tombstones are not tree rows, so they are listed in a section below the tree: the heading "Deleted in this copy (<n>)", per node the title (or the type label, muted, when empty), the neutral Tag "Deleted in this copy" and a ghost "Restore" button, and "Restore all" in the header when there are two or more. The brief shows struck-through rows in the tree. Is a section below the tree right, or should the rows be in the tree?
85. Restore is disabled with "Save or discard your changes first." while the editor has unsaved edits, and while a restore runs. The toasts are "<title> is restored with the next sync." and "<n> nodes are restored with the next sync." Right wording? The node comes back only after the forced sync, so should the button show a pending state?

### Plan 7f: node form in a copy

86. Below Title, a read-only input (secondary look) "Original title (<language>)" shows the original's title. When the original's node has no title it reads "Uses the <type> title". The input is left out when the original was never published. Right wording and place?
87. After a sync changed the source title of a node, the Title description reads `<language> changed in the last sync (was "<title>").` Right wording?
88. The node form header has "Mark as translated" (secondary) and "Mark as reviewed" (ghost), "Previous flagged" and "Next flagged" icon buttons and the text "Node <i> of <n> flagged" (or "<n> flagged" when the selected node is not flagged). Right layout, icons, labels and wording?
89. The problem alerts at the top of the form: warning "The target of this node is unpublished or deleted. Pick another one." and info "There is no <language> version of this target yet. It links to the <original language> one until there is." There is no action button, the picker is in the form below. Right wording and variants? Should the first have a "Pick a page" button as the brief shows?
90. Fields that are not translatable are disabled with "Not translated: the next sync replaces it with the original's value." Right wording? Is a disabled field right, or a read-only look?

### Plan 7f: why a menu is not built

91. The reason for "Not built" shows as a tooltip on the "Not built" text in the menu list and on the toolbar tag, and as a line under a not-built language in the build details. Is a tooltip enough, or should the reason be written next to the text?
92. The reasons, first match wins: duplicating ("This menu is still being duplicated."); unpublished ("This menu is unpublished, so the website no longer gets it."); a copy in "Publish when translated" mode with flagged nodes ("Only published menus are built. This copy publishes by itself once every node is translated (<n> left)."); a copy in a publishing mode ("Only published menus are built. This copy publishes by itself after its next sync. Publish it to build it now."); a copy in Draft or Manual mode ("Only published menus are built. Publish this copy, or switch it to a publishing sync mode."); any other unpublished menu ("Only published menus are built. Publish this menu."); a published menu with an identifier conflict ("The identifier is in use by another menu, so nothing is built. Change the identifier."); a stopped build ("The last build stopped before this menu was built. Rebuild it."); and a published menu with no build yet ("Waiting for the first build. Rebuild if this stays."). Right wording?

### Plan 7f: scope

93. Should an original's editor also get the strip (without the translation bar), "Next flagged" and the Flagged filter? An original has flags too: Broken, URL not built, Query invalid and Unknown type. Today only copies have them (user decision 3).

### Plan 7f: settings page gaps

94. The settings form's description sits as the first line of the form content, below the header, because `SimpleFormHeader` has no description prop. Should the description go in the header, which needs a change in the shared component?
95. An inherited trailing slash value shows in a disabled `Select`, because admin-ui `Select` has no read-only look. It looks disabled and its label greys. The text inputs show a read-only grey input. Should `Select` get a read-only look? Also, "Why this value?" is hidden in the note when the chain has only two levels. Is that right?

### Settings: CMS URL patterns list

96. Separator: how should its description and padding look? The `Separator` has no props for them, so the description is a `Text` line.
97. Title weight: should an item with its own pattern differ from one that uses defaults? Admin-ui titles are always semibold.
98. Should every item have the accent border, or only the open one? Now every item is bordered. Also, what should the open item's "Editing" description say?
99. Error state on an item: we use the destructive Tag "Fix errors" and the error text. Is that right? `Accordion.Item` has no error state.
100. Should the buttons in an open item be xsmall? We use `sm`.
101. Should "Uses defaults" show an example URL? That needs a preview per model.
102. Warnings: should they have a fix action ("Replace")? The API has no replacement value.
103. "Most used" placeholders: we show the first 5. Which should show?
104. "Preview with <entry title>": the API returns no title, so we show "Preview: <url>". Is that right?
105. The preview shows the path, not the full URL with the base URL. Should it show the base URL?
106. The segmented control label "Show": right wording?
107. Short labels "Entry URL" and "Model URL" in summaries and fields: we use the registration labels. Should the short labels be used?
108. "All <n> for <model>": we show "All <n>". Right?
109. The generic texts "Items use the defaults unless they have their own pattern" and "Filter <n> items": core cannot name models. Right wording?
110. The quick placeholder buttons show `{key}`, not the label. Right?
111. There is no loading cue while the preview runs. Should there be one?

### Plan 7g: DS gaps (for the designer)

These are admin-ui gaps we cannot close (we never edit `packages/admin-ui` or `packages/app-admin`). The earlier items are in `2026-12-11-navigation-design-decisions.md` (lines marked DS).

- `ListViewHeader` "Applies to" (moved by 7g): it renders an `h1` of level 4, a fixed `w-5/12` title, an empty actions row and its own Separator, and has no description. The settings page would get a second `h1`. The custom heading stays.
- `Separator` ignores `margin` when it has a label (A96 and the section margin of the settings page). The settings page passes no `margin`; the decisions doc marks the section margin DS (moved by 7g).
- Already listed: Alert area (full-bleed), Accordion spacing, Accordion accent border per item, `SegmentedControl` item tooltip, Button / Alert.Action `loading`, toggle Tag, Tag dismiss tooltip, `Select` read-only look, `FieldBuilder` read-only look.

### Plan 9: DS gaps (for the designer)

Not built, because they need `packages/admin-ui` or `packages/app-admin` (we never edit them):

- C6 permissions description: `PermissionRenderer` has no per-action description (`app-admin/src/permissions/PermissionRenderer.tsx:128-129`, `permissions/types.ts:21-26`).
- C2 expand-toggle label: `DataTable` hardcodes "Expand row" / "Collapse row" (`admin-ui/src/DataTable/DataTable.tsx:367`).
- C26 required marker: the `app-admin` formModel has no display-only required marker (`.required()` always validates).
- The designer's DS requests: Button `loading`; read-only `Select` and fields; toggle `Tag`; `Tag` dismiss tooltip; `SegmentedControl` disabled reasons; `Separator` spacing.

### Plan 7g: placeholder copy to confirm

112. The tooltips of a row without a usable URL: "This item has no URL." and "This item's URL is not safe to link to." Right wording?
113. The mode notes at the right end of the copy strip: manual "Syncs when you use Sync now", draft "Changes arrive as a draft", publish "Publishes with the original" (publish when translated keeps "Publishes by itself at 100%"). Right wording?
114. The Tag "Restore pending" in "Deleted in this copy" after a restore (it is gone after the next build or reload). Right wording and variant?
115. The empty tree after a search alone: `No nodes match "<query>".` Right wording?
116. The copy ⋯ menu in the editor toolbar: label "Copy actions", placed after Publish. Right label and place?
117. An original's filter bar is hidden when it has no flags (same rule as the strip). Right?
118. The warnings of the URL template field show while focus is anywhere in the field wrapper, including its buttons (the row action and trigger too). Should they show only while the input has focus?
119. The progress bar in the copy strip is `w-80` (320 px) because admin-ui has no 360 px width; the design shows 360 px. Is 320 px right?
120. A59 in the create-copy dialog: the drawer and the toolbar never disable a publishing mode (a blocked pick shows the reason in the note), but the "Create language copy" dialog still disables the publishing modes without the publish permission. Does A59 cover the create dialog too?
121. While the editor saves, the menu settings drawer is read-only and the language copies drawer's writes are disabled with the reason "Wait for the save to finish." Right wording?

### Plan 8: unavailable and changed behaviour
122. Date conditions "not on" and "before" (and "on or before") never match entries without a date: on a date-only field an undated entry is left out of both. Right behaviour, or should "not on" include undated entries?
123. "Between" for dates is not available: the CMS datetime filters have no `_between`. Right to leave it out, or should the CMS get it?
124. The deploy date in the code-changed banner (answer 47) is not available: the API has no deploy timestamp. Right to leave it out?
125. The page picker's language Tag for a stored page in another language shows the language code (for example "de"), because the description "<path> · <language>" already shows the code. Should it show the language name?
126. The page picker search matches the latest revision's title, while the picker shows the published title. A page can show a title the search text does not match. Right, or should the search match the published title?
127. The missing-settings sentence now names the model: "No Entry URL (Article) is set…". Right wording?

### Plan 9: texts and behaviour to confirm
128. Unpublishing an original does not switch its language copies to Draft (the API only switches the copy being unpublished), so the unpublish dialog does not say so. Right, or should copies follow?
129. Revision delete reasons: "The live revision can't be deleted." and "You're editing this revision." Right wording?
130. Changing a node type asks for confirmation also when only child nodes move. New wording when no field is lost: "Its <n> child nodes move up one level. The title and custom fields stay." ("Its 1 child node moves up one level." for one). Right?
131. Unknown type: "Hidden on the website with its 1 child node." (singular for one). Right?
132. Unpublish stays in the revision ⋯ menu of the live revision (answer 13's list does not name it), and the latest draft's action reads "Roll back to this revision". Right?
133. The editor has no delete toast, because the list has none ("the toast the list uses" does not exist). Should deleting show one in both places?
134. The "Live" revision Tag is success-light, like other Published status Tags. Right?
135. The editor delete-blocked dialog cannot show "Changes pending" or "Duplication incomplete" lines for copies (the copy data is not loaded there; a duplicating menu cannot be opened in the editor). Right to leave them out?
136. The with-edits stale dialog also ends "Reload to see the current version, then try again." Right, or should it keep only the cause sentence?

### Plans 10 and 11: designer answers round 3 (2026-12-14)

Plan 10 (`docs/.bruno/plans/2026-12-14-navigation-menus-10-required-texts.md`) and plan 11 (`docs/.bruno/plans/2026-12-14-navigation-menus-11-designer-round3.md`) are done; status in `docs/.bruno/specs/2026-12-14-navigation-menus-designer-answers-round3.md`. Questions 128–137 are answered.

138. While you view an older revision, the latest draft's ⋯ menu shows "Roll back to this revision" disabled with "Open the latest revision to publish.", because publishing acts on the latest revision. Answer 132 lists the item as enabled for any other revision. Keep it disabled with that reason, or hide it on the latest draft?

### Plan 12 (2026-12-14)

Question 138 is built (the latest draft is published from an older revision). Open:

139. While you view an older revision, the latest draft's ⋯ item reads "Roll back to this revision", but it publishes that draft: the dialog says "Publish revision <n>?" with "The live menu is replaced with revision <n>." and the toast says "Menu published.". Should the item read "Publish this revision" on the latest draft?
140. When publishing or rolling back another revision fails validation while you view an older revision, only the server message shows (often "Validation failed."). Should it say more, for example "Open revision <n> to see the errors."?
141. After a newer revision goes live, the replaced revision is "Unpublished" in the API and in the editor header, but the Revisions drawer tags every non-live revision "Draft" (the tags are Live / Current / Draft). Should the drawer show "Unpublished" for a revision that was live before?

### Plan 13 (2026-12-14)

Questions 139–141 are built (`docs/.bruno/plans/2026-12-14-navigation-menus-13-designer-round4.md`). No open designer questions from plans 10–13.

### Plan 14: questions for the designer (2026-12-14)

142. A condition row with an empty value is left out of the query, so the save succeeds and the row is gone after a reload. Should Save be blocked with an error on the row (for example "Enter a value."), or should the row show a hint?
143. Opening a revision from the Revisions drawer changes the page, so the drawer closes. Should it stay open?
144. Menu actions (Detach, Duplicate as new menu, Delete menu) are hidden while an older revision is open. Keep that, or show them?

### Plan 14 status (2026-12-14)

Done (`865c2ea240`, `0e420eed59`, `9163ac7cf7`): the Raw filter applies once typing pauses; the URL rule lives in `src/shared/menuUrl.ts` for API and admin, and the template preview follows the trailing-slash setting (`EffectiveTrailingSlash`). OpenSearch and SQL runs of `navigationPagesGraphql`, `menuBuilder`, `preview`, `build`, `buildStatus` and `cmsNodes`: all pass, no code change. Not added: a build-level limit-area case (unreachable through save) and a folder-access page test (the WB test harness has no folder permissions). Browser check on dev: Save turns on while the raw textarea has focus, invalid JSON shows "This is not valid JSON.", generated URLs follow "Always add" / "Always remove"; the template field preview line itself was not found in the browser (unit tests cover it). Open: questions 142–144.

### Plan 15: question for the designer (2026-12-14)

145. A condition row the user started but left without a value is lost when they select another node (the form is per node; only a save checks the rows). Should selecting another node be blocked with the row error, or should the row be kept and checked at save?

### Plan 16 status (2026-12-14)

Done (`18a86db6a9`, `3e5aea46da`, `21c260eb18`, `2dc5aec802`): the admin code of navigation-menus, -cms and -wb follows the Webiny MCP skill `webiny-admin-architect`: `createReactiveComponent` instead of `observer` (56 files; `mobx-react-lite` dropped from -cms and -wb, kept in navigation-menus for two tests), no `cond && <JSX>`, `resolve` on every admin feature, the settings segment group and the URL placeholders row as their own components. A full sweep of all 340 test files of the three packages found three stale tests, fixed: `DuplicateMenuDialog` (missing icon mock, "(copy)" title; `8e6a53c024`) and the sync-state reads with `systemWrites` (`4efb2c5a7a`). Browser smoke check on dev: list, settings (CMS URL patterns, placeholders "All" dropdown), editor and drawers render; no console errors. Open: C6, C2 expand-toggle label, C26 (admin-ui / app-admin).

### Plan 19: questions for the designer (2026-12-23)

146. Language copies drawer: with three or more Tags in the copy line, every Tag is cut off ("Pu…", "Original…", "Live with 7 …"). How should the line look with several Tags?
147. "What changed since the last sync" lists added, moved, renamed, relinked and removed nodes, not nodes where only a setting changed ("Open in new tab"). Should it list them?

Answers: `docs/.bruno/specs/2026-12-23-navigation-menus-designer-answers-round6.md`. Plan: `2026-12-23-navigation-menus-19-designer-round6.md`.

### Plan 19 status (2026-12-23)

Built: `5d8324e9fe`, `e8fee5f4d4`, `3f81e57eb0` (copy line layout, "Settings changed" with labels, one row per node). The browser check on dev found that the open editor kept the old tree after a sync from the drawer; fixed in `e78f7255a8` (the editor reloads quietly after every build message, not only after a build it showed). Two deviations from answer 147: an overrides-only change of the original shows "No changes since the last sync." (a sync never copies overrides), and placement always reads "Show items".

Questions for the designer:

148. "What changed" rows: three Tags take most of the row (about 440 px), so a long title wraps to five lines. Should the Tags go below the title and description?
149. Copy line row 3: the progress bar and "0 of 8 nodes translated" sit 12 px apart like separate rows. Which gap belongs between them?
150. Copy editor tree: a long node title pushes the row's Tags together until they are cut off ("Nee…", "Ch…"). Should the title truncate instead?

Questions 148-150 were settled on 2026-12-23 without the designer, on the user's request:

- 148: Tags of a "What changed" row go below the title and description, and wrap.
- 149: the progress text sits 4 px below the bar.
- 150: a long node title in the tree truncates, with the full title on hover; Tags and row actions keep their size. In the node form heading the title takes at most two lines, with the full title on hover, and its Tags no longer shrink.
- The two deviations from answer 147 stay: overrides-only changes are not listed, and placement reads "Show items".
