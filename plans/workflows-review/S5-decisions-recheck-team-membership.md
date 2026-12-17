# S5: Approve and reject do not re-check team membership

**Verdict: fix, but only the team-membership half.** The exclusion half is dropped because it
contradicts the shipped product rule (see 1b).

## 1. Problem

### 1a. Team membership (confirmed)

- Approve and reject go through `Review.getOwnedStep`. That method only compares the owner with
  the actor: `packages/api-workflows/src/domain/review/Review.ts:1098-1115`. It ignores
  `actorTeamIds`, and the params type says so on purpose: `Review.ts:81`.
- Start and take over do check membership in the step's candidate teams, through `checkReviewer`:
  `Review.ts:1130-1161`, called from `guardStart` (`Review.ts:875-881`) and
  `guardTakeOver` (`Review.ts:888-907`).
- The wrappers already pass the viewer's current teams to approve and reject:
  `ApproveCmsEntryReviewStepUseCase.ts:26`, `RejectCmsEntryReviewStepUseCase.ts:26`,
  `ApproveWebsiteBuilderPageReviewStepUseCase.ts:26` and
  `RejectWebsiteBuilderPageReviewStepUseCase.ts:26`. The data is there, and only the domain
  ignores it.
- Result: if a user is removed from every candidate team of a step after starting or taking it,
  they can still approve or reject it. The viewer flags hide nothing either, because
  `getReviewViewerFlags.ts:45-46` asks the same `checkApprove` and `checkReject`.

### 1b. Exclusions (dropped: by design)

Start and take over do not check exclusions today. Only routing and reassign do (`checkUser`,
`ReassignReviewStepUseCase.ts:41-74`). The product defines exclusions as automatic-assignment
only, and the admin ships that text:

- `packages/app-workflows/src/settings/presentation/exclusionsPage/exclusionsCopy.ts:5` says:
  "Automatic assignment skips them and reviewer pickers show them as Unavailable; work they
  already hold stays with them."
- The R329 rules card says: "They can still start or take over work themselves."
  (`docs/.bruno/plans/2026-10-19-workflows-phase-9c/00-shared.md:70`).

Blocking an excluded owner's decision would break "work they already hold stays with them".
**DECISION NEEDED (only to reopen it):** if the owner wants exclusions to block decisions, the
same change must also cover start and take over, and the copy must change. The recommendation is
to keep the current rule.

## 2. Approach

In `getOwnedStep`, once the owner match has passed, a **user** actor must also be a member of one
of the step's `candidateTeamIds`. If not, the call fails with the existing
`ReviewNotCandidateError` (`Workflows/Review/NotCandidate`, "Only members of the step's teams can
review this step.", `packages/api-workflows/src/domain/review/errors.ts:134-140`).

- AI and automation actors skip the check. Their run steps have `candidateTeamIds = []`
  (`Review.ts:420`), and the step runner passes `actorTeamIds: []`
  (`WorkflowStepRunTaskHandler.ts:210,239`).
- A step whose owner is no longer eligible stays theirs. They get the clear error. Other team
  members can still take it over (`guardTakeOver` checks the new actor, not the owner), and
  `reassign` holders can still reassign it (`guardReassign` is unchanged).
- The flags follow without any change, because `checkApprove` and `checkReject` share
  `getOwnedStep`. The review bar then hides Approve and Reject for that user.

The candidate test (`actorTeamIds.some(id => step.candidateTeamIds.includes(id))`) is written out
in `getOwnedStep` and not shared with `checkReviewer`. Calling `checkReviewer` would add
`ReviewActorNotUserError | ReviewRequesterCannotReviewError` to the decision error union, and
neither can happen for an owner. A private helper would be a stateless private method. The rules
allow the same short expression in two places.

Alternatives considered:

- Check in the four wrappers. Rejected: the rule is the aggregate's own (R31), and the flags would drift.
- Reuse routing `checkUser`. Rejected: it also applies exclusions and read access (see 1b) and costs a lookup.

## 3. Steps

1. `packages/api-workflows/src/domain/review/Review.ts`
   - Add `| ReviewNotCandidateError` to `ReviewDecisionError` (lines 161-164).
     `ReviewRejectError` extends it, so it is covered too.
   - In `getOwnedStep` (line 1098), after the owner check and before `return Result.ok(step)`:
     ```ts
     // An owner who left every candidate team can no longer decide (spec 5.1); take over and
     // reassign stay available to others. AI and automation owners have no teams.
     if (actor.type === "user") {
       const isCandidate = params.actorTeamIds.some(teamId =>
         step.candidateTeamIds.includes(teamId)
       );
       if (!isCandidate) {
         return Result.fail(
           new ReviewNotCandidateError({ reviewId: this.data.id, stepId: step.id })
         );
       }
     }
     ```
   - Rewrite the comment on `ReviewDecisionParams` (line 81). New text:
     `/** A user owner must still be in one of the step's candidate teams (`actorTeamIds`); AI and automation owners have none. */`
2. `packages/api-workflows/src/features/review/ApproveReviewStep/abstractions.ts` and
   `.../RejectReviewStep/abstractions.ts`: import `ReviewNotCandidateError` and add
   `notCandidate: ReviewNotCandidateError;` to the errors interface.
3. No wrapper change. The CMS and WB wrappers already pass `viewer.teamIds`, and their error types
   reuse `ApproveReviewStepUseCase.Error` / `RejectReviewStepUseCase.Error`.
4. No admin change. `classifyReviewActionError.ts` maps an unknown code to `generic`, and
   `getActionErrorMessage.ts` then shows the server's message. `NotCandidate` must **not** go into
   `CONFLICT_CODES`: the conflict copy is "Someone else acted first", which would be wrong here.

## 4. Tests

Domain only. These tests prove the rule, and the flags and wrappers inherit it.

- `packages/api-workflows/__tests__/domain/Review.checks.test.ts`, in
  `"lets only the owner approve or reject"` (line 196): assert that `checkApprove` and
  `checkReject` for `reviewer` with `actorTeamIds: ["other-team"]` fail with
  `Workflows/Review/NotCandidate`.
- `packages/api-workflows/__tests__/domain/Review.decisions.test.ts`:
  - In `describe("Review.approve")`, add `it("refuses an owner who left the step's teams")`:
    a started review, then `approve({ ...decision(reviewer), actorTeamIds: [] })`. It fails with
    `Workflows/Review/NotCandidate`, the step stays `inReview`, and `pullFacts()` is empty.
  - In `describe("Review.reject")`, add the same case for reject.
  - The existing `"lets an AI owner approve through the same path"` (line 174) stays as it is and
    keeps passing.

## 5. Risks and out of scope

- Risk: an integration test that approves or rejects with a user identity whose test teams do not
  include the step's team would now fail. All engine calls I found with `actorTeamIds: []` use AI
  or automation actors (`CurrentStepType.test.ts:119,151`, `RestartReviewStep.test.ts:256`,
  `getReviewViewerFlags.test.ts:167`, the step-run tests). Run the three API workflow packages to
  catch the rest.
- Risk: `viewer.teamIds` is the live team list. If the team load fails, that is already a
  persistence error in the guard (R87), never an empty list.
- Out of scope: exclusions (1b); the requester check (the requester can never own a step:
  `Review.reach` removes them and `reassign` refuses them, `Review.ts:377,683`).

## 6. Verification

```bash
yarn build -p @webiny/api-workflows --safe-replace 2>&1 | tail -30
yarn test packages/api-workflows/__tests__/domain/Review.checks.test.ts 2>&1 | tail -30
yarn test packages/api-workflows/__tests__/domain/Review.decisions.test.ts 2>&1 | tail -30
yarn test packages/api-workflows/__tests__/domain/getReviewViewerFlags.test.ts 2>&1 | tail -30
WEBINY_STORAGE=sql yarn test packages/api-workflows 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-website-builder-workflows 2>&1 | tail -50
```

Run them one at a time. A suite reporting "N skipped" means the storage flag is missing.

## Review corrections (apply these; they override the text above)

1. Step 1 snippet: replace the two `//` lines with one line: `// A user owner who left every candidate team can no longer decide (spec 5.1); AI and automation owners have no teams.`
2. If O2 has landed, run `__tests__/domain/ReviewViewerPolicy.test.ts` instead of `getReviewViewerFlags.test.ts`. O2 adds methods to `Review.ts`, so locate `getOwnedStep` by name, not by line number.
3. Step 2: add `ReviewNotCandidateError` to the existing `import type { ... } from "~/domain/review/errors.js"` list (one name per line); no separate import.
