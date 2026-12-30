# Navigation menus plan 7a — check of review 1 fixes (2026-12-05)

Plan at `8b6f4c5a40`, diff from `c2c916747d`. Scope: only what the fixes changed. "l.N" = plan line now; code paths under `packages/`. No test was run.

Counts: **APPLIED 26, PARTIAL 2, NOT APPLIED 0, WRONG 0** (22 review findings + 6 user decisions). New problems: **8** (4 important, 4 minor).

Overall: **needs one small fix pass** for N1–N4 (Tasks 18, 19, 20 and Decision 10). Tasks 1–17 are ready to execute as written.

## Verdicts — review findings

| Id | Verdict | Plan lines | Note |
|---|---|---|---|
| C1 | PARTIAL | l.9, l.11, l.28, l.56, l.509-564, l.568-582 | Re-based on `ListView` + `ListPresenter` + `LocalDataSource`; paths and member names are real. Three claims do not match the shipped API: N1, N2, N3. Designer question on pagination dropped. |
| C2 | APPLIED | l.24, l.40, l.53, l.283, l.305, l.606-607 | `canEdit("menu")`, read-only test case, 7b note. |
| I1 | APPLIED | l.7, l.9, l.26, l.57, l.379-400, l.607 | Registry in `navigation-menus`, registration only, no public export, spec 5.5 amended in Task 21. |
| I2 | APPLIED | l.9, l.25, l.437, l.441-445, l.467 | `MainGraphQLClient` path exists (`app/src/features/mainGraphQLClient/index.ts`); background-tasks file and lines match; `BaseError.code` abstract confirmed. |
| I3 | APPLIED | l.19, l.49, l.141, l.169, l.171 | `limit: MAX`, `truncated = meta.hasMoreItems`, seven calls. |
| I4 | APPLIED | l.19, l.23, l.138, l.169, l.173, l.249, l.270, l.606 | Budget stated (5 s, 512 MB), gated measure tests. See N5. |
| I5 | APPLIED | l.19, l.29, l.50, l.169, l.171-172, l.560, l.562 | Orphan copy top-level, local hide after delete, `copyCount` note. |
| I6 | APPLIED | l.23, l.52, l.231-234, l.238, l.252, l.268, l.607 | `diffStored(stored, current, usedTypes)`, same signature in Tasks 6 and 7. See N7. |
| I7 | APPLIED | l.43, l.346-359, l.373, l.384, l.399 | Spike in Task 11, `exports.test.ts` API-only. See N6. |
| I8 | PARTIAL | l.30, l.58, l.586-599, l.616 | Seed script per user decision; exclusion from tests and build verified (`testing/vitest.project.ts:4`, `tsconfig.build.json:3`, `package.json` `webiny.publishFrom: "dist"`, root `tsx`). Two seeded states use a recipe that does not produce them: N4. |
| M1 | APPLIED | l.82 | Red step now asserts on the fixture's `expand` result. |
| M2 | APPLIED | l.22, l.91, l.98 | Repository in Files, crash case in the test. |
| M3 | APPLIED | l.153, l.169, l.171 | `total = max(total, created)`. |
| M4 | APPLIED | l.24, l.283, l.300 | Schema checks the count only. |
| M5 | APPLIED | l.45, l.238, l.279 | Fixture records the context; fingerprint fixture reused. |
| M6 | APPLIED | l.24, l.303, l.606 | Noted for 7d (the allowed option). |
| M7 | APPLIED | l.27, l.54, l.407 | Settings route under `entity="settings"`, nav entry in 7d. |
| M8 | APPLIED | l.27, l.414-418, l.424, l.578, l.620 | `menuId` required, button disabled with tooltip. |
| M9 | APPLIED | l.51, l.498-499, l.503 | `nodes: 0` → `upToDate`, tested. |
| M10 | APPLIED | l.29, l.606 | |
| M11 | APPLIED | l.371 | |
| M12 | APPLIED | l.571, l.580, l.606, l.616 | Banner question moved to 7d; jsdom view test added. |

Review "Decisions" and "Designer questions" sections: applied (l.19-31, l.614-630). Cross-references to question numbers are right after renumbering (l.20 → 8, l.27 → 3, l.41 → 13, l.578 → 10).

## Verdicts — user decisions

| Decision | Verdict | Plan lines |
|---|---|---|
| C2: `canEdit("menu")`, read-only sees no generated rows in 7b | APPLIED | l.24, l.40, l.606 |
| I1: registry in `navigation-menus`, nothing in `app-admin`, spec amended, registration only | APPLIED | l.26, l.37, l.384, l.607 |
| I8: tests only for the API, committed seed under `__tests__/deployed/`, env vars, README, no fixtures mode | APPLIED | l.30, l.589-594, l.616 (recipe problem: N4) |
| I2: `MainGraphQLClient`, SDK website-read only | APPLIED | l.25, l.37 (`packages/sdk` in the empty-diff check) |
| Q5: no "Read the docs" button | APPLIED | l.31, l.578 |
| Q15: "Navigation menus" / "Manage navigation menu permissions." | APPLIED | l.31, l.367 |

## New problems introduced by the fixes

### Important

**N1. A filter change reloads, and `items` cannot see the filters (l.28, l.530, l.560, l.562).** `LocalDataSource.query` answers without loading only when search or sort changed (`app-admin/src/presentation/listPresenter/LocalDataSource.ts:79-97`, `changesOnlySearchOrSort` l.108-117; test "loads again when anything other than search or sort changes", `LocalDataSource.test.ts:79-85`). Its `_query` is private (l.26), so a subclass's `items` has no access to `filters`. The plan pins "none on search, filter or sort" and tests "the list use case called once across search / filter / sort": that test fails with the shipped class.
Fix: `MenuSummaryDataSource` overrides `query(params)`: it keeps `params.filters` in its own observable and calls `super.query({ ...params, filters: undefined })`. `items` reads the kept filters; a filter change does not load; a refresh (same query repeated) still loads. State this in Task 18 "Produces" and keep the test. (Alternative: accept one load per filter change and change the pin and the test; the override is still needed to read the filters.)

**N2. `ListView` needs the full `IListActions`, a `namespace`, and its filter bar is a toggled form (l.550-557, l.575, l.578).** `ListViewProps` (`app-admin/src/components/ListView/ListView.tsx:6-18`): `list`, `actions: IListActions`, `namespace`, and the parts as props `header` / `filters` / `content` / `bottomBar`. `ListView.Content` calls `actions.loadMore` (`ListViewContent.tsx:27-30`); `ListView.Filters` calls `actions.filter.clear` and renders only while `showingFilters` (`ListViewFilters.tsx:21-45`, `Filters/Filters.tsx:30-32`), with filters given as `{ name, element }` inside a `@webiny/form` `Form`; `ListView.Header` requires `title.icon` (`ListViewHeader.tsx:9-17`). `IMenuListPresenter` exposes only `search.set/clear`, `sort.toggle`, `filter.set/clearAll`.
Fix: the presenter exposes `actions: ListPresenter.Actions` (the list presenter's own object) instead of the three partial members; Task 19 states `namespace`, `showingFilters={true}` (filters always shown, no toggle) or `filtersToggle`, the header icon (the nav icon), and that the status and language controls are form-bound filter elements. Status "All" and language "All languages" clear the key (so `emptyWithFilters` stays false, `ListPresenter.ts:67-69`).

**N3. `ListView.BottomBar` has no slot for the planned text (l.28, l.56, l.536-539, l.547, l.578, l.627).** Its props are `meta.itemLabel` and `status` only; it prints "Showing {currentCount} out of {totalCount} {label}." (`ListViewBottomBar.tsx:6-9, 27-32`). "n menus · m language copies" and "Showing the first 1000 menus." cannot be rendered there, and Global Constraints forbid both an `app-admin` change (l.37) and a hand-built bar (l.41).
Fix: `ListView.BottomBar meta={{ itemLabel: { singular: "menu", plural: "menus" } }}`; the copies count and the truncation notice go to `ListView.Header` `title.after` (admin-ui `Tag` / `Text`) as the 7a placeholder; designer question 10 is widened to ask where both belong. Update Decision 10, Review Focus 8, `MenuListFooter` and Task 19.

**N4. The seed cannot create two of its states as described (l.593).** (a) "A group whose build fails for one language (a node with an invalid query …)": an invalid query is a node issue (`queryInvalid`, `api/features/MenuBuilder/MenuBuilder.ts`), not a build error. `buildErrors[menuId]` is written only when the build throws or its save fails (`BuildGroupTask/BuildGroupTask.ts:543-575`) or for same-language losers (l.479-486). The plan's own Task 4 test separates the two (l.171). (b) "A duplicating group (… script exits before it finishes)" is a race: on a deployed environment the task finishes. Slug conflict through public `createMenu` is unverified.
Fix: Task 20 Step 1 first checks which states are reachable through the public GraphQL API; the README lists the others as "not seedable, covered by tests" (candidates: failed language, duplicating, slug conflict). The seed adds a `queryInvalid` menu as the "needs attention" row. Step 3 checks only the seeded states in the browser.

### Minor

- **N5. Measure tests (l.138, l.173, l.270):** the default test and hook timeout is 30 s (`testing/vitest.config.ts:131-132`) and the seeding method is not named. Fix: seed through the repositories / CMS batch writes, not the use cases; set an explicit timeout in the two files.
- **N6. `ListView` import path (l.43, l.575):** the plan says "sub-path" without naming it; the redirects list imports the root barrel (`app-website-builder/.../DocumentList.tsx:4`). Name `@webiny/app-admin/components/ListView/index.js` (resolves through `"./*"`). The Task 11 spike should also import it and the real `ListPresenter` under jsdom, since Tasks 18 and 19 depend on both loading there.
- **N7. `usedTypes` has no producer (l.234, l.238, l.252):** the test calls an undefined `typesOf(m1)`; the tree walker `collectNodesByType` is private to `BuildFingerprint.ts:15`. Fix: `diffStored(stored, current, menu: NavigationMenu)` and compute the used types inside `BuildFingerprint`; Task 7 passes the published menu.
- **N8. Type gate for colocated admin tests (l.44):** `check:test:types` keeps only errors under `__tests__/` (`scripts/typecheckTests/typecheckPackage.ts:22-25`), so it covers the seed script but not `src/admin/**/*.test.ts(x)`. Those are typed by the build (`tsconfig.build.json` includes `src`). Say so in the "Type gate" line, so a green gate is not read as covering them.

## Checked and fine

No scope creep found. Interfaces agree between tasks except N2 and N7. `ListPresenter` config members used by the plan exist (`initialSort`, `assistant.view` / `rowTitle` / `rowId`, `empty`, `emptyWithFilters`: `listPresenter/abstractions.ts:40-65, 81-104`); `LocalDataSource` members `items`, `load`, `searchIn` match (l.43-49); sort works on the row fields `title` and `savedOn`. `createPermissionSchema`, `createPermissionsAbstraction`, `createPermissionsFeature`, `createHasPermission`, `createUsePermissions` are exported from `app-admin/src/exports/admin/security.ts`. `@testing-library/react` is a devDependency of `app-admin`. `describe.skipIf` keeps the measure files out of normal runs.
