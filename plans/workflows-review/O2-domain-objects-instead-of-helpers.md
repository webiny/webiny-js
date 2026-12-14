# O2 — Domain objects instead of free-standing helpers

Rules: `no-free-standing-helpers`, `domain-is-objects-not-helpers`, `value-objects-for-derived-values`,
`one-public-function-per-file`, `no-backwards-compat`. The owner wants every exported `to*` function gone.

Refreshed on 2026-12-14, after C1 (one package per app) and C3 (`src/shared/`, commits `0a90a294f5`, `eb18718b8b`)
and `a9bcefcbdc` (admin `ReviewableModel`).

## 1. Problem

The workflows packages keep domain rules in one-function files. Count on this branch: exported lowercase functions in
`src/` (`^export (async )?function [a-z]` / `^export const [a-z]\w* = (` …). Excluded: hooks (`use*`), React
components, `*.model.ts`, tests, `testing/`. Also excluded are the `create*` functions that only register something.
The `create*` helpers that register nothing are counted.

| Package side          | Exported helpers | of which `to*` |
| --------------------- | ---------------- | -------------- |
| `workflows/src/admin` | 271              | 19             |
| `workflows/src/api`   | 82               | 11             |
| `workflows-cms` admin | 9                | 2              |
| `workflows-cms` api   | 15               | 6              |
| `workflows-wb` admin  | 5                | 1              |
| `workflows-wb` api    | 10               | 3              |
| **Total**             | **392**          | **40**         |

C3 already closed four clusters: `CmsNamespace`, the `ReviewListFilter` pair, `AutomationScope` and `ExclusionPeriod`.
It also moved the step type ids, the permission names, `ForcePublishScope` and `SystemWorkflow` into `src/shared/`.
Section 4 lists the 392 helpers that remain, grouped by concept.

### Phase status

| Phase                     | Status                                        | Evidence (current code)                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1 `CmsNamespace`          | **done by C3**                                | `workflows-cms/src/shared/CmsNamespace.ts:5` (`fromModelId` :8, `forModel` :16, `parse` :21, `toString` :26). Grep for `appName`, `getCmsNamespace`, `toCmsNamespace`, `isCmsNamespace`, `parseAppName`, `createAppName`, `isCmsAppName`: 0 hits.                                                                                                                                                                                                                                    |
| 1 `BindableModel`         | **partly done** (admin done by `a9bcefcbdc`)  | The admin side is `workflows-cms/src/admin/utils/ReviewableModel.ts:10`. API still open: `workflows-cms/src/api/utils/isBindableModel.ts:12`. The handlers `DisallowUnpublishableModelsOnBefore{Create,Update}.ts` are still 80-line copies: `diff` shows only the event type and class names differ, and the checks are inlined at :52-71.                                                                                                                                          |
| 1 `StepType`              | **partly done** (ids shared; label/icon open) | `workflows/src/shared/workflow/stepTypes.ts:5-7`; `StepTypeId` is gone (0 hits). There are still two labels and two icons: `admin/review/presentation/requestReview/getStepTypeLabel.ts:2` (unknown → "People") vs `admin/editor/model/getStepTypeLabel.ts:13` (server title, else id); `requestReview/getStepTypeIcon.ts:12` (unknown → `"group"`) vs `editor/presentation/editor/components/getStepTypeIcon.tsx:10` (unknown → `null`). The owner decision is pending (section 3). |
| 1 `RevisionId`            | **still open**                                | `admin/review/presentation/reviewDetails/getRevisionNumber.ts:5`, `admin/review/presentation/targetReview/getTargetIdFromRevisionId.ts:2`, and two identical copies of `src/api/graphql/isValidRevisionId.ts:6` (CMS and WB).                                                                                                                                                                                                                                                        |
| 2 Review viewer and facts | **still open**                                | All 10 helper files are still in `workflows/src/api/domain/review/`.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 3 Review list filter      | **partly done**                               | Done: `isEmpty()` and `defaultSort()` on `workflows/src/shared/review/ReviewListFilter.ts:21,44`, used at `ListReviewsUseCase.ts:33,52`. Open: `matchesReviewList.ts:23`, `matchesReviewListScope.ts:21`, `matchesReviewListState.ts:8`, `matchesReviewReadFilter.ts:7`. Seven comments still name the deleted helpers (section 3, phase 3).                                                                                                                                         |
| 4 Routing conditions      | **still open**                                | 7 files in `workflows/src/api/domain/routing/`. The only `src` caller is `RoutingEvaluatorService.ts`.                                                                                                                                                                                                                                                                                                                                                                               |
| 5 Actor                   | **still open**                                | `api/domain/ai/getAiActor.ts:8`, `api/domain/automation/getAutomationActor.ts:9`, `getRequesterIdentity.ts:10`, `api/domain/notifications/getActorName.ts:8`, `dropActor.ts:13`.                                                                                                                                                                                                                                                                                                     |
| 6 Notification messages   | **still open**                                | 8 `build*Message.ts`, `getAssignmentReason.ts`, `notificationFooters.ts` (3 constants), `clampComment.ts:8`, `toSingleLine.ts:6`.                                                                                                                                                                                                                                                                                                                                                    |
| 7 `RuleReferences`        | **still open**                                | `admin/editor/model/rules/RuleReferences.ts:8` is still an interface. The 7 helper files are unchanged, and `referencesPure.test.ts` is 306 lines.                                                                                                                                                                                                                                                                                                                                   |
| 8 Permissions             | **partly done**                               | Done: the names (`shared/permissions/constants.ts:2,5`), `WorkflowsPermissionFlags`, and `ForcePublishScope` (`shared/permissions/ForcePublishScope.ts:4`), which `ForcePublishPermission.allows` delegates to (`admin/domain/permissions/ForcePublishPermission.ts:38`). Open: `getWorkflowsPermissionSet.ts:13` and `ForcePublishPermission.fromIdentity` (:20) still read the identity twice, and the four `*WorkflowsAccess*` helpers remain.                                    |
| 9 `ZonedDay`              | **partly done**                               | `isExclusionActive` became the shared `ExclusionPeriod` (`shared/settings/ExclusionPeriod.ts:14`). 13 helpers and 13 test files (501 lines) remain in `admin/settings/model/time/`.                                                                                                                                                                                                                                                                                                  |
| 10 Step form mapping      | **still open**                                | 12 files in `admin/editor/presentation/stepForm/` (562 lines).                                                                                                                                                                                                                                                                                                                                                                                                                       |

C3 missed one copy. `workflows/src/api/domain/settings/filterActiveExclusions.ts:9` still writes `ExclusionPeriod`'s rule
inline (`!endsOn || Date.parse(endsOn) > now`). Two routing helpers use it, while `GetWorkflowSettingsUseCase.ts:19` and
`RoutingEvaluatorService.ts:633` already use `ExclusionPeriod`. Phase 11 removes it.

## 2. Approach

Each concept gets one class. Move each helper's body into a static factory or a method without changing it. Update
the callers. Merge the helpers' test files into one test file per class. Each phase is one commit, and the build stays
green between phases.

Where the class lives:

- **`src/shared/`**: a rule that both the API and the Admin apply, with no runtime imports (C3 rules). New ones:
  - `RevisionId` (`workflows/src/shared/review/RevisionId.ts`): the admin parses with it and both adapter APIs
    validate with it.
  - `CmsFolderType` (`workflows-cms/src/shared/CmsFolderType.ts`): `api/utils/folderType.ts:4,9` builds and parses
    it, and `admin/features/editorMounting/CmsWorkflowEditorAppAdapter.tsx:46` builds `cms:${modelId}` by hand.
- **`src/api/domain/`**: rules over `ReviewData`, routing, notifications and step configs. These are API-only and
  depend on API types.
- **`src/admin/domain/`** or the screen's `model/`: UI rules such as labels, icons, permissions read from `Identity`,
  and the role form.
  - `StepType` goes to `src/admin/domain/workflow/StepType.ts` because both `review/` and `editor/` use it.
- **Not shared, on purpose:**
  - `BindableModel`: the tag helpers come from the runtime packages `@webiny/api-headless-cms` and
    `@webiny/app-headless-cms-common`. The admin keeps `ReviewableModel`.
  - `WorkflowsPermission`: the API reads the identity async, the Admin reads `Identity` sync (C3).
  - `joinTeamNames`: the API version (`api/domain/notifications/joinTeamNames.ts`) and the admin version
    (`admin/review/presentation/requestReview/joinTeamNames.ts`) format differently ("A, B and 2 more" vs "A, B and C").
  - `toChunks` / `chunkIds`: identical bodies, but a technical step, not a domain concept.

The plan picks one rule where two copies disagree:

- `CmsNamespace`: settled by C3; the API's strict parse is used.
- `StepType` label and icon: owner decision (section 3).

Alternatives considered:

- Put every review rule on `Review`: rejected. `Review.ts` is already 1,149 lines, and the viewer checks are about a
  viewer, not the aggregate.
- Leave the helpers and delete only the duplicates: rejected. It keeps every `to*` the owner wants gone.

## 3. Pending owner decision (phase 1 `StepType`)

The same step shows different labels and icons in two places.

**Request dialog and review details.** These use the request dialog's rule:

- Label: `admin/review/presentation/requestReview/getStepTypeLabel.ts:2` returns "People" for any type that is not
  `ai` or `automation`.
  - Callers: `RequestReviewPresenter.ts:26,86` and `reviewDetails/buildReviewDetailsViewModel.ts:192`.
- Icon: `requestReview/getStepTypeIcon.ts:12` falls back to `"group"`.
  - Callers: `RequestReviewPresenter.ts:104`, rendered through `ICONS` in
    `requestReview/components/RequestReviewDialog.tsx:31`.
- These screens have no step type list. `RequestReviewPresenter` never loads one.

**Editor.**

- Label: `admin/editor/model/getStepTypeLabel.ts:13` maps the known names, else the server title from the step type
  list, else the id.
  - Callers: `getStepTypeOptions.ts:91`, `StepDrawerPresenter.ts:163`, `WorkflowEditorPresenter.ts:1149`.
- Icon: `editor/presentation/editor/components/getStepTypeIcon.tsx:10` returns `null` for an unknown type.
  - Callers: `StepCard.tsx:84`, `StepTypePicker.tsx:58`.

Options:

- **(a) The editor's rule everywhere.** A plugin step type (for example `translate`) shows its raw id and no icon in
  the request dialog and review details, because those screens have no title list.
- **(b) Keep both rules,** as two methods on one class. The code stays honest about the difference, but users still
  see two names for one step.
- **(c) Show the server title everywhere.** The review's workflow DTO would carry `typeTitle`. This needs an API and
  DTO change.

**Recommendation: (a).** Calling a plugin step "People" is wrong, and the built-in types (`review`, `automation`, `ai`)
keep their names. Plugin step types are rare. If a readable name is wanted later, do (c) in its own change; it needs no
extra request. Trade-off: the dialog shows a raw id for plugin types until then.

## 4. Steps

Commit after each phase, after the "Before Commit" checklist in `CLAUDE.md`. No re-export stubs: every importer is
updated in the same commit, including `ai-powerups` and the adapter `__tests__/api/__helpers`.

### Phase 1 — Remaining disagreeing duplicates

Do 1a now. 1b waits for the section 3 decision.

**1a. `BindableModel` (API, `workflows-cms`)**

1. Create `workflows-cms/src/api/domain/BindableModel.ts`:
   ```ts
   export type BindableModelProblem = "private" | "singleton" | "unpublishable";
   export class BindableModel {
     private constructor(private readonly model: Pick<CmsModel, "isPrivate" | "tags">) {}
     static from(model: Pick<CmsModel, "isPrivate" | "tags">): BindableModel;
     // The first failed condition, in the order the handlers check.
     problem(): BindableModelProblem | null;
     isBindable(): boolean;
   }
   ```
2. Delete `src/api/utils/isBindableModel.ts`. Update its 4 callers:
   - `ListCmsEntryReviewsUseCase.ts`
   - `ListCmsEntryWorkflowModelsUseCase.ts`
   - `CmsEntryReviewListReadFilterProvider.ts`
   - `CmsEntryFolderExistsService.ts`
3. Fix the comment in `admin/utils/ReviewableModel.ts:7` so it names `BindableModel`.
4. Move `__tests__/api/utils/isBindableModel.test.ts` to `__tests__/api/domain/BindableModel.test.ts`.
5. Collapse the two handlers. Keep both classes, because they implement two event abstractions.
   - Move the loop into `features/Workflows/WorkflowModelsBindingCheck/`, with abstraction `WorkflowModelsBindingCheck`
     and method `check(models: string[]): Promise<void>`. It throws `WorkflowValidationError` as today and maps
     `BindableModel.problem()` to the three existing messages.
   - Keep the `// oxlint-disable-next-line no-await-in-loop` line (`DisallowUnpublishableModelsOnBeforeCreate.ts:36`).
   - Keep the `Cms/Model/NotFound` / `NotAuthorized` mapping (:38-50).
   - Each handler shrinks to about 15 lines. Register the new class in `features/Workflows/feature.ts`.

**1a. `RevisionId` (shared, `workflows`)**

1. Create `workflows/src/shared/review/RevisionId.ts`. Do **not** use `parseIdentifier`: it returns NaN for `a#x`
   and throws for `a#0`. Move the bodies unchanged:
   - `static from(value: string): RevisionId`. It never returns `null`.
   - `targetId`: the part before `#`, or the whole value. `TargetReviewPresenter.ts:183` relies on this.
   - `displayNumber(): string | null`: `getRevisionNumber`'s body.
   - `static isValid(value: string): boolean`: `isValidRevisionId`'s body.
2. Delete `getRevisionNumber.ts`, `getTargetIdFromRevisionId.ts` and both `graphql/isValidRevisionId.ts`.
3. Update the callers:
   - `buildReviewDetailsViewModel.ts:23,245`
   - `TargetReviewPresenter.ts:22,183`
   - `CmsWorkflowsSchemaFactory.ts:11` and `WebsiteBuilderWorkflowsSchemaFactory.ts:10`. These import
     `@webiny/workflows/shared/review/RevisionId.js` and have 10 uses between them.
4. Tests:
   - New `workflows/__tests__/shared/RevisionId.test.ts`.
   - Update `buildReviewDetailsViewModel.test.ts:7` and `targetReview/stepLabels.test.ts:12`.

**1b. `StepType` (admin, after the decision)**

1. Create `workflows/src/admin/domain/workflow/StepType.ts`. It uses the shared ids from
   `~/shared/workflow/stepTypes.js` and declares no constants of its own.
   ```ts
   export type StepTypeIconName = "group" | "bolt" | "auto_awesome";
   export class StepType {
     private constructor(
       private readonly type: string,
       private readonly listed: EditorStepType | null
     ) {}
     // `stepTypes`: the server's list, when the screen has it.
     static from(type: string, stepTypes: EditorStepType[] = []): StepType;
     get label(): string; // the decided rule
     get iconName(): StepTypeIconName | null; // the decided rule
     get kind(): StepKind; // was getStepKind (stepDrawer)
     isReadOnly(): boolean; // was isStepReadOnly, with isReviewAvailable / isAiEditable as private rules
   }
   ```
2. `WorkflowEditorPresenter` and `getStepTypeOptions` call `isReviewAvailable` and `isAiEditable` directly.
   - They become `StepType.from(REVIEW_STEP_TYPE, types).isAvailable()` and
     `StepType.from(AI_STEP_TYPE, types).isEditable()`.
   - Keep the different rules for a missing row: a missing `review` row is available, a missing `ai` row is not
     editable.
3. Keep one React mapping from `iconName` to the SVG, in `editor/presentation/editor/components/StepTypeIcon.tsx`
   (`<StepTypeIcon type={...} />`). `RequestReviewDialog.tsx` uses it, and its `ICONS` map goes away.
   - Under (a), `typeIcon` in `requestReview/abstractions.ts:23` becomes `StepTypeIconName | null`.
4. Delete 8 files:
   - both `getStepTypeLabel.ts`
   - both `getStepTypeIcon` files
   - `isStepReadOnly.ts`, `isReviewAvailable.ts`, `isAiEditable.ts`
   - `stepDrawer/getStepKind.ts`
5. Update the callers listed in section 3. Also update the `isStepReadOnly` callers: `StepDrawerPresenter.ts`,
   `WorkflowEditorPresenter.ts`, `stepDrawer/abstractions.ts`, `testing/fakeStepDrawerSource.ts`.
6. Tests:
   - Move the `getStepTypeLabel` cases from `editor/model/isStepReadOnly.test.ts:52-74` into `StepType.test.ts`.
   - Under (a), update the "People" assertions for unknown types, if any, in `RequestReviewPresenter.test.ts`,
     `RequestReviewDialog.test.tsx` and `buildReviewDetailsViewModel.test.ts`.

### Phase 2 — Review viewer policy and review facts (API)

About 42 src files touched (mostly CMS/WB wrappers) and 14 test files; 10 helpers deleted.

1. Create `workflows/src/api/domain/review/ReviewViewerPolicy.ts`:
   ```ts
   export class ReviewViewerPolicy {
     private static readonly NONE: ReviewViewerFlags; // the all-false flags object
     private constructor(private readonly viewer: ReviewPermissionViewer) {}
     static for(viewer: ReviewPermissionViewer): ReviewViewerPolicy;
     canCancel(review: ReviewData): boolean; // canCancelByPermission
     canRestart(review: ReviewData): boolean; // canRestartByPermission
     canReassign(): boolean; // canReassignByPermission
     canViewStepRun(): boolean; // canViewStepRunByPermission
     flagsFor(review: ReviewData, teamIds: string[]): ReviewViewerFlags; // getReviewViewerFlags
     static withTargetAccess(
       flags: ReviewViewerFlags,
       access: ReviewTargetAccess
     ): ReviewViewerFlags; // applyTargetAccess
   }
   ```
   The all-false object is written twice today (`getReviewViewerFlags.ts:26-34`, `applyTargetAccess.ts:12-20`);
   return a spread copy of `NONE`.
2. Add methods to `Review.ts`:
   - `hasStepOwnedBy(userId)`, from `hasOwnedReviewStep`.
   - `toBlockingReview()`.
   - `staleStepRunReason(stepId, task)`, from `getStaleStepRunReason`.
   - Move `StepRunTaskIdentity` (`getStaleStepRunReason.ts:3`) to `review/types.ts`.
     `ai-powerups/__tests__/__helpers/aiRunReviews.ts:3` imports it.
3. Move `getDeleteCancelReason` onto `ReviewActiveOnTrashError` (`review/errors.ts:317`) as
   `static cancelReasonFor(action)`.
   - `REVIEW_CANCEL_REASON_CONTENT_TRASHED` / `_DELETED` (`getDeleteCancelReason.ts:3-4`) become
     `public static readonly CANCEL_REASON_TRASHED` / `CANCEL_REASON_DELETED`. Keep the strings.
   - Update `notifications/messages/buildCancelledMessage.ts:2-3,27,38`.
4. Delete the 10 files and update their importers:
   - Engine, CMS and WB wrappers and hooks.
   - `ai-powerups/__tests__/__helpers/StoredReviewStaleCheck.ts:2`.
   - Test importers: `__tests__/api/__helpers/{stepRunReviews,aiToolContext}.ts`,
     `__tests__/api/domain/wrapperBuildingBlocks.test.ts`, `__tests__/api/identity/CurrentReviewViewer.test.ts`,
     `__tests__/api/review/canViewStepRunByPermission.test.ts`, `__tests__/api/stepRun/StepRunReachService.test.ts`,
     `__tests__/api/notifications/{ReviewCancelledNotifications,ReviewNotifications}.test.ts`.
5. Tests:
   - Merge `__tests__/api/domain/{applyTargetAccess,getReviewViewerFlags,reviewPermissionPredicates}.test.ts` and
     `__tests__/api/review/canViewStepRunByPermission.test.ts` into `__tests__/api/domain/ReviewViewerPolicy.test.ts`.
   - Fold `getStaleStepRunReason.test.ts` into `Review.stepRun.test.ts`.
6. O1 overlap: O1 moves the Cancel, Reassign and Restart wrappers to core. Whichever of O1 and this phase lands
   second updates the moved bodies (O1 says the same).

### Phase 3 — Review list query (API); the rest of the old phase 3

About 6 src files touched and 4 test files; 6 deleted.

`ReviewListFilter` (shared) keeps `isEmpty()` and `defaultSort()`. Matching needs `ReviewData`, so it gets an API-only
class, `workflows/src/api/domain/review/ReviewListQuery.ts`:

```ts
export class ReviewListQuery {
  private constructor(
    private readonly match: ReviewListMatchParams,
    private readonly readFilter: ReviewListReadFilter
  ) {}
  static from(match: ReviewListMatchParams, readFilter: ReviewListReadFilter): ReviewListQuery;
  matches(review: ReviewData): boolean; // matchesReviewList && matchesReviewReadFilter
  where(): ReviewListWhere; // was createReviewListWhere (features/review/ListReviews/)
  private matchesScope(review: ReviewData): boolean; // matchesReviewListScope
  private matchesState(review: ReviewData): boolean; // matchesReviewListState
}
```

1. Move `ReviewListMatchParams` (`matchesReviewList.ts:6`) to `review/types.ts`. Drop `ReviewListScopeMatchParams`.
2. `ListReviewsUseCase.ts:147-148` calls `query.matches(review)`.
3. Delete `matchesReviewList.ts`, `matchesReviewListScope.ts`, `matchesReviewListState.ts`,
   `matchesReviewReadFilter.ts` and `createReviewListWhere.ts`.
4. Fold in two more concepts from the same use case:
   - `ReviewListCursor` class with `static decode(value)` and `encode()`, replacing
     `features/review/ListReviews/reviewListCursor.ts:38,47`.
   - `ReviewTitleSortKey.from(title)`, replacing `features/review/shared/createReviewTitleSortKey.ts:15`. Its callers
     are `ListReviewsUseCase.ts` and `ReviewEntryMapper.ts`.
5. Tests:
   - Merge `__tests__/api/review/matchesReviewList.test.ts` into `__tests__/api/domain/failedReviewList.test.ts` and
     rename the file `ReviewListQuery.test.ts`.
   - Update `review/{ListReviews,overriddenState}.test.ts`.
6. Comments that name deleted helpers now name `ReviewListFilter.isEmpty()` / `defaultSort()`:
   - `api/features/review/ListReviews/abstractions.ts:29,63`
   - `ListReviewsAcrossApps/abstractions.ts:21`
   - `createReviewListWhere.ts:78`, which moves with its body
   - `admin/review/presentation/reviewList/abstractions.ts:39`
   - `getDisabledReviewListStateReason.ts:11`
   - `workflows-cms/.../ListCmsEntryReviews/abstractions.ts:25`
   - `workflows-wb/.../ListWebsiteBuilderPageReviews/abstractions.ts:20`

### Phase 4 — Routing conditions (API)

1 src file touched and 2 tests; 7 deleted.

Create `workflows/src/api/domain/routing/RoutingConditionsCheck.ts`. The name avoids `RoutingRuleConditions`
(`api/domain/workflow/types.ts:43`).

```ts
export class RoutingConditionsCheck {
  private constructor(private readonly conditions: RoutingRuleConditions) {}
  static of(conditions: RoutingRuleConditions): RoutingConditionsCheck;
  matchesLocal(facts: RoutingRuleLocalFacts): boolean;
  matches(facts: RoutingRuleFacts): boolean;
  failed(facts: RoutingRuleFacts): RoutingCondition[]; // getFailedRoutingConditions
  private matchesRequesterUser(facts): boolean;
  private matchesRequesterTeam(facts): boolean;
  private matchesFolderType(facts): boolean;
  private matchesFolder(facts): boolean;
}
```

- The private methods read `this.conditions`, so `no-stateless-private-methods` holds.
- The only `src` caller is `RoutingEvaluatorService.ts`.
- Merge `__tests__/api/routing/{getFailedRoutingConditions,matchRoutingRuleConditions}.test.ts` (6 + 7 cases) into
  `__tests__/api/routing/RoutingConditionsCheck.test.ts`.
- Run it in the same branch as phase 11.

### Phase 5 — `ReviewActor` (API)

About 20 src and 13 test files touched; 5 deleted.

Create `workflows/src/api/domain/review/ReviewActor.ts`. Keep the `Actor` record type, which 39 files use.

```ts
export class ReviewActor {
  private constructor(private readonly actor: Actor) {}
  static from(actor: Actor): ReviewActor;
  static aiFor(requester: Actor): Actor; // getAiActor
  static automationFor(requester: Actor): Actor; // getAutomationActor
  toRequesterIdentity(): AuthenticatedIdentity; // getRequesterIdentity
  nameIn(stepTitle: string): string; // getActorName
  withoutSelf<T extends { id: string }>(recipients: T[]): T[]; // dropActor
}
```

- Update `ai-powerups/src/.../AiStepRunner.ts:5`, `AiStepType.ts:9` and `ai-powerups/__tests__/__helpers/aiRunReviews.ts:1`.
- Update `workflows-cms/__tests__/api/__helpers/seeds.ts:5` and `workflows-wb/__tests__/api/__helpers/seeds.ts:4`.
- Update `__tests__/api/stepTypes/AutomationReach.test.ts`, `aiTools/WorkflowAiToolRegistryService.test.ts` and
  `notifications/ReviewStep{Reassigned,TakenOver}Notifications.test.ts`.
- Merge `__tests__/api/domain/{getAiActor,getAutomationActor,getRequesterIdentity}.test.ts` and
  `__tests__/api/notifications/{getActorName,dropActor}.test.ts` into `__tests__/api/domain/ReviewActor.test.ts`.

### Phase 6 — Notifications (API), extended

About 25 files touched; 18 deleted.

1. `workflows/src/api/domain/notifications/NotificationMessages.ts`. One static factory per message: `approved`,
   `assigned`, `cancelled`, `failed`, `poolReached`, `reassigned`, `rejected`, `takenOver`.
   - Private statics: `assignmentReason`, `clampComment`, and the three footers
     (`notificationFooters.ts:2,6,12`) as private static readonly fields.
   - `toSingleLine` has 2 callers outside the builders, so it becomes `static toSingleLine(value)`.
   - The `*Params` interfaces go to `notifications/types.ts`.
2. Extension: `NotificationRecipients` (same folder).
   - `static forReviewChange(review, actor)`, was `getReviewChangeRecipients`. Its callers are the 4
     `*ChangeNotifications.ts` handlers.
   - `static groupPool(recipients)`, was `groupPoolRecipients`.
   - `getNotificationDetails` becomes a static on `NotificationMessages`.
   - `joinTeamNames` (API) becomes a private static of `NotificationMessages`. Its other caller,
     `ReviewStepReachedNotifications.ts`, uses `NotificationMessages.poolReached` and does not need it.
3. Extension: `features/notifications/NotificationTransport/NotificationMail.ts`.
   - `static render(...)`, was `renderNotificationMail.ts:55`, with `escapeHtml` as a private static.
   - Its only caller is `MailNotificationTransport.ts`.
4. `getErrorLogFields` (16 callers) becomes `ErrorLogFields.from(error)` in `features/notifications/shared/`. Run this
   step after O7 C, which changes the error plumbing these handlers log.
5. Tests:
   - Merge `messages.test.ts`, `clampComment.test.ts` (delete it if `clampComment` is private) and
     `toSingleLine.test.ts` into `NotificationMessages.test.ts`.
   - Merge `getReviewChangeRecipients`, `groupPoolRecipients`, `getNotificationDetails` and `joinTeamNames` tests.
   - Rename `escapeHtml.test.ts` to `NotificationMail.test.ts` and `getErrorLogFields.test.ts` to
     `ErrorLogFields.test.ts`.

### Phase 7 — `RuleReferences` (admin)

About 12 src and 11 test files touched; 8 deleted. Run before O3 phase 2.

1. Turn `admin/editor/model/rules/RuleReferences.ts` into a class with the same four readonly map fields:
   - `static empty()`, was `createEmptyRuleReferences`.
   - `withFoundUsers(users)` and `withFoundTeams(teams)`, each returning a new instance.
   - `pruned(ids)` and `unresolvedIds(ids)`.
   - `static resolve(params)`, was `resolveRuleReferences`.
   - `labelFor(params)`, was `rules/getReferenceLabel.ts`.
2. `admin/editor/presentation/editor/RuleReferenceIds.ts:8` becomes a class with `static collect(draft)`, was
   `collectRuleReferenceIds`.
3. Delete:
   - `createEmptyRuleReferences.ts`, `getReferenceLabel.ts`
   - `editor/presentation/editor/{addFoundUsers,addFoundTeams,pruneRuleReferences,resolveRuleReferences,collectRuleReferenceIds,findUnresolvedReferenceIds}.ts`
4. Literals built with `userTeamIds:` become `RuleReferences.empty()` or `RuleReferences.create({...})`:
   - `createEmptyStepFormOptions.ts`
   - `testing/fakeStepDrawerSource.ts`
   - the tests `getStep{Details,Summary,Warnings}.test.ts`, `validateWorkflowDraft.test.ts`,
     `getReferenceLabel.test.ts`, `referencesPure.test.ts`.
5. `StepFormReferencesOptions extends StepFormListState, RuleReferences` (`stepForm/StepFormOptions.ts:107`) becomes
   a composition, `references: RuleReferences`. O3 phase 3 deletes the type anyway.
6. Rename `referencesPure.test.ts` to `RuleReferences.test.ts` and fold in `getReferenceLabel.test.ts`.

### Phase 8 — `WorkflowsPermission` and `WorkflowsAccess` (admin); the rest of the old phase 8

About 6 src files touched; 5 helpers and 1 class deleted; 5 test files (876 lines) merged.

1. `admin/domain/permissions/WorkflowsPermission.ts` replaces `ForcePublishPermission.ts` and
   `admin/review/domain/getWorkflowsPermissionSet.ts`.
   - It uses `WORKFLOWS_PERMISSION` / `WORKFLOWS_FULL_ACCESS_PERMISSION` from `~/shared/permissions/constants.js`, not
     static names of its own.
   - It reads `getPermission` / `getPermissions` once.
   ```ts
   export class WorkflowsPermission {
     static fromIdentity(identity: Identity): WorkflowsPermission;
     toSet(): WorkflowsPermissionSet; // { fullAccess, editor, reassign } (shared type)
     allowsForcePublish(namespace: string): boolean; // via ForcePublishScope
   }
   ```
2. `admin/domain/permissions/WorkflowsAccess.ts:11` changes from an interface to a class with the same fields:
   - `static fromPermissions(value)`, was `readWorkflowsAccess`. Keep the `minimatch` pattern handling.
   - `writeTo(value)`, was `writeWorkflowsAccess`.
   - `withLevel(level)`, was `changeWorkflowsAccessLevel`.
   - `get note()`, was `getWorkflowsAccessNote`.
3. Callers:
   - `presentation/permissions/WorkflowsRolePermissions.tsx`, `useWorkflowsPermission.ts`
   - `ReviewDetailsPresenter.ts`, `WorkflowEditorPresenter.ts`, `TargetReviewPresenter.ts`
4. Merge `review/domain/getWorkflowsPermissionSet.test.ts` and the four `domain/permissions/*.test.ts` into
   `WorkflowsPermission.test.ts` and `WorkflowsAccess.test.ts`.

### Phase 9 — `ZonedDay` (admin); the rest of the old phase 9

About 5 callers touched; 13 helpers and 13 tests deleted.

Create `admin/settings/model/time/ZonedDay.ts`. Its private state is the instant plus the time zone.

- Factories: `today(timeZone, now)`, `fromLocalDate(date, timeZone)`, `fromInstant(instant, timeZone)`.
- Queries: `parts()`, `localDate()`, `midnight()` (was `toLocalMidnight`), `endOfDay()`, `offsetMinutes()`,
  `isPast(now)`.
- Formatting: `formatDate()`, `formatTime()`, `untilLabel(now)`, `untilTitle()`.
- `static resolveViewerTimeZone(preferred)` and `static resolveEndsOn(params)` stay statics, because they create
  instances.

The exclusion check is already `ExclusionPeriod`. Keep `timeTexts.ts`, `ZonedDateParts.ts` and `ResolveEndsOnParams.ts`.
Merge the 13 test files (501 lines) into `ZonedDay.test.ts`.

Callers:

- `settings/presentation/exclusionsPage/buildExclusionRowVm.ts`
- `exclusionsPage/components/ExclusionsPage.tsx`
- `exclusionDialog/ExclusionDialogPresenter.ts`
- tests: `ExclusionsPage.test.tsx`, `ExclusionsPageDialogs.test.tsx`

### Phase 10 — Step form mapping per step type (admin)

About 4 src files touched; 12 deleted. Run after O3 phase 3.

Create one class per step type in `editor/presentation/stepForm/`: `PeopleStepForm`, `AiStepForm`,
`AutomationStepForm`, plus `CommonStepForm` (was `buildCommonFields`, `getCommonFormData`, `getCommonStepPatch`). Each
class has:

- `static build(...)`, was `build*StepForm`.
- `static toFormData(step)`, was `get*FormData`.
- `static toPatch(data)`, was `get*StepPatch`.

This is a pure move. Rename `build*StepForm.test.ts` and `buildCommonFields.test.ts` to `*StepForm.test.ts`.

Callers:

- `stepDrawer/StepDrawerPresenter.ts`, `model/assignment/assignmentToConfig.ts`
- tests: `StepDrawerPresenter.assignment.test.ts`, `commonStepData.test.ts`, 9 `stepForm/renderers/*.test.tsx`

### New phases 11–22

Each phase is one commit. Same pattern as above: move the body unchanged, update the callers, merge the tests.
Section 5 has the full membership and the owning classes.

- **11** API routing candidates and trace (14 helpers). Run with phase 4.
- **12** API workflow step config and app membership (12 engine + 6 adapter helpers). Update
  `ai-powerups/src/.../AiStepType.ts:7` (`getConfigIssueField`).
- **13** API assignment records and single-caller technical steps (8).
- **14** Adapter API review-target mapping, `CmsFolderType`, `ModelListCursor`, workflow read checks (17).
- **15** Admin editor routing rules (19). After O3.
- **16** Admin editor step draft (22). With or after phase 10.
- **17** Admin test routing (13). After O3 phase 3.
- **18** Admin step form, drawer and editor presenter view helpers (42). Inside or after O3 phases 2–3.
- **19** Admin gateway DTO mappers (17). Any time.
- **20** Admin review screens: list, target review, details, action dialog, trash (73). After O6 and P9.
- **21** Admin settings user names, exclusion list and picker options (25). Any time; P11 lazy-loads these screens, so
  run it before P11 or alongside.
- **22** Adapter admin helpers (13). After O6 phase 5, which rewrites the per-app subclasses.

## 5. Remaining helpers by concept

392 exports in all. 83 are in the phases as originally planned, 17 are folded into existing phases here, 11 are moved
by O3 or O6, and 281 need the new phases. Of the 40 `to*` exports, 3 are in old phases (`toLocalMidnight` 9,
`toBlockingReview` 2, `toSingleLine` 6) and 37 are in new phases (marked below).

**Engine API (82)**

| Concept                       | Helpers (count)                                                                                                                                                                                                                                                                                                                                                                                          | Owning class                                                                                                                                                                                                                                                                                                                                                         | Phase          |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| Review viewer and facts       | `can*ByPermission` ×4, `getReviewViewerFlags`, `applyTargetAccess`, `hasOwnedReviewStep`, `toBlockingReview`, `getStaleStepRunReason`, `getDeleteCancelReason` (10)                                                                                                                                                                                                                                      | `ReviewViewerPolicy`, `Review`, `ReviewActiveOnTrashError`                                                                                                                                                                                                                                                                                                           | 2              |
| Review list query             | `matchesReviewList*` ×3, `matchesReviewReadFilter` (4), plus `encode/decodeReviewListCursor`, `createReviewListWhere`, `createReviewTitleSortKey` (+4)                                                                                                                                                                                                                                                   | `ReviewListQuery`, `ReviewListCursor`, `ReviewTitleSortKey`                                                                                                                                                                                                                                                                                                          | 3 (+ extended) |
| Routing conditions            | 7                                                                                                                                                                                                                                                                                                                                                                                                        | `RoutingConditionsCheck`                                                                                                                                                                                                                                                                                                                                             | 4              |
| Routing candidates and trace  | `listRoutingCandidates`, `getRoutingUserSkipReason`, `listStrategySkips`, `findNarrowedTeamId`, `orderLeastLoaded`, `orderRoundRobin`, `redactStepCandidates`, `toStepMembersParams`\*, `listNotEvaluatedTrace`, `toInspectionTrace`\*, `toRoutingEvaluation`\*, `toStepAssignmentResolution`\*, `createRoutingFailedResolution`; `filterActiveExclusions` (deleted; callers use `ExclusionPeriod`) (14) | `RoutingCandidates` (list, skip reason, strategy skips, narrowed team, the two orderings), `RoutingTrace` (not-evaluated, inspection, evaluation), `StepAssignmentResolution` (`.from`, `.failed`), `StepCandidates.redact` (4 CMS/WB callers), `RoutingMembersQuery.forStep`                                                                                        | **new 11**     |
| Actor                         | 5                                                                                                                                                                                                                                                                                                                                                                                                        | `ReviewActor`                                                                                                                                                                                                                                                                                                                                                        | 5              |
| Notifications                 | 8 builders, `getAssignmentReason`, `clampComment`, `toSingleLine` (11), plus `getReviewChangeRecipients`, `groupPoolRecipients`, `getNotificationDetails`, `joinTeamNames`, `renderNotificationMail`, `escapeHtml`, `getErrorLogFields` (+7)                                                                                                                                                             | `NotificationMessages`, `NotificationRecipients`, `NotificationMail`, `ErrorLogFields`                                                                                                                                                                                                                                                                               | 6 (+ extended) |
| Workflow step config          | `parseReviewStepConfig`, `findReviewStepConfigProblem`, `findRuleWithoutTarget`, `canPickReviewer`, `getRuleIdDuplicateMessage`, `getRuleTargetMissingMessage`, `getConfigIssueField`, `isWorkflowValidationError`, `parseAutomationSettings`, `parseAutomationSettingsIssue`, `belongsToApp`, `isAppWorkflow` (12)                                                                                      | `ReviewStepConfig` (`parse`, `problemIn`, `ruleWithoutTarget`, `allowsReviewerPick`; messages as private statics), `AutomationSettings` (`parse`, `issueIn`), `WorkflowValidationError.fieldOf(path)` (and `instanceof` instead of the guard), `WorkflowModels` (`from(models).belongTo(isAppNamespace)`, `.isAppWorkflow(...)`) in `api/domain/workflow/`           | **new 12**     |
| Assignment records, technical | `attachAssignmentRecords`, `redactAssignmentRecords`, `toAssignmentRecordValues`\*; `toChunks`\*, `toIsoString`\*, `toReviewStepRunInfo`\*, `toStepRunTaskError`\*, `isWorkflowAiToolName` (8)                                                                                                                                                                                                           | `AssignmentRecords` (attach, redact, `toValues`). Technical steps become private (static) methods of their callers: `toChunks` on its 3 callers (same few lines in each, allowed); `toIsoString` on the 3 entry mappers; the three single-caller helpers on their caller (`GetReviewStepRunUseCase`, `WorkflowStepRunTaskHandler`, `WorkflowAiToolRegistryService`). | **new 13**     |

**Adapters (39)**

| Concept                         | Helpers (count)                                                                                                                                                                                                                                                                                  | Owning class                                                                                                                                                                                                                                                                                                                                                                   | Phase      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| Phase 1 leftovers               | `isBindableModel`, `isValidRevisionId` ×2 (3)                                                                                                                                                                                                                                                    | `BindableModel`, `RevisionId` (shared)                                                                                                                                                                                                                                                                                                                                         | 1          |
| App membership                  | `belongsToCms`, `isCmsWorkflow`, `isWbPageNamespace`, `belongsToWb`, `isWbWorkflow`, `assertWbPageNamespace` (6)                                                                                                                                                                                 | Callers use the engine's `WorkflowModels` with `CmsNamespace.parse(ns) !== null` or `=== WB_PAGE_NAMESPACE`. `assertWbPageNamespace` becomes a private method of its gateway.                                                                                                                                                                                                  | **new 12** |
| Review target mapping (API)     | CMS `toEditorFields`\*, `isEditorFieldValue`, `describeEditorFieldValue`, `toEntryValuesPatch`\*, `getModelSafeValidationMessage`, `toCmsReviewTarget`\*; WB `toWbPageEditorFields`\*, `isWbPageEditorValue`, `describeWbPageEditorValue`, `toWbPageProperties`\*, `toWbPageReviewTarget`\* (11) | `CmsEntryEditorFields` (fields, `isValue`, `describe`, `toValuesPatch`, `safeValidationMessage`), `CmsReviewTarget.fromTarget`; `WbPageEditorFields` (fields, `isValue`, `describe`, `toProperties`), `WbPageReviewTarget.fromTarget`                                                                                                                                          | **new 14** |
| Folder type, cursor, read check | `toCmsFolderType`\*, `getModelIdFromFolderType`; `encode/decodeModelListCursor`; `createCmsWorkflowReadCheck`, `canReadWbWorkflows` (6)                                                                                                                                                          | `CmsFolderType` in `workflows-cms/src/shared/` (also replaces `CmsWorkflowEditorAppAdapter.tsx:46`), `ModelListCursor`. The read checks do I/O (`canReadWbWorkflows` is async), so each becomes a class behind an abstraction in `features/wrappers/shared/`.                                                                                                                  | **new 14** |
| Admin UI helpers                | `toListPublishRow`\* ×2, `ignoreAction` ×2, `toContentTypes`\*, `getModelFieldLabels`, `getModelDeleteWorkflowCopy`, `getCmsEntryReviewInitParams`, `getCmsEntryReviewContext`, `renderModelIcon`, `renderModelIconOrFallback`, `getPageReadOnlyReason`, `getPageReviewContext` (13)             | `ListPublishRow.fromEntry` / `.fromPage` (one per adapter), `ContentTypes.fromModels`, `CmsEntryReviewContext` (init params + context), `WbPageReviewContext` (context + read-only reason), `ModelFieldLabels.from(model)`. The two `render*` become components. `ignoreAction` is deleted and its 7 callers pass an inline no-op (assumption: none needs a stable reference). | **new 22** |

**Engine admin (271)**

| Concept                            | Helpers (count)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Owning class                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Phase           |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Step type                          | `getStepTypeLabel` ×2, `getStepTypeIcon` ×2 (4), plus `getStepKind`, `isStepReadOnly`, `isReviewAvailable`, `isAiEditable`, `getStepTypeOptions` (+5)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `StepType` (`getStepTypeOptions` becomes `StepType.options(params)`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 1b (+ extended) |
| Revision id                        | 2                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `RevisionId` (shared)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 1a              |
| Rule references                    | 7, plus `getReferenceLabel` (+1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `RuleReferences`, `RuleReferenceIds`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 7               |
| Permissions                        | 5                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `WorkflowsPermission`, `WorkflowsAccess`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | 8               |
| Zoned day                          | 13 (`toLocalMidnight`\* among them)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `ZonedDay`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | 9               |
| Step form mapping                  | 12                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `PeopleStepForm`, `AiStepForm`, `AutomationStepForm`, `CommonStepForm`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | 10              |
| Editor presenter plumbing          | `chunkIds`, `partitionResults`, `collectTeamIds`, `getMemberKey` (4); `dialogs/*` (7)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | O3 phase 2 private statics; O6 phase 4 `WorkflowEditorDialog`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | O3 / O6         |
| Editor routing rules               | `rules/{addRule,updateRule,removeRule,moveRule,createRule,clearFolderCondition,describeRule,getRuleIssues,isTargetOutsideTeams}`, `createRuleId`, `assignment/hasPreservedConditions`, `getStepRuleIds`, `renderers/routingRules/{readRules,getRuleFieldMessages}`, `stepDrawer/{getRuleErrorField,getRuleFieldJson,countRuleErrors,dropOverriddenIssues,getRuleLines}` (19)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `RoutingRuleList` (immutable add/update/remove/move, `issues(context)`, `ruleIds`, `static read`), `RoutingRuleDraft` (create, new id, clear folder, describe, target outside teams, preserved conditions), `RuleIssue` (statics for the drawer's error field, JSON, counts, overrides, lines)                                                                                                                                                                                                                                                                                                                                                                                                                        | **new 15**      |
| Editor step draft                  | `toStepInput`\*, `readReviewConfig`, `readAiConfig`, `readAutomationConfig`, `isNonEmptySettings`, `getUserSettingKeys`, `getTeamSettingKeys`, `getMissingRequiredSettings`, `getStepErrorTab`, `getStepWarnings`, `getAutomationWarnings`, `getAssignmentSummary`, `getStepDetails`, `getStepSummary`, `getReviewTeamNames`, `validateWorkflowDraft`, `createNewStep`, `createDefaultAssignment`, `readAssignment`, `assignmentToConfig`, `isRecord`, `isEqualJson` (22)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `EditorStepDraft` (input, summary, details, warnings, error tab, team names, assignment summary, `static create`), `StepConfigValue` readers (`ReviewConfig.read`, `AiConfig.read`, `AutomationConfig.read`), `SettingsSchema` (user/team keys, missing required, non-empty), `StepAssignment` (`read`, `toConfig`, `default`), `WorkflowDraft.validate`. `isRecord` and `isEqualJson` become unexported in their callers.                                                                                                                                                                                                                                                                                            | **new 16**      |
| Test routing                       | `testRouting/*` (10), `buildTestRoutingVm`, `getTestRoutingFailureMessage`, `createTestRoutingState` (13)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `TestRoutingResult` (compose result, lines and rows as private statics; signature; names), `TestRoutingState.initial()`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | **new 17**      |
| Step form, drawer and editor views | stepForm: `toUserPickerOption`\*, `toTeamPickerOption`\*, `toFolderPickerOption`\*, `toReferencePickerOption`\*, `toRuleTargetOptionId`\* / `parseRuleTargetOptionId`, `getRuleTargetOptions`, `filterPickerOptions`, `getReferenceSelection`, `getUnresolvedReferenceOption`, `getAiModelOptions`, `getAutomationCards`, `getAutomationEmptyText`, `getSchemaDescription`, `hasTeamSetting`, `hasUserSetting`, `getTeamNames`, `isValidStepColour`, `isRestrictedFolder`, `validateAfterChange`, `buildSwitchConfirmation`, `createEmptyStepFormOptions`, `editor/domain/isHexColour` (28 with drawer: `countLayoutErrors`, `getStepLevelWarnings`, `buildStepFormOptions`, `getActiveTabId`, `getFormFieldPath`); editor: `mapSaveError`, `getRuleErrorsFromSave`, `readBlockedDeleteData`, `omitShownError`, `toMessageBanner`\*, `duplicateBannerMessage`, `collectInspectionLookupIds`, `buildInspectionNames`, `buildModelRowVms`, `buildStepCardVm`, `formatAppliesTo`, `toOptionList`\* / `createOptionList`, `folders/buildAppFolders` (14) — 42 in all | `PickerOption` factories (`forUser`, `forTeam`, `forFolder`, `forReference`; this also merges the two different `toUserPickerOption`s, `stepForm/` vs `settings/userNames/`), `RuleTargetOption` (`toId`, `parse`), `StepColour` (`isHex`, `isValid`, the `stepColours.ts` palette), `WorkflowSaveFailure` (map, rule errors, blocked delete, banner, duplicate message, omit shown), `InspectionNames` (lookup ids, build). The rest become private statics of O3's split presenters (`StepDrawerPresenter`, model rows, step cards, option lists).                                                                                                                                                                  | **new 18**      |
| Gateway DTO mappers                | `editor/gateway/map*` ×7 + `toJsonSchema`\*, `review/gateway/map*` ×6, `settings/gateway/mapWorkflowSettings`, `toWorkflowSettingsDto`\*, `gateway/requireEnvelopeData` (17)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `EditorDtoMapper`, `ReviewDtoMapper`, `WorkflowSettingsDtoMapper` (`fromDto` / `toDto`), each a class with static mappers; `ApiEnvelope.data(...)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | **new 19**      |
| Review screens                     | reviewList 18 + `review/domain/{toReviewListRow*,isReviewSelectable}` (20); targetReview 20 + reviewDetails 10 (without the two `RevisionId` ones), actionDialog 9 (`toActionRequest`\*), requestReview `joinTeamNames`, `getNobodyEligibleNote`, `getAssignmentNote`, reviewerPicker 2, listActions 2, toasts 1, time 2 (49); trash 4 — 73 in all                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `ReviewListRoute` (parse scope/state, default state, resolve, filtered), `ReviewListSorting` (table sorting, clicked field, toggle), `ReviewListRow` (from review, selectable, changed, binding, actions, owner and state labels, refetch window), `ReviewListStateOptions` (states, disabled reason via `ReviewListFilter.isEmpty()`, empty state); `TargetReviewViewModel` and `ReviewDetailsViewModel` with their helpers as private statics; `ReviewStateTag` (state, step and row tags, tooltip), `ReviewActionDialogCopy`, `ReviewTime` (`formatReviewTime`, `formatReviewTimeFull`, `formatTimeOfDay`, `startOfDay`, `formatLastChange`), `BlockingReviews` (distinct targets, merge, parse on trash, warning) | **new 20**      |
| Settings and pickers               | `settings/presentation/userNames/*` (11), `settings/model/list/*` (7), `buildExclusionRowVm`, `components/picker/*` (6) — 25 in all                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `UserNames` (lookup ids, lookup, merge, apply answers, unknown name, options, vm, initials), `SettingsSaveError` (message, `isNotAuthorized`), `ExclusionList` (filter, sort, search, upsert, remove, normalise reason, empty state, row vm), `PickerOptions` (limit, command options, chosen entry, empty message, resolve selection). `renderPickerOption` becomes a component.                                                                                                                                                                                                                                                                                                                                     | **new 21**      |

\* = `to*` export.

## 6. Tests

- No new behaviour except phase 1b (the decided label and icon). Each phase merges the helpers' tests into one test
  file per class. The number of `it` blocks stays the same, or drops where merged files duplicated cases.
- Phase 1 adds:
  - `RevisionId` cases for `a#x`, `a#0`, `a` and `a#1`, covering `isValid`, `targetId` and `displayNumber`.
  - Under (a): `StepType.from("custom", [{ type: "custom", title: "Translate", ... }]).label` is `"Translate"`;
    `StepType.from("custom").label` is `"custom"`; `StepType.from("custom").iconName` is `null`.
- The `BindableModel` handler tests stay where they are; they still go through the handlers.
- Storage-backed runs must not report `N skipped`. Admin tests of these packages also need a storage flag.

## 7. Order and risks

Recommended order (README rows 10 and 13 change):

1. **O2 phase 1a** (`BindableModel`, `RevisionId`). No decision needed; independent of everything.
2. **O2 phase 7** (`RuleReferences`), before O3 phase 2.
3. **O2 API phases 3, 4 + 11, 5, 6 (except `ErrorLogFields`), 12, 13, 14.** These are API-only, conflict with neither
   O3 nor O6, and can run while O3 is built.
4. **O1** (when decided), then **O2 phase 2**, then **O6**.
   - O6 phase 1 consumes `Review.toBlockingReview()`.
   - O6 phase 3 consumes `CmsNamespace.forModel` (C3's name, not `fromModel` as O6's text says).
   - If O1 stalls, phase 2 may go first; O1 then updates the moved bodies.
5. **O3**, then **O2 phases 10, 15, 16, 17, 18** (all inside the editor; O3 phases 2–3 move their call sites).
6. **O2 phase 1b** (`StepType`) as soon as the owner decides. It touches `StepDrawerPresenter` and
   `WorkflowEditorPresenter`, so if O3 is in progress, land it before O3 phase 2 or after O3.
7. **O2 phases 20 and 22** after O6 (phase 5 per-app subclasses) and P9 (`TargetReviewPresenter`; it keeps phase 1a's
   `RevisionId`).
8. **O2 phases 8, 9, 19, 21** at any time: settings, permissions and gateways, no overlap. Do 21 before P11.
9. **O7**, then `ErrorLogFields` (phase 6 step 4), then **O8** last.

Risks:

- **Cross-package importers break at build time, not silently.** Deleted paths are imported by:
  - `ai-powerups` (`getAiActor`, `getConfigIssueField`, test helpers)
  - `workflows-cms` and `workflows-wb` (wrappers, hooks, `__tests__/api/__helpers/seeds.ts`)

  Grep each deleted path before committing.

- **Phase 2 and O1 touch the same wrapper use cases.** Pick one order and keep it.
- **Phases 18 and 20 are large.** Split each into one commit per class if review gets hard. They are moves, not
  rewrites.
- **Out of scope:**
  - renaming `Actor` to `ActorData`
  - the `*.model.ts` builders and the repository token files
  - registration `create*` functions
  - hooks and React components (the two `render*` helpers become components in phases 21 and 22)

## 8. Verification

Per phase, one package at a time:

```bash
yarn build -p @webiny/workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/workflows-cms --safe-replace 2>&1 | tail -30
yarn build -p @webiny/workflows-wb --safe-replace 2>&1 | tail -30
yarn build -p @webiny/ai-powerups --safe-replace 2>&1 | tail -30

yarn test:ddb packages/workflows/__tests__/shared 2>&1 | tail -50
yarn test:ddb packages/workflows/__tests__/api/domain 2>&1 | tail -50
yarn test:sql packages/workflows/__tests__/api/routing 2>&1 | tail -50
yarn test:sql packages/workflows/__tests__/api/notifications 2>&1 | tail -50
yarn test:sql packages/workflows/__tests__/api/review 2>&1 | tail -50
yarn test:sql packages/workflows-cms/__tests__/api/workflows 2>&1 | tail -50
yarn test:ddb packages/workflows/src/admin/editor 2>&1 | tail -50
yarn test:ddb packages/workflows/src/admin/review 2>&1 | tail -50
yarn test:ddb packages/workflows/src/admin/settings 2>&1 | tail -50
yarn test:ddb packages/workflows/src/admin/domain/permissions 2>&1 | tail -50
```

These greps must print nothing after their phase:

```bash
cd packages
P="workflows*/src workflows*/__tests__ ai-powerups/src ai-powerups/__tests__"
grep -rlE "isBindableModel|isValidRevisionId|getRevisionNumber|getTargetIdFromRevisionId" $P
grep -rlE "getStepTypeLabel|getStepTypeIcon|getStepKind|isStepReadOnly|isReviewAvailable|isAiEditable" $P
grep -rlE "canCancelByPermission|canRestartByPermission|canReassignByPermission|canViewStepRunByPermission|getReviewViewerFlags|applyTargetAccess|hasOwnedReviewStep|toBlockingReview|getStaleStepRunReason|getDeleteCancelReason" $P
grep -rlE "matchesReviewList|matchesReviewReadFilter|createReviewListWhere|isEmptyReviewListFilter|getDefaultReviewListSort" $P
grep -rlE "matchesFolderCondition|matchRoutingRule(Local)?Conditions|getFailedRoutingConditions|matchesRequester|filterActiveExclusions" $P
grep -rlE "getAiActor|getAutomationActor|getRequesterIdentity|getActorName|dropActor|build[A-Z][a-zA-Z]+Message\b" $P
grep -rlE "addFoundUsers|addFoundTeams|pruneRuleReferences|resolveRuleReferences|collectRuleReferenceIds|findUnresolvedReferenceIds|createEmptyRuleReferences" $P
grep -rlE "getWorkflowsPermissionSet|readWorkflowsAccess|writeWorkflowsAccess|changeWorkflowsAccessLevel|getWorkflowsAccessNote|ForcePublishPermission" $P
ls workflows/src/admin/settings/model/time | grep -vE "ZonedDay|timeTexts|ZonedDateParts|ResolveEndsOnParams"
# End state: no exported to* function left.
grep -rnE "^export (async )?(function|const) to[A-Z]" workflows*/src | grep -v "\.test\.\|/testing/"
```

## Owner decisions (2026-12-14)

- Phase 1 `StepType`: label is the server's title for the type, else its id, in every screen; icon is one neutral
  fallback icon for unknown types in every screen. The request dialog and review details have no step type list today,
  so this takes option (c)'s DTO change (`typeTitle` on the review's workflow steps) plus a shared fallback icon.
- `api/domain/settings/filterActiveExclusions.ts` still exists (C3 missed it); phase 11 replaces it with the shared
  `ExclusionPeriod`.
