# P6 — Dashboard review widgets: no model list, and opt-in

Rules: `presenter-owns-component-state`, `no-backwards-compat`, `one-class-per-file`,
`check-the-layer-below-before-caching`.

Order: after O6. O6 step 5 replaces the per-app row provider tokens with one shared provider; this
plan then deletes `ReviewWidgetSource` (step 4). Without O6 it keeps the source with only its
`rowProvider`. No conflict with O1 (`listReviewsAcrossApps` already calls the core gateway) or O3.

## 1. Problem

The finding holds. The cost is higher than stated: a visit can send up to four requests.

- `WorkflowsAdminApp` renders `<ReviewDashboardWidgets />` for every user with the flag on
  (`app-workflows/src/app.tsx:28-31,52`). It registers two widgets
  (`review/mounting/components/ReviewDashboardWidgets.tsx:79-110`).
- A widget that is neither placed nor hidden in the user's layout goes to its default column
  (`app-admin-ui/src/Dashboard/dashboardLayout/presenter/DashboardLayoutPresenter.ts:280-287`).
  `resetToDefault` does the same (`:222-231`). A widget can't be registered as hidden
  (`app-admin/src/config/AdminConfig/Widget.tsx:6-23`). So both widgets show for every user who
  never customised the dashboard.
- Each card calls `presenter.init` on mount (`reviewWidget/components/ReviewWidgetCard.tsx:41-46`).
  The presenter is transient (`reviewWidget/feature.ts:5-9`), so there are two instances. Each
  `init` (`ReviewWidgetPresenter.ts:115-139`) sends one `listReviewsAcrossApps`, with a
  different scope per widget, and calls `follow` for every `ReviewWidgetSource` (`:121-123`,
  `:247-269`).
- `CmsReviewWidgetSource.listNamespaces` calls `ListModelsUseCase`
  (`app-headless-cms-workflows/src/features/gateway/CmsReviewWidgetSource.ts:19-27`).
  `ListModelsRepository` caches only after a load (`app-headless-cms/src/features/model/listModels/ListModelsRepository.ts:16-31`),
  so two cold widgets send two `listContentModels`.
- The model list is used only for the namespaces the widget follows for live updates. The rows
  come from one call across every app, so following "every CMS model the user can read" and
  following everything are the same thing in practice.
- The other dashboard widgets send no requests (`app-headless-cms/src/admin/components/ContentModelsWidget.tsx`
  is static).

The proposed gate on a cached `listWorkflows` doesn't help. The dashboard is the landing page, so
the cache (`review/repository/ReviewRepository.ts:63-67`) is cold there. The gate itself would cost
`listCmsEntryWorkflows` plus `listWebsiteBuilderPageWorkflows`: two requests, the same number it
saves, and four when workflows exist. The CMS one also pages through every workflow and checks
model access for each (`api-headless-cms-workflows/src/features/wrappers/ListCmsEntryWorkflows/ListCmsEntryWorkflowsUseCase.ts:28-75`).
The WB one refuses users who can't read pages
(`ListWebsiteBuilderPageWorkflowsUseCase.ts:38`), and that would hide a reviewer's own reviews.

## 2. Approach

1. **Follow every namespace (fix).** Add `subscribeAll(listener)` to `ReviewActivity`. The widget
   presenter uses it, and `ReviewWidgetSource.listNamespaces` is deleted with its CMS and WB
   implementations. No `listContentModels` comes from the dashboard any more.
2. **Widgets are opt-in (DECISION NEEDED).**
   - (a) **Recommended.** Add `defaultHidden` to the dashboard `Widget` config and set it on both
     review widgets. A user who never customised the dashboard starts with them hidden. They are
     still listed in the "Add widget" drawer with their static previews. No request runs until
     the user adds one. Main trade-off: a reviewer has to add "For me to review" once, so
     discovery depends on the drawer.
   - (b) Keep them visible by default. Every visit sends two parallel `listReviewsAcrossApps` for
     every flag-on user, with or without workflows.

   Rejected: the `listWorkflows` gate (see §1). Also rejected: one combined request for both
   widgets. The API takes one scope per call, and it would still be a request for users without
   workflows.

## 3. Steps

1. **Activity bus.** In `app-workflows/src/review/activity/abstractions.ts`, add to `IReviewActivity`:
   `subscribeAll(listener: ReviewActivityListener): () => void;`, with the comment
   `// Every namespace's signals; returns an idempotent unsubscribe.`. In `ReviewActivity.ts`,
   change `ReviewActivitySubscription.namespaces` to `string[] | null` (`null` means every
   namespace). Add `subscribeAll`, which adds a subscription with `namespaces: null`. In
   `notify`, skip only when `namespaces !== null` and the namespace is not included.
2. **Widget source.** Delete `listNamespaces` from `review/widgetSource/abstractions.ts` and rewrite
   its comment: the source now carries only the app's row binding.
   - `CmsReviewWidgetSource.ts`: delete `listNamespaces`, the `ListModelsUseCase` dependency and
     the `toContentTypes` / `createAppName` imports.
   - `WbReviewWidgetSource.ts`: delete `listNamespaces`.
   - `review/testing/createReviewWidgetSource.ts`: drop the namespaces parameter.
3. **Widget presenter.** In `ReviewWidgetPresenter.ts`:
   - Delete `followed`, `followToken`, `follow()` and their entries in the `makeAutoObservable`
     map.
   - In `init`, replace the loop at `:121-123` with
     `this.unsubscribe = this.activity.subscribeAll(() => { void this.refresh(); });`.
   - In `dispose`, drop the `followed` and `followToken` lines.
   - The `sources` dependency stays, for the row providers. Rewrite the class comment (no "late
     namespaces").
4. **If O6 has landed**, `ReviewWidgetSource` carries only `rowProvider`. Then:
   - Delete `review/widgetSource/`, `CmsReviewWidgetSource.ts`, `WbReviewWidgetSource.ts`, their
     registrations in both `features/gateway/feature.ts`, and `createReviewWidgetSource.ts`.
   - Inject O6's shared row provider token in place of `[ReviewWidgetSource, { multiple: true }]`,
     and delete `CombinedReviewRowProvider.ts` if nothing else uses it.
5. **Opt-in, if (a) is chosen.**
   - `app-admin/src/config/AdminConfig/Widget.tsx`: add `defaultHidden?: boolean` to
     `WidgetConfig` and `WidgetProps`, with the comment
     `// Starts hidden: listed in the "Add widget" drawer until the user adds it.`, and pass it in
     the property `value`.
   - `app-admin-ui/src/Dashboard/dashboardLayout/presenter/abstractions.ts`: add
     `defaultHidden: boolean` to `DashboardWidgetInput`.
   - `app-admin-ui/src/Dashboard/Welcome.tsx:43-49`: map `defaultHidden: widget.defaultHidden === true`
     and append it to `widgetsKey`.
   - `DashboardLayoutPresenter.ts`:
     - In `applyOrder`'s "newly registered" loop (`:280-287`), push `widget.name` to `hidden`
       when `widget.defaultHidden`, else to its column.
     - In `resetToDefault`, put the names of `this._widgets` with `defaultHidden` into
       `_hidden` instead of a column.
   - `ReviewDashboardWidgets.tsx`: add `defaultHidden={true}` to both `<Widget>`s, and note it in
     the file comment.

## 4. Tests

- `app-workflows/src/review/activity/ReviewActivity.test.ts`: add one case. `subscribeAll`
  receives signals of two different namespaces, and its unsubscribe stops delivery.
- `app-workflows/src/review/presentation/reviewWidget/ReviewWidgetPresenter.test.ts`:
  - Delete the follow cases at `:220`, `:232`, `:267` and `:290`.
  - Rewrite `:417` as "refreshes on own and remote signals of any namespace".
  - Keep `:508`.
- `app-headless-cms-workflows/src/features/gateway/feature.test.ts` and
  `app-website-builder-workflows/src/features/gateway/feature.test.ts`: delete the
  `listNamespaces` assertions. Delete them whole if step 4 removes the sources.
- (a) only: there is no test for `DashboardLayoutPresenter`. Add
  `app-admin-ui/src/Dashboard/dashboardLayout/presenter/DashboardLayoutPresenter.test.ts` with two
  cases. A new `defaultHidden` widget starts in `vm.hidden`. A stored layout that places it keeps
  it in its column.

## 5. Risks and out of scope

- Users whose stored layout already places the review widgets keep them visible and keep paying
  two requests. This is intended (no migration).
- `subscribeAll` refreshes a widget on signals for content the user can't see. That costs one list
  request per such signal, which is no worse than today: today it follows every readable CMS model
  plus `wb.page`.
- Out of scope: the per-request cost of `listReviewsAcrossApps` on the API.

## 6. Verification

```bash
yarn build -p @webiny/app-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-website-builder-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-admin --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-admin-ui --safe-replace 2>&1 | tail -30
yarn test packages/workflows/src/admin/review/activity/ReviewActivity.test.ts 2>&1 | tail -50
yarn test packages/workflows/src/admin/review/presentation/reviewWidget/ReviewWidgetPresenter.test.ts 2>&1 | tail -50
yarn test packages/workflows/src/admin/review/presentation/reviewWidget/components/ReviewWidgets.test.tsx 2>&1 | tail -50
yarn test packages/workflows-cms/src/admin/features/gateway/feature.test.ts 2>&1 | tail -50
yarn test packages/workflows-wb/src/admin/features/gateway/feature.test.ts 2>&1 | tail -50
yarn test packages/app-admin-ui/src/Dashboard/dashboardLayout/presenter/DashboardLayoutPresenter.test.ts 2>&1 | tail -50
grep -rn "listNamespaces" packages/app-*/src   # expect no output
```

## Review corrections (apply these; they override the text above)

1. Order: independent; can land now. `ReviewWidgetSource` stays, carrying only `rowProvider` (O6 keeps the per-app row providers). Delete step 4, and in §4 delete "Delete them whole if step 4 removes the sources".
2. Step 1: add `subscribeAll` to every `ReviewActivity` stub: `app-workflows/src/review/testing/fakeReviewActivity.ts` (a `namespaces: null` subscription receives every signal), `review/mounting/ReviewChangeMessageHandler.test.ts:38`, `app-headless-cms-workflows/src/index.test.tsx:129`, `app-website-builder-workflows/src/index.test.tsx:168`, `features/gateway/contentReviewsBindings.test.ts` (cms `:38`, wb `:35`).
3. The presenter test exists: add the two cases to `packages/app-admin-ui/__tests__/dashboardLayout/DashboardLayoutPresenter.test.ts` (fix the §6 path too).
4. Step 5: `defaultHidden?: boolean` (optional) on `DashboardWidgetInput`. In `resetToDefault` (`DashboardLayoutPresenter.ts:222-231`) skip `defaultHidden` names in the `_defaultColumns` loop and put them in `_hidden`; keep them in `_defaultColumns` (`:169` reads it when the user adds the widget back).

## Owner decision (2026-12-14)

(b): keep the review widgets visible by default. P6 reduces to its other parts (no model list).
