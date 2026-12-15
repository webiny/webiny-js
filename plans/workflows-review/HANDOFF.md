# Workflows review: handoff

State as of 2026-12-14, for the next session.

## Where things are

- Branch: `bruno/refactor/workflow-consolidation-2026-12-14` (PR #6421), on top of `next` after #6420 (the review
  fixes) was merged.
- C1 is done: the six packages are now `@webiny/workflows`, `@webiny/workflows-cms` and `@webiny/workflows-wb`
  (`src/api`, `src/admin`, `__tests__/api`, `__tests__/admin`). The WB bridge no longer depends on the CMS bridge.
  GraphQL schema keys are `<package>/<FactoryName>` (no `Impl`). All three run `ddb`, `ddb-os,ddb`, `sql` and
  `pg,sql` in CI.
- Test counts after C1: `workflows` 5418, `workflows-cms` 960, `workflows-wb` 800 (three WB cases removed in step 1,
  all mirrored in the CMS suite or WB-only after the decoupling).
- Not deployed from this branch yet. Before deploying: `yarn build`, `yarn link-workspaces`.
- Not pushed. The owner pushes; never `git push`.

## Next steps (state 2026-12-15, evening)

Done, committed on `bruno/refactor/workflow-consolidation-2026-12-14` (PR #6421), deployed to dev and UI-checked:
C1, C2, C3, S6, S2 (+ fail-closed fix), O1, O2 (all 22 phases), O3, O6, O8 (comments removed, lint rules as errors),
P4, P5 (notifications in a background task with continuation; verified on AWS: tasks run and delete themselves),
P6 (P9 and P12 were already in), P14.

Contract changes to mention in the PR: review actions moved to the `workflows` GraphQL root (O1); persistence and
validation error codes end in `Error` (O8); notification handlers implement `ReviewNotificationHandler`, not
`Review*EventHandler` (P5).

1. Owner decisions (2026-12-15 evening): P3 dropped entirely; convert O2's static-only classes that have a subject
   into instance objects (plan O9, reviewed, then built; pure DTO mappers stay static); deep test pass (ddb, sql, pg)
   after O9; create a reviewer test user on dev (Content Team) for UI checks; do NOT redact private task input in
   background-tasks; fix the workflows picker typing (select text on focus) in the workflows pickers only.
2. Open for the owner: convert O2's static-only classes (e.g. `RoutingRuleList`, `EditorStepDraft`) into instance
   objects? Deep test pass (ddb/sql/pg/os). A second reviewer user on dev to UI-test approve/reject/restart and
   notification delivery. Background-tasks `getTask`/`listTasks` could redact private tasks' input (P5 follow-up).
   Picker comboboxes append typed text to the selected label (pre-existing component behaviour).
   `yarn check:test:types` is red repo-wide (not compared to a baseline).
3. Way of working: group plan phases into few commits; every plan is reviewed before building (never ask);
   implementers run tests in the foreground only and leave nothing running.

## Owner decisions (2026-12-14)

All recorded at the end of each plan: S2 (a) now, variants as review targets later; S6 fix; O1 (a) workflows root;
O2 refreshed (22 phases), step type = server title + neutral icon; O3 singletons + dispose; O8 remove all comments
except lint directives and rare "why" (update `comments.md`); P3 document only; P5 background task; P6 keep widgets
visible; P13 dropped. P4 and O6 build after O1.

## How work was done (keep doing it)

- Plan per finding → subagent review → apply corrections → implementer subagent builds → verify → commit.
- Read `ai-context/code-style/` before writing code; the owner checks rule compliance (no free-standing helpers,
  domain objects, one import per line, `//` and `/* */` comments ending with a period, never `/** */`).
- Minimal footprint: no unnecessary files or tests; change existing test files where behaviour changes.
- One commit per plan, after the CLAUDE.md pre-commit steps (`yarn`, `generateTsConfigsInPackages.js`, `yarn adio`,
  `yarn format`, `yarn lint`, `yarn webiny sync-dependencies`).
- PR bodies: short (a sentence or two per template section).
- No queries or writes in loops; the owner cares about workflows not slowing the system down.

## Gotchas

- **AdminConfig and lazy loading**: `AdminConfig`-based config (form renderers, layout elements) only takes effect
  when mounted before the root config is read. Mounting it inside a lazy screen silently drops the renderers (the
  step drawer's Assignment and Test routing tabs went blank). Keep such config at the app root.
- **New packages after `yarn` on a fresh `next`**: run `yarn build` then `yarn link-workspaces` before deploying,
  or `webiny.config.tsx` fails to render ("Cannot find module …/index.js").
- **Admin deploy upload**: a single failed file upload ("Failed to upload … fetch failed") is only logged; the deploy
  still exits 0 and publishes an `index` that references the missing chunk ("Loading chunk n failed" in the admin).
  Redeploy fixes it. Root cause: `packages/project-aws/src/pulumi/utils/uploadFolderToS3.ts:172-180` (no retry, errors
  swallowed, `index.html` not uploaded last). Not fixed.
- **Tests**: `EADDRINUSE :::8001` means another ddb test run (another session or agent) holds the dynalite port; it is
  not a test or setup bug. Re-run the failed files alone. Locally: `yarn test:ddb`, `yarn test:sql`, and
  `WEBINY_STORAGE=pg,sql WEBINY_SQL_CLIENT=pglite yarn test` (in-process Postgres); OpenSearch only in CI. Admin
  tests of the workflows packages need a storage too (plain `yarn test` throws "Missing required --storage").
- **Subagents**: architect agents are read-only and cannot write plan files (save their output yourself). Tell
  implementers to run tests in the foreground only and leave nothing running.
- Dev environment URLs and credentials: ask the owner (not stored in the repo).
