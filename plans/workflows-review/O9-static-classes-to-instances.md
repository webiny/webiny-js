# O9 — Static-only classes with a subject become instance objects

Rules: `domain-is-objects-not-helpers`, `value-objects-for-derived-values`, `no-free-standing-helpers`,
`no-stateless-private-methods`, `one-class-per-file`, `no-backwards-compat`.

Order: after O2 and O8 (landed), before the deep test pass. Owner decision (2026-12-15): a class that works on one
subject becomes an instance value object; a pure mapper or factory with no subject stays static.

## 1. Problem

O2 moved the helpers onto classes, but in many every member is `static` and every method takes the same subject as
its first argument, so the rule still lives beside the data. Callers repeat the subject
(`WorkflowEditorPresenter.ts:676-678` calls `EditorStepDraft.summary/details/warnings(step, context)` three times);
related methods take arguments in opposite orders (`RuleIssues.countErrors(errors, issues)` `RuleIssues.ts:49` vs
`dropOverridden(issues, errors)` `:62`).

A TS-AST scan of `src/` in `workflows`, `workflows-cms`, `workflows-wb` (exported classes with no
`extends`/`implements`, no constructor parameters, only `static` members) found **91** classes: **16 convert**,
**1 split** (`ReviewDetailsViewModel`), **74 keep**; plus three non-static classes with static methods on another
subject (`RoutingCandidates`, `CmsEntryEditorFields`, `WbPageEditorFields`). Caller counts are "prod files / prod
references" (own file and tests excluded).

## 2. Inventory

### 2a. Convert (paths under `packages/workflows/src/admin/` unless stated)

| Class (file:line)                                                                                     | Subject                        | Instance API (immutable; with/add return new instances)                                                                                                                                                                                                                                                                  | Callers |
| ----------------------------------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| `RoutingRuleList` `editor/model/rules/RoutingRuleList.ts:11`                                          | `RuleValue[]`                  | `read(value: unknown)` (keeps `toJS`, `:81`), `from(rules)`; `add`, `update(id, patch)`, `remove(id)`, `move(from, to)` (returns `this` on no-op); `issues(context)`; `toArray()`. `ruleIds(step)` → `EditorStepDraft#ruleIds()`                                                                                         | 5/9     |
| `RoutingRuleDraft` `editor/model/rules/RoutingRuleDraft.ts:7`                                         | `RuleValue`                    | `from(rule)`; `withoutFolder()`, `describe(references, stepTeamIds?)`, `hasPreservedConditions()`, `toValue()`. Static: `create(teamIds, existingIds)`, `newId(existing)`, `isTargetOutsideTeams(target, …)`                                                                                                             | 4/5     |
| `StepAssignment` `editor/model/assignment/StepAssignment.ts:28`                                       | `AssignmentValue`              | `read(raw)`; getters `strategy`/`allowManualPick`/`rules`; `withEdits({…})`; `toConfig()`; `toValue()`. `initial()` stays static/plain. `PeopleStepForm.toPatch` (`:114-128`) → `StepAssignment.read(a).withEdits(v.assignment).toConfig()`                                                                              | 6/12    |
| `EditorStepDraft` `editor/model/EditorStepDraft.ts:45`                                                | `EditorStep` (+ `StepContext`) | `from(step)`; `toInput()`, `summary(ctx)`, `details(ctx)`, `warnings(ctx)`, `ruleIds()`; private statics → private instance methods. Static: `create(params)`, `automationWarnings(params)`. `errorTab(errors)` + `getTab` → `StepDrawerLayout`                                                                          | 5/10    |
| `SettingsSchema` `editor/model/SettingsSchema.ts:8`                                                   | settings `JsonSchema`          | `read(schema)`; `userKeys()`, `teamKeys()`, `missingRequired(settings)`; takes `AutomationStepForm.schemaDescription/hasTeamSetting/hasUserSetting` (`:183,195,199`) as `description()`, `hasTeamSetting()`, `hasUserSetting()`. `isNonEmpty(value)` stays static                                                        | 5/7     |
| `RuleIssues` `editor/presentation/stepDrawer/RuleIssues.ts:13`                                        | `(RuleIssue[], RuleErrorVm[])` | `of(issues, errors)`; `countErrors()`, `withoutOverridden()`, `fieldMessages()`, `lines(ruleIds)`. Static: `errorField`, `fieldJson`                                                                                                                                                                                     | 3/7     |
| `TargetReviewStep` `review/presentation/targetReview/TargetReviewStep.ts:7`                           | `ReviewStep`                   | `of(step)`; `isRunning`, `startedAt`, `runMessage`, `tagTooltip`, `rejectionText`, `ownerLabel`, `teamNames`, `contentNotice`. Static factory `finishedAutomated(previous, next)`                                                                                                                                        | 6/17    |
| `TargetReviewFacts` `review/presentation/targetReview/TargetReviewFacts.ts:15`                        | `Review`                       | `of(review)`; `kind(status)`, `progress()`, `displayStep()` (caller `TargetReviewViewModel.ts:42` adds the null check)                                                                                                                                                                                                   | 2/6     |
| `ReviewDetailsViewModel` (**split**) `review/presentation/reviewDetails/ReviewDetailsViewModel.ts:68` | `ReviewStep` (`:203-312`)      | New `ReviewDetailsStep.ts`: `of(step)`; `attempts(canViewStepRun)`, `aiIssues(fieldLabels)`, `times(now)`, `timesTitle()`, `whyOwner()` + private step helpers (`:393-615`). `build`, `stepRunPanel`, `expandedStepId` stay static                                                                                       | 2/2     |
| `ReviewTime` `review/presentation/time/ReviewTime.ts:1`                                               | an instant                     | `parse(iso)`, `fromDate(date)`; `timeOfDay()`, `lastChange(now)`, `formatted(now)`, `full()`; `startOfDay` private                                                                                                                                                                                                       | 6/19    |
| `ReviewListRowView` `review/presentation/reviewList/ReviewListRowView.ts:20`                          | `ReviewListRow`                | `of(row)`; `actions()`, `binding(provider)`, `ownerLabel()`, `hasChangedFrom(prev)`, `isBeyondRefetchWindow(last, sort)`. `stateLabel(state)` static                                                                                                                                                                     | 2/8     |
| `ReviewListSorting` `review/presentation/reviewList/ReviewListSorting.ts:6`                           | `ReviewListSort`               | `from(sort)`; `toTable()`, `toggle(field)`, `toString()`. `clickedField(current, next)` static                                                                                                                                                                                                                           | 2/3     |
| `ExclusionList` `settings/model/list/ExclusionList.ts:9`                                              | `WorkflowExclusion[]`          | `from(list)` (copies); `filter`, `search(labels, q)`, `sort(labels)`, `upsert`, `remove(userId)`; `toArray()`. Static: `normaliseReason`, `emptyState`                                                                                                                                                                   | 3/7     |
| `UserNames` `settings/presentation/userNames/UserNames.ts:26`                                         | known-name map                 | `empty()`, `from(map)`; `get(id)`, `missingIds(list)`, `withList(result)`, `withFound(user)` (replaces `ExclusionsPagePresenter.ts:195-202`), `withAnswers(answers)`. Static: `unknown`, `option`, `searchOption`, `vm`, `initials`. `lookup(useCase, ids)` (I/O) → private method of `ExclusionsPagePresenter` (`:131`) | 3/8     |
| `PickerOptions` `components/picker/PickerOptions.ts:19`                                               | `PickerOption[]`               | `from(options)`; `limit()`, `resolve(ids, selected)`, `filter(query)` (from `StepFormPickerOption.filter` `:119`; callers `useTestRoutingInputs.ts:30`, `FolderPickerControl.tsx:49`), `toArray()`. Static: `commandOptions`, `chosenEntry`, `emptyMessage`, `LIMIT`                                                     | 3/9     |
| `AssignmentRecords` `packages/workflows/src/api/domain/assignment/AssignmentRecords.ts:9`             | `AssignmentEntry[]`            | `from(records)`; `visibleTo(permissions)`; `attachTo(review)` (plain) — collapses redact→attach at `GetCmsEntryTargetReviewUseCase.ts:73-75`, `GetWebsiteBuilderPageTargetReviewUseCase.ts:64-66`, `AuthorizedGetReviewUseCase.ts:28-31`. `toValues(review, fact)` static (`ReviewSaver.ts:74`)                          | 4/7     |
| `AutomationSettings` `packages/workflows/src/api/domain/automation/AutomationSettings.ts:9`           | `(schema, settings)`           | `of(schema, settings)`; `parse()`, `check()`                                                                                                                                                                                                                                                                             | 2/3     |

Added in scope (non-static classes with statics on another subject):

| Class                                                                                    | Static to move                                                                                   | Target                                                                                                                                                                                            |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RoutingCandidates` `api/domain/routing/RoutingCandidates.ts:34`                         | `orderLeastLoaded` `:118`, `orderRoundRobin` `:146` (callers `RoutingStrategyService.ts:46,129`) | New `api/domain/routing/RoutingCandidateOrder.ts`: `of(candidates)`; `roundRobin(lastAssigneeId)`, `leastLoaded(loads, lastAssignedOn)`. `compareIds`, `skipReason`, `narrowedTeamId` stay static |
| `CmsEntryEditorFields` `workflows-cms/src/api/features/target/CmsEntryEditorFields.ts:6` | `toValuesPatch(current, updates)` `:67`                                                          | `patch(updates)`; `CmsEntryReviewTargetEditor.ts:74,97` reuses one instance                                                                                                                       |
| `WbPageEditorFields` `workflows-wb/src/api/features/target/WbPageEditorFields.ts:21`     | `toProperties(current, updates)` `:137`                                                          | `toProperties(updates)`; `WbPageReviewTargetEditor.ts:81,101` reuses one instance                                                                                                                 |

### 2b. Keep static (74)

- DTO/entry mappers: `EditorDtoMapper`, `ReviewDtoMapper`, `WorkflowSettingsDtoMapper`, `AssignmentEntryMapper`,
  `ReviewEntryMapper`, `WorkflowSettingsEntryMapper`, `ActorEntryMapper`, `WorkflowEntryMapper`, `ReviewListRows`,
  `ExclusionRow`, `ReviewActionOpen`, `shared/review/SystemWorkflow`; cms `CmsReviewTarget`, `CmsListPublishRow`,
  `ModelFieldLabels`, `ContentTypes`; wb `WbPageReviewTarget`, `WbListPublishRow`.
- Readers/parsers/error classifiers: `AiConfig`, `AutomationConfig`, `ReviewConfig`, `ReviewStepConfigReader`,
  `RuleTargetOption`, `ReviewListRoute`, `BlockingReviews`, `WorkflowSaveFailure`, `ReviewActionError`,
  `SettingsSaveError`.
- VM/copy factories: editor `AppFolders`, `StepTypeOptions`, `AppliesToLabel`, `EditorStepCards`,
  `InspectionNameLookup`, `WorkflowEditorDialog`, `EditorOptionList`, `ModelRowVms`, `StepDrawerLayout` (gains
  `errorTab`), `TestRoutingResult`; step forms `AiStepForm`, `AutomationStepForm` (loses 3 schema methods),
  `CommonStepForm`, `PeopleStepForm`, `StepFormPickerOption` (loses `filter`); review `ReviewActionConflict`,
  `ReviewActionDialogCopy`, `ListPublishGate`, `RequestReviewNotes`, `ReviewDetailsViewModel` (after split),
  `ReviewListStateOptions`, `ReviewerPickerOptions`, `ReviewStateTag`, `TargetReviewActions`, `TargetReviewEditorRules`,
  `TargetReviewMessage`, `TargetReviewViewModel`, `ReviewToastCopy`; API `NotificationMessages`, `NotificationMail`,
  `RoutingMembersQuery`, `RoutingResolution`, `RoutingTrace`; cms `ModelDeleteCopy`, `CmsEntryReviewContext`; wb
  `WbPageReviewContext`.
- Single-entry validators: `WorkflowValidator`, `WorkflowSettingsValidator`, `WorkflowAiToolName`, wb `WbPageNamespace`.
- Technical/two-value helpers: `IdChunks`, `ApiEnvelope`, `ToastInteraction`, `CachedSystemWorkflow`,
  `NotificationRecipients`, `StepCandidates`, `StepColourRules` (in B3 also replace the inline `isValid` copy at
  `WorkflowDraft.ts:318`).

## 3. Approach

- Value-object shape (`value-objects-for-derived-values`): private constructor, named static factories (`from`, `of`,
  `read`, `parse`), no DI; change methods return a new instance (or `this` when nothing changes).
- **Edges stay plain:** form values, MobX fields, GraphQL input/output and storage get `toArray()`/`toValue()`/
  `toConfig()`/`toString()`. Presenters keep plain data in observables and build an instance where needed. Exception:
  `UserNames` held in an `observableRef` field.
- `from()` copies its input (`toJS` where input may be observable), so instances never alias MobX arrays.
- Private statics that only pass the subject become private instance methods; subject-less ones stay static.
- No aliases or old static wrappers; every caller changes in the same commit.

## 4. Steps (one commit per batch)

1. **B1 — API domain:** `AssignmentRecords` (4 callers), `AutomationSettings` (`AutomationStepRunner.ts:70`,
   `AutomationStepType.ts:60,86`), new `RoutingCandidateOrder` (2 calls in `RoutingStrategyService`).
2. **B2 — Bridges:** `CmsEntryEditorFields#patch`, `WbPageEditorFields#toProperties` and their target editors.
3. **B3 — Editor model and drawer:** `RoutingRuleList`, `RoutingRuleDraft`, `StepAssignment`, `EditorStepDraft`,
   `SettingsSchema`, `RuleIssues`; callers incl. `RoutingRulesList.tsx:34-134`, `RuleCard.tsx:42-43`,
   `StepDrawerPresenter.ts` (168, 285, 336, 594-698, 1032, 1076), `StepDrawerTabsRenderer.tsx:18`,
   `WorkflowEditorPresenter.ts:399,455,676-680`, `WorkflowDraft.ts:229-259`, `RuleReferenceIds.ts:35,68,111`,
   `PeopleStepForm.ts:98-128`, `WorkflowSaveFailure.ts:103`, `TestRoutingResult.ts:318`.
4. **B4 — Review screens:** `ReviewTime` first, then `TargetReviewStep`, `TargetReviewFacts`, `ReviewDetailsStep`,
   `ReviewListRowView`, `ReviewListSorting`; callers incl. `ReviewActionDialogCopy.ts`, `ReviewActionConflict.ts`,
   `ReviewDetailsViewModel.ts`, `TargetReviewMessage.ts`, `TargetReviewViewModel.ts`, `TargetReviewPresenter.ts`,
   `ReviewListPresenter.ts`, `ReviewWidgetPresenter.ts`, `ReviewListTable.tsx`.
5. **B5 — Settings and pickers:** `ExclusionList`, `UserNames` (+ `lookup` move), `PickerOptions` (+ `filter`);
   callers in `ExclusionsPagePresenter.ts`, `ExclusionDialogPresenter.ts`, `RemoveExclusionDialogPresenter.ts`,
   `ExclusionRow.ts`, `WorkflowPicker.tsx`, `WorkflowMultiPicker.tsx`, `useTestRoutingInputs.ts`,
   `FolderPickerControl.tsx`. After B3 (both touch `stepForm/`).

## 5. Tests

Adjust in place (assert via methods or `toArray()`/`toValue()`, never the instance); move the
`AutomationStepForm` schema cases to `SettingsSchema.test.ts` and the `filter` cases to `PickerOptions.test.ts`; new
`ReviewDetailsStep.test.ts` (step cases from `ReviewDetailsViewModel.test.ts`) and `RoutingCandidateOrder.test.ts`.
Identity: `RoutingRuleList.test.ts:311-324` `toBe(rules)` → `toBe(list)`; `ExclusionList.test.ts:153` checked via
`toArray()`.

## 6. Risks

- MobX: never put instances in deep-observable fields (MobX leaves class instances unwrapped; `toJS` does not clone
  them). Only `UserNames` via `observableRef`, reassigned on change. `_sort` and `exclusions` stay plain.
- Serialization edges stay plain: rule lists to the form (`RoutingRulesList.tsx:103-128`), `StepAssignment.toConfig()`
  (GraphQL), `initial()`, `EditorStepDraft.create()` (stored in `WorkflowDraft`), `RuleIssues.withoutOverridden()`
  (VM), `ExclusionList` results to the settings update, `AssignmentRecords#attachTo` (GraphQL), sort argument.
- Equality: `RoutingRulesList.tsx:113` `next === rules` → `next === list`; `move` must return `this` in every no-op
  branch (`RoutingRuleList.ts:39-44`). No instances as React hook dependencies (`ReviewListTable.tsx:89` keeps
  `[vm.sort]`).
- Deep-compare tests must go through accessors.
- `AssignmentRecords` typed on `AssignmentEntry` (`api/domain/assignment/types.ts:38`).
- Out of scope: VM builders with argument-passing private statics (`TestRoutingResult`, `ReviewDetailsViewModel.build`),
  `StepColourRules` → `StepColour`, `ReviewStepConfigReader` instance, public statics on instance classes that are
  factories or have no single subject.

## 7. Verification

Build the three packages after each batch; batch test files by path (B1/B2 API tests also on ddb); `yarn lint`;
CLAUDE.md pre-commit list; full sql suites before each commit. After B5 a scan lists only the 74 kept classes plus
`ReviewDetailsViewModel` (`build`, `stepRunPanel`, `expandedStepId`).

## Review corrections (2026-12-15; apply these; they override the text above)

Blocking:

1. **`StepAssignment` API:** add `static from(value: AssignmentValue)` (tests build plain values via
   `createAssignmentValue`: `EditorStepDraft.test.ts:203,219,231,412,729,838`, `WorkflowDraft.test.ts:532`,
   `StepAssignment.test.ts:460-482`) and an `unreadRules` getter (`WorkflowSaveFailure.ts:103-107`); `withEdits` keeps
   the `toJS(values.assignment.rules)` from `PeopleStepForm.ts:118` (guarded by `PeopleStepForm.test.ts:95`).
2. **`ReviewDetailsStep` split range:** also move `toIssueVm` (`:646`), `getFieldName` (`:638`), `getSeverityLabel`/
   `getSeverityVariant` (`:615,:628`), constants `WHOLE_CONTENT`/`NO_SUGGESTION` (`:88-90`), `isSameDay` (`:668`).
   Keep `getCancelledText`/`getOverriddenText` (`:419,:434`) in `ReviewDetailsViewModel` (review-level). Also move
   `getStepVm` (`:484`) to `ReviewDetailsStep#vm({ now, canViewStepRun, fieldLabels, expandedStepId, cancelled })`;
   `build` creates one instance per step.
3. **`UserNames.withAnswers`** returns `{ names: UserNames; failed; noAccess }` (`ExclusionsPagePresenter.ts:225-232`).

Other:

4. Missed callers: `WorkflowDraft.ts:187`; `StepDrawerPresenter.ts:887,894`; `AutomationStepForm.ts:169`;
   `RoutingRulesList.tsx:132-135`; `EditorStepDraft.ts:180,382,383`.
5. Drop `withoutFolder()`: `handleRemoveFolder` calls `list.update(ruleId, { folder: null })`; delete `clearFolder`;
   move its test (`RoutingRuleList.test.ts:424-435`) to the `update` tests.
6. Missed tests: `WorkflowSaveFailure.test.ts:438-478` (`errorTab` → `StepDrawerLayout.test.ts`), `:513-520` (`ruleIds` →
   `EditorStepDraft.test.ts`); `StepAssignment.test.ts:219-241`; admin `overriddenState.test.ts:72,115,186`;
   `ReviewTime.test.ts:14-16` (`startOfDay` private: delete or test via `lastChange`/`formatted`);
   `__tests__/api/assignment/AssignmentRecords.test.ts:34-125` (fixtures typed `AssignmentRecord`);
   `__tests__/api/workflow/StoreWorkflowAutomationSteps.test.ts:89`; `CmsEntryEditorFields.test.ts:283-366`;
   `WbPageEditorFields.test.ts` (10 `toProperties` calls).
7. Move the `StepErrorTab` type with `errorTab` to `StepDrawerLayout` (importers `StepDrawerPresenter.ts:21`,
   `stepDrawer/abstractions.ts:5`, `stepDrawerTabs.ts:2`).
8. Plain returns: `RuleIssues#withoutOverridden(): RuleIssue[]`; `PickerOptions#resolve(): PickerOption[]`
   (`WorkflowPicker.tsx:47-58`); `ReviewListSorting#toValue(): ReviewListSort`; delete dead `RuleLinesParams`.
9. `from()` copies (`toJS`) only in collection objects that hand their list back (`RoutingRuleList`, `ExclusionList`,
   `PickerOptions`); read-only views (`EditorStepDraft`, `TargetReviewStep`, `ReviewListRowView`, `RuleIssues`,
   `TargetReviewFacts`) keep the reference (inputs are already plain; `toJS` in computed VMs would run per keystroke).
10. `RoutingRulesList.tsx`: local `const rules = list.toArray()` for render and the `[orderKey]` effect; `commit()`
    receives `next.toArray()` via a separate const. `RoutingRulesRenderer.test.tsx:572-582` is the regression gate.
11. **Keep `AutomationSettings` static** (a `(schema, settings)` pair wrapping one `safeParse`, like the kept
    validators). B1 = `AssignmentRecords` + `RoutingCandidateOrder` only.
12. **Split B3:** B3a `StepAssignment` + `SettingsSchema`; B3b `RoutingRuleList` + `RoutingRuleDraft` + `RuleIssues`;
    B3c `EditorStepDraft` (gains `ruleIds`, loses `errorTab`).

Verified: no converted class is used outside the three workflows packages; MobX (only `ExclusionsPagePresenter.names`
holds an instance, `observableRef`), serialization and batch order hold; keep verdicts confirmed.
