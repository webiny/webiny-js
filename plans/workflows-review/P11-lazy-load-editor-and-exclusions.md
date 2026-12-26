# P11 — Lazy-load the workflow editor and Reviewer exclusions screens

Rules: `presenter-owns-component-state`, `services-through-di-not-react-context`,
`one-component-per-file`, `no-backwards-compat`.

Order: last in the series, after O3 and O6. O3 splits `WorkflowEditorPresenter` into four singleton
presenter features and moves the step form onto `useFeature`. This plan moves exactly those
registrations into the lazy chunk, so it must see O3's final feature list. O6 doesn't touch the
editor, but it changes `app.tsx` registrations.

## 1. Problem

The finding holds. Its scope narrows to two screens.

- There is no `lazy(` or `import(` in `app-workflows`, `app-headless-cms-workflows` or
  `app-website-builder-workflows` (`grep -rnE "lazy\(|import\(" packages/app-*workflows*/src`).
  CMS lazy-loads its own model editor (`app-headless-cms/src/admin/RoutesConfig.tsx:25-45`).
- Every flag-on user loads the editor at boot. `WorkflowsAdminApp` imports and registers
  `WorkflowEditorPresenterFeature`, `StepDrawerPresenterFeature`, `WorkflowEditorConfig` (12 step
  form renderers) and the three exclusions presenter features (`app-workflows/src/app.tsx:19-25,38-56`).
  The route elements import the views (`editor/mounting/components/WorkflowEditorRoute.tsx:7`,
  `settings/mounting/ExclusionsSettings.tsx:7`).
- Non-test sizes: `editor/presentation` is 11,694 lines (`WorkflowEditorPresenter.ts` 2,133,
  `StepDrawerPresenter.ts` 1,260) and `settings/presentation` is 2,630. Both screens need the
  workflows `editor` permission (`WorkflowEditorRoute.tsx:25-37`, `ExclusionsSettings.tsx:16-21`).
  Most users never open them.

Scoped out:

- **`ReviewContentReviewsPage`.** Its list (`review/presentation/reviewList`, 2,465 lines) shares
  row and details code with the review bar and the widgets, which stay eager.
- **The editor and settings services.** They must stay at the root:
  - `CmsForcePublishTargetsPresenter` (role editor) depends on `ListWorkflowModelsUseCase` from
    `WorkflowEditorServicesFeature`
    (`app-headless-cms-workflows/src/features/forcePublish/CmsForcePublishTargetsPresenter.ts:4`).
  - `WorkflowsRolePermissions` uses `ForcePublishAppsFeature` from settings
    (`app-workflows/src/presentation/permissions/WorkflowsRolePermissions.tsx:15`).
  - Together they are about 1,400 lines.

## 2. Approach

Each screen's route element renders `<Suspense fallback={<OverlayLoader />}>` around a `lazy()`
screen component. The screen module registers that screen's presenter features and renders the
view.

`RegisterFeature` re-runs `feature.register` on every mount (`app-admin/src/components/RegisterFeature.tsx:19-28`).
The DI container appends a registration each time (`@webiny/di` `Container.register`), so a
route that remounts would stack registrations and lose singleton state. The screen therefore
registers once per container: a module-level `WeakSet<Container>` in one small component,
`RegisterFeaturesOnce`.

Alternative: mount the lazy registrations at the app root once a route first matches. Rejected:
the editor routes are declared by the CMS and WB packages, so the root can't know them without new
plumbing.

## 3. Steps

1. **`app-workflows/src/components/RegisterFeaturesOnce.tsx`** (new). It takes
   `features: FeatureDefinition<any, []>[]`, resolves `useContainer()`, and in `useMemo` registers
   each feature not yet recorded for that container. It records them in a module-level
   `const registered = new WeakMap<Container, Set<FeatureDefinition<any, []>>>()` and returns
   `null`. Comment why: "route elements remount; the container appends registrations".
2. **Editor screen.** Add `app-workflows/src/editor/mounting/components/WorkflowEditorScreen.tsx`
   with a default export.
   - It renders `<RegisterFeaturesOnce features={[...]} />` with the editor presenter features
     after O3: `ModelPanelPresenterFeature`, `EditorOptionsPresenterFeature`,
     `ReferenceOptionsPresenterFeature`, `WorkflowEditorPresenterFeature` and
     `StepDrawerPresenterFeature`.
   - It then renders `<WorkflowEditorConfig />` and `<WorkflowEditorRouteView {...props} />`.
   - Props are `WorkflowEditorRouteViewProps`.
3. In `WorkflowEditorRoute.tsx`:
   - Replace the `WorkflowEditorRouteView` import with
     `const WorkflowEditorScreen = lazy(() => import("./WorkflowEditorScreen.js"));`
     (webpack chunk name `workflow-editor`).
   - Render it inside `<Suspense fallback={<OverlayLoader />}>` where `content` is built.
4. **Exclusions screen.** Add `app-workflows/src/settings/mounting/ExclusionsScreen.tsx` with a
   default export. It registers `ExclusionsPagePresenterFeature`,
   `ExclusionDialogPresenterFeature` and `RemoveExclusionDialogPresenterFeature` once, then renders
   `<ExclusionsPage />`. In `ExclusionsSettings.tsx`, lazy-import it (chunk
   `workflow-exclusions`) in place of `<ExclusionsPage />`, inside `Suspense`.
5. **`app.tsx`.** Delete the `RegisterFeature` lines and imports of every feature moved in steps 2
   and 4, and the `<WorkflowEditorConfig />` line. `WorkflowEditorServicesFeature`,
   `WorkflowSettingsServicesFeature` and `WorkflowConfigServicesFeature` stay.
6. **Check that nothing else resolves a moved abstraction:**
   `grep -rn "WorkflowEditorPresenter\b\|StepDrawerPresenter\b\|ExclusionsPagePresenter\|ExclusionDialogPresenter\|RemoveExclusionDialogPresenter\|ModelPanelPresenter\|EditorOptionsPresenter\|ReferenceOptionsPresenter" packages/app-*/src | grep -v "/editor/\|/settings/\|\.test\."`
   must be empty.
   - `CmsWorkflowEditorAppAdapter.tsx` and `WbWorkflowEditorAppAdapter.tsx` stay eager. Confirm
     they import only abstractions and types from `@webiny/app-workflows/editor`, not presenters
     or components.
7. **Field renderers.** `WorkflowEditorConfig` registers through `ConnectToProperties name="AdminConfig"`
   (`app-admin/src/config/AdminConfig/FieldRenderer.tsx:15-27`), so registering from the lazy
   screen should reach the same tree.
   - Verify manually: open a step drawer on the first visit and check that the custom renderers
     (teams picker, routing rules) render.
   - If they don't, keep `<WorkflowEditorConfig />` in `app.tsx` and accept the renderers in the
     main chunk. After O3 they import the presenter feature files, so record the size cost in the
     PR.

## 4. Tests

- Add no new test file. `RegisterFeaturesOnce` is covered by the route tests below.
- Find the tests that render `WorkflowEditorRoute`, `ExclusionsSettings` or `WorkflowsAdminApp`:
  `grep -rl "WorkflowEditorRoute\|ExclusionsSettings\|WorkflowsAdminApp" packages/app-*/src --include=*.test.tsx`.
  - Make their assertions async (`findBy…`): the screen now appears after `Suspense`.
  - In one editor route test, unmount and remount the route, and assert that the editor
    presenter keeps its state (same singleton). This proves the register-once guard.
- `app-headless-cms-workflows/src/index.test.tsx` and `app-website-builder-workflows/src/index.test.tsx`
  assert registrations from the composition root. Update the moved features' expectations: they
  are registered only after the screen renders.

## 5. Risks and out of scope

- **First open.** The editor shows an `OverlayLoader` for one chunk fetch.
- **Registration timing.** Code that resolves a moved presenter before the screen mounts would
  throw "No registration found". Step 6 guards this.
- **Hot reload / tests with a fresh container.** The `WeakMap` is keyed by container, so a new
  container registers again.
- **Measuring.** There is no bundle analyser in the package build. Measure in a project build of
  the admin app: compare the main chunk size before and after, and confirm that
  `workflow-editor` and `workflow-exclusions` chunks exist. Put the numbers in the PR.
- Out of scope: lazy-loading the review list, the review details drawer and the services
  (see §1).

## 6. Verification

```bash
yarn build -p @webiny/app-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-website-builder-workflows --safe-replace 2>&1 | tail -30
yarn test packages/app-headless-cms-workflows/src/index.test.tsx 2>&1 | tail -50
yarn test packages/app-website-builder-workflows/src/index.test.tsx 2>&1 | tail -50
# plus each route test file found in §4, one at a time
grep -n "WorkflowEditorPresenterFeature\|StepDrawerPresenterFeature\|ExclusionsPagePresenterFeature\|WorkflowEditorConfig" packages/app-workflows/src/app.tsx   # expect no output (unless step 7 fallback)
grep -rn "import(" packages/app-workflows/src/editor/mounting packages/app-workflows/src/settings/mounting   # expect the two lazy imports
```

## Review corrections (apply these; they override the text above)

DI claim verified (`@webiny/di` 2.0.0 appends registrations; each remount builds a new singleton and the old ones stay referenced by the container).

1. Use `WeakMap<Container, Set<FeatureDefinition>>` in §2 and step 1; reason: "each remount appends a registration and builds a new singleton; the old ones stay referenced by the container."
2. Make it a hook `useRegisterFeaturesOnce(features)` called first in each screen (registration provably precedes the screen's own `useFeature` calls), not a component.
3. Risk: route elements render inside `<Providers>` (`app/src/App.tsx:136-145`), including `TenancyProvider`'s child container (`TenancyProvider.tsx:29-33`); `WorkflowsAdminApp` likely registers in the root container (`App.tsx:135`, unverified). Moved presenters then live in the tenant child container; nothing at root may resolve them (step 6 grep must stay empty). Verify this.
4. §4: the composition-root assertions are `app-workflows/src/app.test.tsx:408-529`; move those cases to `WorkflowEditorRoute.test.tsx` and `ExclusionsSettings.test.tsx`; `app.test.tsx` asserts the features are not registered by `WorkflowsAdminApp`. §6 runs those files plus `app.cleanup.test.tsx`, not the cms/wb `index.test.tsx`.
5. Remount test: assert the same presenter instance (`toBe`) across the remount.
6. Order: independent of O3 and O6. Before O3, the editor list is `WorkflowEditorPresenterFeature` and `StepDrawerPresenterFeature`; O3 phase 2 then registers its new features in `WorkflowEditorScreen.tsx` instead of `app.tsx` (update O3 accordingly).
