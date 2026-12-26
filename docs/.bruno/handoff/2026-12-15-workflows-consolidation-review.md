# Session Handoff — 2026-12-15 — Workflows consolidation and review build-out

## What was done

- **C1 consolidation:** six packages → `@webiny/workflows` (engine), `@webiny/workflows-cms`, `@webiny/workflows-wb`,
  each `src/{api,admin,shared}` + `__tests__/{api,admin}`. The WB bridge no longer depends on the CMS bridge.
- **C2:** activity-log depends only on the engine (`ReviewNamespace` value object). **C3:** one copy of API/Admin
  contracts in `src/shared/` of all three packages.
- **Security:** S6 (step config redacted for non-editors), S2 (force publish needed to mark an experiment variant
  ready on a reviewed site, fail-closed on any non-draft status).
- **Structure:** O1 (ten review actions on the `workflows` GraphQL root, one admin gateway), O2 (all ~390 free
  helpers onto classes), O3 (workflow editor presenter split; step drawer/renderers via DI), O6 (shared removal
  guard, forced-publish override, editor dialogs, admin handlers), O8 (comments removed except lint directives and
  rare why notes; six lint rules as errors), O9 (static-only classes with a subject → instance value objects).
- **Performance:** P4 (candidate read checks in batches of 10), P14 (team-level read check before per-user checks;
  api-core `TeamIdentity`), P5 (notifications from one background task per save/bulk, with continuation), P6
  (dashboard widgets no longer load models). P9/P12 were already in.
- Fixes: admin `ReviewableModel` matches the API's bindable rule; workflows pickers select text on focus.
- 54 commits on `bruno/refactor/workflow-consolidation-2026-12-14` (PR #6421). Tests: workflows 5454, workflows-cms
  959, workflows-wb 789, ai-powerups 564, activity-log 1162, notifications-integrations 18 — green on sql, pg
  (PGlite) and ddb.

## Key decisions

- A workflows bridge never depends on another bridge; bridges may depend on platform packages (CMS core, WB).
- GraphQL schema keys are `<package>/<FactoryName>` (no `Impl`).
- Error codes for persistence/validation end in `Error` (`Workflows/Workflow/ValidationError`).
- Comments: none except lint directives and rare one-line why notes (`ai-context/code-style/comments.md`).
- Notifications are delivered by the `workflowsReviewNotifications` private task (cursor in output, written before
  each fact; maxIterations 10; deletes itself; one task per bulk cancel). Task input exposure via `getTask` accepted.
- Unknown step types show the server title and a neutral icon everywhere.
- Process: every plan is reviewed before building (never ask); group plan phases into few commits; implementers run
  tests in the foreground and leave nothing running.
- Dropped: P3, P13, npm deprecation of the old package names, redacting private task input, test-type check.

## Current state

- Branch: `bruno/refactor/workflow-consolidation-2026-12-14` (PR #6421)
- Tests: all suites above green on sql, pg and ddb
- Build/lint/format: passing; deployed to dev and UI-checked (incl. a two-user review flow with `reviewer@webiny.com`)
- Unpushed commits: 2 (handoff docs)

## What might come next

- Push the remaining doc commits; watch CI (OpenSearch suites only run there).
- Restart of a failed automated step is untested in the UI (dev has no AI/automation steps configured).
- `plans/workflows-review/HANDOFF.md` has the detailed state and remaining owner options.
