# S4: Editor-only exclusion reasons reach every writer

**Verdict: drop.** The finding is already fixed in the code on this branch. No code change.

## 1. Problem

The finding says `listCmsEntryStepCandidates` returns the free-text `exclusion.reason` to anyone
with write access to the target, while reading exclusions in settings needs `editor`.

I checked this, and it is not true on this branch:

- The engine builds the reason: `packages/api-workflows/src/features/routing/ListStepCandidates/ListStepCandidatesUseCase.ts:25`.
  The engine is internal (D132). Its contract says the wrappers redact the reason:
  `packages/api-workflows/src/features/routing/ListStepCandidates/abstractions.ts:54-58`.
- All four app wrappers redact the result before they return it:
  - CMS request picker: `packages/api-headless-cms-workflows/src/features/wrappers/ListCmsEntryStepCandidates/ListCmsEntryStepCandidatesUseCase.ts:108`
  - CMS reassign picker: `packages/api-headless-cms-workflows/src/features/wrappers/ListCmsEntryReviewStepCandidates/ListCmsEntryReviewStepCandidatesUseCase.ts:40`
  - WB request picker: `packages/api-website-builder-workflows/src/features/wrappers/ListWebsiteBuilderPageStepCandidates/ListWebsiteBuilderPageStepCandidatesUseCase.ts:120`
  - WB reassign picker: `packages/api-website-builder-workflows/src/features/wrappers/ListWebsiteBuilderPageReviewStepCandidates/ListWebsiteBuilderPageReviewStepCandidatesUseCase.ts:40`
- The redaction sets `excludedReason: null` unless the viewer has `editor` or `reassign`:
  `packages/api-workflows/src/domain/routing/redactStepCandidates.ts:9-17`.
- The GraphQL type documents this: `packages/api-workflows/src/graphql/WorkflowsSchemaFactory.ts:143`.
- The admin app shows the reason only when the server sends one. Otherwise it shows "Unavailable":
  `packages/app-workflows/src/review/presentation/reviewerPicker/getPickerOptions.ts:16-21`.
- Tests already pin this. A writer without `editor` gets `excludedReason: null`:
  `packages/api-headless-cms-workflows/__tests__/wrappers/routingWrappers.test.ts:344,351` and
  `packages/api-website-builder-workflows/__tests__/wrappers/routingWrappers.test.ts:356,363`.
  The redaction rule has its own test: `packages/api-workflows/__tests__/routing/redactStepCandidates.test.ts`.

The other places that use the exclusion's own text only reach editors:

- The routing inspector trace and `skipped` list (`RoutingEvaluatorService.ts:165-175, 355-366`,
  `listStrategySkips.ts:50`) are read only by `InspectRoutingUseCase`. Both of its wrappers refuse
  callers without `editor`: `InspectCmsEntryRoutingUseCase.ts:42` and
  `InspectWebsiteBuilderPageRoutingUseCase.ts:38`.
- The stored assignment records keep the fixed reason (`skips[].reason`), not the free text.

What is left is a choice the spec made on purpose, not a leak. `reassign` holders who are not
editors see the reasons in the reassign picker (D97). `reassign` is an operator permission. The
role form describes it as "Reassign reviewers ..." (docs/.bruno/plans/2026-10-19-workflows-phase-9c/00-shared.md, R333).

## 2. Approach

None. If the owner wants only `editor` to see reasons, the change is one line: drop `|| permissions.reassign`
in `redactStepCandidates.ts:13` and update the two reassign-wrapper comments. This plan does not
recommend it, because D97 settled the question.

## 3. Steps

None.

## 4. Tests

None.

## 5. Risks and out of scope

- Out of scope: `redactStepCandidates` is a free domain function. This goes against
  `domain-is-objects-not-helpers.md`, but the code was there before this review.

## 6. Verification

```bash
grep -rn "redactStepCandidates(" packages/api-headless-cms-workflows/src packages/api-website-builder-workflows/src
# Expect 4 hits, one per candidate wrapper.
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows/__tests__/wrappers/routingWrappers.test.ts 2>&1 | tail -20
WEBINY_STORAGE=sql yarn test packages/api-website-builder-workflows/__tests__/wrappers/routingWrappers.test.ts 2>&1 | tail -20
```
