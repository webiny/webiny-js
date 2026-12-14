# Workflows review: handoff

State as of 2026-12-14, for the next session.

## Where things are

- Branch: `bruno/refactor/workflows-review-2026-12-13`, rebased onto `next` after PR #6419 (force publish as a
  `workflows` permission, create-as-published needs force publish, bound-workflow lookup cached per request) was merged.
- On top of `next`, this branch has: S7, S3, S5, O5, O4, O7, P8, P7, P12, P9, P11, the review plans, and
  `fffd87b287` (fix: `WorkflowEditorConfig` registered at the app root again; see Gotchas).
- Deployed to the dev environment (API and admin) from this branch and smoke-tested. All checks pass after
  `fffd87b287`.
- Local backups: `backup/workflows-exempt-full-2026-12-13`, `backup/workflows-review-pre-rebase-2026-12-14`.
  Delete them when no longer needed.
- Not pushed. The owner pushes; never `git push`.

## Next step: C1

Consolidate the six workflows packages into three webhooks-shaped packages:
[C1-consolidate-workflows-package.md](./C1-consolidate-workflows-package.md). It is reviewed, and the review
corrections are at the end of the file (they override the text above them). Owner decisions already made: package
names `@webiny/workflows`, `@webiny/workflows-cms`, `@webiny/workflows-wb`; each shaped like `packages/webhooks`;
adapters depend only on the engine. Confirm C1's D1–D6 with the owner before starting (recommendations are in the
plan).

After C1, continue with the plans in [README.md](./README.md), rewriting their paths with C1's script.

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
- **Tests**: `api-workflows` full runs can show `EADDRINUSE :::8001` flakes when another test run holds the port
  (including a subagent's leftover background run); re-run the failed files alone. Storage-backed suites:
  `WEBINY_STORAGE=sql` locally; CI runs `ddb` and `ddb-os,ddb`.
- **Subagents**: architect agents are read-only and cannot write plan files (save their output yourself). Tell
  implementers to run tests in the foreground only and leave nothing running.
- Dev environment URLs and credentials: ask the owner (not stored in the repo).
