# C2 — Activity log depends on the workflows engine only

Owner decision (2026-12-14): no bridge package. The activity log keeps capturing review activity itself, matching
how it already knows its other sources (CMS entries in `captureEntryActivity/`, AI summaries through
`@webiny/ai-powerups`). C2 only removes its dependency on the CMS workflows bridge. Do this after C1.

## Today

- `packages/activity-log/src/api/features/captureReviewActivity/ReviewActivityRecorder.ts:2` imports `isCmsNamespace`
  from the CMS workflows bridge; it records CMS entry reviews and skips Website Builder ones with a log line.
- `activity-log/package.json` depends on `@webiny/workflows` and the CMS workflows bridge (after C1:
  `@webiny/workflows-cms`).

## Change

- Replace `isCmsNamespace` with a small value object in activity-log (`src/api/domain/`) that recognizes
  `cms.<modelId>` with the API's strict rule (C3 decision). Not C3's `CmsNamespace`: that lives in
  `@webiny/workflows-cms` and importing it would bring the dependency back.
- Remove the CMS workflows bridge from `activity-log/package.json` (dependencies and tests).
- Verify: `git grep -n "workflows-cms" -- packages/activity-log` is empty; `yarn check -p @webiny/activity-log`;
  `yarn test:ddb packages/activity-log`.

## Not in scope

- `reviewCoverage.test.ts` scanning the engine's source folder: keep it (owner accepted for now).
- The `ai-powerups` dependency of activity-log.
