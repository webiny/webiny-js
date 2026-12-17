# C3 — One copy of each API/Admin contract, in `src/shared/`

After C1, the API and Admin halves of each workflows package live in one package, so they can share code. Today
the Admin side re-declares API contracts and re-implements API rules, by hand, because they used to be separate
packages. The `webiny-full-stack-architect` rule (Webiny MCP) is: a contract or domain value both sides use lives
once, in `src/shared/`, never written twice and never as a loose helper.

Do this after C1. Order relative to C2 does not matter.

## Rules for `src/shared/`

- No import from `~/api/` or `~/admin/`, nothing runtime-specific (no `node:*`, no DI, no React, no `@webiny/api-*`
  or `@webiny/app-*`). Plain TypeScript: constants, types, value objects.
- Error **codes and `data` shapes** go to `shared/`; each side keeps its own error class (API extends the API
  `BaseError`, Admin the Admin one) and imports the code from `shared/`. Admin narrows with `error.is(code)`.
- A rule both sides apply becomes one value object (class with a static `from` / methods), per
  `ai-context/code-style/` — not a free function.
- An Admin-only or API-only value stays in that side's `domain/`.
- Imports: inside a package `~/shared/...`; adapters import the engine's with `@webiny/workflows/shared/...`
  (covered by the existing `"./*"` export; no `package.json` change).

## Inventory (first pass, to be completed in step 1)

Engine (`packages/workflows`):

| Admin copy                                                                                                  | API source of truth                                     | Kind                       |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | -------------------------- |
| `src/admin/domain/permissions/errors.ts`                                                                    | API permission errors                                   | error codes + data         |
| `src/admin/domain/review/errors.ts`                                                                         | API review errors (note :102, an Admin-only code stays) | error codes + data         |
| `src/admin/domain/settings/errors.ts`                                                                       | API settings errors                                     | error codes + data         |
| `src/admin/domain/workflow/errors.ts`                                                                       | API workflow errors                                     | error codes + data         |
| `src/admin/editor/domain/StepTypeId.ts`                                                                     | `src/api/domain/workflow/stepTypes.ts`                  | constants                  |
| `src/admin/editor/model/matchesAutomationScope.ts`                                                          | `src/api/domain/automation/` `matchesAutomationScope`   | rule                       |
| `src/admin/review/gateway/mapWorkflow.ts:23`                                                                | API `canPickReviewer`                                   | rule                       |
| `src/admin/review/domain/SystemWorkflow.ts:12`                                                              | API `Review.getSystemWorkflow()`                        | rule                       |
| `src/admin/review/domain/isEmptyReviewListFilter.ts`                                                        | API counterpart (named in its comment)                  | rule                       |
| `src/admin/review/presentation/reviewList/getDefaultReviewListSort.ts`                                      | API `getDefaultReviewListSort`                          | rule                       |
| `src/admin/review/domain/getWorkflowsPermissionSet.ts:11`                                                   | API `isFullAccess`                                      | rule                       |
| `src/admin/review/domain/StepRunTaskStatus.ts`                                                              | API step-run status union                               | type (mapping stays Admin) |
| `src/admin/review/domain/constants.ts` (`WORKFLOWS_REVIEW_CHANGED_ACTION`, `WORKFLOWS_NOTIFICATION_ACTION`) | API websocket action names                              | constants                  |

CMS adapter (`packages/workflows-cms`):

| Admin copy                                                                                          | API source of truth                                                    | Kind              |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ----------------- |
| `src/admin/Components/ModelDelete/ModelBoundToWorkflowError.ts`, `ModelBoundToWorkflowErrorData.ts` | API `Workflows/Model/BoundToWorkflow` error                            | error code + data |
| `src/admin/presentation/contentReviews/toContentTypes.ts:18`                                        | API `isBindableModel`                                                  | rule              |
| app-name helpers on the Admin side, if any                                                          | `src/api/utils/appName.ts` (`isCmsNamespace`, `getModelIdFromAppName`) | rule              |

WB adapter (`packages/workflows-wb`): to be filled in step 1.

## Steps

1. **Inventory (read-only subagent).** Complete the tables: every Admin file that re-declares an API code, constant,
   type or rule (search for "mirror", "same codes", "the server's", "the API's", literal `Workflows/` codes in
   `src/admin`, duplicated string constants, and duplicated union types). For each: the API source, whether both
   copies are identical today (if they differ, that is a bug to report, not to silently pick a side), and whether
   the API version is pure (no DI / runtime imports) so it can move as is.
2. **Per package, one commit each (engine, then CMS, then WB):**
   - Create `src/shared/` with the contracts; API and Admin both import them. Delete the Admin copies.
   - Error classes: keep one class per side, code and data type from `shared/`.
   - Rules: one value object in `shared/`, used by both sides; delete the Admin mirror and the API helper it
     replaces (or have the API domain delegate to it).
   - Adjust existing tests in place; no new test files except where a rule moves and its tests move with it.
3. Pre-commit chain per commit; `yarn check -p`, `yarn build -p`, and the package's test runs (`test:ddb`,
   `test:sql`, `pg,sql` with `WEBINY_SQL_CLIENT=pglite`) with counts equal to before.

## Risks

- The Admin copy may have drifted on purpose (for example, reading API data defensively because the Admin can
  talk to a different server version: `WorkflowEditorPresenter.ts:1770`, `mapSaveError.ts:48`). Sharing the
  contract does not remove defensive reading; keep it where it exists.
- Pulling an API rule into `shared/` must not pull API dependencies into the Admin bundle. Step 1 checks purity.
- `shared/` code is bundled into both runtimes; keep it small.

## Out of scope

- Comment-only references to the old package names (`api-workflows`, `app-workflows`) in prose; fix them when a
  file is touched.
- Behaviour changes.

## Review corrections (apply these; they override the text above)

Paths of the CMS and WB adapters below use the pre-C1 package names; read them through C1's path rewrite.

1. **`BaseError` is one class** (`packages/feature/src/shared/BaseError.ts`, re-exported by `feature/src/api/index.ts:5`
   and `feature/src/admin/index.ts:6`). Keep one error class per side anyway, because ~149 import sites in adapters and
   ai-powerups use the API error files (70 `permissions/errors.js`, 42 `review/errors.js`, 37 `workflow/errors.js`) and
   API-only behaviour lives there (`PersistenceError` subclasses, `api/domain/settings/errors.ts:17`; `source` on
   `ReviewTargetSyncError`, `api/domain/review/errors.ts:285-298`). Codes go to `shared/` as `as const` objects (shape
   of `admin/review/domain/ReviewState.ts:1-9`); classes set `override readonly code = ReviewErrorCode.NotFound;`.
2. **Only codes the Admin reads go to `shared/`.** API-only, stay put: `ActorNotUser`, `RequesterCannotReview`,
   `NotCandidate`, `TargetNotFound`, `TargetLocked`, `PublishBlocked`, `Review/Persistence`, `ReviewTarget/EditorError`
   (`api/domain/review/errors.ts:118-397`), `Workflow/Lookup` (`api/domain/workflow/errors.ts:87`),
   `Assignment/Persistence`, `Routing/Dependency`, `StepRun/Failed`.
3. **Two Admin-only codes**: `Workflows/Review/TargetReviewNotFound` (`admin/domain/review/errors.ts:28-34`) and
   `StepRunGone` (class at :105).
4. **Error data drift; share data only when its parts are pure.**
   - InvalidState: Admin `string` fields (`admin/domain/review/errors.ts:44-50`) vs API `ReviewTransitionName`,
     `ReviewState`, `StepState` (`api/domain/review/errors.ts:47-53`); move those unions to `shared/` too.
   - StepNotTakeable / StepNotReassignable: Admin merges into one interface with `ownerType: string | null`
     (`admin :137-139`); API has two with `ActorType | null` (`api :157-171`).
   - TargetSync: share only the code; Admin `review: unknown` (`admin :204-210`) is defensive, API `ReviewData`
     pulls permissions/workflow/assignment types.
   - Conflict / HasActiveReviews: move `WorkflowIdentity` (`api/domain/workflow/types.ts:26`) and
     `WorkflowBlockingReview` (`api types.ts:111` = Admin `BlockingReview`, `admin/review/domain/types.ts:171`).
   - ActiveReviewOnTrash: share `ReviewActiveOnTrashErrorData` (`api :360-369` = Admin `ActiveReviewOnTrashData`,
     `admin types.ts:197`) and `ReviewActiveOnTrashAction` (`api :358` = Admin `ReviewForDeleteAction`, `types.ts:7`).
   - Error messages are identical today.
5. **Purity.** Pure as is: `matchesAutomationScope.ts`, `stepTypes.ts`, `isEmptyReviewListFilter.ts`. Pure after their
   types move: `getDefaultReviewListSort.ts:3` (`ReviewListSort`, `types.ts:230`), `ForcePublishScope.ts:1`
   (`WorkflowsForcePublishScopeData` from `api/types.ts:4`, which imports `@webiny/api-core`).
   `api/features/notifications/shared/constants.ts` mixes the two action names (:2, :8) with API-only constants
   (:11, :14): move only the two names, and pick one name (Admin drops `_WEBSOCKET_`).
   `REJECT_COMMENT_MIN_LENGTH` (`api/domain/review/Review.ts:37`) moves alone.
6. **Each package commit updates every importer** (no re-export stubs, `ai-context/code-style/no-backwards-compat.md`):
   adapters import `@webiny/workflows/admin/review/domain/ReviewState.js` (26), `StepState.js` (11), `constants.js` (4);
   API adapters import `ReviewListScope` (`ListCmsEntryReviews/abstractions.ts:2` and the WB twin); ai-powerups
   imports `stepTypes.js` (`AiStepRunner.ts:8`, `AiStepType.ts:8`).
7. **No delegation for free functions**: replace and delete. Entity methods delegate to the shared value object:
   `Review.getSystemWorkflow()` (`Review.ts:857`) and `Review.deriveState` (`Review.ts:1129`, used at :845).
8. **Test counts drop by the merged duplicates**: `__tests__/api/automation/matchesAutomationScope.test.ts` +
   `src/admin/editor/model/matchesAutomationScope.test.ts`; `__tests__/api/domain/ForcePublishScope.test.ts` + Admin
   `ForcePublishPermission` tests; `__tests__/api/review/overriddenState.test.ts` + `src/admin/review/overriddenState.test.ts`.
   Expected: before minus merged duplicates, no new skips.
9. **Style on move**: convert `/** */` (`stepTypes.ts:1`, `matchesAutomationScope.ts:18`, `isEmptyReviewListFilter.ts:4`,
   `getDefaultReviewListSort.ts:5`, `ReviewStepRunInfo.ts:3`, `notifications/shared/constants.ts:1`, `review/errors.ts`);
   split multi-name imports (`api/domain/review/errors.ts:4`, `workflow/errors.ts:3`, `review/types.ts:3`).
   Value objects: `ReviewListFilter.from(scope, state)` with `.isEmpty()` and `.defaultSort()`;
   `AutomationScope.from(models).covers(workflowModels)`; `CmsNamespace` (`fromModelId`, `parse` → namespace | `null`,
   `modelId`).
10. **Feasibility confirmed**: `~/*` → `./src/*`; precedent `packages/activity-log/src/shared/`,
    `packages/ai-powerups/src/shared/` build to `dist/shared`; adapters map `@webiny/workflows/*` to
    `../workflows/src/*`; published via `"./*"` with `publishFrom: dist`.
11. **Not shared**: `REVIEW_LIST_PAGE_SIZE` (Admin 20, `admin/review/domain/constants.ts:2`; API 50, `api/constants.ts:15`;
    different meanings); CMS folder type `cms:<id>` (ACO/CMS convention).
12. **Use shared codes in two Admin checks**: `CONFLICT_CODES: string[]`
    (`admin/review/presentation/actionDialog/classifyReviewActionError.ts:11-20`), `isNotAuthorized(BaseError<any>)`
    (`admin/settings/presentation/userNames/isNotAuthorized.ts:4`). Also `api/features/workflow/StoreWorkflow/StoreWorkflowUseCase.ts:35`.

### Rows removed or narrowed

- `mapWorkflow.ts:23` / `canPickReviewer`: dropped (API parses the full zod step-config schema; Admin reads DTO JSON
  defensively). Share only the `"review"` step type constant (`mapWorkflow.ts:6`).
- `getWorkflowsPermissionSet` / `isFullAccess`: rule not shareable (async `identityContext` vs sync `Identity`).
  Share the names `"workflows"`, `"workflows.*"` (Admin ×4: `getWorkflowsPermissionSet.ts:5-6`,
  `ForcePublishPermission.ts:7-8`, `readWorkflowsAccess.ts:6-7`, `writeWorkflowsAccess.ts:4-5`; API `api/constants.ts:7`,
  `WorkflowsPermissions.ts:8`), `WorkflowsPermissionSet`, `WorkflowsForcePublishScopeData`.
- CMS `toContentTypes.ts:18` / `isBindableModel`: dropped (API needs `@webiny/api-headless-cms` runtime). Drift to
  report: `app-headless-cms-workflows/src/utils/isReviewableModel.ts:8` checks only singletons.

### Rows added

Engine:

| Admin copy                                                                                | API source                                                                       | Kind              | Status                                                                          |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------- |
| `admin/review/domain/ReviewState.ts:1-9`                                                  | `api/domain/review/types.ts:6`                                                   | union/const       | identical                                                                       |
| `admin/review/domain/StepState.ts:1-11`                                                   | `api/domain/review/types.ts:8-15`                                                | union/const       | identical                                                                       |
| `admin/review/domain/types.ts:5` `ReviewActorType`                                        | `api/domain/review/types.ts:17` `ActorType`                                      | union             | identical                                                                       |
| `admin/review/domain/types.ts:7` `ReviewForDeleteAction`                                  | `api/domain/review/errors.ts:358`                                                | union             | identical                                                                       |
| `admin/review/domain/ReviewListScope.ts:2`, `ReviewListState.ts:2`, `ReviewListSort.ts:1` | `api/domain/review/ReviewListScope.ts:6`, `ReviewListState.ts:6`, `types.ts:230` | unions            | identical                                                                       |
| `admin/review/domain/types.ts:171`, `:197`                                                | `api/domain/workflow/types.ts:111`, `api/domain/review/errors.ts:360`            | error data        | identical                                                                       |
| `admin/review/domain/types.ts:246` `WorkflowsPermissionSet`                               | `api/domain/permissions/types.ts:8`                                              | type              | identical                                                                       |
| `admin/types.ts:4` + flag fields of `IWorkflowsSecurityPermission` (:10-14)               | `api/types.ts:4`, `:16-20`                                                       | type              | share fields; each side extends its own base                                    |
| `admin/domain/permissions/ForcePublishPermission.ts:42-52`                                | `api/domain/permissions/ForcePublishScope.ts:18-26`                              | rule (VO exists)  | identical; Admin uses `ForcePublishScope.from(s).matches(ns)`                   |
| permission names (4 Admin files)                                                          | `api/constants.ts:7`, `WorkflowsPermissions.ts:8`                                | constants         | identical                                                                       |
| `admin/review/domain/constants.ts:1` `REJECT_COMMENT_MIN_LENGTH`                          | `api/domain/review/Review.ts:37`                                                 | constant          | identical                                                                       |
| `admin/review/notifications/abstractions.ts:3-44`                                         | `api/domain/notifications/types.ts:15,29,69,85,96`                               | websocket payload | drifted: Admin `link?`/`linkLabel?` optional (defensive, keep)                  |
| `admin/settings/model/time/isExclusionActive.ts:4-10`                                     | `api/domain/settings/filterActiveExclusions.ts:8-10`                             | rule              | **drift bug**: empty `endsOn` active in API, inactive in Admin; report to owner |
| `admin/editor/model/assignment/AssignmentStrategy.ts:2`, `RuleTargetValue.ts:3`           | `api/domain/workflow/types.ts:39`, `:41`                                         | unions            | identical                                                                       |
| `admin/review/domain/types.ts:234-240` `SystemWorkflowValue`                              | `api/domain/review/types.ts:173-179`                                             | type              | drifted (Admin nullable, defensive; keep)                                       |

CMS adapter:

| Admin copy                                                                                        | API source                        | Kind                     | Status                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Components/ModelDelete/ModelBoundToWorkflowError.ts:10`, `ModelBoundToWorkflowErrorData.ts:1-10` | `src/domain/errors.ts:4-20`       | code + data              | identical (names differ)                                                                                                                                                                       |
| `src/utils/appName.ts:3-18` (Admin)                                                               | `src/utils/appName.ts:3-18` (API) | rule → `CmsNamespace` VO | **drifted**: API regex rejects `cms.` and odd characters, returns `null`; Admin splits on `.`, `parseAppName` throws. API is pure except `type CmsModel` (:1, :24): use a structural parameter |

WB adapter:

| Admin copy                         | API source                               | Kind     | Status                         |
| ---------------------------------- | ---------------------------------------- | -------- | ------------------------------ |
| `src/constants.ts:1` `WB_PAGE_APP` | `src/constants.ts:2` `WB_PAGE_NAMESPACE` | constant | identical value; pick one name |

WB has no error classes and no mirrored rules.

### Owner decisions (2026-12-14)

- `isExclusionActive` drift: not reachable. `WorkflowSettingsValidator.ts:27-34` drops an empty `endsOn` on save and
  the Admin maps a missing one to `null` (`mapWorkflowSettings.ts:10`). Open-ended exclusions ("Until removed",
  R320) stay. The shared rule treats a missing end as no end.
- `CmsNamespace`: the API's strict parse (`^cms\.([a-zA-Z0-9_-]+)$`), returning `null` for anything else; Admin
  callers handle `null` instead of a throw.
- Names: `WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION`, `WORKFLOWS_REVIEW_CHANGED_WEBSOCKET_ACTION`, `WB_PAGE_NAMESPACE`.
