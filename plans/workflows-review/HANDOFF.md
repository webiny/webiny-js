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

## Next steps

C1, C2 (`86599e237c`) and C3 (`0a90a294f5` engine, `eb18718b8b` bridges) are done, deployed to dev and smoke-tested
in the UI (2026-12-14). C3 added `src/shared/` to all three packages; the only deliberate behaviour change is
`ExclusionPeriod` treating an empty `endsOn` as no end.

1. Deeper test pass (owner deferred): `test:ddb`/`test:sql`/pg on all three packages, ai-powerups, activity-log.
2. Optional: rename the `…Impl` GraphQL schema keys outside workflows (owner dislikes them; scope not decided).
3. Report to owner: `workflows-cms/src/admin/utils/isReviewableModel.ts` checks only singletons (third variant of
   the bindable-model rule).
4. Then the plans in [README.md](./README.md); their paths are already rewritten to the new packages.

## Waiting on owner decisions

S2, S6, O1, O2 phase 1, O3, O8, P3, P5, P6, P13 — each plan states its options and a recommendation. P4, P13 and O6
build after O1. P3 had a rework applied as corrections; give it one more review before building (it touches the
publish guards).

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
