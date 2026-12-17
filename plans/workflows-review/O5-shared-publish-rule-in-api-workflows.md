# O5 — Move the shared publish rule and folder read rules into api-workflows

Rules: `no-backwards-compat`, `one-class-per-file`, `request-state-is-container-scoped`,
`reach-abstractions-through-the-namespace`.

Order: lands first. It has no dependency on O1, O4 or O7. O1 later edits
`CmsEntryReviewTargetReadAccess.ts` and `WbPageReviewTargetReadAccess.ts`, whose imports this plan
changes. O6 (the `OverrideReviewOnForced*` handlers) builds on the new `ForcePublishMarkers`
location.

## 1. Problem

Six pieces in `packages/api-headless-cms-workflows` have no CMS code in them. Website Builder needs
all of them.

| Piece                                        | File (api-headless-cms-workflows/src/features/)                           | What it depends on                                                                        |
| -------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `ApprovedReviewPublishRule`                  | `publishRule/ApprovedReviewPublishRule/ApprovedReviewPublishRule.ts:1-10` | api-core `IdentityContext`, api-workflows use cases and `StepRunScope`, and the two below |
| `ForcePublishMarkers`                        | `publishRule/ForcePublishMarkers/ForcePublishMarkers.ts:1-2`              | `async_hooks` only                                                                        |
| `ScheduledPublishRun`                        | `publishRule/ScheduledPublishRun/ScheduledPublishRun.ts:1-2`              | `async_hooks` only                                                                        |
| `DisableForcePublishOnScheduledRunDecorator` | `scheduler/DisableForcePublishOnScheduledRunDecorator.ts:1-2`             | `@webiny/api-scheduler` `ExecuteScheduledActionUseCase`                                   |
| `FolderReadRule` (interface)                 | `target/FolderReadRule.ts:6-9`                                            | nothing                                                                                   |
| `CandidateFolderReadRules`                   | `target/CandidateFolderReadRules/CandidateFolderReadRules.ts:1-8`         | api-core, `@webiny/api-aco` FLP, api-workflows `ReviewTeamLoader`                         |

The token names say they belong to CMS (`"CmsWorkflows/ApprovedReviewPublishRule"` at
`ApprovedReviewPublishRule/abstractions.ts:41-43`, `"CmsWorkflows/ForcePublishMarkers"` at
`ForcePublishMarkers/abstractions.ts:30-32`, `"CmsWorkflows/ScheduledPublishRun"` at
`ScheduledPublishRun/abstractions.ts:15-17`). The docs say they are shared
(`ApprovedReviewPublishRule/abstractions.ts:31-40`, `CandidateFolderReadRules/abstractions.ts:30-34`).

Website Builder imports them across the package boundary at 11 sites:

- `api-website-builder-workflows/src/features/hooks/OpenForcePublishScopeOnPagePublishDecorator.ts:2`
- `.../hooks/OverrideReviewOnForcedPagePublish.ts:6`
- `.../hooks/RequireApprovedReviewOnPagePublish.ts:2`
- `.../scheduler/RequireApprovedReviewOnPageSchedulePublishDecorator.ts:9`
- `.../target/WbPageAccess/WbPageAccess.ts:5`, `.../target/WbPageAccess/abstractions.ts:2`
- `.../target/WbPageDeniedFolders/WbPageDeniedFolders.ts:5`, `.../target/WbPageDeniedFolders/abstractions.ts:2`
- `.../target/WbPageReviewTargetReadAccess.ts:4-5` (2 imports)

WB also depends on CMS to **register** them. `CmsHooksFeature` registers the rule, the markers, the
run flag and the scheduled-run decorator (`api-headless-cms-workflows/src/features/hooks/feature.ts:43-47,85`).
`CmsTargetFeature` registers `CandidateFolderReadRules` (`.../target/feature.ts:35`). WB relies on
that (`api-website-builder-workflows/src/features/hooks/feature.ts:49-51`). Production registers
all three features in the request stack (`api-composition-core/src/registerApiRequestStack.ts:185,200-201`).

**Part of the finding is overstated.** The finding said the WB→CMS dependency could be removed from
WB's `package.json`. It can't: WB still needs CMS for things this plan does not touch.

- `WbPageReviewNamespace` implements CMS's `CmsEntryReviewNamespace`
  (`api-website-builder-workflows/src/features/target/WbPageReviewNamespace.ts:3,17`). It is
  registered "so the single CMS handlers cover pages" (`.../target/feature.ts:21-22`).
- The WB tests register `CmsWorkflowsFeature` (`__tests__/__helpers/handler.ts:10,47`) and import
  CMS abstractions (`__tests__/registration.test.ts:13`, `__tests__/target/WbPageAccess.test.ts:4`).

So `@webiny/api-headless-cms-workflows` stays in WB's `dependencies`. This plan removes the
**implicit registration dependency** and 11 of the 12 source imports. Whether
`WbPageReviewNamespace` is still needed is out of scope.

## 2. Approach

Move the six pieces into `packages/api-workflows` without changing their bodies, rename their tokens
to `Workflows/*`, and register them from `WorkflowsFeature`. Then every app gets them from the
engine, whichever app features are installed.

api-workflows gains two dependencies: `@webiny/api-aco` (for `CandidateFolderReadRules`) and
`@webiny/api-scheduler` (for the decorator and the `IScheduleActionErrors` module augmentation at
`ApprovedReviewPublishRule/abstractions.ts:56-65`). Neither creates a cycle: `api-aco` and
`api-scheduler` do not depend on any workflows package (checked in their `package.json`).

Main trade-off: the engine now knows about ACO folder permissions and the scheduler. Both apps that
use the engine already need both, and the engine already deals in folders (`ReviewTargetFolderChain`).

Alternatives considered:

- Keep everything in CMS and only make WB register it too: two registrations of one rule, and the
  CMS names stay.
- Move only the rule and the markers, and leave the scheduler decorator and the augmentation in CMS:
  WB still silently relies on CMS for "a scheduled run never force publishes".
- A new shared package: one more package for about 300 lines.

## 3. Steps

The build stays green after each step.

1. **Dependencies.** In `packages/api-workflows/package.json`, add `"@webiny/api-aco": "0.0.0"` and
   `"@webiny/api-scheduler": "0.0.0"` to `dependencies`. Run
   `node scripts/generateTsConfigsInPackages.js` to update the tsconfig references.

2. **Move the publish rule pieces** (`git mv`, then fix the imports):
   - `api-headless-cms-workflows/src/features/publishRule/ApprovedReviewPublishRule/` → `api-workflows/src/features/publishRule/ApprovedReviewPublishRule/`
   - `.../publishRule/ForcePublishMarkers/` → `api-workflows/src/features/publishRule/ForcePublishMarkers/`
   - `.../publishRule/ScheduledPublishRun/` → `api-workflows/src/features/publishRule/ScheduledPublishRun/`
   - `.../scheduler/DisableForcePublishOnScheduledRunDecorator.ts` → `api-workflows/src/features/publishRule/DisableForcePublishOnScheduledRunDecorator.ts`

   Inside the moved files, change the `@webiny/api-workflows/...` imports to `~/...`. Rename the
   tokens to `"Workflows/ApprovedReviewPublishRule"`, `"Workflows/ForcePublishMarkers"` and
   `"Workflows/ScheduledPublishRun"`. In the doc comments, replace "CMS entries and Website Builder
   pages" with "the app publish hooks and schedule guards". Keep the `declare module
   "@webiny/api-scheduler/..."` block where it is, in `ApprovedReviewPublishRule/abstractions.ts`.

3. **Add `api-workflows/src/features/publishRule/feature.ts`** with `PublishRuleFeature`
   (name `"Workflows/PublishRule"`). It holds the registrations moved from `CmsHooksFeature`:
   - `container.register(ApprovedReviewPublishRule)`
   - `container.register(ForcePublishMarkers).inSingletonScope()`
   - `container.register(ScheduledPublishRun).inSingletonScope()`
   - `container.registerDecorator(DisableForcePublishOnScheduledRunDecorator)`

   Keep the comment from `hooks/feature.ts:44-45` about "one instance per request container".
   `WorkflowsFeature` is registered in the request container (`registerApiRequestStack.ts:200`), so
   singleton scope still means one instance per request. Call `PublishRuleFeature.register(container)`
   in `api-workflows/src/WorkflowsFeature.ts`, after `StepRunScopeFeature` (line 202).

4. **Move the folder read rules:**
   - `api-headless-cms-workflows/src/features/target/FolderReadRule.ts` → `api-workflows/src/features/identity/FolderReadRule.ts`
   - `.../target/CandidateFolderReadRules/` → `api-workflows/src/features/identity/CandidateFolderReadRules/`

   Add `feature.ts` (`CandidateFolderReadRulesFeature`, registering `CandidateFolderReadRules`) next
   to it, as `identity/CandidateReadAccess/feature.ts` does. Register it in `WorkflowsFeature.ts`
   next to `CandidateReadAccessFeature` (line 187). Rename the token from `"CandidateFolderReadRules"`
   to `"Workflows/CandidateFolderReadRules"`. Change its `ReviewTeamLoader` import to `~/`.

5. **Remove the CMS registrations.** In `api-headless-cms-workflows/src/features/hooks/feature.ts`,
   delete lines 21-23, 27, 41-47 and 84-85 (the imports, the registrations and their comments).
   `OpenForcePublishScopeOn*Decorator` and `OverrideReviewOnForced*` stay: they decorate CMS use
   cases. In `.../target/feature.ts`, delete the `CandidateFolderReadRules` import (line 10) and its
   registration (line 35).

6. **Update the imports** to `@webiny/api-workflows/features/publishRule/<X>/index.js` and
   `@webiny/api-workflows/features/identity/{FolderReadRule.js,CandidateFolderReadRules/index.js}`:
   - CMS: `hooks/OverrideReviewOnForcedPublish.ts:6`, `hooks/OverrideReviewOnForcedRepublish.ts:6`,
     `hooks/RequireApprovedReviewOnPublish.ts:2`, `hooks/RequireApprovedReviewOnRepublish.ts:4`,
     `publishRule/OpenForcePublishScopeOnPublishDecorator.ts:6`,
     `publishRule/OpenForcePublishScopeOnRepublishDecorator.ts:3`,
     `scheduler/RequireApprovedReviewOnSchedulePublishDecorator.ts:9`,
     `target/CmsEntryReviewTargetReadAccess.ts:10-11`, `target/CmsEntryAccess/{CmsEntryAccess.ts:7,abstractions.ts:4}`,
     `target/CmsEntryDeniedFolders/{CmsEntryDeniedFolders.ts:5,abstractions.ts:2}`.
   - WB: the 11 sites listed in section 1.
   - In `api-website-builder-workflows/src/features/hooks/feature.ts:49-51`, change the comment to
     say the rule comes from the workflows engine.

7. **Dependency hygiene.** In `api-headless-cms-workflows/package.json`, keep `@webiny/api-scheduler`:
   `RequireApprovedReviewOnSchedulePublishDecorator` still uses it. Keep `@webiny/api-aco`: the CMS
   adapters still use it. In `api-website-builder-workflows/package.json`, keep
   `@webiny/api-headless-cms-workflows` (see section 1). Run `yarn adio` to confirm the dependency
   lists.

## 4. Tests

- Move `api-headless-cms-workflows/__tests__/publishRule/ForcePublishMarkers.test.ts` to
  `api-workflows/__tests__/publishRule/ForcePublishMarkers.test.ts` (`git mv`). Fix its import at
  line 2. Delete the now-empty CMS `__tests__/publishRule/` folder.
- Fix the imports in `api-headless-cms-workflows/__tests__/hooks/forcePublishMarking.test.ts:12`,
  `__tests__/hooks/forcePublishRule.test.ts:10-11` and `__tests__/scheduler/schedulePublish.test.ts:11`.
  Their behaviour does not change.
- `api-workflows/__tests__/registration.test.ts`, in the case "registers every workflows abstraction
  once (D18)" (line 98): add `toHaveLength(1)` checks for `ApprovedReviewPublishRule`,
  `ForcePublishMarkers`, `ScheduledPublishRun` and `CandidateFolderReadRules`. Per AGENTS.md, this
  proves the composition root registers them.
- No new test files.

## 5. Risks and out of scope

- **Double registration.** If a CMS registration is left behind, `resolveAll` returns two rules.
  The registration test catches this.
- **Scope.** `ForcePublishMarkers` and `ScheduledPublishRun` must stay per request. They hold
  `AsyncLocalStorage`, so a process singleton would still be safe, but don't change the scope while
  moving them.
- **Out of scope:**
  - Deduplicating `OverrideReviewOnForced*` and the `Block*WhileInReview` hooks (O6).
  - Whether `WbPageReviewNamespace` is still needed.
  - Merging the three `AsyncLocalStorage` flag classes (O7 drops that item).

## 6. Verification

```bash
yarn build -p @webiny/api-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-website-builder-workflows --safe-replace 2>&1 | tail -30

WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/publishRule/ForcePublishMarkers.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/registration.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows/__tests__/hooks/forcePublishRule.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows/__tests__/hooks/forcePublishMarking.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows/__tests__/scheduler/schedulePublish.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-website-builder-workflows/__tests__/hooks/forcePublishPage.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-website-builder-workflows/__tests__/scheduler/schedulePagePublish.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-website-builder-workflows/__tests__/target/WbPageAccess.test.ts 2>&1 | tail -50

# No source or test imports the old locations (expect no output).
grep -rnE "api-headless-cms-workflows/features/(publishRule/(ApprovedReviewPublishRule|ForcePublishMarkers|ScheduledPublishRun)|target/(FolderReadRule|CandidateFolderReadRules))|CmsWorkflows/(ApprovedReviewPublishRule|ForcePublishMarkers|ScheduledPublishRun)" packages --include=*.ts | grep -v /dist/
ls packages/api-headless-cms-workflows/src/features/publishRule   # only the two OpenForcePublishScope decorators
```

Run tests one at a time, each without a skip count. A run that reports `N skipped` did not set the
storage flag.

## Review corrections (apply these; they override the text above)

1. The api-workflows test context registers no ACO, and `CandidateFolderReadRules` depends on `FolderLevelPermissions`, `GetDefaultPermissions`, `GetFlpUseCase` (`CandidateFolderReadRules.ts:2-4`), so resolving it there throws. Drop `CandidateFolderReadRules` from the api-workflows `registration.test.ts` bullet. Instead, in `api-headless-cms-workflows/__tests__/registration.test.ts`, case "registers one cms adapter port…" (line 77), add `expect(container.resolveAll(CandidateFolderReadRules)).toHaveLength(1)`; add that test file to §6.
2. Step 5: "its comment and registration (lines 34-35)" (line 34 is the "shared with the Website Builder adapter" comment).
3. Step 6, WB `hooks/feature.ts:49-51`: replacement comment `// Scheduling a page publish needs what publishing needs (the workflows engine registers the rule); without the scheduler nothing is decorated.`
4. Step 3: `WorkflowsFeature` is "registered in the request's tenant scope (`registerApiTenantScope`)", not "in the request container"; the singleton still lives for one request.
