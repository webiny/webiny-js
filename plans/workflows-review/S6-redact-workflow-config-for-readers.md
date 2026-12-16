# S6: Full workflow configs are readable by anyone who can read one bound model

**Verdict: fix (low).** The finding holds, and it is wider than reported: review reads expose the
same step config. DECISION NEEDED: whether to fix a low-severity exposure at all. Recommended: yes,
because the change is small and is mostly a deletion.

## 1. Problem

Who can read a workflow:

- CMS: workflow editors, and anyone who can read entries of one bound model:
  `packages/workflows-cms/src/api/features/wrappers/shared/canReadCmsWorkflow.ts:37-46`.
  The check is used by `GetCmsEntryWorkflowUseCase.ts:41` and `ListCmsEntryWorkflowsUseCase.ts:58`.
- WB: editors, and anyone with page read:
  `packages/workflows-wb/src/api/features/wrappers/shared/canReadWbWorkflows.ts:8-16`.
  The check is used by `GetWebsiteBuilderPageWorkflowUseCase.ts:30` and `ListWebsiteBuilderPageWorkflowsUseCase.ts:31`.
- These readers get every step's `config` unchanged (`WorkflowsStep.config: JSON`,
  `packages/workflows/src/api/graphql/WorkflowsSchemaFactory.ts:212`). That includes:
  - review steps: `assignment.rules`, with requester user ids, team ids, folder ids and user
    targets (`packages/workflows/src/api/domain/workflow/reviewStepConfigSchema.ts:10-22`);
  - AI steps: `instructions`, `model` and `tools`
    (`packages/ai-powerups/src/api/features/WorkflowReview/aiStepConfigSchema.ts:9-13`);
  - automation steps: `settings`, which hold whatever the author typed
    (`packages/workflows/src/api/domain/automation/automationStepConfigSchema.ts:16-19`).
- Review reads leak the same data. `WorkflowsReviewStep.config: JSON`
  (`WorkflowsSchemaFactory.ts:334`) returns the step snapshot to anyone who can read the review.

What non-editors actually need (verified):

- The admin review side reads only `assignment.allowManualPick` and `assignment.strategy` of a
  review step: `packages/workflows/src/admin/review/gateway/mapWorkflow.ts:26-44`.
- `WorkflowsStep.candidateTeams` is resolved from `config.teams`, through
  `parseReviewStepConfig`, which needs the full review shape: `WorkflowsSchemaFactory.ts:770-777`
  and `reviewStepConfigSchema.ts:28-41`.
- No admin query selects `config` on a review step. The only selections are the workflow's own:
  `app-workflows/src/review/gateway/reviewFields.ts:168` and the editor's `editorFields.ts:15`.
- Readers need the workflow itself for the bar and the request dialog
  (`TargetReviewPresenter`, `BoundWorkflowPresenter`, `RequestReviewPresenter`). Narrowing who can
  read is therefore not an option.

Secrets: the `AutomationDefinition` contract says credentials must not go in `settingsSchema`
(R154, `packages/workflows/src/api/features/automation/AutomationDefinition/abstractions.ts:46-53`).
A webhook URL (the documented `keySetting` example, `:56-59`) can still carry a token. AI
instructions and routing rules are internal policy, not secrets. Hence the low severity.

## 2. Approach

1. **Delete `config` from `WorkflowsReviewStep`.** Nothing reads it. This follows the
   no-backwards-compat rule.
2. **Redact `steps[].config` in the four workflow read wrappers for callers without `editor`.**
   This follows the existing rule that redaction lives "in the wrapper and not in the resolver"
   (`packages/workflows-cms/src/api/features/wrappers/GetCmsEntryReview/abstractions.ts:26`, R96).
   A reader gets:
   - a review step: `{ teams, assignment: { strategy, allowManualPick, rules: [] } }`. This keeps
     `candidateTeams` and `mapWorkflow` working. `rules: []` keeps the shape parseable.
   - any other step type, or a review config that does not parse: `null`.
3. One value object owns the rule: `WorkflowReaderView` in `api-workflows/src/domain/workflow/`.

Alternatives considered:

- A `config` field resolver gated on `canEdit`. Rejected: it goes against the wrapper-redaction precedent (R96).
- Require write instead of read. Rejected: readers' review bar needs the workflow.
- A separate reader GraphQL type. Rejected: more schema and a breaking change to the admin, for the same result.

## 3. Steps

1. New file `packages/workflows/src/api/domain/workflow/WorkflowReaderView.ts`, one class, no DI:
   ```ts
   /** A workflow as a reader without `editor` sees it (S6): step configs cut to what the review UI reads. */
   export class WorkflowReaderView {
     private constructor(private readonly workflow: Workflow) {}
     static from(workflow: Workflow): WorkflowReaderView;
     // A copy; each step's `config` replaced by `stepConfig(step)`; everything else unchanged.
     toWorkflow(): Workflow;
     // `REVIEW_STEP_TYPE` (`stepTypes.ts:5`) + `parseReviewStepConfig` → the cut config; else null.
     private static stepConfig(step: WorkflowStep): unknown;
   }
   ```
   Build objects with `if` statements: no conditional spreads and no multi-line ternaries.
2. `packages/workflows-cms/src/api/features/wrappers/GetCmsEntryWorkflow/GetCmsEntryWorkflowUseCase.ts`:
   inside the existing `try` (lines 40-52), also read `const canEdit = await this.permissions.canEdit();`
   (`IdentityContext` caches the permissions, `WorkflowsPermissions.ts` header). At line 56,
   return `workflow.value` when `canEdit`, else `WorkflowReaderView.from(workflow.value).toWorkflow()`.
3. `.../ListCmsEntryWorkflows/ListCmsEntryWorkflowsUseCase.ts`: read `canEdit` once in the existing
   `try` (lines 64-76). At line 79, map `readable` through `WorkflowReaderView` when `!canEdit`.
4. `packages/workflows-wb/src/api/features/wrappers/GetWebsiteBuilderPageWorkflow/GetWebsiteBuilderPageWorkflowUseCase.ts`
   and `.../ListWebsiteBuilderPageWorkflows/ListWebsiteBuilderPageWorkflowsUseCase.ts`: read
   `canEdit` in the existing `try` around `canReadWbWorkflows` (lines 29-37 / 30-38). Redact the
   returned value(s) at line 49 / line 50 the same way.
5. Update the doc comments of `canReadCmsWorkflow.ts:13-16` and `canReadWbWorkflows.ts:4-7`:
   readers now get the reader view.
6. `packages/workflows/src/api/graphql/WorkflowsSchemaFactory.ts`: delete `config: JSON` from
   `type WorkflowsReviewStep` (line 334). Leave `WorkflowsStep.config` (line 212) and
   `WorkflowsStepInput.config` (line 239) as they are.
7. `packages/workflows/src/admin/review/gateway/dto.ts:147`: fix the comment to name the two keys
   read (`allowManualPick`, `strategy`) and say that readers get only those plus `teams`.

The build stays green after each step. Step 1 adds a class. Steps 2-4 use it. Step 6 is a schema-only deletion.

## 4. Tests

- `packages/workflows/__tests__/api/graphql/workflowsSchema.test.ts:1078`: the
  `WorkflowsReviewStep` member list spreads `stepFields`, which include `config`. Spread a copy
  without `config` there.
- `packages/workflows-cms/__tests__/api/graphql/cmsWorkflowsSchema.test.ts`: add one
  `it("gives a content reader the workflow without routing rules", ...)`.
  - Store a workflow as the editor whose review step has one rule. Use a team target inside the
    step's teams, so `WorkflowValidator` accepts it.
  - Read it with `GET_WORKFLOW` and `LIST_WORKFLOWS`, with a selection widened to
    `steps { type config candidateTeams { id } }`, as `READER` (`CMS_READER`) and as the editor.
  - Expect: the reader gets `assignment.rules: []` with the same `teams`, `strategy`,
    `allowManualPick` and `candidateTeams`; the editor gets the rule.
- `packages/workflows-wb/__tests__/api/graphql/pageWorkflows.test.ts`: the same
  single case for a page reader. `__helpers/graphql.ts:23-33` already selects `steps { config }`.
- No unit test for `WorkflowReaderView`: the two GraphQL cases cover it through the wrappers.

## 5. Risks and out of scope

- Risk: an external client that read `WorkflowsReviewStep.config` breaks. This is accepted under
  the no-backwards-compat rule. No first-party client selects it (checked `app-*` and
  `ai-powerups`).
- Risk: an extension that adds a step type gets `config: null` for readers. That is correct for
  this fix: only the review type has reader needs.
- Out of scope: `WorkflowsReviewStep.pickedUserId`, the assignment records (already redacted,
  R96), and whether the CMS read check should use the bound model's read or write.
- Assumption (not verified): no SDK or MCP tool reads `WorkflowsReviewStep.config`.

## 6. Verification

```bash
yarn build -p @webiny/api-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-website-builder-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-workflows --safe-replace 2>&1 | tail -30
WEBINY_STORAGE=sql yarn test packages/workflows/__tests__/api/graphql/workflowsSchema.test.ts 2>&1 | tail -30
WEBINY_STORAGE=sql yarn test packages/workflows-cms/__tests__/api/graphql/cmsWorkflowsSchema.test.ts 2>&1 | tail -30
WEBINY_STORAGE=sql yarn test packages/workflows-wb/__tests__/api/graphql/pageWorkflows.test.ts 2>&1 | tail -30
WEBINY_STORAGE=sql yarn test packages/workflows-cms/__tests__/api/graphql/cmsReviewCandidateTeams.test.ts 2>&1 | tail -30
grep -n "config: JSON" packages/workflows/src/api/graphql/WorkflowsSchemaFactory.ts
# Expect 2 hits (WorkflowsStep, WorkflowsStepInput), none in WorkflowsReviewStep.
```

Run them one at a time.

## Review corrections (apply these; they override the text above)

1. Step 4: the WB wrappers inject `this.workflowsPermissions`, not `this.permissions` (`GetWebsiteBuilderPageWorkflowUseCase.ts:30`, `ListWebsiteBuilderPageWorkflowsUseCase.ts:31`): use `const canEdit = await this.workflowsPermissions.canEdit();`. WB return lines are `Get…:49` (`return Result.ok(workflow.value)`) and `List…:50` (`return Result.ok(listed.value.items.filter(isWbWorkflow))`); filter into a `const` first, then map.
2. Step 6: document the redaction in the schema. In `type WorkflowsStep` (`:212`) put above `config: JSON`: `"Readers without the workflows editor permission get a review step's teams, strategy and allowManualPick only (no rules), and null for other step types."`
3. Tests, `workflowsSchema.test.ts:1079`: replace `...stepFields,` with `...stepFields.filter(field => field !== "config"),`.
4. Tests, WB reader case: use `asGraphQLUser({ identity: REVIEWER, permissions: WB_READER })` as at `pageWorkflows.test.ts:5,86`; CMS: reuse the reader client pattern at `cmsWorkflowsSchema.test.ts:318`.
5. Step 1: `stepConfig` stays a `private static` (allowed). `toWorkflow()` copies `steps` with `map`; build the cut config with plain object literals, not spreads of the stored config.

## Owner decision (2026-12-14)

Yes, fix: redact step config for readers who are not workflow editors.
