# Workflows Force Publish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users on a tenant-wide list publish an entry or page from its editor even when its review is not approved. The open review is closed as `overridden`.

**Architecture:** The list is a new `publishingOverrides` field on the workflow settings singleton, and the save merges each field separately. A generic `PublishingOverridePolicy` matches a namespace against the list. `ApprovedReviewPublishRule` asks the policy when it would block. When the override is what lets a publish through, the rule writes a marker into an AsyncLocalStorage scope that decorators open around the publish use cases. After-publish handlers read that marker and call a new internal engine use case, `OverrideReview`. The admin reads the current user's own rows through a new query and adds `isForcePublish` / `allowsScheduling` to `getEditorRules`. Only the CMS entry editor and the WB page editor use them; lists stay as they are. Each app registers its own target picker for the shared settings page.

**Tech Stack:** TypeScript, Webiny v6 DI (`@webiny/feature`), Result pattern, GraphQL schema factories, CMS private models, AsyncLocalStorage, MobX presenters, admin-ui, vitest.

**Spec:** `docs/.bruno/specs/2026-11-30-workflows-force-publish-design.md`

## Global Constraints

- Shared packages (`api-workflows`, `app-workflows`) never mention CMS models or WB pages. `app` and `targets` are opaque strings there.
- Row shape: `{ userId: string; app: string; targets: string[] }`. `targets` is never empty, `"*"` may only appear alone, and a user has at most one row per app.
- Matching: a row matches namespace `N` when `N === row.app + "." + t` for some `t` in `row.targets`, or when `targets` is `["*"]` and `N.startsWith(row.app + ".")`. Exact compare only: `cms.art` never matches `cms.article`.
- App ids and target names: CMS uses `cms` + modelId (`toCmsNamespace`, `api-headless-cms-workflows/src/utils/appName.ts`). WB uses `wb` + `page` (`WB_PAGE_NAMESPACE`, `api-website-builder-workflows/src/constants.ts`).
- Only identities with `type === "admin"` can force publish. API keys never qualify, even if the id is the same.
- Force publish covers immediate publish only. Scheduling a publish, and the scheduled run itself, never get the override.
- The admin offers force publish **in the editors only** (decision 8). Lists stay as they are: row Publish, bulk publish, `isReviewSelectable`, `getRowPublishDisabledReason`, `getSelectionPublishDisabledReason`, `usePageRowPublishDisabledReason`, the list publish gates and the list schedule gates get no override. They only treat `overridden` like `approved`. There is no bulk-specific server code.
- An `overridden` review is final and stays active (`isActive: true`). It counts like `approved`: anyone may publish or republish that revision, and it can be scheduled.
- Force publish never saves. Locked revisions stay locked.
- Copy, verbatim from the spec:
  - Label: "Force published". Settings section: "Force publish". Dialog title: "Add user to force publish".
  - Editor, active review: "This entry's review is not approved. Publishing now marks the review as force published."
  - Editor, no review: "This entry has not been reviewed. Publish it anyway?"
  - CMS targets: "All models". WB targets: "Pages". App labels: "Headless CMS", "Website Builder".
- The "Force published" tag tone is a design gap (D192). Use the neutral tag variant `neutral-light` and send the gap to the designer through `design-ask` (not part of this plan's code).
- No new notification type. No new permission: settings stay behind workflows `editor`.
- DI rules: one abstraction, implementation or feature per file. No `Impl` or `Abstraction` suffix on exported names or files. No inline object types: use named interfaces. Barrels export only what consumers need. Never wrap use case calls in helper functions. No storage calls inside loops.
- Tests run by file path, one command at a time. API suites run on the default storage (ddb): `yarn test <path>`. Only Task 7's file, which holds the published-record test, also runs `yarn test:sql <path>`; its OpenSearch variant (`yarn test:os`) is verified in CI because OpenSearch does not run locally. If a run reports every test as skipped, it did not pass.
- Test at boundaries: policy and matcher, publish rule, `Review.override` + `OverrideReviewUseCase`, after-publish handlers, settings save, `getEditorRules`, settings presenters, editor decorators. No separate tests for wiring, DTO mappers, GraphQL type additions, feature registration or pass-through repositories. Every `ReviewState`/`StepState` switch site is covered by one table test per side (API in Task 5, admin in Task 9); `yarn build` is the exhaustiveness guard. "Run existing" lists are regressions to run, not new cases.
- Commit chain before every commit: `git add .`, `yarn > /dev/null 2>&1`, `node scripts/generateTsConfigsInPackages.js`, `yarn adio`, `yarn format:fix`, `yarn lint:fix`, `yarn webiny sync-dependencies`, `git add .`. If any step changes something, run the chain again from the top. Before the chain, run `yarn build -p <package> 2>&1 | tail -30` for every package the task touched (vitest does not type-check); each task's commit step names them. Commit messages use Conventional Commits and end with the Co-Authored-By trailer the executing session's attribution reminder gives. Never push.

## Review Focus

1. **Saving one list drops expired exclusions.** `GetWorkflowSettingsUseCase` filters out expired exclusions. A merge built on it would delete them when only `publishingOverrides` is saved. The merge must start from `WorkflowSettingsRepository.get()`. Test in Task 1.
2. **The rule runs with no marker scope open.** This happens if a future publish path calls the rule without the decorators. The override must then **not** apply, so a forced publish can never leave an open review behind. Test in Task 6.
3. **A nested WB scope hides the marker.** `PublishPageRepository` calls the CMS `PublishEntryUseCase` (`api-website-builder/src/features/pages/PublishPage/PublishPageRepository.ts:30`). If the CMS decorator opened a new scope there, the store would not be shared. The decorators reuse an open scope. Unit test in Task 6 (`ForcePublishMarkers.test.ts`); Task 8 covers the page flow end to end.
4. **The CMS publish dialog is shared with the list.** `PUBLISH_ENTRY_DIALOG` opens from both the editor (`ContentEntryFormPresenter.ts:228`) and the list row (`ContentEntriesPresenter.ts:218`). The force-publish notice must show only when the editor session's revision is the dialog's entry and the editor vm reports `isForcePublish`. Test in Task 12.
5. **Repeated or late override.** `OverrideReview` on a review that is already `overridden` or `approved` does nothing: no second fact, no save. Test in Task 4.

---

### Task 1: Settings field, per-field merge, validator, GraphQL

**Files:**
- Modify: `packages/api-workflows/src/domain/settings/{types,WorkflowSettingsValidator,settings.model}.ts`
- Modify: `packages/api-workflows/src/features/settings/shared/WorkflowSettingsEntryMapper.ts`
- Modify: `packages/api-workflows/src/features/settings/shared/WorkflowSettingsRepository.ts` (the no-record branch returns `{ exclusions: [], publishingOverrides: [] }`)
- Modify: `packages/api-workflows/src/features/settings/SaveWorkflowSettings/{abstractions,SaveWorkflowSettingsUseCase}.ts`
- Modify: `packages/api-workflows/src/features/settings/GetWorkflowSettings/GetWorkflowSettingsUseCase.ts:17-19` (the filtered branch returns only `exclusions` today)
- Modify: `packages/api-workflows/src/features/config/SaveWorkflowSettingsForEditor/abstractions.ts` (Input type)
- Modify: `packages/api-workflows/src/graphql/WorkflowsSchemaFactory.ts:23-34,81-91,463-487`
- Modify: `packages/api-workflows/__tests__/__helpers/FakeWorkflowSettings.ts` (also return `publishingOverrides`)
- Test: `packages/api-workflows/__tests__/domain/WorkflowSettingsValidator.test.ts`, `packages/api-workflows/__tests__/settings/WorkflowSettings.test.ts`, `packages/api-workflows/__tests__/config/WorkflowSettingsForEditor.test.ts`

**Interfaces:**
- Produces:
  - `interface WorkflowPublishingOverride { userId: string; app: string; targets: string[] }`
  - `WorkflowSettings { exclusions: WorkflowExclusion[]; publishingOverrides: WorkflowPublishingOverride[] }`
  - `interface WorkflowSettingsInput { exclusions?: WorkflowExclusion[]; publishingOverrides?: WorkflowPublishingOverride[] }`
  - `SaveWorkflowSettingsUseCase.Input = WorkflowSettingsInput` (the same for `SaveWorkflowSettingsForEditorUseCase`)
  - GraphQL: `type WorkflowsPublishingOverride { userId: String! app: String! targets: [String!]! }`, `WorkflowsSettings.publishingOverrides: [WorkflowsPublishingOverride!]!`, `input WorkflowsPublishingOverrideInput`, `WorkflowsSettingsInput { exclusions: [WorkflowsExclusionInput!] publishingOverrides: [WorkflowsPublishingOverrideInput!] }` (both optional)

- [ ] **Step 1: Write the failing tests**

```ts
// WorkflowSettingsValidator.test.ts
it("keeps valid publishing overrides, trimmed", ...)   // " u1 " / " cms " -> "u1" / "cms"; same user with another app allowed
it.each([...])("refuses %s", ...)                       // rows: no user, no app, no targets, ["*", "article"], same user + app twice -> "Workflows/Settings/Validation"
// WorkflowSettings.test.ts
it("reads no record, and a record without the field, as no overrides", ...) // fresh tenant -> { exclusions: [], publishingOverrides: [] };
// then write the settings entry directly with values { exclusions: [...] } and no publishingOverrides key
// (CreateEntryUseCase on the settings model, bypassing the merge) -> get() publishingOverrides []
// WorkflowSettingsForEditor.test.ts (over GraphQL, the path the admin uses)
it("updateSettings with one list keeps the other, expired exclusions included", ...)
// save exclusions [FUTURE, PAST]; updateSettings({ publishingOverrides }) -> getSettings(includeExpired: true) has both
// exclusions; updateSettings({ exclusions: [] }) -> overrides unchanged (Review Focus 1)
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `yarn test packages/api-workflows/__tests__/domain/WorkflowSettingsValidator.test.ts`, then `yarn test packages/api-workflows/__tests__/settings/WorkflowSettings.test.ts`, then `yarn test packages/api-workflows/__tests__/config/WorkflowSettingsForEditor.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement**

- Model: add a `publishingOverrides` object list field with `userId` (text), `app` (text) and `targets` (text list). The mapper reads a missing value as `[]`.
- Validator: `validate(settings: WorkflowSettings)` returns both lists and applies the row rules. Error data `{ userId }`, plus `app` for the duplicate.
- `SaveWorkflowSettingsUseCase.execute(input)`: call `repository.get()` (stored data, expired included). Merge with `input.x ?? stored.x` per field, then validate and save. Update the D106 comment: "merged per field; last save wins per list".
- Get use case: the filtered branch spreads `...result.value`.
- `toWorkflowSettings` returns a `WorkflowSettingsInput` and leaves out a field that GraphQL sent as `null` or did not send.

- [ ] **Step 4: Run the tests and confirm they pass**

Run the same three commands one after another.
Expected: PASS

- [ ] **Step 5: Commit**

Run `yarn build -p` for `@webiny/api-workflows` (one package per command, `2>&1 | tail -30`), then the commit chain, then `git commit -m "feat(api-workflows): publishing overrides setting with per-field save"`.

---

### Task 2: PublishingOverridePolicy and the my-overrides query

**Files:**
- Create: `packages/api-workflows/src/domain/settings/matchesPublishingOverride.ts`
- Create: `packages/api-workflows/src/features/settings/PublishingOverridePolicy/{abstractions,PublishingOverridePolicy,feature,index}.ts`
- Create: `packages/api-workflows/src/features/config/GetMyPublishingOverrides/{abstractions,GetMyPublishingOverridesUseCase,feature,index}.ts`
- Modify: `packages/api-workflows/src/WorkflowsFeature.ts` (register both, next to the settings features at lines 44-48)
- Modify: `packages/api-workflows/src/graphql/WorkflowsSchemaFactory.ts` (`WorkflowsQuery` plus a resolver next to `getSettings` at line 765)
- Test: `packages/api-workflows/__tests__/domain/matchesPublishingOverride.test.ts`, `packages/api-workflows/__tests__/settings/PublishingOverridePolicy.test.ts`, `packages/api-workflows/__tests__/config/MyPublishingOverrides.test.ts`
- Modify + run existing: `packages/api-workflows/__tests__/graphql/workflowsSchema.test.ts` (pinned `WorkflowsQuery` members gain `listMyPublishingOverrides`)

**Interfaces:**
- Consumes: `WorkflowPublishingOverride`, `GetWorkflowSettingsUseCase` (Task 1), `IdentityContext`
- Produces:
  - `matchesPublishingOverride(override: WorkflowPublishingOverride, namespace: string): boolean`
  - `PublishingOverridePolicy` (`"PublishingOverridePolicy"`): `canForcePublish(params: CanForcePublishParams): Promise<Result<boolean, WorkflowSettingsPersistenceError>>`, where `interface CanForcePublishParams { namespace: string; userId: string }`. It reads no identity (D5, D132). Import path: `@webiny/api-workflows/features/settings/PublishingOverridePolicy/index.js`
  - `GetMyPublishingOverridesUseCase.execute(): Promise<Result<WorkflowPublishingOverride[], WorkflowSettingsPersistenceError>>`. It returns `[]` for anonymous and non-`admin` identities, and needs no workflows permission (refines D78/D133).
  - GraphQL: `WorkflowsQuery.listMyPublishingOverrides: WorkflowsPublishingOverrideListResponse!` (`data: [WorkflowsPublishingOverride!]`, `error: WorkflowsError`)

- [ ] **Step 1: Write the failing tests**

```ts
// matchesPublishingOverride.test.ts
it.each([...])("%s", ...)
// rows -> expected: exact ["article"] vs "cms.article" true; ["*"] vs "cms.product" true; ["*"] vs "wb.page" false;
// app "wb" vs "cms.page" false; ["product"] vs "cms.article" false;
// prefix collisions: ["art"] vs "cms.article" false, app "cm" + ["*"] vs "cms.article" false
// PublishingOverridePolicy.test.ts (FakeWorkflowSettings as GetWorkflowSettingsUseCase)
it("answers per user", ...)                               // u1 listed for cms ["article"]: "cms.article" -> ok(true), "cms.product" -> ok(false), "wb.page" -> ok(false); u2 without a row -> ok(false)
it("fails when the settings cannot be read", ...)          // code "Workflows/Settings/Persistence" (fail closed)
// MyPublishingOverrides.test.ts
it("returns only the caller's rows, and none for an api key with a colliding id", ...) // u1 admin, no workflows permission -> 2 rows; { id: "u1", type: "api-key" } -> []
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run each of the three files with `yarn test <path>`, one at a time.
Expected: FAIL

- [ ] **Step 3: Implement**

- The policy calls `GetWorkflowSettingsUseCase` once, filters the rows by `userId`, then uses `some(matchesPublishingOverride)`. Register it as transient.
- The resolver follows the `getSettings` pattern.

- [ ] **Step 4: Run the tests and confirm they pass**

Run the same files, then `yarn test packages/api-workflows/__tests__/graphql/workflowsSchema.test.ts`.
Expected: PASS

- [ ] **Step 5: Commit**

Run `yarn build -p` for `@webiny/api-workflows` (one package per command, `2>&1 | tail -30`), then the commit chain, then `git commit -m "feat(api-workflows): publishing override policy and my-overrides query"`.

---

### Task 3: `overridden` review and step state in the domain

**Files:**
- Modify: `packages/api-workflows/src/domain/review/types.ts:6,8,134` (states, plus `overriddenBy?: Actor | null` and `overriddenOn?: string | null` on `ReviewData`)
- Modify: `packages/api-workflows/src/domain/review/facts.ts` (new fact in the union)
- Modify: `packages/api-workflows/src/domain/review/errors.ts:8` (`ReviewTransitionName` gains `"override"`) and `packages/api-workflows/src/domain/review/types.ts:29` (`StepRunOutcome` gains `"overridden"`)
- Modify: `packages/api-workflows/src/domain/review/Review.ts` (`override`, `deriveState` at line 1051, `request` defaults at line 287)
- Modify: `packages/api-workflows/src/domain/review/review.model.ts:159`, `packages/api-workflows/src/features/review/shared/ReviewEntryMapper.ts:103,137,183`
- Create: `packages/api-workflows/src/features/review/OverrideReview/events.ts` (`ReviewOverriddenEvent`, `ReviewOverriddenEventHandler`, modelled on `CancelReview/events.ts`)
- Modify: `packages/api-workflows/src/features/review/shared/events.ts:49`, `packages/api-workflows/src/features/review/ReviewSaver/ReviewSaver.ts:140-165` (`createEvent`)
- Modify: `packages/api-workflows/src/domain/assignment/toAssignmentRecordValues.ts:31-38` (the new fact writes `[]`)
- Modify: `packages/api-workflows/src/features/stepRun/GetReviewStepRun/toReviewStepRunInfo.ts:43-48` (an overridden step's attempt has outcome `"overridden"`, not running)
- Modify: `packages/api-workflows/src/graphql/WorkflowsSchemaFactory.ts:241-255,389` (add `overridden` to `WorkflowsReviewState` and `WorkflowsStepState`; add `overriddenBy: WorkflowsActor` and `overriddenOn: DateTime` on the review type)
- Test: `packages/api-workflows/__tests__/domain/Review.override.test.ts` (new). The step run outcome and the assignment-record case are rows of Task 5's table test.
- Modify + run existing: `packages/api-workflows/__tests__/graphql/workflowsSchema.test.ts` (pinned `WorkflowsReview` gains `overriddenBy`, `overriddenOn`; `WorkflowsReviewState` and `WorkflowsStepState` gain `overridden`)

**Interfaces:**
- Produces:
  - `ReviewState` and `StepState` gain `"overridden"`.
  - `interface ReviewOverrideParams { actor: Actor; now: string }`
  - `Review.override(params): Result<void, ReviewInvalidStateError>` and `Review.checkOverride(): Result<void, ReviewInvalidStateError>`
  - `interface ReviewOverriddenFact { type: "overridden"; occurredOn: string; actor: Actor; stepId: string; fromStepState: StepState }`
  - `ReviewOverriddenEvent`, with `eventType = "Workflows/Review/Overridden"`

- [ ] **Step 1: Write the failing tests**

```ts
describe("Review.override", () => {
    it("overrides an in-progress review on its interrupted step", ...)
    // started on "legal": prepareForSave -> state "overridden", isActive true, currentStepId "legal",
    // currentStepState "overridden"; owner / step type / candidate teams unchanged; overriddenBy / overriddenOn set;
    // getSystemWorkflow() -> { stepId: "legal", stepState: "overridden", reviewState: "overridden" };
    // fact { type: "overridden", stepId: "legal", fromStepState: "inReview" }
    it("overrides a rejected review; the rejected fact stays", ...)       // facts ["stepRejected","overridden"]
    it("refuses approved, overridden and cancelled reviews", ...)         // checkOverride() and override() -> "Workflows/Review/InvalidState"
    it("refuses cancel afterwards", ...)                                   // checkCancel().isFail()
});
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `yarn test packages/api-workflows/__tests__/domain/Review.override.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement**

- The guard allows only `inProgress` and `rejected`. The interrupted step is `resolveCurrentStep()`.
- `override` sets `step.state = "overridden"`, `step.finishedOn ??= now`, `data.state = "overridden"`, `overriddenBy` and `overriddenOn`, then pushes the fact.
- `deriveState` maps a current step in state `overridden` to `"overridden"`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run the same file, then run existing: `yarn test packages/api-workflows/__tests__/review/ReviewSaver.test.ts`, then `yarn test packages/api-workflows/__tests__/review/ReviewEntryMapper.test.ts`, then `yarn test packages/api-workflows/__tests__/graphql/workflowsSchema.test.ts`.
Expected: PASS

- [ ] **Step 5: Commit**

Run `yarn build -p` for `@webiny/api-workflows` (one package per command, `2>&1 | tail -30`), then the commit chain, then `git commit -m "feat(api-workflows): overridden review and step state"`.

---

### Task 4: `OverrideReview` engine use case

**Files:**
- Create: `packages/api-workflows/src/features/review/OverrideReview/{abstractions,OverrideReviewUseCase,feature,index}.ts`
- Modify: `packages/api-workflows/src/WorkflowsFeature.ts` (register it next to `CancelReviewFeature`, line 128)
- Test: `packages/api-workflows/__tests__/review/OverrideReview.test.ts`

**Interfaces:**
- Consumes: `Review.checkOverride` and `Review.override` (Task 3), `ReviewRepository.getActiveByTarget`, `ReviewSaver`, `ReviewTaskAbortService`
- Produces:
  - `interface OverrideReviewInput { model: string; targetRevisionId: string; actor: Actor }`
  - `OverrideReviewUseCase.execute(input): Promise<Result<ReviewData | null, OverrideReviewError>>`, where the error is one of `ReviewPersistenceError | ReviewNotFoundError | ReviewTargetSyncError`. It returns `null` when nothing changed: no active review, or `review.checkOverride()` fails (approved, overridden, or any state but in progress and rejected); then `override` is never called. It is internal (D132): explicit actor, no permission check.
  - Index exports: `OverrideReviewUseCase`, `ReviewOverriddenEventHandler`

- [ ] **Step 1: Write the failing test**

```ts
it("moves an in-progress review to overridden, syncs system.workflow and publishes the fact", ...) // RecordingReviewTargetSync reviewState "overridden"; event "Workflows/Review/Overridden"
it("returns null and saves nothing without an active review", ...)                // also after cancel
it("returns null and publishes no fact for approved or overridden reviews", ...)  // Review Focus 5
it("aborts the running step task once the override is saved, also when only the sync failed", ...) // message "The review was force published."; ReviewTargetSyncError returned in the second case
it("aborts nothing when the save fails", ...)
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `yarn test packages/api-workflows/__tests__/review/OverrideReview.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement**

Load with `getActiveByTarget`; `null` returns `Result.ok(null)`. Call `review.checkOverride()` first and return `Result.ok(null)` on failure. If `override` still fails after `checkOverride` passed, return `Result.ok(null)` with no save. Then mirror `CancelReviewUseCase`: read `getRunningTaskId()` before the transition. After the save, abort when `saved.isOk() || saved.error instanceof ReviewTargetSyncError`.

- [ ] **Step 4: Run the test and confirm it passes**

Run the same command.
Expected: PASS

- [ ] **Step 5: Commit**

Run `yarn build -p` for `@webiny/api-workflows` (one package per command, `2>&1 | tail -30`), then the commit chain, then `git commit -m "feat(api-workflows): override review engine use case"`.

---

### Task 5: API list consumers of `overridden`

**Files:**
- Modify: `packages/api-workflows/src/domain/review/{ReviewListState,matchesReviewListState,isEmptyReviewListFilter}.ts`, `matchesReviewListScope.ts:32` (the finished branch adds `overridden`)
- Modify: `packages/api-workflows/src/features/review/ListReviews/createReviewListWhere.ts:34-41,67-87`
- Modify: `packages/api-workflows/src/graphql/WorkflowsSchemaFactory.ts:434-440` (`WorkflowsReviewListState`)
- Test: `packages/api-workflows/__tests__/review/overriddenState.test.ts` (new, one table test over every API switch site, including Task 3's)
- Run existing: `packages/api-workflows/__tests__/review/matchesReviewList.test.ts`, `ListReviews.test.ts`, `ListInReviewByOwners.test.ts`
- Modify + run existing: `packages/api-workflows/__tests__/graphql/workflowsSchema.test.ts` (pinned `WorkflowsReviewListState` gains `overridden`)

**Interfaces:**
- Produces: `ReviewListState = "all" | "inReview" | "failed" | "approved" | "rejected" | "overridden"`

- [ ] **Step 1: Write the failing tests**

```ts
it.each(OVERRIDDEN_ROWS)("$site", ({ actual, expected }) => expect(actual()).toEqual(expected));
// one overridden review fixture (interrupted step "legal" owned by reviewer, candidate team REVIEW_TEAM_ID); rows:
// matchesReviewListScope assignedToMe (past owner)  -> true     | pool (team member)              -> false
// matchesReviewListScope teamInReview (team member) -> true     | myRequests / all (requester)    -> true
// matchesReviewListState "overridden" -> true; "approved" -> false; "rejected" -> false; "inReview" -> false
// isEmptyReviewListFilter("pool", "overridden") -> true; ("myRequests", "overridden") -> false
// createReviewListWhere { state: "overridden" } -> where.state "overridden"; assignedToMe + overridden -> where.stepOwnerId set
// toReviewStepRunInfo current attempt of an overridden step -> outcome "overridden" (not running)
// toAssignmentRecordValues(review, overridden fact) -> []
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `yarn test packages/api-workflows/__tests__/review/overriddenState.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement**

`"overridden"` sets `where.state = "overridden"`. For assignedToMe it takes the `stepOwnerId` branch, like approved. `matchesReviewListState` and `createReviewListWhere` must express the same conditions.

- [ ] **Step 4: Run the tests and confirm they pass**

Run the same file, then the three existing files and `packages/api-workflows/__tests__/graphql/workflowsSchema.test.ts`, one at a time.
Expected: PASS

- [ ] **Step 5: Commit**

Run `yarn build -p` for `@webiny/api-workflows` (one package per command, `2>&1 | tail -30`), then the commit chain, then `git commit -m "feat(api-workflows): list and filter overridden reviews"`.

---

### Task 6: CMS publish rule with force publish, marker scope, scheduled-run flag

**Files:**
- Create: `packages/api-headless-cms-workflows/src/features/publishRule/ForcePublishMarkers/{abstractions,ForcePublishMarkers,index}.ts`
- Create: `packages/api-headless-cms-workflows/src/features/publishRule/ScheduledPublishRun/{abstractions,ScheduledPublishRun,index}.ts`
- Create: `packages/api-headless-cms-workflows/src/features/publishRule/{OpenForcePublishScopeOnPublishDecorator,OpenForcePublishScopeOnRepublishDecorator}.ts` (decorate `PublishEntryUseCase` and `RepublishEntryUseCase`)
- Create: `packages/api-headless-cms-workflows/src/features/scheduler/DisableForcePublishOnScheduledRunDecorator.ts` (decorates `ExecuteScheduledActionUseCase` from `@webiny/api-scheduler/exports/api/scheduler.js`)
- Modify: `packages/api-headless-cms-workflows/src/features/publishRule/ApprovedReviewPublishRule/{abstractions,ApprovedReviewPublishRule}.ts` (update the D221 comment at abstractions.ts:29-30)
- Modify: `packages/api-headless-cms-workflows/src/features/hooks/{RequireApprovedReviewOnPublish,RequireApprovedReviewOnRepublish}.ts` (pass `allowForcePublish: true`)
- Modify: `packages/api-headless-cms-workflows/src/features/hooks/feature.ts` (the markers and the flag as singletons, plus the three decorators)
- Modify: `packages/api-headless-cms-workflows/__tests__/__helpers/engine.ts` (`savePublishingOverrides(context, rows)`)
- Test: `packages/api-headless-cms-workflows/__tests__/publishRule/ForcePublishMarkers.test.ts` (new, unit), `packages/api-headless-cms-workflows/__tests__/hooks/forcePublishRule.test.ts` (new), `packages/api-headless-cms-workflows/__tests__/scheduler/schedulePublish.test.ts`

**Interfaces:**
- Consumes: `PublishingOverridePolicy` (Task 2), `IdentityContext`; an `overridden` review (Task 3)
- Produces:
  - `ApprovedReviewPublishRuleParams { namespace: string; targetRevisionId: string; allowForcePublish?: boolean }` (default false). The schedule decorators keep calling it without the flag.
  - `IApprovedReviewPublishRuleErrors` gains `settingsPersistence: WorkflowSettingsPersistenceError` (also declared on `IScheduleActionErrors`)
  - `interface ForcePublishMarker { namespace: string; revisionId: string }`
  - `ForcePublishMarkers` (`"CmsWorkflows/ForcePublishMarkers"`): `run<T>(fn: () => Promise<T>): Promise<T>` (reuses an open scope), `isOpen(): boolean`, `mark(marker): void`, `has(marker): boolean`. Import path: `@webiny/api-headless-cms-workflows/features/publishRule/ForcePublishMarkers/index.js`
  - `ScheduledPublishRun` (`"CmsWorkflows/ScheduledPublishRun"`): `run<T>(fn: () => Promise<T>): Promise<T>`, `isActive(): boolean`

- [ ] **Step 1: Write the failing tests**

```ts
// ForcePublishMarkers.test.ts (construct the class directly)
it("reuses an open scope", ...)     // await markers.run(async () => { await markers.run(async () => markers.mark(m)); expect(markers.has(m)).toBe(true); })  (Review Focus 3)
it("keeps scopes apart", ...)        // has(m) false in a separate run and outside any run; mark outside a run is a no-op
// forcePublishRule.test.ts (createTestContext with identity ADMIN)
it("blocks an unlisted user as today", ...)                     // "Workflows/Review/PublishBlocked"
it("lets a listed user publish without a review, in progress or rejected", ...) // rows [{ userId: ADMIN.id, app: "cms", targets: ["author"] }]
it("blocks an api key whose id matches a listed user", ...)
it("lets a listed user republish an unpublished in-review revision", ...)
it("lets an unlisted user publish and republish an overridden revision", ...)
it("does not force publish when no marker scope is open", ...)  // Review Focus 2
it("marks only when the override let the publish through", ...)
// in markers.run: listed + in progress -> has() true; approved, unbound, private model,
// already-published republish -> has() false
// schedulePublish.test.ts
it("refuses to schedule for a listed user while the review is in progress", ...)
it("refuses the override during a scheduled run", ...)
// the test context registers no scheduler, and the real ExecuteScheduledActionUseCase swallows handler
// errors, so register a fake ExecuteScheduledActionUseCase implementation through createTestContext's
// legacyPlugins (container.register). Its execute calls PublishEntryUseCase for the in-review entry as
// the listed user and captures the Result and scheduledRun.isActive(). The workflows decorator wraps it.
// -> captured error code "Workflows/Review/PublishBlocked"; flag was true inside execute;
//    readEntry(...).status is not "published"
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `yarn test packages/api-headless-cms-workflows/__tests__/publishRule/ForcePublishMarkers.test.ts`, then `yarn test packages/api-headless-cms-workflows/__tests__/hooks/forcePublishRule.test.ts`, then `yarn test packages/api-headless-cms-workflows/__tests__/scheduler/schedulePublish.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement**

- The rule allows `approved` and `overridden`. Otherwise it may override only when all of these hold: `allowForcePublish && markers.isOpen() && !scheduledRun.isActive() && identity.type === "admin"`. Then it calls `policy.canForcePublish({ namespace, userId: identity.id })`. A true result marks and returns ok. A policy failure fails the publish (fail closed).
- The markers store holds a `Set<string>` (key `${namespace}#${revisionId}`) in an `AsyncLocalStorage`. The flag uses its own `AsyncLocalStorage<boolean>`.
- Each decorator is one `run(() => decoratee.execute(...))` call.

- [ ] **Step 4: Run the tests and confirm they pass**

Run the same three files, then `yarn test packages/api-headless-cms-workflows/__tests__/hooks/publishAndMove.test.ts` (regression).
Expected: PASS

- [ ] **Step 5: Commit**

Run `yarn build -p` for `@webiny/api-headless-cms-workflows` (one package per command, `2>&1 | tail -30`), then the commit chain, then `git commit -m "feat(api-headless-cms-workflows): force publish in the publish rule"`.

---

### Task 7: CMS after-publish handlers mark the review `overridden`

**Files:**
- Create: `packages/api-headless-cms-workflows/src/features/hooks/OverrideReviewOnForcedPublish.ts` (`EntryAfterPublishEventHandler`)
- Create: `packages/api-headless-cms-workflows/src/features/hooks/OverrideReviewOnForcedRepublish.ts` (`EntryAfterRepublishEventHandler`)
- Modify: `packages/api-headless-cms-workflows/src/features/hooks/feature.ts`
- Test: `packages/api-headless-cms-workflows/__tests__/hooks/forcePublishMarking.test.ts` (new)

**Interfaces:**
- Consumes: `ForcePublishMarkers.has` (Task 6), `OverrideReviewUseCase` (Task 4), `CurrentReviewViewer.getActor()`, `Logger`, `getCmsNamespace`

- [ ] **Step 1: Write the failing test**

```ts
it("marks an in-progress review overridden with who and when, still active", ...)  // readEntry(...).system.workflow.reviewState "overridden"
it("marks a rejected review overridden", ...)
it("publishes without a review and creates none", ...)
it("marks on republish of an unpublished in-review revision", ...)
it("ignores private models (pages) even with a marker", ...)
it("logs and still succeeds when the review save or sync fails", ...)   // publish isOk(); one logger error
it("logs and still succeeds when a fact subscriber throws", ...)        // throwing ReviewOverriddenEventHandler
it("carries reviewState overridden on the published record in lists", ...)  // the one storage test: ddb + sql locally, os in CI
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `yarn test packages/api-headless-cms-workflows/__tests__/hooks/forcePublishMarking.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement**

- Return early when `getCmsNamespace(model)` is null, or when there is no marker for `{ namespace, revisionId: entry.id }`.
- Otherwise get the actor and call `overrideReview.execute(...)` inline inside try/catch. Log both thrown errors and `Result.fail`. Never throw.
- No `withoutAuthorization` wrapper.

- [ ] **Step 4: Run the test and confirm it passes**

Run the same command, then `yarn test:sql packages/api-headless-cms-workflows/__tests__/hooks/forcePublishMarking.test.ts`. ddb-os is verified in CI.
Expected: PASS

- [ ] **Step 5: Commit**

Run `yarn build -p` for `@webiny/api-headless-cms-workflows` (one package per command, `2>&1 | tail -30`), then the commit chain, then `git commit -m "feat(api-headless-cms-workflows): mark force published reviews overridden"`.

---

### Task 8: Website Builder page force publish (API)

**Files:**
- Create: `packages/api-website-builder-workflows/src/features/hooks/OpenForcePublishScopeOnPagePublishDecorator.ts` (decorates `PublishPageUseCase`)
- Create: `packages/api-website-builder-workflows/src/features/hooks/OverrideReviewOnForcedPagePublish.ts` (`PageAfterPublishEventHandler`)
- Modify: `packages/api-website-builder-workflows/src/features/hooks/{RequireApprovedReviewOnPagePublish,feature}.ts`
- Leave as is: `src/features/scheduler/RequireApprovedReviewOnPageSchedulePublishDecorator.ts` (no flag)
- Modify: `packages/api-website-builder-workflows/__tests__/__helpers/engine.ts` (`savePublishingOverrides(context, rows)`, like the CMS helper)
- Test: `packages/api-website-builder-workflows/__tests__/hooks/forcePublishPage.test.ts` (new)
- Modify + run existing: `packages/api-website-builder-workflows/__tests__/scheduler/schedulePagePublish.test.ts`: in the case at line 84 ("refuses to schedule the publish while the review is in progress, rejected or cancelled"), first save a `{ userId, app: "wb", targets: ["page"] }` row for the scheduling user, so it proves a listed user still cannot schedule a blocked page (no new case)
- Run existing: `__tests__/graphql/pagePublishBlocked.test.ts`

**Interfaces:**
- Consumes: `ForcePublishMarkers` (Task 6), `OverrideReviewUseCase` (Task 4), `WB_PAGE_NAMESPACE`

- [ ] **Step 1: Write the failing tests**

```ts
it("lets a listed user publish an in-review page and marks the review overridden", ...) // rows [{ userId, app: "wb", targets: ["page"] }]; goes through the nested CMS publish end to end (scope reuse itself is Task 6's unit test)
it("logs and still succeeds when marking fails", ...)                                    // FailingUpdateEntrySystem; PublishPageUseCase has no try (PublishPageUseCase.ts:64)
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `yarn test packages/api-website-builder-workflows/__tests__/hooks/forcePublishPage.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement**

Same as Tasks 6 and 7, for `{ namespace: WB_PAGE_NAMESPACE, revisionId: page.id }`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run the same file, then the two existing files listed above, one at a time.
Expected: PASS

- [ ] **Step 5: Commit**

Run `yarn build -p` for `@webiny/api-website-builder-workflows` (one package per command, `2>&1 | tail -30`), then the commit chain, then `git commit -m "feat(api-website-builder-workflows): force publish pages"`.

---

### Task 9: Admin consumers of `ReviewState` and `StepState`

**Files (under `packages/app-workflows/src/review/`):**
- Modify: `domain/{ReviewState,StepState,ReviewListState,isEmptyReviewListFilter,isReviewSelectable}.ts` (`Overridden: "overridden"`; overridden is selectable like approved)
- Modify: `presentation/targetReview/{abstractions.ts:11, getReviewKind.ts, reviewStateLabels.ts, getReviewStateTag.ts, getStepStateTag.ts, getReviewMessage.ts:149, getEditorRules.ts}` (`overridden` behaves like approved)
- Modify: `presentation/listActions/getRowPublishDisabledReason.ts:16-27` (`toReviewKind` maps overridden; no override added)
- Modify: `presentation/reviewList/{reviewListStates,isFilteredReviewList,getListReviewStateLabel}.ts`, `presentation/reviewDetails/{getAttempts,AttemptOutcomeTone}.ts`, `presentation/reviewDetails/components/ReviewStepAttempts.tsx` (`OUTCOME_VARIANTS` gains `overridden: "neutral-light"`)
- Modify: `domain/toSystemWorkflow.ts:8-16` (`deriveReviewState` maps `StepState.Overridden` to `ReviewState.Overridden`)
- Decide, per file:
  - `presentation/targetReview/getDisplayStep.ts`: no change. `currentStepId` stays set on an overridden review, so the first branch finds the interrupted step (a table row pins it).
  - `presentation/targetReview/buildTargetReviewViewModel.ts:40-60` (`getTile`): an overridden review gets `"check_circle"`, since the content is published.
  - `presentation/reviewDetails/components/ReviewStepCircle.tsx:18-25` (`STEP_TILES`): `[StepState.Overridden]: "rule"`, the neutral tile. No new icon; the tone is part of the D192 designer gap.
  - `presentation/reviewDetails/getExpandedStepId.ts`: an overridden step counts as the stopping step, next to rejected and failed.
  - `presentation/reviewDetails/buildReviewDetailsViewModel.ts:57-70` (`getComment`): no change. An overridden step keeps its owner comment, and a formerly rejected step's comment still shows.
- Test: `packages/app-workflows/src/review/overriddenState.test.ts` (new, one table test over every admin switch site). `STEP_TILES` and `OUTCOME_VARIANTS` are `Record`s, so the build guards them.
- Run existing: `presentation/targetReview/{getEditorRules,getRowPublishDisabledReason,reviewStateLabels,stepLabels,buildTargetReviewViewModel}.test.ts`, `presentation/reviewDetails/{getAttempts,buildReviewDetailsViewModel}.test.ts`, `presentation/reviewList/reviewListPure.test.ts`, `presentation/reviewWidget/ReviewWidgetPresenter.test.ts`, `domain/{isReviewSelectable,toSystemWorkflow}.test.ts`, and `packages/app-website-builder-workflows/src/Components/PageEditor/publishMatrix.test.tsx`

**Interfaces:**
- Produces: `TargetReviewKind = "none" | "inProgress" | "approved" | "rejected" | "overridden"`, and the label "Force published" wherever a state or step state is named.

- [ ] **Step 1: Write the failing tests**

```ts
it.each(OVERRIDDEN_ROWS)("$site", ({ actual, expected }) => expect(actual()).toEqual(expected));
// one overridden review fixture (interrupted step "legal"); rows:
// REVIEW_STATE_LABELS.overridden / getListReviewStateLabel                -> "Force published"
// getReviewStateTag / getStepStateTag(overridden)                         -> { label: "Force published", variant: "neutral-light" }
// getReviewKind("active", review)                                         -> "overridden"
// getEditorRules({ reviewKind: "overridden", canForcePublish: false })    -> allowsPublishing true, allowsEditing false
// getRowPublishDisabledReason({ reviewState: "overridden" })              -> null
// isReviewSelectable("overridden")                                        -> true
// REVIEW_LIST_STATES.at(-1)                                               -> { value: "overridden", label: "Force published" }
// isEmptyReviewListFilter("pool", "overridden") -> true; isFilteredReviewList(false, "overridden") -> true
// getAttempts outcome "overridden"                                         -> label "Force published"
// getReviewMessage / buildTargetReviewViewModel tile                      -> "Force published" / "check_circle"
// toSystemWorkflow(review)                                                -> reviewState "overridden", stepState "overridden"
// getDisplayStep(review).step.id / getExpandedStepId(review.steps)        -> "legal" / "legal"
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `yarn test packages/app-workflows/src/review/overriddenState.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement** the listed cases. Unknown values must never fall through to `"none"` or `"Pending"`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run the same file, then each existing file listed above, one at a time.
Expected: PASS

- [ ] **Step 5: Commit**

Run `yarn build -p` for `@webiny/app-workflows`, `@webiny/app-website-builder-workflows` (one package per command, `2>&1 | tail -30`), then the commit chain, then `git commit -m "feat(app-workflows): show force published reviews"`.

---

### Task 10: Admin publishing overrides and editor rules

**Files:**
- Create: `packages/app-workflows/src/review/publishingOverrides/{matchesPublishingOverride,PublishingOverride,dto,forcePublishCopy}.ts`
- Create: `packages/app-workflows/src/review/publishingOverrides/gateway/{abstractions,PublishingOverridesGateway}.ts`, `repository/{abstractions,PublishingOverridesRepository,feature}.ts`
- Modify: `packages/app-workflows/src/review/presentation/targetReview/{getEditorRules.ts, abstractions.ts (vm), buildTargetReviewViewModel.ts:88, TargetReviewPresenter.ts:45,368}`
- Modify: `packages/app-workflows/src/review/presentation/listActions/getRowPublishDisabledReason.ts` (passes `canForcePublish: false`)
- Modify the vm fakes: `packages/app-workflows/src/review/testing/createTargetReviewViewModel.ts`, `packages/app-headless-cms-workflows/src/testing/reviewStates.ts`, `packages/app-website-builder-workflows/src/testing/createFakeVm.ts` (also handles `overridden`). Defaults: `canForcePublish: false`, `isForcePublish: false`, `allowsScheduling` = `allowsPublishing`.
- Modify: `packages/app-workflows/src/app.tsx` (register the repository feature)
- Create: `packages/app-workflows/src/review/testing/FakePublishingOverridesRepository.ts` (`load()` resolves; `canForcePublish` returns a settable boolean, default false)
- Modify, to register the fake where dependencies are registered by hand (the presenter gains a constructor dependency): `packages/app-workflows/src/review/presentation/targetReview/TargetReviewPresenter.test.ts` (its `setup()`), `packages/app-workflows/src/review/presentation/targetReview/components/ReviewBar.test.tsx`, `packages/app-workflows/src/review/editor/EditorReviewSession.test.ts`. (The CMS `editorReview/feature.test.ts` and the WB `editorGlue.wiring.test.tsx` register a fake presenter instance and need nothing.) `packages/app-workflows/src/app.test.tsx:247-261` resolves `TargetReviewPresenter` through the app, so it only needs `app.tsx` to register the repository feature; run it anyway.
- Test: `packages/app-workflows/src/review/presentation/targetReview/getEditorRules.test.ts`, `packages/app-workflows/src/review/publishingOverrides/repository/PublishingOverridesRepository.test.ts` (it holds the client match, so it pins the prefix rule)
- Run existing: `TargetReviewPresenter.test.ts`, `getRowPublishDisabledReason.test.ts`, `components/ReviewBar.test.tsx` (under `presentation/targetReview/`), `packages/app-workflows/src/review/editor/EditorReviewSession.test.ts`, `packages/app-workflows/src/app.test.tsx`

**Interfaces:**
- Consumes: `workflows.listMyPublishingOverrides` (Task 2)
- Produces:
  - `PublishingOverridesRepository` (`"Workflows/PublishingOverridesRepository"`, singleton): `load(): Promise<void>` (loads once and shares the request in flight), `canForcePublish(namespace: string): boolean` (false until loaded or after a failed load)
  - `EditorRulesParams` gains `canForcePublish: boolean`. `EditorRules` and `ITargetReviewViewModel` gain `isForcePublish: boolean` and `allowsScheduling: boolean`.
  - `forcePublishCopy`: `FORCE_PUBLISH_ACTIVE_REVIEW_TEXT`, `FORCE_PUBLISH_NO_REVIEW_TEXT`
  - `getRowPublishDisabledReason` passes `canForcePublish: false` to `getEditorRules`, so lists stay unchanged.

- [ ] **Step 1: Write the failing tests**

```ts
it.each(["none", "rejected", "inProgress"])("force publishes %s for a listed user", kind => {
    const rules = getEditorRules({ status: kind === "none" ? "none" : "active", reviewKind: kind, isUnpublished: false, canForcePublish: true });
    expect(rules).toMatchObject({ allowsPublishing: true, isForcePublish: true, allowsScheduling: false, publishDisabledReason: null });
});
// the it.each also asserts allowsEditing: true for "none", false for "rejected" and "inProgress"
it("keeps isForcePublish false when publishing is allowed anyway", ...) // approved, overridden, noWorkflow, none + isUnpublished -> isForcePublish false, allowsScheduling true
it("loads overrides once and matches namespaces", ...)                  // one gateway call; "cms.article" true, "cms.art" false
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run each of the two files with `yarn test <path>`, one at a time.
Expected: FAIL

- [ ] **Step 3: Implement**

- The gateway selects `listMyPublishingOverrides { data { userId app targets } error { code message } }`.
- `getEditorRules`: in the `none` (not unpublished), `rejected` and in-progress branches, return the force-publish variant when `canForcePublish` is true. `allowsScheduling = allowsPublishing && !isForcePublish`.
- `TargetReviewPresenter` awaits `repository.load()` in `init` and `refresh`, and passes `repository.canForcePublish(target.namespace)`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run the same two files, then each existing file listed above, one at a time.
Expected: PASS

- [ ] **Step 5: Commit**

Run `yarn build -p` for `@webiny/app-workflows`, `@webiny/app-headless-cms-workflows`, `@webiny/app-website-builder-workflows` (one package per command, `2>&1 | tail -30`), then the commit chain, then `git commit -m "feat(app-workflows): force publish editor rules"`.

---

### Task 11: Settings > Workflows > Force publish (shell and app registrations)

**Files:**
- Modify (under `packages/app-workflows/src/settings/`): `domain/types.ts` (add `WorkflowPublishingOverride` and `WorkflowSettingsUpdate { exclusions?; publishingOverrides? }`), `gateway/{dto,settingsFields,toWorkflowSettingsDto,mapWorkflowSettings,IWorkflowSettingsGateway}.ts`, `repository/{abstractions,WorkflowSettingsRepository}.ts`, `useCases/updateWorkflowSettings/abstractions.ts` (`Params = WorkflowSettingsUpdate`). The DTO sends only the fields it is given.
- Create: `settings/apps/abstractions.ts` (`ForcePublishApp`, `"Workflows/ForcePublishApp"`, multi-registered like `WorkflowEditorAppGateway`)
- Create: `settings/presentation/forcePublishPage/*`, `settings/presentation/forcePublishDialog/*`, `settings/presentation/removeForcePublishDialog/*` (presenter, abstractions, feature, components, modelled on the exclusions page and dialogs)
- Create: `settings/mounting/ForcePublishSettings.tsx`. Modify: `settings/routes.ts` (`ForcePublishRoute`, `/settings/workflows/force-publish`), `packages/app-workflows/src/app.tsx:56`
- Create: `packages/app-headless-cms-workflows/src/features/forcePublish/{CmsForcePublishApp.tsx, CmsForcePublishTargets.tsx, CmsForcePublishTargetsPresenter.ts, feature.ts}`
- Create: `packages/app-website-builder-workflows/src/features/forcePublish/{WbForcePublishApp.tsx, feature.ts}`
- Modify: `packages/app-headless-cms-workflows/src/index.tsx:35-43`, `packages/app-website-builder-workflows/src/index.tsx` (`RegisterFeature`)
- Test (presenters carry the logic): `settings/presentation/forcePublishPage/ForcePublishPagePresenter.test.ts`, `settings/presentation/forcePublishDialog/ForcePublishDialogPresenter.test.ts`, `settings/presentation/removeForcePublishDialog/RemoveForcePublishDialogPresenter.test.ts`, `packages/app-headless-cms-workflows/src/features/forcePublish/CmsForcePublishApp.test.ts`, `packages/app-website-builder-workflows/src/features/forcePublish/WbForcePublishApp.test.ts`
- Modify + run existing: `settings/gateway/mapWorkflowSettings.test.ts`: its `toEqual({ exclusions: [...] })` expectations gain `publishingOverrides: []`; add the case `it("reads an absent publishingOverrides as []", ...)`
- Run existing: `settings/gateway/toWorkflowSettingsDto.test.ts`, `settings/mounting/ExclusionsSettings.test.tsx`

**Interfaces:**
- Produces (import path `@webiny/app-workflows/settings/apps/abstractions.js`):

```ts
interface ForcePublishTargetsRendererProps { value: string[]; onChange(value: string[]): void }
interface IForcePublishApp {
    id: string;
    label: string;
    TargetsRenderer: React.ComponentType<ForcePublishTargetsRendererProps>;
    describeTargets(targets: string[]): string;
}
```

- [ ] **Step 1: Write the failing tests**

```ts
it("page lists rows with user name, app label and describeTargets", ...)
it("page lists a row of an unregistered app by its raw id and can remove it", ...)
it("dialog offers only registered apps and refuses a second row for the same user and app", ...)
it("dialog saves the whole list as { publishingOverrides } and requires targets", ...)
it("dialog edit mode changes only the row's targets; user and app are fixed", ...) // openEdit({ u1, cms, ["article"] }) -> user and app disabled; save ["*"] -> one u1/cms row with ["*"], other rows unchanged
it("remove dialog saves the list without the row", ...)
it("cms: 'All models' writes ['*']; picking models writes their ids", ...)
it("cms: describes targets by model name, falling back to the id; ['*'] is 'All models'", ...)
it("wb: id 'wb', label 'Website Builder', no picker, writes ['page'], describes it as 'Pages'", ...)
it("reads an absent publishingOverrides as []", ...)   // mapWorkflowSettings.test.ts
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run each file with `yarn test <path>`, one at a time.
Expected: FAIL

- [ ] **Step 3: Implement**

- Follow the exclusions page: nothing opens before the list is loaded (R329), and the page depends on `[ForcePublishApp, { multiple: true }]`.
- The dialog presenter has `openAdd()` and `openEdit(row: WorkflowPublishingOverride)`. In edit mode the user and app are shown but cannot be changed; saving replaces that row's `targets` in place. The page row action "Edit" opens it.
- Menu item `settings.workflows.forcePublish`, text "Force publish". admin-ui components only, no custom styling.
- CMS picker: `ListWorkflowModelsUseCase` with app `"cms"` (bindable models, singletons excluded), names from `ModelsCache`, plus a radio for "All models".
- The WB renderer calls `onChange(["page"])` when `value` is not `["page"]`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run the same files, then each existing file listed above, one at a time.
Expected: PASS

- [ ] **Step 5: Commit**

Run `yarn build -p` for `@webiny/app-workflows`, `@webiny/app-headless-cms-workflows`, `@webiny/app-website-builder-workflows` (one package per command, `2>&1 | tail -30`), then the commit chain, then `git commit -m "feat(workflows): force publish settings page"`.

---

### Task 12: CMS entry editor force publish

**Files (under `packages/app-headless-cms-workflows/src/`):**
- Create: `Components/ContentEntryForm/ForcePublishNoticeDecorator.tsx`. It decorates `PublishEntryConfirmDialog` (`@webiny/app-headless-cms/exports/admin/cms.js`) and adds an admin-ui `Alert` as `intro`, like `app-headless-cms-scheduler/src/components/Dialogs/PublishScheduleNotice.tsx`. It shows only when the singleton `CmsEntryReview` session's vm has `isForcePublish` and `vm.targetRevisionId === params.entry.id` (Review Focus 4). It uses `FORCE_PUBLISH_NO_REVIEW_TEXT` when `vm.reviewKind === "none"`, else `FORCE_PUBLISH_ACTIVE_REVIEW_TEXT`.
- No change: `Components/ContentEntryForm/CmsEntryReviewBlockedActions.tsx` (with `isForcePublish`, `publishDisabledReason` is null, so it renders nothing).
- Modify: `Components/ContentEntryForm/CmsEntryReviewScheduleMenuItem.tsx:23` (reads `allowsScheduling`)
- Modify: `presentation/CmsEntryFormPresenterReviewDecorator.ts:192-213` (`publishRevision`): read `const wasForced = this.session.presenter.vm.isForcePublish` before publishing; after a successful publish with `wasForced`, `await this.session.presenter.refresh()`, so the bar shows "Force published".
- Leave as is: the clean-draft branch at `CmsEntryFormPresenterReviewDecorator.ts:147-155` and every list component
- Modify: `index.tsx` (mount the decorator)
- Test: `Components/ContentEntryForm/ForcePublishNoticeDecorator.test.tsx` (new; the component owns the shown/not-shown decision), `presentation/CmsEntryFormPresenterReviewDecorator.test.ts`, `Components/CmsEntriesList/BulkPublishGate.test.tsx`
- Modify + run existing: `Components/ContentEntryForm/CmsEntryReviewScheduleMenuItem.test.tsx` (one new case)
- Run existing: `Components/ContentEntryForm/CmsEntryReviewBlockedActions.test.tsx`, `index.editor.test.tsx`

**Interfaces:**
- Consumes: Task 10 (vm `isForcePublish` / `allowsScheduling`, the copy constants)

- [ ] **Step 1: Write the failing tests**

```ts
it.each([["inProgress", FORCE_PUBLISH_ACTIVE_REVIEW_TEXT], ["none", FORCE_PUBLISH_NO_REVIEW_TEXT]])("publish dialog shows the %s notice in the editor", ...)
it("no notice for approved, unlisted, or a list row of another entry", ...)   // Review Focus 4
it("refreshes the review after a forced publish", ...)                   // presenter.refresh called once; not called after a normal publish
it("Save & Publish with unsaved changes stops at the save", ...)         // false; publishRevision not called  // Expected: PASS (regression guard)
it("bulk Publish stays blocked for a listed user", ...)                 // lists unchanged  // Expected: PASS (regression guard)
it("hides Schedule when publishing is forced", ...)                     // CmsEntryReviewScheduleMenuItem.test.tsx: vm allowsPublishing true, allowsScheduling false -> no Schedule item
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run each file with `yarn test <path>`, one at a time.
Expected: FAIL, except the tests marked as regression guards, which PASS already

- [ ] **Step 3: Implement** as listed under Files.

- [ ] **Step 4: Run the tests and confirm they pass**

Run the same files, then each existing file listed above, one at a time.
Expected: PASS

- [ ] **Step 5: Commit**

Run `yarn build -p` for `@webiny/app-headless-cms-workflows` (one package per command, `2>&1 | tail -30`), then the commit chain, then `git commit -m "feat(app-headless-cms-workflows): force publish in the entry editor"`.

---

### Task 13: WB page editor force publish

**Files:**
- Create: `packages/app-workflows/src/review/publishingOverrides/components/{ForcePublishConfirmDialog.tsx, ForcePublishConfirmConfig.tsx}` (named dialog `FORCE_PUBLISH_DIALOG = "workflows-force-publish"`, opened through app-admin `Confirmation`, like `review/trash/components/ActiveReviewWarningDialog.tsx`)
- Create: `packages/app-website-builder-workflows/src/Components/PageEditor/ForcePublishPageButton.tsx`. It confirms with the force text, then calls `usePublishPage().publishPage`. After a successful publish it does what the base `PublishButton` does (`app-website-builder/.../TopBar/PublishButton.tsx:38-65`): the success toast, then `goToRoute(Routes.Pages.List, { folderId })`. The editor is left and the list loads fresh, so there is no session refresh. It has no revision description, because the base WB dialog cannot be decorated.
- Modify: `packages/app-website-builder-workflows/src/Components/PageEditor/PageReviewPublishButton.tsx` (renders `ForcePublishPageButton` when `vm.isForcePublish`), `PageScheduleDecorator.tsx:26` (reads `allowsScheduling`), `src/index.tsx` (mount `ForcePublishConfirmConfig`)
- Test: `packages/app-website-builder-workflows/src/Components/PageEditor/publishMatrix.test.tsx` (the button owns the confirmation and the navigation), `packages/app-website-builder-workflows/src/Components/PagesList/PageBulkPublishGate.test.tsx`
- Modify + run existing: `packages/app-website-builder-workflows/src/Components/PageEditor/PageScheduleDecorator.test.tsx` (one new case)
- Run existing: `packages/app-website-builder-workflows/src/editorGlue.wiring.test.tsx`

**Interfaces:**
- Consumes: Task 10

- [ ] **Step 1: Write the failing tests**

```ts
it.each([["inProgress", FORCE_PUBLISH_ACTIVE_REVIEW_TEXT], ["none", FORCE_PUBLISH_NO_REVIEW_TEXT]])("a listed user's Publish confirms first (%s)", ...) // publishPage only after confirm
it("after the forced publish shows the toast and goes to the page list, not on cancel", ...) // goToRoute(Routes.Pages.List, { folderId })
it("no confirmation for approved, overridden or unbound", ...)        // base PublishButton renders
it("list bulk Publish stays blocked for a listed user", ...)          // lists unchanged  // Expected: PASS (regression guard)
it("hides Schedule for a force-publishable in-review page", ...)      // PageScheduleDecorator.test.tsx: allowsPublishing true, allowsScheduling false -> shown false
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run each file with `yarn test <path>`, one at a time.
Expected: FAIL, except the tests marked as regression guards, which PASS already

- [ ] **Step 3: Implement** as listed under Files.

- [ ] **Step 4: Run the tests and confirm they pass**

Run the same files, then each existing file listed above, one at a time.
Expected: PASS

- [ ] **Step 5: Commit**

Run `yarn build -p` for `@webiny/app-workflows`, `@webiny/app-website-builder-workflows` (one package per command, `2>&1 | tail -30`), then the commit chain, then `git commit -m "feat(app-website-builder-workflows): force publish in the page editor"`.

---

### Task 14: e2e editor scenario

**Files:**
- Modify: `e2e/tests/workflows/support/workflow.ts` (`savePublishingOverrides(session, rows)` through `workflows.updateSettings`)
- Create: `e2e/tests/workflows/forcePublish.e2e.ts`

- [ ] **Step 1: Write the scenario**

```ts
test("a listed user force publishes an in-review entry from the editor", ...) // confirmation text; entry published; Content Reviews lists the review as "Force published"
```

- [ ] **Step 2: Type-check**

Run: `cd e2e && yarn typecheck`
Expected: no errors. The scenario runs against a deployment, so it is verified in CI or by hand.

- [ ] **Step 2b: Manual browser check (WB, no e2e support exists)**

Deploy to dev (only with the user's go-ahead) and check that a listed user force publishing an in-review page from the WB page editor lands on the pages list, and that Content Reviews shows the review as "Force published".

- [ ] **Step 3: Commit**

Run the commit chain (no package build; Step 2 type-checked), then `git commit -m "test(e2e): workflows force publish in the editor"`.
