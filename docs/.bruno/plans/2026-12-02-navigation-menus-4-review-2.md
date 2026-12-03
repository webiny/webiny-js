# Navigation Menus plan 4 — review 2 (Fable 5.2)

Review of `2026-12-02-navigation-menus-4-website-builder-node-types.md` after the bridge-package rewrite (commit `0a096d6dea`), 2026-12-03. Scope: Tasks 3–10. Verdict: not ready to execute; apply findings 1–5 first. 1 Critical, 4 Important, 5 Minor. Paths are under `packages/` unless stated otherwise. No tests were run. (The reviewer ran read-only; the controller saved this file.)

## Critical

### 1. A required `ListLanguagesUseCase` breaks navigation menus on every project without languages (Task 7)

Task 7 makes `WbPageListNodeType` consume `ListLanguagesUseCase` as a plain dependency.

- The Languages API extension registers nothing when the `languages` flag is off (`languages/src/api/Extension.ts:21-23`).
- A project without a WCP licence does not have that flag (`languages/__tests__/extensionRegistration.test.ts:102-104`).
- Navigation menus is not licence-gated (`project/src/components/FeatureFlag.tsx:57-60`).
- The registry builds every node type at once (`navigation-menus/src/api/features/NodeTypeRegistry/NodeTypeRegistry.ts:51`, `[NavigationNodeType, { multiple: true }]`); a missing required dependency throws `No registration found` (`@webiny/di/dist/index.js:158`).

Result: on an unlicensed project, menu validation, `listNodeTypes` and builds all throw. The bridge tests cannot catch it because the harness always registers Languages. Website Builder already treats languages as optional (`api-website-builder/src/features/globals/ListGlobalComponents/ListGlobalComponentsUseCase.ts:85`, `features/layouts/TranslateLayout/TranslateLayoutUseCase.ts:142`).

Fix: Task 7 consumes `[ListLanguagesUseCase, { optional: true }]`; without it `mapToLanguage` returns every node's data unchanged; Step 1 adds a harness option without Languages and asserts `resolveAll(NavigationNodeType)` does not throw, `expand` works, `mapToLanguage` is unchanged; add to Review Focus.

## Important

### 2. The Website Builder import rule contradicts itself

Global Constraints say both "`api-website-builder` is not modified" and "add the smallest export"; Task 7 says "add one if missing". `PageModelProvider`, `WbPage`, `PagePath` and `TranslatePageUseCase` are not in `src/exports`, but `api-website-builder/package.json:5-8` exports `"./*"`, so deep paths resolve today, and first-party bridges already import that way (`api-website-builder-workflows/src/features/target/WbPageTargetReader/WbPageTargetReader.ts:3`, `ai-powerups/src/api/features/WbTranslatePage/WbTranslatePageDecorator.ts:5`, `api-website-builder-scheduler/src/features/NamespaceHandler/PageNamespaceHandler.ts:6`). `src/exports/api/website-builder/page.ts` is mirrored into the public `webiny` package, so adding to it grows the public API.

Imports the tasks need:

| Import | Needed by | Path |
|---|---|---|
| Page event handler abstractions, page use cases for tests | Task 8, tests | `@webiny/api-website-builder/exports/api/website-builder/page.js` |
| `PageModelProvider`, `WbPage` | Tasks 3, 5, 6, 8 | `@webiny/api-website-builder/domain/page/abstractions.js` |
| `PagePath` | Task 7 | `@webiny/api-website-builder/domain/page/PagePath.js` |
| `TranslatePageUseCase` | tests in Tasks 3, 6 | `@webiny/api-website-builder/features/pages/TranslatePage/index.js` |
| `WebsiteBuilderFeature` | harness | `@webiny/api-website-builder` |
| `GetPublishedEntriesByIdsUseCase` | Task 3 | `@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js` |
| `ListPublishedEntriesUseCase` | Tasks 5, 6 | `@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js` |
| `CmsWhereMapper`, `CmsSortMapper` | Tasks 5, 6 | `@webiny/api-headless-cms` |
| `IdentityContext` | Tasks 3, 5, 6, 7 | `@webiny/api-core/features/security/IdentityContext/index.js` |
| `ListLanguagesUseCase` | Task 7 | `@webiny/languages/exports/api/languages.js` |
| `forEachWithConcurrency` | Task 7 | `@webiny/utils` |
| WB test helpers (`__tests__/utils/useHandler.ts`, `__tests__/mocks/page.mock.ts`) | harness | not exported; recreate in the bridge |

Fix: "Website Builder is imported by package path, preferring `exports/api/website-builder/*.js`, otherwise the deep paths listed; `api-website-builder` gets no change at all." Remove "add one if missing" from Task 7.

### 3. A required watch trigger breaks the Task 3–7 tests once Task 8 lands

Task 3's harness registers no trigger; Task 8's seven handlers require one; events resolve every handler (`api-core/src/features/eventPublisher/EventPublisher.ts:12`). Task 8 reruns only `pageEvents.test.ts`, Task 10 no bridge test, so earlier tests break unnoticed.

Fix: Task 3's base `useHandler` registers a no-op `NavigationMenuWatchTrigger` instance; Task 8's recording fake is registered with `registerInstance` through `legacyPlugins` (latest instance wins, `di/dist/index.js:178-180`); Task 8 Step 4 and Task 10 Step 1 rerun every bridge test file, one at a time.

### 4. The Task 9 harness is under-specified

Copying is realistic (`NoopTaskService.ts` 42 lines, `FakeBuildTaskStatus.ts` 10, `runBuildTask.ts` 79), but: `FakeBuildTaskStatus` is not named (the real `BuildTaskStatus` needs background tasks, `navigation-menus/src/api/features/BuildTaskStatus/BuildTaskStatus.ts:1,22`; the navigation menus harness registers both fakes, `navigation-menus/__tests__/helpers/useHandler.ts:73-74`); the copies import through `~/` (`runBuildTask.ts:4-8`, `FakeBuildTaskStatus.ts:1`) and must become `@webiny/navigation-menus/api/...` deep imports; Step 3 still describes the old harness; the bridge harness is tenant-scoped `createCmsTestHandler` (`api-headless-cms-testing/src/createCmsTestHandler.ts:126`), a combination navigation menus tests never ran (production does run tenant-scoped, so expected to work).

Fix: Task 9 `useHandler({ navigationMenus: true })` registers in `setup`, in order: `registerInstance(TaskService, new NoopTaskService())`, `registerInstance(BuildTaskStatus, new FakeBuildTaskStatus())`, `WebsiteBuilderFeature`, Languages `Extension`, navigation menus `Extension` (`@webiny/navigation-menus/api/Extension.js`), `WbNavigationMenusFeature`; no no-op trigger in this mode. Name the three files and the import rewrites; allow test-only deep imports of navigation menus. Step 3: "if navigation menus needs harness pieces the bridge handler lacks". Publishing the menu already records a trigger, so the trash assertion compares `triggered` before and after. Plan 5 will copy the same files; decide then whether navigation menus ships a `testing` entry.

### 5. Dependencies are not listed per task

`navigation-menus/package.json:33-43` has no `@webiny/api-headless-cms-testing` or `@webiny/languages`; Task 4 needs `zod`, Task 7 `@webiny/utils` and `@webiny/languages` at runtime; Task 9 calls `@webiny/languages` a dev dependency. Imports resolve through generated tsconfig `paths`, so a missing package fails the type gate.

Fix: Task 3 lists dependencies `@webiny/api-core`, `@webiny/api-headless-cms`, `@webiny/api-website-builder`, `@webiny/feature`, `@webiny/languages`, `@webiny/project`, `@webiny/project-extensions`, `@webiny/utils`, `react`, `zod`; devDependencies `@webiny/api-headless-cms-testing`, `@webiny/build-tools`, `@webiny/di`, `@webiny/navigation-menus`, `typescript`, `vitest`. If `yarn adio` flags an unused dependency, each task adds its own and reruns the four commands. Drop the dependency sentence from Task 9.

## Minor

6. Leftover wording: Task 4 "from the WB test container" → bridge test container; un-prefixed citations (`features/folders/EnsureWbPageFolderIsEmptyOnDelete/...:27`, `TranslatePage/TranslatePageUseCase.ts:55`, `features/layouts/GetLayoutUsage/CountLayoutPagesRepository.ts:17-21`, `PagePath.ts:25-32`) need `api-website-builder/src/`; "Tasks 3–9 were rewritten" should include Task 10; Task 5's "`yarn test:sql` (if the package has it)": `test:os`/`test:sql` are root scripts, presets decide.
7. "Optional trigger" text survives in `navigation-menus-roadmap.md:37`, `api-core/src/features/navigationMenus/WatchTrigger/abstractions.ts:11-12`, spec 5.5 (line 170) and 5.7 (line 235). Add all four to Task 10.
8. Review Focus 5 check is weak; use `grep -rn "navigation-menus-wb" packages/api-website-builder packages/navigation-menus --exclude-dir=node_modules --exclude-dir=dist` (empty) plus `git diff --stat a1d84a665c -- packages/api-website-builder` (empty).
9. Scaffolding: the navigation-menus scaffold commit `daa969f3ff` also touched `dependency-versions/references.json`, `project-template-base` package.json and tsconfigs, `yarn.lock`. Do not copy `"./api"` export unless `src/api/index.ts` exists. No `packages/webiny` re-export needed. `project-template-base` has no tests; build the bridge first.
10. Tasks 3 and 6 create translations, which need a language entry (`api-website-builder/src/features/pages/TranslatePage/TranslatePageUseCase.ts:31-34`); Task 3 adds a `createLanguage` helper (precedent `api-website-builder/__tests__/translatePage.test.ts:16-41`, model id `@webiny/languages/shared/constants.js:1`).

## Verified without findings

- Self-registration: `Api.Extension` allows several instances (`project/src/extensions/ApiExtension.ts:14`); import alias is a file-path hash (`:41-42`), so a second `api/Extension.js` does not collide.
- Order: extensions register after `WebsiteBuilderFeature` (`api-composition-core/src/registerApiRequestStack.ts:184,215`) in render order (`handler/src/plugins/RegisterExtensionPlugin.ts:39-44`); `NodeTypeRegistry` is a lazy singleton and the trigger resolves only when an event fires.
- Both extensions sit behind the same build-time flag, so the trigger always exists when the bridge loads.
- CMS exports, page event exports, vitest presets and `ci.config.json` are as the plan says.
- Folder filter tests need no ACO (`api-website-builder/src/features/pages/CreatePage/CreatePageUseCase.ts:18-45`).
