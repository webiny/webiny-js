# S2: Website Builder experiment variants go live without review

Severity: HIGH. Package: `@webiny/api-website-builder-workflows`, plus a comment in
`@webiny/api-website-builder`. **DECISION NEEDED** (see Approach). Recommended: option (a), narrowed.

## 1. Problem

Confirmed in code from the authoring path to the public render.

1. **Variants are written with page rights only.**
   - `CreateVariantUseCase.ts:18` checks `canCreate("page")`.
   - `UpdateVariantUseCase.ts:14` checks `canEdit("page")`.
   - The update accepts content (`properties`, `elements`, `bindings`, `metadata`, `extensions`) and
     `status: "ready"` (`UpdateVariant/abstractions/UpdateVariantRepository.ts:9-17`).
   - A new variant starts as `draft`, a copy of the baseline (`CreateVariantRepository.ts:20`,
     `CreateVariantUseCase.ts:29-48`). Only `UpdateVariant` can make it `ready` or change its content.
2. **Every page publish publishes them.** `EndExperimentOnPublishHandler.ts:31-78` runs on every
   `PageAfterPublish`. It publishes the page's `running` experiment and every `ready` variant through
   the CMS `PublishEntryUseCase`. Its comment (`:12-20`) assumes that approving the page covers them.
   It does not: the review target is the page revision, not the variants.
3. **No review rule sees variants.**
   - The variant model is private and has `lifecycleEvents: false` (`domain/variant/variant.model.ts:10`).
   - `RequireApprovedReviewOnPublish` skips private models (`getCmsNamespace` returns `null`,
     `api-headless-cms-workflows/src/utils/appName.ts:24-25`).
   - `RequireApprovedReviewOnPagePublish` guards only `PublishPageUseCase`.
4. **Published variants are served to visitors.**
   - `WbQuery.getVariantContent` reads the variant's published revision (`graphql/experiments/experiments.gql.ts:202-224`).
   - `website-builder-sdk` `ContentSdk.getPageWithExperiment` buckets visitors and renders that
     content in place of the page (`website-builder-sdk/src/ContentSdk.ts:264-290`,
     `dataProviders/GET_VARIANT_CONTENT.ts`).
   - `GetActiveExperimentForPathUseCase.ts:15-42` serves the published running experiment.

Result: on a site with a pages workflow, anyone with page edit rights can put unreviewed content in
front of a share of visitors. They mark a variant `ready`, and any later publish of the page takes it
live, an approved publish included. A variant changed after the page review was approved goes live
too.

`UpdateExperiment` changes only configuration (`UpdateExperimentRepository.ts:15-21`: name, traffic
split, targeting, goals, analytics), not content. `GraduateVariant` creates a draft page revision that
goes through the normal page review (`GraduateVariantRepository.ts:39-52`, with its review state
cleared by `NullReviewStateOnGraduatedVariantDecorator`).

## 2. Approach

**DECISION NEEDED.** Options:

- **(a) Gate authoring.** When a pages workflow is bound, only identities with force publish on
  `wb.page` can put variant content on the path to going live.
- **(b) Skip variants in the cascade.** For bound pages, the after-publish handler does not publish
  variants.
- **(c) Make variants review targets.** A new namespace (`wb.variant`) with an adapter, a target
  reader, a publish rule and app UI.

**Recommendation: (a), narrowed to the step that makes content go-live-bound.** In
`UpdateVariantUseCase`, refuse an update when all of these hold:

- a pages workflow is bound,
- the caller lacks `WorkflowsPermissions.canForcePublish("wb.page")`,
- and either the update sets `status: "ready"`, or the stored variant is already `ready`.

Drafting variants stays open to page editors. Marking one ready is the act that needs the same trust
as publishing past a review. This uses the force publish permission that already exists, and the
rule is "variant content on a reviewed site comes only from someone allowed to bypass review".

- Main trade-off: variant content is still never reviewed in the workflow. A force publisher's
  "ready" is the approval, with no review record.
- Why not (b): it silently breaks experiments on bound sites. The experiment is published as running,
  but its variants never are, so `getVariantContent` returns NotFound.
- Why not (c): right in the long term, but it is a feature, not a fix.
- Why not the full (a) from the finding (also create and start):
  - Create only copies the already-existing baseline as a draft.
  - Start (`StartExperimentUseCase.ts:25`, page publish rights) can only run variants that already
    passed the guarded "ready" step.
  - Guarding these too adds files and blocks drafting, and buys nothing.

It lives entirely in `api-website-builder-workflows`, as one use-case decorator. `api-website-builder`
gets only a comment fix.

## 3. Steps

1. **New file `packages/workflows-wb/src/api/domain/VariantForcePublishRequiredError.ts`.**
   - `export class VariantForcePublishRequiredError extends BaseError`, with
     `code = "Workflows/Variant/NotAuthorized" as const`.
   - Message: "A pages workflow is active: only someone who may force publish pages can mark a variant
     ready or change a ready variant."
   - Import `BaseError` from `@webiny/feature/api`.
   - Imports for step 2:
     - `GetBoundWorkflowUseCase`: `@webiny/workflows/api/features/workflow/GetBoundWorkflow/index.js`.
     - `WorkflowsPermissions`: `@webiny/workflows/api/features/permissions/WorkflowsPermissions/index.js`.
     - `WorkflowPersistenceError`: `@webiny/workflows/api/domain/workflow/errors.js`.
     - `WB_PAGE_NAMESPACE`: `~/constants.js`.
2. **New file `packages/workflows-wb/src/api/features/hooks/RequireForcePublishOnVariantReadyDecorator.ts`.**
   - Class `RequireForcePublishOnVariantReadyDecoratorImpl implements UpdateVariantUseCase.Interface`
     (`@webiny/api-website-builder/features/variants/UpdateVariant/index.js`).
   - Constructor: `GetBoundWorkflowUseCase`, `WorkflowsPermissions`, `GetVariantByIdUseCase`
     (`@webiny/api-website-builder/features/variants/GetVariantById/index.js`), `decoratee`.
   - `execute(params)`, in this order:
     1. `bound = await getBoundWorkflow.execute({ model: WB_PAGE_NAMESPACE })`. On failure, return
        `Result.fail(bound.error)` (fail closed). With no workflow, return the decoratee.
     2. If `await workflowsPermissions.canForcePublish(WB_PAGE_NAMESPACE)` is true, return the decoratee.
     3. If `params.data.status === "ready"`, return `Result.fail(new VariantForcePublishRequiredError())`.
     4. `stored = await getVariantById.execute(params.id)`. On failure, return `Result.fail(stored.error)`;
        its errors are already in the update's union.
     5. If `stored.value.status === "ready"`, fail as in step 3. Otherwise return the decoratee.
   - In the same file, declare a module augmentation of
     `@webiny/api-website-builder/features/variants/UpdateVariant/abstractions/UpdateVariantUseCase.js`
     → `IUpdateVariantUseCaseErrors`. Add `forcePublishRequired: VariantForcePublishRequiredError`
     and `workflowPersistence: WorkflowPersistenceError`. Prior art: the `IScheduleActionErrors`
     augmentation in `api-headless-cms-workflows/src/features/publishRule/ApprovedReviewPublishRule/abstractions.ts:56-65`.
   - Export `RequireForcePublishOnVariantReadyDecorator = UpdateVariantUseCase.createDecorator({ decorator, dependencies: [GetBoundWorkflowUseCase, WorkflowsPermissions, GetVariantByIdUseCase] })`.
3. **`src/features/hooks/feature.ts`.** Add
   `container.registerDecorator(RequireForcePublishOnVariantReadyDecorator)`, with a one-line comment
   next to the graduated-variant decorator (`feature.ts:40-41`).
4. **Fix the comment in `packages/api-website-builder/src/features/experiments/EndExperimentOnPublish/EndExperimentOnPublishHandler.ts:12-20`.**
   - The cascade publishes `ready` variants.
   - The page review does not cover them.
   - On a reviewed site, the workflows package lets only force publishers mark a variant ready.
   - No code change in this package.

## 4. Tests

Add one `describe("variants on a reviewed site")` to
`packages/workflows-wb/__tests__/api/hooks/forcePublishPage.test.ts`. It already
imports both identities and `storeWbWorkflow`. Copy the experiment and variant setup from
`target/WbPageAdapter.test.ts:292-310`. Three cases:

1. With `WB_PUBLISHER_WITHOUT_FORCE_PUBLISH` and a stored pages workflow:
   - Updating a draft variant's content succeeds.
   - Setting `status: "ready"` fails with `Workflows/Variant/NotAuthorized`.
2. With `WB_FORCE_PUBLISHER` and a stored workflow:
   - Setting `status: "ready"` succeeds.
   - Switching to a `WB_PUBLISHER_WITHOUT_FORCE_PUBLISH` context on the same storage (if the helper
     allows two contexts), a content update of that ready variant fails with the same code.
   - If two contexts on the same storage are not possible, drop this second half.
3. With no stored workflow, `WB_PUBLISHER_WITHOUT_FORCE_PUBLISH` can set `status: "ready"`.

No new helpers or fixtures.

## 5. Risks and out of scope

- **Variants that were already `ready` when the workflow was bound** still go live on the next page
  publish. Cleanup is out of scope; note it in the release notes.
- **No review record for variant content.** That is option (c), a separate feature.
- **Admin UI.** `app-website-builder` will show the server error when a non-force publisher marks a
  variant ready. Hiding the control for them (`app-website-builder-workflows`) is a follow-up.
- **Order of checks.** The decorator runs before the use case's own `canEdit("page")` check. A caller
  without page rights on a bound site may see the workflows error instead of
  `WebsiteBuilder/Variant/NotAuthorized`. Both refuse.

## 6. Verification

```bash
yarn build -p @webiny/api-website-builder-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-website-builder --safe-replace 2>&1 | tail -30
WEBINY_STORAGE=sql yarn test packages/workflows-wb/__tests__/api/hooks/forcePublishPage.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows-wb/__tests__/api/target/WbPageAdapter.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows-wb/__tests__/api/registration.test.ts 2>&1 | tail -50
grep -n "RequireForcePublishOnVariantReadyDecorator" packages/workflows-wb/src/api/features/hooks/feature.ts
```

Check that each run reports tests as passed, not skipped.

## Review corrections (apply these; they override the text above)

1. Step 1 creates only the error file (imports only `BaseError`); move the "Imports for step 2" list (GetBoundWorkflowUseCase, WorkflowsPermissions, WorkflowPersistenceError, WB_PAGE_NAMESPACE) into step 2.
2. Error file: `src/domain/variant/VariantForcePublishRequiredError.ts` (mirrors `api-website-builder/src/domain/variant/`), constructor shaped like `VariantValidationError` (`api-website-builder/src/domain/variant/errors.ts:24-29`): `constructor() { super({ message: "..." }); }`.
3. Tests: set up with `createUserContext()` (full access), then a second `createUserContext({ permissions: ... })` on the same storage, as at `forcePublishPage.test.ts:69-75`; drop the hedge. Same for test 1 (no `createAdminContext` / page approval needed).
4. Rationale: replace "Start … can only run variants that already passed the guarded 'ready' step" with "The cascade publishes only `ready` variants, so starting an experiment cannot put unready content live."
5. §5: note the gate is weaker than the publish rule: `canForcePublish` checks permissions only, while the rule also requires authorization enabled, an admin/API-key identity and no step run.
6. Options: (b) "variant traffic gets NotFound (SDK fallback unverified)" instead of "silently breaks". Neither (a) nor (b) covers variants already `ready` at bind time; a publish-time gate in the cascade would, at (b)'s cost for non-force publishers; (a) remains preferred.
7. Cite the augmentation as "the `IScheduleActionErrors` augmentation next to `ApprovedReviewPublishRule`" (O5 moves it), not by line number.

## Owner decision (2026-12-14)

Build (a), narrowed as recommended: marking a variant `ready` (or editing a `ready` one) on a site with a bound pages
workflow needs force publish on `wb.page`. Option (b) is rejected: workflows must never be skipped automatically.
Follow-up to record: variants should eventually go through the review flow themselves (option (c), a `wb.variant`
review target); (a) is the stopgap until then.
