# Navigation menus plan 18: rebuild on change, target titles, flat nodes — Overview

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A changed page, entry or model finds its menus with one key read; the editor shows target titles; menu nodes are stored flat.

**Architecture:** The build task, already one per menu group, becomes the only writer of new watch records (watch id → group keys). Each build also stores target titles, which the editor reads with the build status it already loads. Repositories return stored flat nodes; one domain helper builds the tree in use cases.

**Tech Stack:** TypeScript, Webiny DI and features, CMS storage (DynamoDB, OpenSearch, SQL), MobX, vitest.

**Spec:** `docs/.bruno/specs/2026-12-21-navigation-menus-flat-nodes-target-titles-design.md`. Read the section named in each part.

## Parts, in order

| File | Tasks | Spec section |
|---|---|---|
| `…-18a-lookups.md` | 1–2 | 3 |
| `…-18b-watch-records.md` | 3–6 | 1, 2 |
| `…-18c-titles-api.md` | 7–9 | 4 |
| `…-18d-titles-editor.md` | 10–11 | 4 |
| `…-18e-flat-nodes.md` | 12–16 | 5 |

Each part leaves the packages working. Task numbers run through all parts. Paths are relative to `packages/navigation-menus/` unless they name another package.

## Global Constraints

- Never edit `packages/admin-ui`, `packages/app-admin`, `packages/api-headless-cms`, `packages/api-website-builder`, `CLAUDE.md`, `.claude/CLAUDE.md`, `AGENTS.md`.
- Read `ai-context/code-style/*.md` before coding. API work: skills `webiny-api-architect`, `webiny-use-case-pattern`, `webiny-dependency-injection`. Admin work: `webiny-admin-architect`. Load them through the Webiny MCP server.
- No free helper functions, no nested call arguments, no casts except test fakes, one import per line, one abstraction / implementation / feature per file, no `Impl` in exported names.
- Comments never cite plans, specs, tasks or decisions.
- No storage or network call in a loop; batch by ids. Accepted exception: `forEachWithConcurrency`.
- The system never writes menu revisions to refresh titles. No per-node fetch, no title resolve on menu save or load.
- The eight existing models stay split; exactly one model is added. No data migration.
- `NavigationMenu` (with `tree`), the menu events, `webiny/api/navigation-menus`, GraphQL `NavigationMenu.tree`, the website API and the SDK keep their shape.
- Few tests. Extend an existing test file and an existing case before adding one; a new file only for a new unit that has none. One test per behaviour, at the lowest level that proves it: do not repeat a domain rule in use-case, task and component tests. No tests for wiring, types or getters. When a change makes an old test say the same as another, delete it. The tests named in the tasks are the maximum, not a start.
- Tests: one file at a time by path from the repo root, one test command at a time across all agents: `yarn test:ddb <path>`. Files that test a repository or stored format also run on `yarn test:os <path>` and `yarn test:sql <path>`; other files run on `ddb` only. Pass = exit 0 and no "Unhandled Errors". Port 8001 busy: wait and rerun; never kill other processes.
- Type check: `cd packages/<pkg> && npx tsc -p tsconfig.build.json --noEmit`. It does not cover `__tests__`: after changing a type or a repository input, search `__tests__` of the three packages for its users.
- Before each commit: `yarn format:fix`, `yarn lint:fix`, `yarn adio`, `yarn check-ts-configs`, `yarn build -p @webiny/<pkg>` for touched packages. Commit per task. Never push, amend, or switch branches. Never commit `.superpowers/`.

## Review Focus

1. A target changes while its menu is being built: a second pass picks it up (Task 5).
2. A menu build fails: the old live menu keeps reacting to its targets (Task 5).
3. A node is pointed at a new target and saved, not published: it never shows the old target's title (Task 11).
4. Two groups use the same target and one stops using it: the other still rebuilds (Task 4).
5. A stored node names a parent that does not exist: a clear error, not a menu with nodes missing (Task 12).

## Close (after Task 16)

- [ ] Run every test file of the three packages with the serial loop (one file at a time on `ddb`; the `records`, `build`, `copies` and `graphql` API files also on `os` and `sql`). Expected: all exit 0.
- [ ] `yarn build`. Expected: exit 0.
- [ ] (Dev's demo menus were deleted on 2026-12-22; a backup is in `.superpowers/dev-menu-backup-2026-12-22/menus.json`. The next steps apply only to menus dev still has.)
- [ ] **Stop and ask the user before deploying.** The new code cannot read dev's stored menus, so they open empty, and language copies cannot be put back with `updateMenu` (the server owns their links to the source and drops them). Tell the user which menus and copies dev has and that copies are recreated from their source, which loses their translated node titles, node overrides, nodes that exist only in the copy, and removals of source nodes. Deploy only after their yes.
- [ ] Before the deploy, save to the scratchpad through the API, for every menu: title, settings and tree of the published revision (`getMenu(menuId, revision: "published")`) and, when it is a newer draft, of the latest one; its slug and language; for copies the source and sync mode.
- [ ] `yarn webiny deploy --env dev`.
- [ ] For each root and detached menu: `updateMenu` with the published title, settings and tree and publish it, then `updateMenu` with the draft's three values if there was one. Always send all three: a value left out keeps the draft's. A menu that was not published gets only its latest values and is not published.
- [ ] For each language copy: delete it, then create it again with the same language and sync mode, `updateMenu` it with its saved title and settings (fresh token from `getMenu`), and publish it if it was published.
- [ ] Run "Rebuild all". Menus have no watch records, and the website gets empty menus, until they are built. Compare each menu's node count with the saved trees.
- [ ] In agent-browser, build a menu through the UI with a page, a model and an entry link: the tree shows their titles; rename and publish the page and see the new title in the open editor after the build; restore the name. Look at the screenshots yourself.
