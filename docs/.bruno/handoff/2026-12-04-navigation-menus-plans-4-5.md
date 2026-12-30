# Session Handoff — 2026-12-04 — Navigation menus plans 4 and 5, plan 6 ready

## What was done

- **Plan 4 (Website Builder node types)** implemented and reviewed: OpenSearch reads operators on searchable-JSON inner keys (`api-headless-cms-utils-os`), node type `group` + `describeNodeType`, `forEachWithConcurrency` moved to `@webiny/utils`, and the new bridge package `@webiny/navigation-menus-wb` (`wbPage`, `wbPageList`, page translations / `mapToLanguage`, seven page event handlers, end-to-end build test). Final Fable review + fix wave. Checked on the deployed dev API (node types listed, menu built in the background task, page event rebuild).
- **Plan 5 (CMS node types)** written, reviewed twice by Fable (+ scoped checks), implemented with subagent-driven development and reviewed per task: bridge package `@webiny/navigation-menus-cms` (`cmsEntry`, `cmsModel`, `cmsEntryList`, four `cms.*` URL template settings with placeholders and preview, model fingerprints, twelve CMS event handlers, end-to-end test), `navigation-menus` `testing` entry, settings placeholder/preview GraphQL, build status catching fingerprint errors. Final Fable review + fix wave.
- **OpenSearch** now runs locally: all pending OpenSearch runs from plans 1, 3, 4 pass; plan 5 list read and e2e pass on DDB, OS and SQL.
- **Plan 6 (language copies and lifecycle)** written (33 tasks), five decisions accepted, two Fable reviews + two scoped checks applied. Not executed.
- Designer answers for the page list rule editor saved (`docs/.bruno/specs/2026-12-04-navigation-menus-page-list-design-answers.md`). PR #6383 description updated.
- 77 commits this session (201 files, +13.4k lines). All bridge test files pass on DynamoDB (navigation-menus-cms: 14 files; navigation-menus-wb: 8 files).

## Key decisions

- **Bridge packages** (user): navigation menus code never goes into `api-website-builder` or `api-headless-cms`; bridges `@webiny/navigation-menus-wb` / `-cms` register themselves (own extension component behind `FeatureFlag.CanUseNavigationMenus`, mounted in `project-template-base` DefaultExtensions); `navigation-menus` never references them.
- **Menus are not per-user** (user): saving a menu node checks only structural rules (eligible model, valid query), never the editor's CMS access. Per-user menus are custom work: a project registers its own node type. Admin read endpoints (`describe`, placeholders, preview) use the editor's normal permissions.
- CMS runtime values are imported from `@webiny/api-headless-cms/features/...` (the `exports/api/cms/*` barrels load a second module instance in tests).
- Model fields `location`, `published`, `latest`, `wbyDeleted` are not filterable in menus; date `eq`/`not` need a full ISO datetime.
- Plan 6: sync write compare-and-write window accepted (CMS updates are unconditional); a failed build trigger after clone/detach is logged and the operation succeeds (duplicate request still returns its trigger error).
- Process: plan → Fable reviews → fixes → subagent-driven execution (implementer + reviewer per task, fixes never committed in parallel) → final Fable review + one fix wave.

## Current state

- Branch: `bruno/feat/headless-cms/tree-structure-field`, 15 commits ahead of `origin/bruno/feat/headless-cms/tree-structure-field` (not pushed; never push). PR #6383 open against `next`.
- Lint: passing. Format check: passing. Build (`yarn build`): passing.
- Tests: run per file only (user rule, no repo-wide suite). Last runs: all `navigation-menus-cms` and `navigation-menus-wb` test files pass on DDB; listed OS/SQL runs pass.

## What might come next

- Execute plan 6 (`docs/.bruno/plans/2026-12-04-navigation-menus-6-language-copies-and-lifecycle.md`, 33 tasks) with subagent-driven development — the user asked to pause before execution.
- Plan 7 (admin UI) after plan 6.
- Roadmap plan-later notes: shared bridge use cases for model access before plan 7; date normalisation in list reads; OpenSearch index staleness for watch-triggered list builds (build pipeline decision); three `__tests__/build` dirs are excluded from formatting by `.oxfmtrc.json` `**/build/`.
- Designer questions open: "Sync activity" tab (plan 6 note), stale-error wording for the new `publish` cause.
