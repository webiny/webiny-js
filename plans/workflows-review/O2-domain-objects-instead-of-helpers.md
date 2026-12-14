# O2 — Domain objects instead of free-standing helpers

Rules: `no-free-standing-helpers`, `domain-is-objects-not-helpers`, `value-objects-for-derived-values`,
`one-public-function-per-file`, `no-backwards-compat`.

## 1. Problem

The workflows packages keep domain rules in one-function files. Counted on this branch (files under
`src/` that export only lowercase functions, no class, no `createImplementation`):

| Package                       | Helper files |
| ----------------------------- | ------------ |
| app-workflows                 | 280          |
| api-workflows                 | 78           |
| api-headless-cms-workflows    | 13           |
| app-headless-cms-workflows    | 14           |
| api-website-builder-workflows | 7            |
| app-website-builder-workflows | 7            |

The finding is right. Not every file is a violation, though: React hooks, `createX` registration
functions, the `*.model.ts` builders and the `abstractions/*Repository.ts` tokens are allowed. This
plan covers only the **clusters where several helpers describe one concept**. It does not rewrite
every file. Where a helper is a lone technical step with one caller, it stays until someone touches
that code.

Verified clusters, highest value first:

**A. Two disagreeing copies of one rule (real bugs waiting to happen)**

- `CmsNamespace`: `api-headless-cms-workflows/src/utils/appName.ts:3` parses with
  `/^cms\.([a-zA-Z0-9_-]+)$/`. `app-headless-cms-workflows/src/utils/appName.ts:7` splits on `.`
  and requires exactly two parts. They disagree: `cms.my.model` passes neither, but `cms.a b`
  passes the app and fails the API. Forty-one files in the API package and 19 in the app package
  import them.
- `StepType`: `app-workflows/src/review/presentation/requestReview/getStepTypeLabel.ts:2` returns
  `"People"` for an unknown type, while `app-workflows/src/editor/model/getStepTypeLabel.ts:11`
  returns the server title or the id. `review/presentation/requestReview/getStepTypeIcon.ts:12`
  falls back to `"group"`, while `editor/presentation/editor/components/getStepTypeIcon.tsx:7`
  returns `null`. The same step shows different labels and icons in the request dialog and in the
  editor.
- `WorkflowsPermission`: `app-workflows/src/review/domain/getWorkflowsPermissionSet.ts:5-6`,
  `domain/permissions/readWorkflowsAccess.ts:6-7`, `domain/permissions/writeWorkflowsAccess.ts:4-5`
  and `domain/permissions/ForcePublishPermission.ts:7-8` each declare their own
  `"workflows"`/`"workflows.*"` constants. `getWorkflowsPermissionSet` and
  `ForcePublishPermission.fromIdentity` (`ForcePublishPermission.ts:22`) read the same identity
  entries twice.
- `BindableModel`: `api-headless-cms-workflows/src/utils/isBindableModel.ts:12` holds the rule
  "public, not a singleton, publishable". `features/Workflows/handlers/DisallowUnpublishableModelsOnBeforeCreate.ts`
  and `...OnBeforeUpdate.ts` are 80-line copies of each other (`diff` shows only the event type and
  class names differ). Each re-implements the same three checks inline (lines 52-72) so it can name
  the failed condition. The app mirrors it as
  `app-headless-cms-workflows/src/utils/isReviewableModel.ts:8`, which only checks the singleton
  tag.
- `RevisionId`: `app-workflows/src/review/presentation/reviewDetails/getRevisionNumber.ts:6` and
  `review/presentation/targetReview/getTargetIdFromRevisionId.ts:3` parse `<id>#<version>` by
  hand. `api-headless-cms-workflows/src/graphql/isValidRevisionId.ts` and
  `api-website-builder-workflows/src/graphql/isValidRevisionId.ts` are identical copies.
  `@webiny/utils` `parseIdentifier` exists (`packages/utils/src/parseIdentifier.ts:14`) and all
  three packages already depend on `@webiny/utils`.

**B. One concept spread over many files (api-workflows `src/domain`)**

- Review viewer permissions: `domain/review/canCancelByPermission.ts:11` (it already calls
  `Review.fromData(review).isRequestedBy`), `canRestartByPermission.ts` (same body as cancel),
  `canReassignByPermission.ts`, `canViewStepRunByPermission.ts`, `getReviewViewerFlags.ts:20`,
  `applyTargetAccess.ts:7`. These are used in 3 packages (`getReviewViewerFlags` 12 files,
  `canCancelByPermission` 11).
- Review facts: `hasOwnedReviewStep.ts:8`, `toBlockingReview.ts:8`, `getDeleteCancelReason.ts:7`,
  `getStaleStepRunReason.ts:19`.
- Review list filter: `matchesReviewList.ts:23`, `matchesReviewListScope.ts:21`,
  `matchesReviewListState.ts:8`, `isEmptyReviewListFilter.ts:9`, `getDefaultReviewListSort.ts:10`,
  `matchesReviewReadFilter.ts:7`. `ReviewListScope.ts` and `ReviewListState.ts` are type aliases
  only.
- Routing conditions: `domain/routing/matchesFolderCondition.ts:10`, `matchesFolderTypeCondition.ts`,
  `matchesRequesterUserCondition.ts`, `matchesRequesterTeamCondition.ts`,
  `matchRoutingRuleLocalConditions.ts`, `matchRoutingRuleConditions.ts`,
  `getFailedRoutingConditions.ts`. Seven files, one predicate each, over the `RoutingRuleConditions`
  type (`domain/workflow/types.ts`).
- Actor: `domain/ai/getAiActor.ts`, `domain/automation/getAutomationActor.ts`,
  `domain/automation/getRequesterIdentity.ts`, `domain/notifications/getActorName.ts`,
  `domain/notifications/dropActor.ts`. All take an `Actor` record (`domain/review/types.ts:20`).
- Notification messages: eight `domain/notifications/messages/build*Message.ts` builders plus
  `getAssignmentReason.ts`, `notificationFooters.ts` (3 exports), `clampComment.ts` and
  `toSingleLine.ts`. Each builder has one caller.

**C. app-workflows clusters**

- `RuleReferences` (`editor/model/rules/RuleReferences.ts` is an interface). Its rules live in
  `editor/model/rules/createEmptyRuleReferences.ts` and in `editor/presentation/editor/{addFoundUsers,addFoundTeams,pruneRuleReferences,resolveRuleReferences,collectRuleReferenceIds,findUnresolvedReferenceIds}.ts`.
  There is one test file for all of them, `referencesPure.test.ts` (305 lines).
- `ZonedDay`: `settings/model/time/` has 14 functions in 14 files, with 15 test files (819 lines in
  total). `getZonedDateParts`, `getLocalDate`, `toLocalMidnight`, `getEndOfLocalDay`,
  `getTimeZoneOffset`, `isPastDate`, `getTodayLocalDate`, `formatZonedDate`, `formatZonedTime`,
  `formatUntilLabel`, `formatUntilTitle`, `resolveEndsOn`, `isExclusionActive` and
  `resolveViewerTimeZone` all work on one "day in a time zone" value.
- Per-step-type form mapping: `editor/presentation/stepForm/get{Common,People,Ai,Automation}FormData.ts`,
  `get*StepPatch.ts` and `build*StepForm.ts` (562 lines in total). Only `StepDrawerPresenter.ts`
  and `model/assignment/assignmentToConfig.ts` call them.

Overstated: "`ReviewTime`". `review/presentation/actionDialog/formatReviewTime.ts` is a single
formatter with one test. It stays, and is dropped from this plan.

## 2. Approach

Give each concept one class under its package's `domain/` (or `model/` in app-workflows, where the
editor keeps its domain). Move each helper's body into a static factory or method without changing
it. Update the callers, and merge the helpers' test files into one test file per class. Each phase
below is one cluster and one commit, so the build stays green between them.

Where two copies disagree, the plan picks one rule:

- **CmsNamespace**: use the API's regex (`[a-zA-Z0-9_-]+`). It is what the server enforces, and the
  app only ever receives namespaces from the server.
- **StepType label**: use the editor's rule (known name, else the server title, else the id). An
  unknown type showing "People" is wrong, because an unknown type is a plugin step, not a person.
- **StepType icon**: use the editor's rule (no icon for an unknown type). The request dialog then
  renders no icon for a plugin step, instead of a wrong "group" icon.

Alternatives considered:

- Put every review rule on `Review`: rejected. `Review.ts` is already 1,162 lines, and the viewer
  checks are about a viewer, not the aggregate.
- Leave the helpers and only delete the duplicates: rejected, because it breaks the rules this
  plan exists to apply.
- A shared `utils` package for `CmsNamespace`: rejected, because the API and app packages cannot
  share code. One class per side with identical rules and identical test cases is the pattern
  `error-codes-are-app-entity-error` already uses.

**DECISION NEEDED: behaviour changes in phase 1.** Making the copies agree changes what users see
in two places: the request dialog label and icon for a non-built-in step type, and the app
accepting only `[a-zA-Z0-9_-]` model ids. Recommendation: accept both. Model ids are already
restricted to that set by the CMS.

## 3. Steps

Commit after each phase, and run the "Before Commit" checklist from `CLAUDE.md`.

### Phase 1 — Disagreeing duplicates (≈ 22 files touched, ≈ 14 files deleted)

1. **`CmsNamespace` (API)**: create `api-headless-cms-workflows/src/domain/CmsNamespace.ts`:
   ```ts
   export class CmsNamespace {
     private static readonly PATTERN = /^cms\.([a-zA-Z0-9_-]+)$/;
     private constructor(public readonly modelId: string) {}
     static fromModelId(modelId: string): CmsNamespace;
     // null for any other namespace
     static parse(value: string): CmsNamespace | null;
     // null for a private model (R51, R52)
     static fromModel(model: Pick<CmsModel, "modelId" | "isPrivate">): CmsNamespace | null;
     static isCms(value: string): boolean;
     toString(): string; // "cms.<modelId>"
   }
   ```
   Replace `toCmsNamespace`, `getModelIdFromAppName`, `isCmsNamespace` and `getCmsNamespace` in
   the 41 importing files. `getCmsNamespace(model)` becomes `CmsNamespace.fromModel(model)?.toString() ?? null`,
   written with an `if`, not a multi-line ternary. Delete `src/utils/appName.ts`.
2. **`CmsNamespace` (app)**: create `app-headless-cms-workflows/src/domain/CmsNamespace.ts`. It has
   the same shape and the same regex, and `fromModel` takes a `Pick<CmsModel, "modelId">`. Replace
   `createAppName`, `parseAppName` and `isCmsAppName` in the 19 importing files. `parseAppName`
   threw on bad input; its callers now check for `null`. Delete `src/utils/appName.ts`.
3. **`BindableModel`**: create `api-headless-cms-workflows/src/domain/BindableModel.ts`:
   ```ts
   export type BindableModelProblem = "private" | "singleton" | "unpublishable";
   export class BindableModel {
     private constructor(private readonly model: Pick<CmsModel, "isPrivate" | "tags">) {}
     static from(model: Pick<CmsModel, "isPrivate" | "tags">): BindableModel;
     // the first failed condition, in the order the handlers check
     problem(): BindableModelProblem | null;
     isBindable(): boolean;
   }
   ```
   Then:
   - Delete `src/utils/isBindableModel.ts` and move `__tests__/utils/isBindableModel.test.ts` to
     `__tests__/domain/BindableModel.test.ts`.
   - Collapse the two `DisallowUnpublishableModelsOnBefore{Create,Update}` handlers. Keep both
     classes, because they implement two event abstractions. Move the loop body into one class
     that both handlers depend on: `features/Workflows/WorkflowModelsBindingCheck/` with
     abstraction `WorkflowModelsBindingCheck` and method `check(models: string[]): Promise<void>`
     (it throws `WorkflowValidationError`, as today). It maps `BindableModel.problem()` to the
     three existing messages.
   - Each handler shrinks to about 15 lines. Register the new class in
     `features/Workflows/feature.ts`.
4. **`StepType` (app-workflows)**: create `app-workflows/src/editor/domain/StepType.ts`. It
   replaces `StepTypeId.ts`, so delete that file and move its constants onto the class as statics:
   ```ts
   export class StepType {
     static readonly Review = "review";
     static readonly Automation = "automation";
     static readonly Ai = "ai";
     private constructor(
       private readonly type: string,
       private readonly title: string | null
     ) {}
     // title from the server's step type list, when listed
     static from(type: string, stepTypes: EditorStepType[] = []): StepType;
     get label(): string;
     get iconName(): "group" | "bolt" | "auto_awesome" | null;
     isBuiltIn(): boolean;
   }
   ```
   Then:
   - Write the static constants on one line each in the real file.
   - Keep one React mapping from `iconName` to the SVG component, in
     `editor/presentation/editor/components/StepTypeIcon.tsx`, a component
     `<StepTypeIcon type={...} />`. The request dialog uses it too.
   - Delete both `getStepTypeLabel.ts` files, both `getStepTypeIcon` files and `StepTypeId.ts`.
     Update the 8 label callers and 5 icon callers, plus every `StepTypeId.` use (`grep -rl StepTypeId`).
5. **`RevisionId`**: create `app-workflows/src/review/domain/RevisionId.ts` with
   `static parse(value: string): RevisionId | null`, `targetId` and `version: number | null`.
   Internally it calls `parseIdentifier` in a `try` and returns `null` on throw, because
   `parseIdentifier` throws `MALFORMED_VALUE`. Add `toDisplayNumber(): string | null`, which is what
   `getRevisionNumber` returned. Delete `getRevisionNumber.ts` and `getTargetIdFromRevisionId.ts`.
   - In the API packages, replace both `graphql/isValidRevisionId.ts` with
     `domain/RevisionId.ts` in each package, holding `static isValid(value): boolean` (same body).
   - The two API packages cannot share a file. Accept that one-method duplicate, or move it to
     api-workflows `domain/RevisionId.ts` and import it from both. **Recommended: move it to
     api-workflows**, because both packages already depend on it.

### Phase 2 — api-workflows review viewer and review facts (≈ 30 files touched, 10 deleted)

1. Create `api-workflows/src/domain/review/ReviewViewerPolicy.ts`:
   ```ts
   export class ReviewViewerPolicy {
     private constructor(private readonly viewer: ReviewViewer) {}
     static for(viewer: ReviewViewer | ReviewPermissionViewer): ReviewViewerPolicy;
     canCancel(review: ReviewData): boolean; // was canCancelByPermission
     canRestart(review: ReviewData): boolean; // was canRestartByPermission
     canReassign(): boolean; // was canReassignByPermission
     canViewStepRun(): boolean; // was canViewStepRunByPermission
     flagsFor(review: ReviewData): ReviewViewerFlags; // was getReviewViewerFlags
     static withTargetAccess(
       flags: ReviewViewerFlags,
       access: ReviewTargetAccess
     ): ReviewViewerFlags; // was applyTargetAccess
   }
   ```
   - The all-false flags object appears twice (`getReviewViewerFlags.ts:26`,
     `applyTargetAccess.ts:12`). It becomes `private static readonly NONE`; return a spread copy.
   - Delete the 6 files, then update the callers in api-workflows, api-headless-cms-workflows and
     api-website-builder-workflows (`grep -rl` each old name).
2. Add methods to `Review.ts` (the existing aggregate):
   - `hasStepOwnedBy(userId: string): boolean`, from `hasOwnedReviewStep`.
   - `toBlockingReview(): WorkflowBlockingReview`.
   - `staleStepRunReason(stepId, task): string | null`, from `getStaleStepRunReason`.

   Delete the 3 files. Callers already hold `ReviewData`, so they call `Review.fromData(data).x()`.

3. Move `getDeleteCancelReason` and its two constants onto `ReviewActiveOnTrashError` in
   `domain/review/errors.ts`, as `static cancelReasonFor(action)`. The constants become private
   statics. One test in `__tests__` asserts the strings, so keep the strings unchanged. Delete the
   file.
4. Tests: merge `__tests__/domain/{applyTargetAccess,getReviewViewerFlags,reviewPermissionPredicates}.test.ts`
   into `__tests__/domain/ReviewViewerPolicy.test.ts`, keeping every `it`. Fold
   `getStaleStepRunReason.test.ts` into `Review.stepRun.test.ts`.

### Phase 3 — api-workflows review list filter (≈ 12 files touched, 6 deleted)

Create `api-workflows/src/domain/review/ReviewListFilter.ts`:

```ts
export class ReviewListFilter {
  private constructor(
    readonly scope: ReviewListScope,
    readonly state: ReviewListState
  ) {}
  static create(scope: ReviewListScope, state: ReviewListState = "all"): ReviewListFilter;
  isEmpty(): boolean; // was isEmptyReviewListFilter
  defaultSort(): ReviewListSort; // was getDefaultReviewListSort
  matches(review: ReviewData, params: ReviewListMatchParams): boolean; // matchesReviewList + Scope + State
  static matchesReadFilter(review: ReviewData, filter: ReviewListReadFilter): boolean;
}
```

- Keep the `ReviewListScope` and `ReviewListState` type aliases. Move `ReviewListMatchParams` into
  `types.ts`.
- Delete the 6 helper files and merge their tests into `__tests__/domain/failedReviewList.test.ts`.
  Rename that file to `ReviewListFilter.test.ts`.
- The app mirror `app-workflows/src/review/domain/isEmptyReviewListFilter.ts` gets the same
  treatment: `review/domain/ReviewListFilter.ts` with `isEmpty()` only. It has 5 callers.

### Phase 4 — Routing conditions (≈ 6 files touched, 7 deleted)

Create `api-workflows/src/domain/routing/RoutingConditionsCheck.ts`. The name avoids clashing with
the `RoutingRuleConditions` record type.

```ts
export class RoutingConditionsCheck {
  private constructor(private readonly conditions: RoutingRuleConditions) {}
  static of(conditions: RoutingRuleConditions): RoutingConditionsCheck;
  matchesLocal(facts: RoutingRuleLocalFacts): boolean; // requester user, model, folder type
  matches(facts: RoutingRuleFacts): boolean;
  failed(facts: RoutingRuleFacts): RoutingCondition[]; // was getFailedRoutingConditions
  private matchesRequesterUser(facts): boolean;
  private matchesRequesterTeam(facts): boolean;
  private matchesFolderType(facts): boolean;
  private matchesFolder(facts): boolean;
}
```

- The private methods read `this.conditions`, so `no-stateless-private-methods` holds.
- Delete the 7 files and update the 2 callers (the routing use case and the rule inspector).
- Routing tests already go through those callers; add no new test file.

### Phase 5 — Actor (≈ 20 files touched, 5 deleted)

Create `api-workflows/src/domain/review/ReviewActor.ts`. Keep the `Actor` record type (used in 25
files).

```ts
export class ReviewActor {
  private constructor(private readonly actor: Actor) {}
  static from(actor: Actor): ReviewActor;
  static aiFor(requester: Actor): Actor; // was getAiActor
  static automationFor(requester: Actor): Actor; // was getAutomationActor
  toRequesterIdentity(): AuthenticatedIdentity; // was getRequesterIdentity
  nameIn(stepTitle: string): string; // was getActorName
  withoutSelf<T extends { id: string }>(recipients: T[]): T[]; // was dropActor
}
```

- `ai-powerups` imports `getAiActor` in 2 files; update them.
- Merge `__tests__/domain/{getAiActor,getAutomationActor,getRequesterIdentity}.test.ts` into
  `__tests__/domain/ReviewActor.test.ts`.

### Phase 6 — Notification messages (≈ 14 files touched, 13 deleted)

Create `api-workflows/src/domain/notifications/NotificationMessages.ts`. Keep `NotificationMessage`
in `types.ts` as the record. The class holds one static factory per message:

- `approved(params)`, `assigned(params)`, `cancelled(params)`, `failed(params)`,
  `poolReached(params)`, `reassigned(params)`, `rejected(params)`, `takenOver(params)`.
- Their private helpers become private statics: `assignmentReason`, `clampComment`, and the three
  footers as private static readonly fields.
- `toSingleLine` has 2 callers outside the builders, both in the mail transport. Make it
  `static toSingleLine(value)` on the same class.
- The `*Params` interfaces move to `domain/notifications/types.ts`.

The file will be about 330 lines. It is one concept (the copy of every message), and one file is
easier to review for wording. Delete the 13 files and merge the builder tests into one
`NotificationMessages.test.ts` beside the existing notification tests.

### Phase 7 — app-workflows `RuleReferences` (≈ 18 files touched, 7 deleted)

Turn `editor/model/rules/RuleReferences.ts` into a class with the same four readonly map fields, so
readers do not change:

- `static empty()`.
- `withFoundUsers(users)` and `withFoundTeams(teams)` (each returns a new instance).
- `pruned(ids: RuleReferenceIds)` and `unresolvedIds(ids)`.
- `static resolve(params)`, the async orchestration that is now `resolveRuleReferences`. It stays a
  static because it builds instances.
- `RuleReferenceIds.collect(draft)` goes onto the existing `presentation/editor/RuleReferenceIds.ts`
  type; turn it into a class too.

Then:

- Delete `createEmptyRuleReferences.ts`, `addFoundUsers.ts`, `addFoundTeams.ts`,
  `pruneRuleReferences.ts`, `resolveRuleReferences.ts`, `collectRuleReferenceIds.ts` and
  `findUnresolvedReferenceIds.ts`.
- 14 files build the object with a literal (`userTeamIds:`). Change them to `RuleReferences.empty()`
  or a new `static create({ ... })`.
- `StepFormReferencesOptions extends StepFormListState, RuleReferences`
  (`stepForm/StepFormOptions.ts`) becomes a composition: `references: RuleReferences`. O3 deletes
  that type anyway (see O3 phase 3).
- Rename `referencesPure.test.ts` to `RuleReferences.test.ts`.
- **Run this before O3 phase 2**, so O3 moves calls to a class, not to seven functions.

### Phase 8 — app-workflows `WorkflowsPermission` and `WorkflowsAccess` (≈ 10 files touched, 7 deleted)

1. `domain/permissions/WorkflowsPermission.ts` replaces `ForcePublishPermission.ts` and
   `review/domain/getWorkflowsPermissionSet.ts`:
   ```ts
   export class WorkflowsPermission {
     static readonly NAME = "workflows";
     static readonly FULL_ACCESS_NAME = "workflows.*";
     static fromIdentity(identity: Identity): WorkflowsPermission;
     readonly fullAccess: boolean;
     readonly editor: boolean;
     readonly reassign: boolean;
     allowsForcePublish(namespace: string): boolean; // was ForcePublishPermission.allows
   }
   ```
   It reads `getPermissions` once.
2. `domain/permissions/WorkflowsAccess.ts` changes from an interface to a class with the same
   fields (`level`, `editor`, `reassign`, `forcePublish`, `locked`):
   - `static fromPermissions(value: Permission[])`, was `readWorkflowsAccess`.
   - `writeTo(value: Permission[]): Permission[]`, was `writeWorkflowsAccess`.
   - `withLevel(level)`, was `changeWorkflowsAccessLevel`.
   - `get note(): string | null`, was `getWorkflowsAccessNote`.

   It uses `WorkflowsPermission.NAME` and `FULL_ACCESS_NAME`.

3. Delete the 6 helper files. Merge the 5 test files (871 lines) into `WorkflowsAccess.test.ts`
   and `WorkflowsPermission.test.ts`, keeping every case.
4. Update the callers: `WorkflowsRolePermissions.tsx`, `useWorkflowsPermission.ts`,
   `ReviewDetailsPresenter.ts`, `WorkflowEditorPresenter.ts` and `TargetReviewPresenter.ts`.

### Phase 9 — app-workflows `ZonedDay` (≈ 6 callers touched, 14 helpers + 15 tests deleted)

Create `settings/model/time/ZonedDay.ts`. Its private state is the instant plus the time zone.

- Factories: `static today(timeZone, now)`, `static fromLocalDate(date, timeZone)` and
  `static fromInstant(instant, timeZone)`.
- Queries: `parts()`, `localDate()`, `midnight()`, `endOfDay()`, `offsetMinutes()` and
  `isPast(now)`.
- Formatting: `formatDate()`, `formatTime()`, `untilLabel(now)` and `untilTitle()`.
- `static resolveViewerTimeZone(preferred)` and `static resolveEndsOn(params)` stay statics,
  because they create instances.
- `isExclusionActive(exclusion, now)` is about an exclusion, not a day. Move it onto the exclusion
  record's model class if one exists. Otherwise keep it as a static on `ZonedDay`, named
  `isWithin(start, end, now)`.

Keep `timeTexts.ts` (constants), `ZonedDateParts.ts` and `ResolveEndsOnParams.ts` (types). Merge the
15 test files (about 520 lines) into one `ZonedDay.test.ts`. Callers:
`settings/model/list/filterExclusions.ts`, `exclusionsPage/buildExclusionRowVm.ts`,
`ExclusionsPage.tsx` and `ExclusionDialogPresenter.ts`.

### Phase 10 — Step form mapping per step type (≈ 4 files touched, 11 deleted)

Create one class per step type in `editor/presentation/stepForm/`: `PeopleStepForm.ts`,
`AiStepForm.ts`, `AutomationStepForm.ts`, plus `CommonStepForm.ts` for the shared fields. Each has:

- `static build(...)`, was `build*StepForm`.
- `static toFormData(step)`, was `get*FormData`.
- `static toPatch(data)`, was `get*StepPatch`.

The People, AI and automation classes call `CommonStepForm` for the shared part. This is a pure
move; rename the existing `build*StepForm.test.ts` files to `*StepForm.test.ts`. Callers:
`StepDrawerPresenter.ts` and `model/assignment/assignmentToConfig.ts`.

Not planned (left as is, revisit when touched): the remaining ~200 one-off app helpers
(`buildXVm`, `getXMessage`, `toXOption`). Many will disappear inside O3's presenter split.

## 4. Tests

- No new behaviour, except the two phase 1 fixes. Each phase moves the helpers' test cases into
  one test file per class and deletes the old test files. The number of `it` blocks stays the same
  or goes down where the merged files had duplicate cases.
- Phase 1 adds 3 cases:
  - `CmsNamespace.parse("cms.a b")` is `null`, in both the API and the app test.
  - `StepType.from("custom", [{ type: "custom", title: "Translate" }]).label` is `"Translate"`.
  - `StepType.from("custom").iconName` is `null`.

  Update the request dialog test that asserted `"People"` for an unknown type, if one exists.

- The `BindableModel` handler tests stay where they are; they still go through the handlers.

## 5. Risks and out of scope

- **Large diffs that conflict with O3, O6 and O8.** Order the work as O2 phase 1 → O2 phase 7 →
  O3 → O6 → O2 phases 2–6, 8–10 → O8. Phases 2–6 touch only the API, so they can run alongside O3.
- `ai-powerups` and the two app glue packages import api-workflows domain paths
  (`@webiny/api-workflows/domain/review/toBlockingReview.js`). Deleted paths break them at build
  time, not silently. Grep for each deleted path before committing.
- The `CmsNamespace` regex change on the app side could reject a model id that the API accepts
  today. It can't, because the API uses the same regex. Still, check the 19 callers for one that
  relied on `parseAppName` throwing.
- Out of scope: renaming `Actor` to `ActorData` (25 files, no rule needs it); the `*.model.ts`
  builders and repository token files (allowed); the O6 hook consolidation, which removes some
  `toBlockingReview` and `getCmsNamespace` callers anyway.

## 6. Verification

Per phase, one package at a time:

```bash
yarn build -p @webiny/api-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-website-builder-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/ai-powerups --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-headless-cms-workflows --safe-replace 2>&1 | tail -30

yarn test packages/api-workflows/__tests__/domain 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/routing 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/notifications 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows/__tests__/workflow 2>&1 | tail -50
yarn test packages/app-workflows/src/editor 2>&1 | tail -50
yarn test packages/app-workflows/src/settings 2>&1 | tail -50
yarn test packages/app-workflows/src/domain/permissions 2>&1 | tail -50
```

Check that the storage-backed runs do not report `N skipped`.

These greps must print nothing:

```bash
cd packages
grep -rlE "getCmsNamespace|toCmsNamespace|getModelIdFromAppName|isCmsNamespace|parseAppName|createAppName|isCmsAppName" api-headless-cms-workflows/src app-headless-cms-workflows/src
grep -rlE "getStepTypeLabel|getStepTypeIcon|StepTypeId\b" app-workflows/src
grep -rlE "canCancelByPermission|canRestartByPermission|canReassignByPermission|canViewStepRunByPermission|getReviewViewerFlags|applyTargetAccess|hasOwnedReviewStep|toBlockingReview" api-*workflows ai-powerups/src
grep -rlE "matchesFolderCondition|matchRoutingRule(Local)?Conditions|getFailedRoutingConditions|matchesRequester" api-workflows/src
grep -rlE "getAiActor|getAutomationActor|getRequesterIdentity|getActorName|dropActor|build[A-Z][a-zA-Z]+Message\b" api-workflows/src ai-powerups/src
grep -rlE "addFoundUsers|addFoundTeams|pruneRuleReferences|resolveRuleReferences|collectRuleReferenceIds|findUnresolvedReferenceIds|createEmptyRuleReferences" app-workflows/src
grep -rlE "getWorkflowsPermissionSet|readWorkflowsAccess|writeWorkflowsAccess|changeWorkflowsAccessLevel|getWorkflowsAccessNote|ForcePublishPermission" app-workflows/src
ls app-workflows/src/settings/model/time | grep -vE "ZonedDay|timeTexts|ZonedDateParts|ResolveEndsOnParams"
```

## Review corrections (apply these; they override the text above)

1. Phase 1 importer counts: use "every file `grep -rl utils/appName` lists (S1 added two)" instead of fixed numbers (actual: 43 API, 10 app).
2. Phase 1 step 5 (RevisionId): do NOT use `parseIdentifier` (it returns NaN for `a#x` and throws for `a#0`, `packages/utils/src/parseIdentifier.ts:23-24`). Move both bodies unchanged: `RevisionId.from(value)` never returns null; `targetId` is the part before `#` or the whole value (`TargetReviewPresenter.ts:171` relies on it); `displayNumber()` is `getRevisionNumber`'s body. API: create `api-workflows/src/domain/RevisionId.ts` with `static isValid`, delete both `graphql/isValidRevisionId.ts`, update `CmsWorkflowsSchemaFactory.ts` and `WebsiteBuilderWorkflowsSchemaFactory.ts`.
3. Phase 1 StepType DECISION NEEDED text: under the editor's rule the request dialog shows the raw id (e.g. `translate`) for a plugin step type, not "Translate". Callers outside tests: 5 label, 5 icon.
4. Phase 1 `WorkflowModelsBindingCheck`: keep the `// oxlint-disable-next-line no-await-in-loop` line (`DisallowUnpublishableModelsOnBeforeCreate.ts:35`) and the NotFound/NotAuthorized mapping (`:38-50`).
5. Phase 2: `ReviewViewerPolicy` is `static for(viewer: ReviewPermissionViewer)` plus `flagsFor(review: ReviewData, teamIds: string[])`.
6. Phase 2 step 3: `REVIEW_CANCEL_REASON_*` become `public static readonly CANCEL_REASON_TRASHED/DELETED`; update `domain/notifications/messages/buildCancelledMessage.ts`, `__tests__/notifications/{ReviewCancelledNotifications,messages,ReviewNotifications}.test.ts`, `__tests__/domain/wrapperBuildingBlocks.test.ts`.
7. Phase 4: merge `__tests__/routing/getFailedRoutingConditions.test.ts` and `matchRoutingRuleConditions.test.ts` into `__tests__/routing/RoutingConditionsCheck.test.ts`; the only `src` caller is `RoutingEvaluatorService.ts`.
8. Test importers to update in phases 2, 3, 5, 6: `__helpers/stepRunReviews.ts`, `__helpers/aiToolContext.ts`, `review/matchesReviewList.test.ts`, `review/ListReviews.test.ts`, `notifications/{dropActor,getActorName,clampComment,toSingleLine}.test.ts`, `notifications/ReviewStep{Reassigned,TakenOver}Notifications.test.ts`, `stepRun/StepRunReachService.test.ts`, `stepTypes/AutomationReach.test.ts`, `aiTools/WorkflowAiToolRegistryService.test.ts`. Add `api-workflows/__tests__` to every §6 grep. If `clampComment` becomes private static, delete its test.
9. Phase 10: the common file is `buildCommonFields.ts`; callers include 9 `stepForm/renderers/*.test.tsx`, `StepDrawerPresenter.assignment.test.ts`, `commonStepData.test.ts`.
10. Order: O7 runs between "O2 phases 2–6, 8–10" and O8.
