# Implementation plan: workflows force publish as a permission

Design: `plans/workflows-force-publish-permission.md`. Branch: `bruno/refactor/workflows-exempt-2026-12-11`.

## Ground rules

- Read every rule in `ai-context/code-style/` before editing. In particular: no free-standing
  helpers, domain holds objects not functions, no container as a service locator, one import per
  line, comments end with a period, no backwards compatibility.
- **Minimal footprint.** New files only where a rule requires one (the value objects). Tests: change
  the existing test files whose behaviour changes, delete tests of deleted code, and add only the
  cases listed below, inside existing test files. No new test files, no new fixtures beyond what a
  listed case needs.
- Each phase must build and pass its packages' tests on its own. Commit per phase.

## Phase 1: the permission on the API, additive (`packages/api-workflows`)

1. `src/types.ts`: add `forcePublish?: WorkflowsForcePublishScopeData[]` to
   `IWorkflowsSecurityPermission`, with `WorkflowsForcePublishScopeData { app: string; targets: string[] }`.
2. New value object `src/domain/permissions/ForcePublishScope.ts`: private constructor,
   `static from(data)`, `matches(namespace): boolean` (same logic as `matchesPublishingOverride`:
   whole-app prefix, `"*"` or exact target). This is the only new source file in the API.
3. `WorkflowsPermissions`: add `canForcePublish(namespace)` to the abstraction and implementation.
   `isFullAccess()` first, then any `workflows` entry with a scope that matches. A throw propagates.
4. Add `canForcePublish` to every other implementation and literal of `WorkflowsPermissions`:
   - `api-headless-cms-workflows/__tests__/__helpers/ThrowingWorkflowsPermissions.ts`
   - `api-website-builder-workflows/__tests__/__helpers/ThrowingWorkflowsPermissions.ts`
   - object literals in `api-workflows/__tests__`: `config/ListWorkflowTeams.test.ts`,
     `ListWorkflowUsers`, `ListWorkflowAiTools`, `WorkflowSettingsForEditor`,
     `ListAutomationDefinitions`, `ListWorkflowStepTypes`, `ListWorkflowNotificationTransports`,
     `permissions/WorkflowEditorAccess.test.ts`
   - `ai-powerups/__tests__/__helpers/FakeWorkflowsAccess.ts`
5. Tests: turn `__tests__/domain/matchesPublishingOverride.test.ts` into the `ForcePublishScope`
   test (same cases). Add to the existing `WorkflowsPermissions` test, if there is one, the cases:
   full access, matching scope, non-matching scope, no flag. If none exists, cover these through the
   Phase 2 rule tests instead of a new file.

## Phase 2: the publish rule (`packages/api-headless-cms-workflows`)

The rule exists only here; Website Builder uses it through `RequireApprovedReviewOnPagePublish`.

1. `ApprovedReviewPublishRule`:
   - Depend on `WorkflowsPermissions` instead of `PublishingOverridePolicy`.
   - `mayForcePublish` keeps every guard and adds `identityContext.isAuthorizationEnabled()`. The
     identity condition: `!identity.isAnonymous() && (identity.isAdmin() || identity.type === "api-key")`.
   - Then `canForcePublish(namespace)`; true marks and passes as today. A throw propagates (fails closed).
   - Remove the `settingsPersistence` error, the `IScheduleActionErrors.settingsPersistence`
     augmentation and its import. Update doc comments that mention the list.
2. Test setup (CMS and WB `__tests__/__helpers/engine.ts`): grant force publish through permissions
   (`createTestContext({ identity, permissions })`, `createApiKeyIdentity(permissions)`), not through
   saved `publishingOverrides`. Permission lists that should force publish carry CMS / Website Builder
   rights plus `{ name: "workflows", forcePublish: [...] }`.
3. Tests that expect a block as the default full-access identity now need a non-full-access
   identity (CMS / WB rights plus `{ name: "workflows", editor: true }`):
   `api-headless-cms-workflows/__tests__/hooks/publishAndMove.test.ts`,
   `api-website-builder-workflows/__tests__/target/WbPageAdapter.test.ts`,
   `api-website-builder-workflows/__tests__/graphql/pagePublishBlocked.test.ts`, and any other test
   that fails for this reason.
4. Rewrite `hooks/forcePublishRule.test.ts`, `hooks/forcePublishMarking.test.ts` (CMS) and
   `hooks/forcePublishPage.test.ts` (WB) to the permission. New cases, added to
   `forcePublishRule.test.ts` only:
   - an API key with a matching scope publishes; the review becomes overridden;
   - an API key without the flag is blocked;
   - a scope for another model is blocked;
   - inside `withoutAuthorization` a full-access identity is still blocked;
   - a throwing permission read fails the publish (existing `throwOnWorkflowsPermissions` helper).
     The scheduler tests keep asserting that scheduling needs an approved review.

## Phase 3: delete the list, API and app together

One commit, because the app's settings query must stop asking for the GraphQL field when it goes.

**API (`packages/api-workflows`)**

- Remove `publishingOverrides` from `domain/settings/types.ts`, `settings.model.ts`,
  `WorkflowSettingsValidator.ts`, `WorkflowSettingsEntryMapper.ts`, `WorkflowSettingsRepository.ts`,
  `SaveWorkflowSettingsUseCase.ts`. Delete `domain/settings/matchesPublishingOverride.ts`.
- Delete `features/settings/PublishingOverridePolicy/` and `features/config/GetMyPublishingOverrides/`,
  and their registration in `WorkflowsFeature.ts`.
- `WorkflowsSchemaFactory.ts`: remove the override type, input, settings field and input field, list
  response, `listMyPublishingOverrides` and its resolver and mapping.
- Tests: delete `settings/PublishingOverridePolicy.test.ts`, `config/MyPublishingOverrides.test.ts`;
  trim overrides from `settings/WorkflowSettings.test.ts`, `config/WorkflowSettingsForEditor.test.ts`,
  `domain/WorkflowSettingsValidator.test.ts`, `graphql/workflowsSchema.test.ts`,
  `__helpers/FakeWorkflowSettings.ts`.

**App (`packages/app-workflows`)**

- `src/types.ts`: the same `forcePublish` scope on `IWorkflowsSecurityPermission`.
- New value object `src/domain/permissions/ForcePublishPermission.ts`:
  `static fromIdentity(identity)` reads `workflows.*` (pattern-matched, so `*` counts) and every
  `workflows` entry's `forcePublish`; `allows(namespace): boolean`. It replaces the local
  `matchesPublishingOverride`. Its cases are covered by `TargetReviewPresenter.test.ts`, not a new test file.
- `TargetReviewPresenter`: compute `canForcePublish` with
  `ForcePublishPermission.fromIdentity(this.identityContext.getIdentity()).allows(namespace)`
  (it already injects `IdentityContext`). Drop the `PublishingOverridesRepository` dependency and
  its `load()` step.
- Identity fakes without permission methods get `getPermission` / `getPermissions`:
  `TargetReviewPresenter.test.ts`, `ReviewBar.test.tsx`, `EditorReviewSession.test.ts`.
- Delete from `review/publishingOverrides/`: `gateway/`, `repository/`, `dto.ts`,
  `matchesPublishingOverride.ts` and their tests. Keep `components/`, `constants.ts`,
  `forcePublishCopy.ts`. Delete `review/testing/FakePublishingOverridesRepository.ts`.
- Settings client: drop `publishingOverrides` from `settings/gateway/settingsFields.ts`, `dto.ts`,
  `mapWorkflowSettings.ts`, `toWorkflowSettingsDto.ts`, `settings/domain/types.ts`, and from the
  fixtures and tests that carry override rows (`fakeUpdateWorkflowSettingsUseCase.ts`,
  `GetWorkflowSettingsUseCase.test.ts`, `UpdateWorkflowSettingsUseCase.test.ts`, the exclusion page
  and dialog presenter tests).
- Settings page: delete `settings/mounting/ForcePublishSettings.tsx`, `ForcePublishRoute`,
  `settings/presentation/forcePublishPage/`, `forcePublishDialog/`, `removeForcePublishDialog/`,
  their registrations in `src/app.tsx` and the references in `app.test.tsx`. Move
  `createFakeForcePublishApp` out of `settings/testing/forcePublishFixtures.ts` (needed by the role
  editor tests), then delete the fixtures file. Keep `settings/apps/abstractions.ts`; drop
  `describeTargets` (its only user was the page) and update doc comments that mention the page.

**Other apps**

- `app-website-builder-workflows/src/Components/PagesList/PageBulkPublishGate.test.tsx`: replace the
  `PublishingOverridesRepository` registration; the listed-user case becomes an identity with the permission.
- `app-website-builder-workflows/src/index.test.tsx`: drop the dead `ForcePublishSettings.js` mock.
- CMS / WB `forcePublish/feature.ts` and app classes: update comments; drop `describeTargets`.

## Phase 4: role and API key editor (`packages/app-workflows`)

- `domain/permissions`: `WorkflowsAccess` gets `forcePublish: WorkflowsForcePublishScopeData[] | null`
  (`null` = unticked). `readWorkflowsAccess` reads it, `changeWorkflowsAccessLevel` clears it like the
  booleans, `writeWorkflowsAccess` adds `forcePublish` to `OWNED_KEYS` and writes it only for Custom
  when ticked. `workflowsAccessCopy` gets the label and help text.
- The apps reach the component through DI, not the container: a feature whose `resolve` hook returns
  `container.resolveAll(ForcePublishApp)` (reuse an existing feature if one already exposes them),
  read with `useFeature`.
- `WorkflowsRolePermissions`: a "Force publish" checkbox under Custom. Ticking it writes one scope per
  app with `["*"]`; each app's `TargetsRenderer` edits its scope. No `useState`: the permission value
  is the state, as for the other controls. `onChange` still runs only on user action.
- `WbForcePublishTargets` (`app-website-builder-workflows`): stop rewriting the value on mount;
  `["*"]` is valid and shows as pages.
- Tests: extend the existing `domain/permissions/*.test.ts` and `WorkflowsRolePermissions*.test.tsx`
  (wrap in `DiContainerProvider` with fake apps). Cases: tick writes scopes, untick removes them,
  level change clears them, narrowing an app's targets.

## Phase 5: e2e (type-check only, not run)

- `e2e/tests/workflows/support/workflow.ts`: replace `savePublishingOverrides` with a helper that
  grants a role `{ name: "workflows", forcePublish: [...] }`.
- `forcePublish.e2e.ts`: use it.
- `publishGuard.e2e.ts` and `rejectAndCancel.e2e.ts` run as a full-access admin and expect a block:
  run those steps as a role without force publish.

## Verification

1. After each phase: `yarn build -p` for its packages, then their test suites, one package at a time.
2. `grep -rn "publishingOverrides\|PublishingOverridePolicy\|listMyPublishingOverrides\|GetMyPublishingOverrides" packages e2e --include=*.ts --include=*.tsx`
   (outside `dist`) returns nothing. The kept `review/publishingOverrides/components` folder is expected.
3. CLAUDE.md pre-commit steps before each commit.
