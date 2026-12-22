# O3 — Split `WorkflowEditorPresenter`; step form reads presenters through DI

Rules: `presenter-owns-component-state`, `services-through-di-not-react-context`,
`admin-use-cases-return-result`, `no-free-standing-helpers`, `one-class-per-file`,
`no-backwards-compat`.

## 1. Problem

The finding is confirmed.

- `packages/workflows/src/admin/editor/presentation/editor/WorkflowEditorPresenter.ts` is 2,133
  lines. It has 15 dependencies (`:2116-2132`) and implements a 54-member interface
  (`abstractions.ts:271-353`). One class holds six concerns:

  | Concern                                           | Public members                                                                                                                                                                                                                                                      | Private region (lines)                                              |
  | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
  | Model panel                                       | `setSearch`, `setWorkflowFilter`, `loadMore`, `retryModels`, `createWorkflowForModel`, `requestDeleteWorkflowForModel`, `selectModel`                                                                                                                               | `buildPanel` 1012, `applySearch`…`applyModelsFailure` 1200-1268     |
  | Config option lists                               | `retryOptions`, `getOptions`                                                                                                                                                                                                                                        | `buildOptionsBanner` 1079, `loadOptions`…`applyAiOptions` 1273-1333 |
  | Teams, users, target members, folders, references | `getTeamOptions`, `searchTeams`, `retryTeams`, `getReferences`, `getReferencesStatus`, `retryReferences`, `getUserOptions`, `searchUsers`, `retryUsers`, `getTargetMemberOptions`, `searchTargetMembers`, `retryTargetMembers`, `getFolderOptions`, `getFolderType` | 1421-1460, 1798-2115                                                |
  | Draft and steps                                   | `createWorkflow`, `setName`, `addStep`, `moveStep`, `requestDeleteStep`, `getStep`, `updateStep`, `openStep`, `closeStep`, type picker                                                                                                                              | 1134-1200, 1464-1477                                                |
  | Save, delete and dialogs                          | `save`, `retrySave`, `requestDelete`, `confirmDialog`, `cancelDialog`, `dismissBanner`, `reloadDuplicate`                                                                                                                                                           | 1477-1800                                                           |
  | Routing inspection                                | `inspectRouting`, `resolveInspectionNames`                                                                                                                                                                                                                          | 824-875                                                             |

- The step drawer hands presenter state to the field renderers through a React context:
  - `stepForm/StepFormOptionsContext.ts:4` is a `createContext`.
  - `stepForm/useStepFormOptions.ts:5` is a `useContext` hook.
  - `stepDrawer/StepDrawer.tsx:67` calls `buildStepFormOptions(vm, presenter)` on every render,
    and `:77` provides `<StepFormOptionsContext.Provider value={formOptions}>`.
  - The value comes from the `formOptions` getter on `StepDrawerPresenter`
    (`stepDrawer/abstractions.ts:130`, `StepDrawerPresenter.ts:212-352`). That getter rebuilds
    the same object with callbacks from a `StepDrawerSource` (`stepDrawer/abstractions.ts:31-69`).
    The source is the editor presenter itself, passed as a prop:
    `WorkflowEditorView.tsx:66` renders `<StepDrawer source={presenter} …/>`.
  - Eleven renderers and `StepDrawerTabsRenderer.tsx` call `useStepFormOptions()`, and so does
    `testing/renderStepFormField.tsx:28`.

  This is exactly what `services-through-di-not-react-context` forbids.

- The per-app adapter I/O throws, and the presenter catches it.
  `WorkflowEditorAppAdapter.listFolders` (`editor/WorkflowEditorAppAdapter.ts:39`) calls
  app-aco's `ListFoldersGateway` directly (`CmsWorkflowEditorAppAdapter.tsx:56`), so the
  presenter wraps it in `try/catch` (`WorkflowEditorPresenter.ts:1829-1843`). That breaks "no
  try/catch around a use case; gateways only below a repository".
- `init()` (`:385-390`) is wrapped too. It is not a real I/O failure: the CMS adapter calls
  `ListModelsUseCase.execute()`, which returns a `Result`
  (`app-headless-cms/src/features/model/listModels/abstractions.ts:55`). The WB adapter does
  nothing. The `try/catch` is dead defence.

## 2. Approach

Split the presenter into four presenters, each registered as a singleton DI feature, and reached
with `useFeature` by every component that needs it:

1. **`ModelPanelPresenter`**: the model list (rows, cursor, search with debounce, filter, loading,
   load more, failure).
2. **`EditorOptionsPresenter`**: the config lists (step types, automations, transports, AI models,
   AI tools), their load and retry, and the options banner.
3. **`ReferenceOptionsPresenter`**: teams, users, target members, folders, and the resolved
   `RuleReferences`, with their searches, retries and statuses.
4. **`WorkflowEditorPresenter`** (what is left): status, the draft and its steps, the type picker,
   save, delete, dialogs and banners, routing inspection. It depends on the other three
   abstractions and coordinates them. For example, on model open it calls
   `referenceOptions.reset(context)` and `options.load(namespace)`.

The step drawer and the field renderers read 2 and 3 with `useFeature`. They read their own state
(`ruleErrors`, `ruleIssues`, `testRouting`, `assignment`) from `StepDrawerPresenterFeature`, which
is already a singleton. `StepFormOptionsContext`, `useStepFormOptions`, `buildStepFormOptions`, the
`formOptions` getter and the `StepFormOptions` aggregate type are deleted.

`StepDrawerSource` shrinks to the draft operations (`getStep`, `updateStep`, `getStepFieldErrors`,
`setOpenStepEdited`, `isStepReadOnly`, `isSaving`, `getStepWarnings`, `inspectRouting`,
`resolveInspectionNames`, `getNamespace`, `getModelId`, `closeStep`). The drawer gets it by
depending on the `WorkflowEditorPresenter` abstraction in DI, instead of a `source` prop.

Folder listing moves behind the existing app gateway:

- Add `listFolders({ modelId })` to `IWorkflowEditorAppGateway`. Each app implements it with
  app-aco's `ListFoldersGateway`, which throws `GatewayError`.
- Add `listFolders` to `WorkflowEditorGateway`, `WorkflowEditorRepository` (returning
  `Result.fail(DomainError.from(error))`) and a new `ListAppFoldersUseCase`, mirroring
  `useCases/folderExists`.
- `ReferenceOptionsPresenter` checks `result.isFail()`.
- `WorkflowEditorAppAdapter.listFolders` is deleted. `init()` loses its `try/catch`, and the
  adapter contract says it never rejects.

**Lifetime.** Today the editor presenter is transient (`presentation/editor/feature.ts:5`, "every
`useFeature` resolve is a new presenter"). Shared sub-presenters need one instance per editor
session. Make all four singletons, like `StepDrawerPresenter`. `WorkflowEditorPresenter.dispose()`
already runs on view unmount, so it calls `dispose()` on the three it owns, and each `dispose()`
resets state, as `presenter-owns-component-state` requires. The CMS and WB editors never mount at
the same time (they are separate routes).

Alternatives considered:

- Keep one presenter and only remove the context, with renderers reading
  `useFeature(StepDrawerPresenterFeature).presenter.formOptions`: smallest diff, but it leaves the
  2,133-line class and the callback-carrying `formOptions`. Rejected as the end state. It is
  usable as phase 1 if the split stalls.
- Make the sub-presenters child objects created by the editor, not DI: then renderers can't reach
  them without a context. Rejected.
- One `StepFormOptionsPresenter` merging 2 and 3: about 650 lines. Rejected; the config lists and
  the reference lists load and fail independently.

**DECISION NEEDED: presenter lifetime.** Recommendation: all singletons, reset on `dispose()`. The
alternative is to keep the editor transient and register the sub-presenters `inSingletonScope()`
anyway. It works, but the editor and its parts then have different lifetimes for no reason. The
recommendation changes the R212 note in `feature.ts`. Tests that resolve two editors from one
container must build a fresh container each time. `testing/editorPresenterSetup.ts` already builds
one per test; verify.

## 3. Steps

Each phase builds and is committed on its own.

### Phase 1 — Folder listing through the gateway (≈ 14 files touched, +3 new, −1 test)

1. `editor/appGateway/IWorkflowEditorAppGateway.ts`: add `listFolders(params: ListFoldersParams): Promise<AppFolder[]>`
   with `ListFoldersParams { modelId: string | null }`. It throws `GatewayError`, which
   `ListFoldersGateway` already throws, and it is not envelope-wrapped. Document that beside
   `folderExists`.
2. `editor/gateway/abstractions.ts` and `WorkflowEditorGateway.ts`: add `listFolders(params)`. It
   routes by `params.app` and passes the call through.
3. `editor/repository/abstractions.ts` and `WorkflowEditorRepository.ts`: add
   `listFolders(params): RepositoryReturn<AppFolder[]>`, with the same `try/catch` →
   `DomainError.from` as `folderExists`.
4. New `editor/useCases/listAppFolders/{abstractions.ts,ListAppFoldersUseCase.ts,feature.ts}`, a
   copy of the `folderExists` shape. Register it in `editor/feature.ts`.
5. Move `AppFolder` from `editor/WorkflowEditorAppAdapter.ts` to `editor/domain/types.ts`. Update
   its imports (`grep -rl "WorkflowEditorAppAdapter.js" | xargs grep -l AppFolder`, including
   both app packages).
6. In `app-headless-cms-workflows` and `app-website-builder-workflows`, move `listFolders` from
   `features/editorMounting/*WorkflowEditorAppAdapter.tsx` to each app's
   `IWorkflowEditorAppGateway` implementation (`grep -rl "WorkflowEditorAppGateway.createImplementation"`).
   - The gateway gains `ListFoldersGateway` as a dependency.
   - Drop `ListFoldersGateway` from the adapters' dependencies.
   - Move the `container.register(ListFoldersGqlGateway)` line from
     `editorMounting/feature.ts` to the feature that registers the app gateway.
7. Remove `listFolders` from `WorkflowEditorAppAdapter`. Change the `init()` doc to "never
   rejects".
8. In `WorkflowEditorPresenter`:
   - `fetchFolders` (`:1822-1843`) calls `ListAppFoldersUseCase` and branches on `isFail()`.
   - Delete the `try/catch` at `:385-390`.
   - Add `ListAppFoldersUseCase` to the dependencies. That makes 16 for now; phase 2 removes most
     of them.
9. Tests:
   - `testing/fakeEditorAppAdapter.ts` loses `listFolders`.
   - `testing/fakeWorkflowEditorAppGateway.ts` gains it.
   - Move the folder cases in `WorkflowEditorPresenter.references.test.ts` to stub the use case.
   - Copy `FolderExistsUseCase.test.ts` to `ListAppFoldersUseCase.test.ts` with two cases (ok,
     gateway error becomes `DomainError`).
   - Move the folder cases of `CmsWorkflowEditorAppAdapter.test.tsx` to the CMS gateway test.

### Phase 2 — Extract the three presenters (≈ 30 files touched, +9 new, presenter −~900 lines)

For each new presenter, create `abstractions.ts` (interface, `IXViewModel`, token), `XPresenter.ts`
(`makeAutoObservable`, `dispose()` that resets) and `feature.ts` (`inSingletonScope()`, `resolve`
returns `{ presenter }`), under `editor/presentation/`:

1. `modelPanel/`, `ModelPanelPresenter`.
   - Dependencies: `ListWorkflowModelsUseCase`.
   - State: `rows`, `cursor`, `search`, `workflowFilter`, loading and error flags, the search timer.
   - Commands: `init(app)`, `setSearch`, `setWorkflowFilter`, `loadMore`, `retry`,
     `markBound(modelId, bound)`, `markUnsaved(modelId, unsaved)`, `select(modelId)`, `dispose`.
   - `vm` is `ModelPanelVm`, moved from the editor's `abstractions.ts:54-69`.
   - Move `buildPanel`, `applySearch`, `loadModels`, `beginModelsLoad`, `applyModelsPage` and
     `applyModelsFailure`, plus `toHasWorkflow` (`:136`), `buildModelRowVms.ts` and the
     `MODEL_PAGE_SIZE`, `MODELS_FAILURE_MESSAGE` and `SEARCH_DEBOUNCE_MS` constants.
   - `createWorkflowForModel`, `requestDeleteWorkflowForModel` and `selectModel` stay on the
     editor, because they open dialogs and touch the draft. `ModelPanel.tsx` calls those on the
     editor and reads `vm` from the panel presenter.
2. `editorOptions/`, `EditorOptionsPresenter`.
   - Dependencies: the five `List*UseCase` config use cases.
   - Commands: `load(namespace)`, `retry()`, `dispose()`.
   - `vm`: `{ stepTypes, automations, transports, aiModels, aiTools, banner }` as `OptionList`s
     plus `OptionsBannerVm`.
   - Move `loadOptions`, `beginOptionsLoad`, `applyCoreOptions`, `applyAiNotRequested`,
     `applyAiOptions`, `buildOptionsBanner` and `optionLists.ts`.
3. `referenceOptions/`, `ReferenceOptionsPresenter`.
   - Dependencies: `ListWorkflowTeamsUseCase`, `ListWorkflowUsersUseCase`,
     `ListAppFoldersUseCase`, `FolderExistsUseCase`.
   - Commands: `reset(context: { app; modelId; draft })`, `searchTeams`, `retryTeams`,
     `searchUsers`, `retryUsers`, `searchTargetMembers`, `retryTargetMembers`, `retryReferences`,
     `resolveFor(draft)`, `dispose`.
   - `vm`: `{ teams, users, targetMembers(stepTeamIds) is a method, folders, folderType, references, referencesStatus }`.
   - Move `:1421-1460` and `:1798-2115`, `mergeTeams` (`:124`) as a private static, and the
     helper files `chunkIds.ts`, `partitionResults.ts`, `collectTeamIds.ts` and `getMemberKey.ts`.
     They become private statics on this class or methods on `RuleReferences` (O2 phase 7).
   - Delete the helper files.
4. `WorkflowEditorPresenter`:
   - It depends on the three new abstractions plus `GetWorkflowUseCase`, `StoreWorkflowUseCase`,
     `DeleteWorkflowUseCase`, `InspectRoutingUseCase`, `IdentityContext` and
     `WorkflowEditorToasts`: 9 dependencies, down from 15.
   - `vm.panel` and `vm.optionsBanner` are removed from `IWorkflowEditorViewModel`; components
     read them from their own presenter.
   - Remove the 17 moved members from `IWorkflowEditorPresenter`.
   - `dispose()` calls the three `dispose()`s.
5. Components:
   - `ModelPanel.tsx` uses `useFeature(ModelPanelPresenterFeature)`.
   - `WorkflowEditorLayout`'s options banner uses `useFeature(EditorOptionsPresenterFeature)`.
   - `StepTypePicker` reads step types from `EditorOptionsPresenter`.
6. Tests. Rename instead of adding files:
   - `WorkflowEditorPresenter.models.test.ts` and `.filter.test.ts` become
     `modelPanel/ModelPanelPresenter.test.ts` (merged).
   - `.options.test.ts` becomes `editorOptions/EditorOptionsPresenter.test.ts`.
   - `.teams.test.ts`, `.teamSearch.test.ts` and `.references.test.ts` become
     `referenceOptions/ReferenceOptionsPresenter.test.ts` (merged).
   - Construct each presenter directly with fakes, as `createEditorPresenterSetup` does now.
     Split that setup into a small setup per presenter inside the same file, `testing/editorPresenterSetup.ts`.
   - Keep the other editor test files. Add one case to `WorkflowEditorPresenter.init.test.ts`:
     `dispose()` resets all three sub-presenters.

### Phase 3 — Step drawer and renderers through DI (≈ 20 files touched, 4 deleted)

1. `StepDrawerPresenter`:
   - Its dependencies become `WorkflowEditorPresenter`, `EditorOptionsPresenter` and
     `ReferenceOptionsPresenter`. Read them as abstractions; the drawer is a singleton, and so are
     they.
   - `open(stepId)` loses its `source` parameter. `StepDrawer` loses its `source` prop, and
     `WorkflowEditorView.tsx:66` becomes `<StepDrawer stepId={vm.openStepId} />`.
   - Delete the `formOptions` getter (`:212-352`) and the `formOptions` member of
     `IStepDrawerPresenter`.
   - Add to `vm` what only the drawer knows: `assignment: { stepTeamIds; strategy }`. `ruleErrors`,
     `ruleIssues` and `testRouting` are already on `vm`.
   - The callbacks become commands: `clearRuleError`, `setTestRequester`, `setTestFolder` and
     `runTest` already exist; add `selectAutomation(id)` (from `automations.select`).
   - `searchAiModels(q)` stays on the drawer only if it filters locally. Check `:290-300`; if it
     does, move it to `EditorOptionsPresenter`.
2. `StepDrawerSource` (`stepDrawer/abstractions.ts:31-69`): delete the interface. The drawer
   calls `WorkflowEditorPresenter.Interface` members directly, and the 15 list members are gone
   from that interface after phase 2.
3. Renderers (`stepForm/renderers/*.tsx`, `routingRules/RoutingRulesList.tsx`,
   `stepDrawer/StepDrawerTabsRenderer.tsx`): replace `useStepFormOptions()` with `useFeature` of
   the presenter that owns the slice:

   | Slice                                            | Owner                       |
   | ------------------------------------------------ | --------------------------- |
   | teams, users, targetMembers, folders, references | `ReferenceOptionsPresenter` |
   | transports, automations, aiModels, aiTools       | `EditorOptionsPresenter`    |
   | assignment, ruleErrors, ruleIssues, testRouting  | `StepDrawerPresenter`       |
   - Wrap each renderer in `createReactiveComponent` if it isn't already, so MobX tracks the read.
   - A list's `retry`/`search` callbacks become `presenter.retryTeams()` and similar calls.
   - Picker option mapping that lived in the getter (`toTeamPickerOption`, `toUserPickerOption`,
     `getAiModelOptions`, `getAutomationCards`) moves into the owning presenter's `vm`, so the
     `vm` stays render-ready.

4. Delete `stepForm/StepFormOptionsContext.ts`, `stepForm/useStepFormOptions.ts`,
   `stepDrawer/buildStepFormOptions.ts` and `buildStepFormOptions.test.ts`. Reduce
   `stepForm/StepFormOptions.ts` to the per-slice option types the presenters' `vm`s still use, or
   move those types into the owning presenter's `abstractions.ts` and delete the file.
   **Recommended: move and delete.**
5. Test harness:
   - `testing/renderStepFormField.tsx` drops the context provider. It registers fake presenters
     in a test container and renders inside the existing DI test wrapper, as
     `testing/fakeViewApp.tsx` does.
   - Remove `testing/createStepFormOptions.ts` and `testing/stepFormOptionsFixtures.ts`, and
     replace them with fake `vm` builders in the same two files, renamed.
   - Delete `testing/fakeStepDrawerSource.ts`; the drawer tests construct `StepDrawerPresenter`
     with a fake editor presenter.
   - Merge `StepDrawerPresenter.formOptions.test.ts` into the presenter tests that cover the moved
     slices, then delete it.

## 4. Tests

- Behaviour is unchanged except for the lifetime. Phase 2 moves tests into one test file per new
  presenter, and phase 3 changes the harness, not the assertions.
- New cases, only these:
  1. `ListAppFoldersUseCase`: a gateway error becomes a failed `Result` with `DomainError`.
  2. The editor's `dispose()` resets the panel, options and reference presenters, because they
     are singletons.
  3. One renderer test (`TeamsPickerRenderer`) proves a field renders from
     `ReferenceOptionsPresenter`'s `vm` with no context provider.
- Delete the tests of deleted code: `buildStepFormOptions.test.ts`,
  `StepDrawerPresenter.formOptions.test.ts` (after the merge) and the adapter folder cases.

## 5. Risks and out of scope

- **MobX reactivity.** Today renderers get a fresh object per drawer render. After the change they
  must observe the presenters directly. A renderer that is not reactive will stop updating, and
  the tests catch that only if they assert after a state change. Keep the existing
  "search narrows the list" renderer tests.
- **Singleton leak.** A presenter that is not reset in `dispose()` shows the last session's data.
  Test case 2 covers this.
- **Plugin pass.** `editorMounting/feature.ts` notes that the mounting component "renders in the
  plugin pass, where nothing may resolve a use case (R349, R354)". Moving `listFolders` to the
  gateway doesn't change what mounting resolves; it still resolves only the adapter. Keep it that
  way.
- **Ordering.** Do O2 phase 7 (`RuleReferences`) first. O6's editor dialog work touches the same
  presenter's dialog methods, so run O6 after this plan. O8 runs last.
- Out of scope: the 1,260-line `StepDrawerPresenter` itself (its per-step-type form logic moves
  in O2 phase 10); `WorkflowEditorViewPresenter.ts`; and moving `renderModelIcon` and
  `getFolderType` off the adapter (they are sync, pure and render-side).

## 6. Verification

```bash
yarn build -p @webiny/app-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-website-builder-workflows --safe-replace 2>&1 | tail -30

yarn test packages/workflows/src/admin/editor 2>&1 | tail -50
yarn test packages/workflows-cms/src/admin/features/editorMounting 2>&1 | tail -50
yarn test packages/workflows-wb/src/admin/features/editorMounting 2>&1 | tail -50
```

These must print nothing:

```bash
cd packages
grep -rlE "StepFormOptionsContext|useStepFormOptions|buildStepFormOptions|formOptions\b|StepDrawerSource" app-workflows/src
grep -rn "listFolders" app-headless-cms-workflows/src/features/editorMounting app-website-builder-workflows/src/features/editorMounting app-workflows/src/editor/WorkflowEditorAppAdapter.ts
grep -n "try {" app-workflows/src/editor/presentation/editor/WorkflowEditorPresenter.ts
grep -rn "createContext" app-workflows/src/editor
```

Size check: `wc -l app-workflows/src/editor/presentation/editor/WorkflowEditorPresenter.ts` should
be at most about 1,200, and the `dependencies` array should have 9 entries.

## Review corrections (apply these; they override the text above)

Singletons are safe (no screen mounts two editors; `init()` starts with `dispose()`). Conditions: each sub-presenter owns its tokens/timers and bumps them in its own `dispose`; only the editor's `dispose` cascades; components never dispose sub-presenters.

1. Phase 2: register the three new features in `app-workflows/src/app.tsx` next to line 40 (`WorkflowEditorPresenterFeature`); register `ListAppFoldersFeature` in `editor/feature.ts` (pattern at `:28`).
2. Phase 2 step 5: also update readers of moved state: `vm.panel` in `WorkflowEditorView.tsx:44`, `mounting/components/WorkflowEditorModelRouteSync.tsx:23`, `WorkflowEditorLayout.tsx:172`; `vm.optionsBanner` in `WorkflowEditorLayout.tsx:80-83`. Drop `retryModels`, `retryOptions`, `setSearch`, `setWorkflowFilter`, `loadMore` from the `components/WorkflowEditorViewPresenter.ts` Pick; update `testing/fakeEditorViewPresenter.ts` and `testing/createEditorViewModel.ts`; the five layout/view/route-sync tests then need a container.
3. Phase 3 step 5: use `review/testing/renderWithContainer.tsx` (not `testing/fakeViewApp.tsx`); `testing/drawerPresenterKit.ts:27-28` must register fakes of the editor, options and reference presenters.
4. Phase 3 lists: also `renderers/testRouting/useTestRoutingInputs.ts` and `StepDrawer.test.tsx` use `useStepFormOptions`. Deleting `StepFormOptions.ts` breaks 13 non-test users: `getReferenceSelection`, `getRuleTargetOptions`, `getTeamNames`, `getUnresolvedReferenceOption`, `isRestrictedFolder`, `getAutomationCards`, `createEmptyStepFormOptions` (delete it and its test), `countRuleErrors`, `RuleCard.tsx`, `RuleCardOptions.ts`, `getRuleFieldMessages.ts`, `FolderPickerControl.tsx`, `UserPickerControl.tsx`.
5. Phase 1 gateway: rewrite the `IWorkflowEditorAppGateway.ts:40-46` doc (every method resolves with an envelope), not only the note beside `folderExists`. The app gateway computes the folder type itself: CMS `cms:${modelId}` with `null` → `[]` (`CmsWorkflowEditorAppAdapter.tsx:52-62`), WB `wb:page`, then `buildAppFolders(folders, ROOT_FOLDER)`. Use-case params `{ app, modelId }`, type `ListAppFoldersParams`. Real paths: `features/editorGateway/{Cms,Wb}WorkflowEditorGateway/*.ts`, `features/editorGateway/feature.ts`.
6. Phase 1 tests: also `WbWorkflowEditorAppAdapter.test.tsx`, both `editorMounting/feature.test.ts`, both `*WorkflowEditorGateway.test.ts`; add `yarn test packages/app-{headless-cms,website-builder}-workflows/src/features/editorGateway` to §6.
7. Delete the "editor transient, sub-presenters singleton" alternative (a singleton drawer would capture a different editor instance) and the "verify" note (`editorPresenterSetup.ts:155` already builds a new Container per setup).

## Owner decision (2026-12-14)

Presenter lifetime: editor and sub-presenters are singletons, reset on `dispose()`.
