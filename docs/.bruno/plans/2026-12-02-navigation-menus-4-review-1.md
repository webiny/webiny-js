# Navigation Menus plan 4 — review 1 findings (to apply)

Fable 5.2 review of `2026-12-02-navigation-menus-4-website-builder-node-types.md` (commit `dd361e1772`), 2026-12-03. Verdict: not ready to execute. Work paused by the user after this review; apply these to the plan, then run a second review.

Paths under `packages/`.

## Blocker

1. **Title/path sort is not supported by CMS storage** (Tasks 4, 6). DDB sorts only `field_ASC` / `values_<fieldId>_ASC` (`api-headless-cms-storage/src/filtering/fields/extractSort.ts:7,15`) and has no searchable-JSON sort; OpenSearch resolves a searchable-JSON sort path to `properties.unknown` (`api-headless-cms-utils-os/.../SearchableJsonSearch.ts:54-60`); the pages' sorter has no title/path (`api-website-builder/src/graphql/pages/pages.typeDefs.ts:201-218`). No default sort either (DDB `savedOn_DESC`, OpenSearch `id`), so `limit` gives different pages per storage. Proposed fix: only `publishedOn_ASC|DESC` (→ `lastPublishedOn_*`), default `publishedOn_DESC`; `path` and `title` `sortable: false` in `describe`; drop the `title_ASC` test; roadmap note that title/path sort needs CMS storage work.

## Important

2. **Storage failures must throw** (Tasks 3, 6), so the build keeps the previous build and records a build error (`navigation-menus/src/api/features/BuildGroupTask/BuildGroupTask.ts:445-447,483-485`). `operatorNotAllowed` only for stored data that no longer parses; never `live: false` on a storage error.
3. **`wbPageList.resolve` missing** (Task 6). MenuBuilder drops nodes whose resolution is not live (`MenuBuilder.ts:107-112`). Specify `resolve → { nodeId, live: true }`.
4. **`validate` redundant, `limit` default never applied** (Task 6). The tree validator already runs `dataSchema` (`MenuTreeValidator.ts:130-135,195-207`). Omit `validate`; test `dataSchema.safeParse` (forbidden key nested in `AND`/`OR`); `expand` parses `node.data` through the schema to get the default `limit`.
5. **No shared bounded-concurrency helper for Website Builder** (Task 6). Only `navigation-menus/src/api/domain/forEachWithConcurrency.ts` exists. Move it to `@webiny/utils` and use it from both packages.
6. **Path filters do not survive `mapToLanguage`** (Task 6). Translations get `/<code>/…` paths (`TranslatePageUseCase.ts:61-68`, `app-website-builder/.../AddLanguageModifier.ts:54-57`), so `path_startsWith: "/en/blog/"` copied to a `de` menu matches nothing. Decide: rewrite `path` / `path_startsWith` with `PagePath.setLanguageCode` (`api-website-builder/src/domain/page/PagePath.ts`) in `mapToLanguage`, or record for plan 6 and flag the copy.
7. **Pages without `properties.language`** (Tasks 4, 5): API-created pages and projects without languages have none (`__tests__/mocks/page.mock.ts`; `GetPageLanguagePathsRepository.ts:42`). Decide the rule (does a language menu list them? does a language-less root count for any language?) and test it; Task 5's root needs `language: "en"`.
8. **Translations query has no limit** (Task 5): default 50 (`api-headless-cms/.../ListEntriesRepository.ts:36`). Pass an explicit limit; fetch roots with Task 2's use case and filter language in memory instead of a second list query.
9. **Spike is DDB-only in practice** (Task 4). Name `yarn test:os` and `yarn test:sql` runs for `listPublishedPages` and `listPageTranslations` (`sourcePage_in`); a failed run goes to Task 9 as open. From code, all three storages do a case-insensitive prefix (`db-utils/.../StartsWithFilter.ts`, `api-opensearch/.../startsWithQuery.ts`, `api-headless-cms-pg/.../compileFilter.ts:139-143`).

## Minor

10. **Task 8 is feasible**: navigation-menus `useHandler` `register` hook runs before `Extension.register`; pass `container => WebsiteBuilderFeature.register(container)` (precedent `api-website-builder-scheduler/__tests__/__mocks/context/useHandler.ts:14-24`). Don't register `BackgroundTasksFeature` (overrides `NoopTaskService`). Add devDependency, then `yarn`, `node scripts/generateTsConfigsInPackages.js`, `yarn webiny sync-dependencies`. Trashing the page fires the real trigger: assert that instead of calling it by hand.
11. **Task 7 hook exists**: `useHandler({ legacyPlugins: [container => …] })` runs plain functions last (`api-headless-cms-testing/src/createCmsTestHandler.ts:138,152-156`); must be an arrow function.
12. **Revision delete fires twice for an only revision** (`DeletePageRevisionUseCase.ts:55-58`); trigger only when `page.status === "published"` (like the CMS rule).
13. **Generated `watchIds` redundant** (Task 6): `wbPages:any` covers every page event; return `[]`.
14. **`describe` unreachable**: no GraphQL exposes it. Add the query (in navigation-menus, e.g. `describeNodeType(type, input)`) or name the plan that does.
15. **Folder key differs from plan 5** (`folderId` here vs `location.folderId` in spec 5.7 CMS). Pick one for both. `folderId` as `valueType: "text"` is a text box, not a folder picker → designer question.
16. **Task 1 misses test edits**: `LIST_NODE_TYPES` (`navigation-menus/__tests__/graphql/menuQueries.ts:164-178`) and the exact `toEqual` (`menus.test.ts:322-328`). Return `group` nullable; the admin labels missing ones "Other apps".
17. **Conventions**: split `pageListQuery.ts` (schema vs mappers); WB domain lives in `src/domain/…` and features use UseCase + Repository; `PageModelProvider` abstraction is `api-website-builder/src/domain/page/abstractions.ts:74`; handler files `On…Handler.ts`; `NavigationPage.path` optional (a page without a path resolves live with no URL, spec 5.5); say how tests count storage calls (counting decorator via item 11's hook).

Verified without findings: optional dependency syntax (`api-core/src/features/encryption/EncryptionService.ts:71`), event payloads carry `page`, unpermissioned published reads, trash exclusion, `systemWatchIds` includes generated ids, roadmap row 4 coverage.

## Decisions needed before applying

- Item 6: rewrite path filters per language in `mapToLanguage`, or defer to plan 6.
- Item 7: rule for pages without a language.
- Item 15: one folder key for both plans; folder picker question for the designer.
