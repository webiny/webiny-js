# Workflows review: plans

Plans for the findings of the December 2026 review of the workflows packages (security, over-engineering,
`ai-context/code-style` rules). Each plan is reviewed before it is built, and each is built and
committed on its own.

## Build order

| #   | Plan                                                                                                           | Verdict                                  |
| --- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 1   | [S1](./S1-create-as-published-requires-force-publish.md) Creating as published requires force publish          | fix                                      |
| 2   | [S7](./S7-notification-admin-url.md) Notification links use `PublicUrls` (links are `https://https://…` today) | fix                                      |
| 3   | [S3](./S3-ai-step-changes-approved-content.md) No content-changing AI step after the last review step          | fix                                      |
| 4   | [S5](./S5-decisions-recheck-team-membership.md) Approve/reject re-check team membership                        | fix (scoped down)                        |
| 5   | [S6](./S6-redact-workflow-config-for-readers.md) Redact step config for non-editors                            | decision needed                          |
| 6   | [S2](./S2-experiment-variants-bypass-review.md) Experiment variants need force publish to go ready             | decision needed                          |
| —   | [S4](./S4-editor-exclusion-reasons.md) Exclusion reasons                                                       | drop (already fixed)                     |
| 7   | [O5](./O5-shared-publish-rule-in-api-workflows.md) Publish rule moves to api-workflows                         | fix                                      |
| 8   | [O4](./O4-shared-adapter-selector.md) Adapter selection with `findLast`                                        | fix (scoped down)                        |
| 9   | [O1](./O1-shared-review-actions.md) Review actions once in core                                                | decision needed (GraphQL names)          |
| 10  | [O2](./O2-domain-objects-instead-of-helpers.md) phase 1, then the `RuleReferences` phase                       | decision needed (phase 1 UX)             |
| 11  | [O3](./O3-split-workflow-editor-presenter.md) Split the workflow editor presenter                              | decision needed (singletons)             |
| 12  | [O6](./O6-deduplicate-hooks-and-dialogs.md) Shared guards, override and dialogs                                | decision needed (shared session)         |
| 13  | O2 remaining phases                                                                                            | fix                                      |
| 14  | [O7](./O7-api-workflows-pass-throughs-and-error-plumbing.md) Pass-throughs and error plumbing                  | fix                                      |
| 15  | [O8](./O8-rule-nits-sweep.md) Rule nits sweep, lint-enforced                                                   | decision needed (planning ids, `/** */`) |

## Performance plans

Goal: the system must not get slow because of workflows; tenants and models without workflows pay close to nothing.

| Plan                                                     | What                                                                  | Verdict / placement                                                  |
| -------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------- |
| [P1](./P1-bound-workflows-per-request.md)                | Cache the bound-workflow lookup per request                           | fix; any time                                                        |
| [P2](./P2-skip-review-queries-without-reviews.md)        | Gate review queries on "any reviews"                                  | drop (the gate is itself a full query)                               |
| [P3](./P3-active-review-pointer.md)                      | Active-review pointer instead of scanning all reviews (DynamoDB-only) | decision needed; after O7                                            |
| [P4](./P4-parallel-candidate-read-checks.md)             | Candidate read checks in parallel batches                             | fix; right after O1                                                  |
| [P5](./P5-notification-fan-out.md)                       | Notification fan-out                                                  | decision needed; last                                                |
| [P8](./P8-editor-review-rerender-per-keystroke.md)       | No review re-render per keystroke in editors                          | fix; no dependencies                                                 |
| [P7](./P7-content-reviews-models-on-route.md)            | Load models on the Content Reviews route, not at boot                 | fix; no dependencies                                                 |
| [P6](./P6-dashboard-review-widgets-cost.md)              | Dashboard review widgets cost                                         | decision needed (opt-in widgets); after O6                           |
| [P9](./P9-skip-target-review-without-stored-workflow.md) | Skip target review lookup without a stored workflow                   | fix; after O2, O6                                                    |
| [P12](./P12-skip-unchanged-review-cache-writes.md)       | Skip unchanged review cache writes                                    | fix; after O6                                                        |
| [P13](./P13-batch-cancel-reviews-for-delete.md)          | Batch cancel reviews blocking a delete                                | decision needed (breaking GraphQL); after O1, O6                     |
| [P11](./P11-lazy-load-editor-and-exclusions.md)          | Lazy-load the workflow editor and exclusions screens                  | fix; last, after O3                                                  |
| [P10](./P10-negative-cache-list-workflows.md)            | Negative cache for listWorkflows                                      | drop                                                                 |
| [P14](./P14-team-level-read-check.md)                    | Team-level read check before per-user checks                          | plan; after P4; needs review and owner go (api-core security change) |
