# Session Handoff — 2026-12-03 — Navigation Menus: spec, plans, plan 1

## What was done

- Turned the product brief "Tree Structure Builder Feature DRAFT" into a design for a standalone navigation menus app (not a CMS field type).
- Wrote and reviewed the spec (13+ Fable 5.2 review rounds, including a mid-way pivot to "node types as extensions" with CMS entries, query-driven lists, settings cascade and URL templates): `docs/.bruno/specs/2026-12-02-navigation-menus-design.md`.
- Wrote the designer brief (v2), answered the designer's 22 questions, compared the first design canvas with the spec and wrote change notes: `docs/.bruno/specs/2026-12-02-navigation-menus-ui-design-{brief,answers,notes}.md`.
- Split the spec into seven plans: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` (status and notes carried between plans live there).
- Wrote, reviewed and implemented plan 1 (Foundation) with subagent-driven development: 13 tasks, each with its own review, a final whole-branch review, one fix wave and its re-review.
- 60 commits on the branch (59 for navigation menus). About 200 tests in 18 files, all green on DynamoDB.

### What plan 1 delivered

- New package `packages/navigation-menus` (`@webiny/navigation-menus`), laid out like `packages/webhooks`; feature flag `navigationMenus` (on by default, opt-out like `webhooks`); mounted in `project-template-base`; exported through `webiny/api/navigation-menus`.
- Node type contract and `isSafeMenuUrl` in `packages/api-core/src/features/navigationMenus/`; core node types `group` and `external`; node type registry.
- Node fields code API (`NavigationMenuNodeExtension`, `fields.add("icon", f => f.type("text")…)`) with its own definitions and validation.
- Menu tree validation (modes `editor`, `publish`, `system`; depth 10; 20 list nodes; unknown parts preserved).
- Storage: private models `navMenu` (revisioned), `navMenuGroup`, `navMenuSettings`; transformers; record ids `g-<groupId>` / `s-<menuId>`.
- Use cases: create, get, list, list revisions, update (stale-form guard), publish, unpublish, delete menu, delete revision, change slug. Events for each write.
- Manage GraphQL (`navigationMenus` query and mutation).

## Key decisions

- Standalone app, one record per menu, tree as compressed JSON, node types registered by apps, published menu pre-built by a background task (later plan).
- CMS entries of different models share one DynamoDB partition per entry id: never reuse an entry id across models (saved to memory).
- Storage through the CMS repository layer, like webhooks; permission checks are the package's own.
- `undefined` = not updated, `null` = clear, in transformers.
- Edit token (`systemStamp`, `savedOn`, `latestRevisionId`, `publishedRevisionId`); every write returns `{ menu, token }`.
- Safe-URL rule for every menu URL (http, https, mailto, tel, `//host`, or relative starting with `/`, `#`, `?`).
- GraphQL never exposes `origin: "system"` on publish.
- Feature flag on by default (opt-out). User decided 2026-12-03: nothing is opt-in; the branch is not merged until plans 1–7 are complete.
- Menu identifier (slug) lives on the group record, shared by language copies, locked once built (lock arrives in plan 3).
- A root menu cannot be deleted while it has copies.

## Current state

- Branch: `bruno/feat/headless-cms/tree-structure-field`
- Tests: about 200 passed on DynamoDB (18 files, run one file at a time)
- Build: passing (`feature-flags`, `project`, `api-core`, `navigation-menus`, `webiny`); `tsc --noEmit` clean; lint, format, adio, check-ts-configs, sync-dependencies in order
- Unpushed commits: 60 (never push)
- Not run: `yarn test:os` for `createMenu`, `getListMenus`, `publishMenu` tests (OpenSearch not reachable locally)
- The full repo-wide `yarn build && yarn test` was not run (rule: tests by file path only)

## What might come next

1. User: run the three OpenSearch test files.
2. Write plan 2 (Settings and URLs) against the real code, review it with Fable 5.2, implement it the same way (plan → review → fix → subagent-driven implementation with per-task reviews).
3. Then plans 3 to 6; plan 7 (admin UI) waits for the designer's second pass. Design canvas: https://claude.ai/artifact/5babmPJRT9PMHdyXvRt82L (needs the `?sk=` share key).
4. Read "Notes carried from plan 1 into later plans" in the roadmap before writing each plan.
