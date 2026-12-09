# Navigation Menus — admin Result pattern, error codes and a lighter editor load

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After the rebase on `next` (`7be2eefe73`, "admin use cases and repositories use Result pattern"), the navigation menus admin follows the new convention: gateways throw `GatewayError`, repositories return `Result`, use cases return `Result`, and every caller checks it. Error codes follow `App/Entity/Error` on the API and the admin. Opening the editor makes one request for the menu instead of five.

**Why:** the build fails where our presenters call the languages app's `ListLanguagesUseCase` (now `Result`); our own 19 admin features still throw `NavigationMenuGatewayError` and return plain values, against `ai-context/code-style/admin-use-cases-return-result.md`; our API codes (`NAVIGATION_MENU_STALE`) are flat, against `ai-context/code-style/error-codes-are-app-entity-error.md`. User decision 2026-12-07: editor load option 1 (one GraphQL document for the menu data, node types and fields cached per session, languages from the languages app's cache).

**Conventions (binding):** `ai-context/code-style/admin-use-cases-return-result.md`, `ai-context/code-style/error-codes-are-app-entity-error.md`, `ai-context/code-style/use-cases-go-through-repositories.md`. Prior art: `packages/webhooks/src/admin/features/*` and `packages/app-aco/src/features/folders/`.

## Global Constraints

- Gateway: returns values, throws only `GatewayError` (through `unwrapGraphQLResponse` from `@webiny/app/features/graphqlClient/index.js`). Repository: `try { … } catch (error) { return Result.fail(DomainError.from(error)); }`, returns `Result.ok(...)`; a missing record is a NotFound failure, never `Result.ok(null)`. Use case: returns the repository's `Result`. Nothing above the repository imports `GatewayError`. Read errors with `error.is(code)`, never `instanceof`. No `try/catch` around a use case: every caller checks `result.isFail()` and handles the failure path (no silent skip, no `!` / cast on the value).
- `NavigationMenuGatewayError` is removed. Error data the presenters read today (`error.data.issues`, `error.data.cause`, `savedBy`, …) is read from `result.error.data`, typed by the domain error class.
- One abstraction / implementation / feature per file; named interfaces only; no `Impl` / `Abstraction` suffix on exports or files; minimal barrels; export the `IXxxErrors` interface of every exported use case.
- Error codes are the same on the API and the admin. Code map (API `src/api/domain/errors.ts` and the bridges; admin `src/admin/domain/errors.ts`):
  - `NAVIGATION_MENU_NOT_FOUND` → `NavigationMenus/Menu/NotFound`; `NAVIGATION_MENU_NOT_AUTHORIZED` → `NavigationMenus/Menu/NotAuthorized`; `NAVIGATION_MENU_PERSISTENCE_ERROR` → `NavigationMenus/Menu/PersistenceError`; `NAVIGATION_MENU_VALIDATION_ERROR` → `NavigationMenus/Menu/ValidationError`; `NAVIGATION_MENU_STALE` → `NavigationMenus/Menu/Stale`; `NAVIGATION_MENU_CHANGED` → `NavigationMenus/Menu/Changed`; `NAVIGATION_MENU_DUPLICATING` → `NavigationMenus/Menu/Duplicating`; `NAVIGATION_MENU_HAS_COPIES` → `NavigationMenus/Menu/HasCopies`; `NAVIGATION_MENU_LANGUAGE_TAKEN` → `NavigationMenus/Menu/LanguageTaken`; `NAVIGATION_MENU_NOT_A_COPY` → `NavigationMenus/Menu/NotACopy`; `NAVIGATION_MENU_PUBLISHED_REVISION_DELETE` → `NavigationMenus/MenuRevision/PublishedDelete`; `NAVIGATION_MENU_SLUG_LOCKED` → `NavigationMenus/MenuGroup/SlugLocked`; `NAVIGATION_MENU_SLUG_TAKEN` → `NavigationMenus/MenuGroup/SlugTaken`; `NAVIGATION_SETTINGS_STALE` → `NavigationMenus/Settings/Stale`.
  - Bridges: `NavigationMenusCms/Entries/PersistenceError` → `NavigationMenusCms/Entry/PersistenceError`; `NavigationMenusWb/Pages/PersistenceError` → `NavigationMenusWb/Page/PersistenceError`. `NavigationMenusCms/Model/NotFound` stays.
  - Any other error code found under the three packages' `src` (grep `code =` and `code:` in error classes and `ErrorResponse` calls) is mapped the same way and added to this list in the commit message. Issue codes inside `data.issues` (`titleRequired`, `invalidData`, …) and build issue codes (`queryInvalid`, …) are not error codes and stay.
- No storage or network calls in loops. Tests one file at a time, by path (`yarn test:ddb <path>`; API tests too). Type gate `yarn build -p <package>` for every touched package. Before each commit `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5`. Never push, never amend.
- No change outside `packages/navigation-menus`, `packages/navigation-menus-wb`, `packages/navigation-menus-cms`, `packages/sdk` (only if its tests assert an old code) and docs.

---

### Task 1: API error codes

**Files:** `packages/navigation-menus/src/api/domain/errors.ts`, the bridges' `src/api/domain/errors.ts`, every API file and test that writes or asserts an old code (grep), the deployed seed if it matches codes, `packages/sdk` tests only if they assert an old code.

- [ ] **Step 1:** Rename the codes (Global Constraints map). Update tests that assert codes.
- [ ] **Step 2:** Run every changed API test file one at a time (`yarn test:ddb <path>`), all pass; build the three packages.
- [ ] **Step 3: Commit** — `refactor(navigation-menus): error codes follow App/Entity/Error`

### Task 2: Admin domain errors and Result features

**Files:**
- Create: `packages/navigation-menus/src/admin/domain/errors.ts` (one class per code of Task 1 the admin reads, data typed: `NavigationMenuValidationError` with `{ issues: NavigationMenuValidationIssue[] }`, `NavigationMenuStaleError` with the stale data the API sends, …; plus `NavigationMenuPersistenceError`), and for every feature under `src/admin/features/*` that calls the API: `<Name>Repository.ts`, the repository abstraction in its `abstractions.ts` (Gateway / Repository / UseCase sections with `Interface`, `Error`, `Return` as in `packages/webhooks/src/admin/features/ListWebhooks/abstractions.ts`).
- Modify: every gateway (throws via `unwrapGraphQLResponse`), every use case (returns `Result`), every feature registration; tests of gateways / use cases.
- Delete: `src/admin/domain/NavigationMenuGatewayError.ts` and its uses.
- Features: CheckMenuSlug, CreateMenu, DeleteMenu, DeleteMenuRevision, GetMenu, GetMenuBuildStatus, GetMenuCopies, ListMenuRevisions, ListMenuSummaries, ListNodeFields, ListNodeTypes, PreviewListNodes, PublishMenu, RebuildMenu, StopMenuBuild, UnpublishMenu, UpdateMenu. Not API-backed (no change): MenuBuildMessages, NavigationMenuPermissions.

- [ ] **Step 1: Failing tests** per feature: the use case returns `Result.ok` with the mapped value; an API envelope error arrives as a failed `Result` whose `error.is(<code>)` is true and whose `data` is kept; a thrown network error arrives as a failed `Result` with the default code.
- [ ] **Step 2–4:** FAIL → implement → PASS, one file at a time; build.
- [ ] **Step 5: Commit** — `refactor(navigation-menus): admin features return Result`

### Task 3: Presenters check every Result

**Files:** every caller under `src/admin/presentation/**` and `src/admin/**` of a use case from Task 2 and of `ListLanguagesUseCase` (`MenuEditorPresenter.ts`, its sub-presenters and collaborators, `MenuListPresenter.ts`, `MenuSummaryDataSource.ts`, `NewMenuPresenter.ts`, …), and their tests.

- [ ] **Step 1:** Replace every `try/catch` around a use case and every code check on a thrown error with `result.isFail()` / `result.error.is(code)` / `result.error.data`. Behaviour stays as it is today: the same dialogs, toasts, texts and state per failure; a failed languages read gives the current fallback (codes as labels). Every result is checked, failure path included.
- [ ] **Step 2:** Update the tests' fakes to return `Result`s; add a failure-path test where a caller had none. Run each touched test file one at a time; all pass. `yarn build -p @webiny/navigation-menus` passes (the rebase build errors are gone).
- [ ] **Step 3: Commit** — `refactor(navigation-menus): presenters check use case results`

### Task 4: One request to open the editor

**Files:**
- Create: `src/admin/features/LoadMenuEditor/{abstractions.ts,LoadMenuEditorGateway.ts,LoadMenuEditorRepository.ts,LoadMenuEditorUseCase.ts,feature.ts,index.ts}` + tests.
- Modify: `ListNodeTypes` and `ListNodeFields` repositories (cache the loaded list for the session: singleton repository, cache only on success), `MenuEditorPresenter` load (one `LoadMenuEditorUseCase` call; node types, node fields and languages through their use cases, which answer from cache after the first call), the editor load tests.

**Interfaces:**
- `LoadMenuEditorUseCase.execute(menuId: string, revision: string): Promise<Result<MenuEditorLoad, …>>`, `MenuEditorLoad { menu: MenuDetails; copies: MenuCopyItem[]; buildStatus: MenuBuildStatus }`. The gateway sends ONE GraphQL document with three fields under `navigationMenus` (`getMenu(menuId, revision)`, `getMenuCopies(menuId)`, `getMenuBuildStatus(menuId)`, each with its `data` / `error` selection as the existing gateways have it). Any field's `error` fails the whole result with that field's code (the menu's error first). The existing `GetMenu`, `GetMenuCopies` and `GetMenuBuildStatus` features stay for the other places that read one of them (quiet reload, build polling, …); their GraphQL selections move to shared constants so the combined document and the single ones cannot drift.

- [ ] **Step 1: Failing tests:** one client call with the three fields; mapping; an error in any field fails with its code; node types / fields: two loads, one gateway call each; a failed load is not cached.
- [ ] **Step 2–4:** FAIL → implement → PASS; editor load tests pass; build.
- [ ] **Step 5: Commit** — `perf(navigation-menus): open the editor with one request`

### Task 5: Verify, deploy, check, docs

- [ ] **Step 1:** `yarn build`; lint; the full list of navigation-menus admin test files and the API test files touched in Task 1, one at a time.
- [ ] **Step 2:** Deploy API and Admin to dev; in the browser: open the editor (network tab: one `navigationMenus` request for the menu data, node types / fields only on the first open of the session), save, publish, a stale save (two tabs), delete with copies (`HasCopies`), the menu list and "New menu" with its language select. Screenshots looked at.
- [ ] **Step 3:** Roadmap: a status line for this plan and the new codes; plan 7c (`2026-12-07-navigation-menus-7c-list-node-forms.md`): its new features (`DescribeNodeType`, `ListFolderOptions`, the bridges' search / read-back features) get repositories and `Result` returns, and its presenters check them; note it in its header.
- [ ] **Step 4: Commit** — `docs: navigation menus admin follows the Result pattern`
