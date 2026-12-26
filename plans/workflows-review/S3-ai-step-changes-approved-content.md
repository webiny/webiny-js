# S3: AI step can rewrite content after human approval

Severity: MEDIUM. Package: `@webiny/ai-powerups` (the AI step type). No change in `api-workflows` or
`app-workflows`.

## 1. Problem

Confirmed.

- **An AI step may allowlist tools that write the content under review.**
  - Such a tool declares `changesContent: true` (`api-workflows/src/features/aiTools/WorkflowAiTool/abstractions.ts:44-48`).
  - The built-in `UpdateTargetFieldsTool` does (`UpdateTargetFieldsTool.ts:39`). It writes inside
    the update-guard bypass (`UpdateTargetFieldsTool.ts:72-80`).
  - `ListWorkflowAiToolsUseCase.ts:29` only reports the flag to the editor.
- **The step runs as the requester, with authorization off** (`WorkflowStepRunTaskHandler.ts:110-118`).
- **Steps run in array order.** The current step is the first one not approved (`domain/review/Review.ts:1012`).
- **Nothing checks the position of such a step.**
  - `WorkflowValidator.ts:33-108` checks structure only.
  - `AiStepType.validate` (`ai-powerups/src/api/features/WorkflowReview/AiStepType/AiStepType.ts:59-97`)
    checks instructions, model and that each tool exists. It already receives the whole workflow
    (`StepTypeValidateParams.workflow`, `api-workflows/src/features/stepTypes/StepType/abstractions.ts:15-20`)
    but does not use it.

The result: with a workflow like `Review → AI(updateTargetFields)`, a human approves version X, the
AI step writes version Y, and the review ends approved. Y can then be published, and no human has
seen it. The AI reads content the author wrote, so the author can steer that write with a prompt
injection. Workflows already stored in this shape keep running, because validation runs only on save.

## 2. Approach

An AI step that allowlists a content-changing tool is refused when a review step comes before it
and no review step comes after it. Equivalently: no content change after the last human review, when
the workflow has one.

- This is narrower than "any review step before it". `Review → AI → Review` stays valid, because the
  second review sees the AI's change.
- A workflow with no review step stays valid: no human approval is being circumvented.

The check goes in `AiStepType`, which owns the AI config and the tool registry (`this.tools`), in
two places:

1. `validate`: a save-time error with `stepId` and `field: "config.tools"`.
2. `reach`: a fixed failure reason, so a workflow already stored in this shape fails the step instead
   of writing. `reach` already re-checks config and tools before every run (`AiStepType.ts:133-179`).

Not in `WorkflowValidator`: it is step-type agnostic, and it would have to parse AI config and know
the tool registry.

**App editor: no change.**

- It already shows a server step error on the step: `WorkflowEditorPresenter.ts:1583-1590` and
  `:1648-1654` map `stepId` and `field` through `mapSaveError.ts`.
- `config.tools` is already the field of the existing "tool is not defined" error (`AiStepType.ts:77-91`).
- The editor already labels such tools "changes content" (`app-workflows/src/editor/model/getStepDetails.ts:91`).

Alternatives:

- **Reset earlier approvals when an AI step changes content**, so the review restarts at the first
  review step. This changes review state handling, the notifications and the stale-run checks. It is
  far larger.
- **Refuse when any review precedes the step** (as in the finding). This rejects the safe
  `Review → AI → Review`.

## 3. Steps

1. **`packages/ai-powerups/src/api/features/WorkflowReview/aiFailureReasons.ts`.** Add
   `export const AI_STEP_CHANGES_REVIEWED_CONTENT_REASON = "The AI step can change content after the last review step. Edit the workflow: add a review step after it, or remove the tools that change content.";`
2. **`.../AiStepType/AiStepType.ts`:**
   - Import `REVIEW_STEP_TYPE` from `@webiny/api-workflows/domain/workflow/stepTypes.js` and the new
     reason.
   - Add one private method. It reads `this.tools`, so the no-stateless-private-methods rule allows it:
     ```ts
     private changesContentAfterLastReview(steps: WorkflowStep[], stepId: string, tools: string[]): boolean
     ```
     - Return `false` when no tool in `tools` has `this.tools.get(name)?.changesContent === true`.
     - Find `index = steps.findIndex(item => item.id === stepId)`.
     - `before` is true when any step at an index below `index` has `type === REVIEW_STEP_TYPE`.
       `after` is true when any step above `index` does.
     - Return `before && !after`.
     - Use plain loops or `some`. No nested call arguments, no multi-line ternaries.
   - In `validate({ step, workflow })`: after the tool loop (`:85-93`), when
     `this.changesContentAfterLastReview(workflow.steps, step.id, tools)` is true, return
     `fail(\`Step "${step.title}" can change content after the last review step. Add a review step after it, or remove the tools that change content.\`, step.id, "config.tools")`.
     Change the signature from `validate({ step })`to`validate({ step, workflow })`.
   - In `reach`: inside the `else` branch after the `missing` check (`:140-143`), before the
     capability resolve, set `failure = AI_STEP_CHANGES_REVIEWED_CONTENT_REASON` when
     `this.changesContentAfterLastReview(data.steps, step.id, config.data.tools)` is true. `data` is
     `review.toData()`, and `ReviewStep` extends `WorkflowStep`. Do not log; it is a configuration
     decision, like a disabled capability.
   - Update the class doc comment: one sentence on the rule.
3. **No other packages change.**

## 4. Tests

Only `packages/ai-powerups/__tests__/features/WorkflowReview/AiStepType.test.ts` and its fixture.

- **Fixture `__tests__/__helpers/aiStepFixtures.ts`:**
  - Add an optional `stepsBefore?: WorkflowStep[]` to `AiReviewFixtureParams`.
  - `createAiReview` builds `steps: [...(params.stepsBefore ?? []), step]`. Build the array in its
    own `const`, without a conditional spread.
  - `Review.request` does not parse review step config (`Review.ts:207-260`), so a review step
    `{ id: "review-step", title: "Editor", color: "", type: REVIEW_STEP_TYPE, notifications: [], config: {} }`
    is enough.
- **`describe("validate (pure, R165)")`.** Add three cases, using `registerFakeWorkflowAiTools` with
  a tool `{ ...createFakeAiTool("write"), changesContent: true }`:
  1. `[review, ai(write)]` fails with `field: "config.tools"` and the step id.
  2. `[review, ai(write), review]` passes.
  3. `[review, ai(readOnlyTool)]` passes.
     Build the `ValidateParams` inline (`{ step, workflow: { ...createAiWorkflowValues(step), steps } }`).
- **`describe("reach (R170)")`.** Add one case:
  - `createAiReview({ config: createAiStepConfig({ tools: ["write"] }), stepsBefore: [reviewStep] })`.
  - The reach service receives `failure: AI_STEP_CHANGES_REVIEWED_CONTENT_REASON`.
  - The capability resolver is not called.

## 5. Risks and out of scope

- **Stored workflows that break the rule** cannot be saved again until they are fixed. Their AI step
  fails at reach with the new reason. This is intended (no backwards compatibility).
- **Automation steps** run with the same bypass ("an automation may change anything",
  `WorkflowStepRunTaskHandler.ts:110-114`). They are developer-registered code, not prompt-driven.
  Out of scope.
- **Client-side pre-validation** in the step drawer is out of scope. The server error is shown on
  the step.
- **Only the tool's own declaration is trusted.** A third-party tool that writes but does not declare
  `changesContent` is not caught. The abstraction's doc already makes it the tool's duty.

## 6. Verification

```bash
yarn build -p @webiny/ai-powerups --safe-replace 2>&1 | tail -30
yarn test packages/ai-powerups/__tests__/features/WorkflowReview/AiStepType.test.ts 2>&1 | tail -50
# The fixture is also used by __helpers/aiRunReviews.ts; run its users one at a time.
grep -rln "aiRunReviews" packages/ai-powerups/__tests__
```

## Review corrections (apply these; they override the text above)

1. Test setup: add `aiTools?: WorkflowAiTool.Interface[]` to `SetupOptions`; when set, call `registerFakeWorkflowAiTools(container, options.aiTools)` instead of `registerFakeWorkflowAiToolRegistry`. Pass `[createFakeAiTool("readTarget"), { ...createFakeAiTool("write"), changesContent: true }]`.
2. Reach case: `reachStep` returns `steps[0]` (`AiStepType.test.ts:463`), which is the review step when `stepsBefore` is set; use `review.toData().steps.find(item => item.id === AI_STEP_ID)`.
3. Reach branch must skip the capability resolve: turn `:141-143` into `if (missing !== undefined) { … } else if (this.changesContentAfterLastReview(data.steps, step.id, config.data.tools)) { failure = AI_STEP_CHANGES_REVIEWED_CONTENT_REASON; } else { try { … } }`.
4. Pin the new reason in `aiFailureReasons.test.ts:11-27` (import + `expect(AI_STEP_CHANGES_REVIEWED_CONTENT_REASON).toBe("…")`); §4 lists this file too.
5. Verification: run `yarn test packages/ai-powerups/__tests__/features/WorkflowReview/aiFailureReasons.test.ts`, then `WEBINY_STORAGE=sql yarn test packages/ai-powerups/__tests__/features/WorkflowReview/AiStepRunner.test.ts` (one at a time; confirm passed, not skipped), in addition to the AiStepType tests.
6. Fixture: declare `const steps: WorkflowStep[] = [...(params.stepsBefore ?? []), step];` (not a conditional spread).
