# S1: Creating content as published skips review

Severity: HIGH. Package: `@webiny/api-headless-cms-workflows`. Website Builder: no change needed (see Problem).

## 1. Problem

On a CMS model bound to a workflow, `create<Model>(data)` and `create<Model>From(revision, data)`
take `status: "published"` and write a live revision. No review is involved:

- The only status checks are the CMS publish/unpublish rights:
  `CreateEntryDataFactory.ts:153-168` and `CreateEntryRevisionFromDataFactory.ts:119-134` (both in
  `packages/api-headless-cms/src/features/contentEntry/entryDataFactories/`) check `pw: "p"` / `pw: "u"`.
- No workflow handler listens to the create events for status. `RequireApprovedReviewOnPublish`
  listens to `EntryBeforePublish`, and `CreateEntryUseCase.ts:61-74` publishes only
  `EntryBeforeCreate` / `EntryAfterCreate`. `NullReviewStateOnRevisionCreate.ts:13-16` only clears
  `system.workflow`.
- This was deliberate, for data transfer: `RequireApprovedReviewOnPublish.ts:11-12` and
  `NullReviewStateOnRevisionCreate.ts:7-8` ("D134 point 2, R83"). The test
  `publishAndMove.test.ts:142-161` pins it.
- Storage really makes it live. `DdbCreateEntryRevisionFrom.ts:69-90` writes the published record and
  unpublishes the previously published revision.

The force publish permission (`plans/workflows-force-publish-permission.md`) now covers data
transfer. An API key or admin with `workflows.forcePublish` for the model may publish past a review,
so the exemption is no longer needed.

`status: "unpublished"` is not a problem. It does not touch the published record
(`DdbCreateEntryRevisionFrom.ts:69-70` acts only on `published`), so nothing goes live. It stays
unguarded.

**Website Builder has no create-as-published path.** `CreatePageRepository.ts:20-23` passes only
`{ location, values: data }`. `CreatePageRevisionFromRepository.ts:33-36`, `DuplicatePage` and
`GraduateVariantRepository.ts:39-52` pass no `status` either, so every page revision is created as a
draft (`rawInput.status || STATUS_DRAFT`). The page model is private and has `lifecycleEvents: false`
(`api-website-builder/src/domain/page/page.model.ts:10`), so CMS create handlers would not see it
anyway. The WB comment that says the opposite (`RequireApprovedReviewOnPagePublish.ts:8-9`) is
corrected below.

## 2. Approach

On a bound public model, creating a revision with `status: "published"` must pass
`ApprovedReviewPublishRule` with `allowForcePublish: true`, the same as an immediate publish. A new
revision never has a review: the rule looks the review up by `targetRevisionId`
(`ApprovedReviewPublishRule.ts:34-37`). So in practice the caller needs force publish:

- an admin user or API key,
- with authorization on,
- outside a scheduled run or a workflow step run,
- with `WorkflowsPermissions.canForcePublish("cms.<modelId>")`.

All of that already lives in the rule (`ApprovedReviewPublishRule.ts:50-62`). Unbound models and
private models pass untouched.

Marker scope:

- The rule lets force publish through only when `forcePublishMarkers.isOpen()`
  (`ApprovedReviewPublishRule.ts:53`). Today only the publish and republish decorators open a scope.
- The new handlers call the rule inside `forcePublishMarkers.run(...)`. `run` reuses a scope that is
  already open (`ForcePublishMarkers.ts:12-17`).
- The marker the rule writes is not read by anything. The after-publish handlers
  (`OverrideReviewOnForcedPublish.ts:22-27`) listen to `EntryAfterPublish`, which create never
  publishes, and a new revision has no review to mark `overridden`. They need no change.

Two event handlers, one per create event (one class per file). Opening the scope inside the handler
avoids two more use-case decorators.

Alternatives considered:

- Use-case decorators on `CreateEntryUseCase` / `CreateEntryRevisionFromUseCase` that open the scope:
  two more files, and the marker is still never read.
- Block create-as-published on bound models for everyone: this breaks data transfer, which force
  publish is meant to keep.
- Also guard `unpublished`: nothing goes live, so it adds no protection.

## 3. Steps

1. **New file `packages/api-headless-cms-workflows/src/features/hooks/RequireApprovedReviewOnCreatePublished.ts`.**
   - Class `RequireApprovedReviewOnCreatePublishedImpl implements EntryBeforeCreateEventHandler.Interface`
     (`@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js`).
   - Dependencies: `[ApprovedReviewPublishRule, ForcePublishMarkers]`.
   - `handle(event)`:
     - Read `{ model, entry }` from the payload.
     - Return when `entry.status !== "published"`.
     - Get `namespace = getCmsNamespace(model)`; return when it is `null` (private model).
     - Run `allowed = await this.forcePublishMarkers.run(() => this.publishRule.check({ namespace, targetRevisionId: entry.id, allowForcePublish: true }))`.
       Name the callback's call; don't nest it inside another call's arguments.
     - `throw allowed.error` on failure. `CreateEntryUseCase.ts:77-78` turns the throw into
       `Result.fail`, and the code reaches GraphQL as `Workflows/Review/PublishBlocked`.
   - Doc comment: creating as published is a publish on a bound model (replaces D134 point 2). A new
     revision has no review, so only force publish lets it through. The scope is opened here because
     nothing after a create reads the marker.
   - Export `RequireApprovedReviewOnCreatePublished = EntryBeforeCreateEventHandler.createImplementation({...})`.
2. **New file `.../hooks/RequireApprovedReviewOnRevisionCreatePublished.ts`.** Same as step 1, but:
   - It implements `EntryRevisionBeforeCreateEventHandler` (`.../CreateEntryRevisionFrom/index.js`).
   - It reads `{ model, entry }`. `entry` is the new revision; ignore `original`.
   - A throw there is returned as `Result.fail` (`CreateEntryRevisionFromUseCase.ts:133-144`), after
     the create error event.
3. **`.../hooks/feature.ts`.** Register both handlers in the "`cms.*` adapter rules" block next to
   `RequireApprovedReviewOnPublish` (`feature.ts:57-59`).
4. **Update the comments that describe the exemption:**
   - `RequireApprovedReviewOnPublish.ts:11-12`: replace the sentence with: creating as published is
     guarded by `RequireApprovedReviewOnCreatePublished` and `RequireApprovedReviewOnRevisionCreatePublished`.
   - `NullReviewStateOnRevisionCreate.ts:7-8`: delete the two sentences. The status rule now lives
     in `RequireApprovedReviewOnRevisionCreatePublished`.
   - `packages/api-website-builder-workflows/src/features/hooks/RequireApprovedReviewOnPagePublish.ts:8-9`:
     replace "Creating a page revision as published is not a publish and is not blocked (D134 point 2)"
     with "Page create inputs carry no status, so every new page revision is a draft".
   - `packages/api-workflows/src/domain/review/errors.ts:342-345` (`ReviewPublishBlockedError` doc):
     replace the D134 sentence with "Also thrown when content is created as published on a bound
     model without force publish".
   - `ForcePublishMarkers/abstractions.ts:25-29`: add that the create-as-published handlers open
     their own scope, and that the marker they write is not read.

## 4. Tests

All in `packages/api-headless-cms-workflows/__tests__/hooks/`.

- **`publishAndMove.test.ts:142-161`.** Replace the D134 test with two tests in the same `describe`:
  - "refuses creating as published on a bound model without force publish".
    - Use `createTestContext(WITHOUT_FORCE_PUBLISH)` (already declared at `:27`).
    - `CreateEntryUseCase` with `status: "published"` fails with `Workflows/Review/PublishBlocked`.
    - Create a draft with `createAuthorEntry`. `CreateEntryRevisionFromUseCase` with
      `status: "published"` from it fails with the same code.
    - Creating with `status: "unpublished"` succeeds. This pins the decision.
  - "creates entries and revisions as published with force publish". This is the current test body,
    with the default full-access context.
- **`publishAndMove.test.ts:233`, `forcePublishRule.test.ts:218`, `trashAndDelete.test.ts:249,278,416`.**
  Reword the comment "Created as published without a review (D134 point 2, R83)" to "Created as
  published by a force publisher". These contexts are full access or `CMS_FORCE_PUBLISHER`, except
  the one below.
- **`trashAndDelete.test.ts:268-293`** ("neither blocks on nor cleans up an entry the caller cannot
  access").
  - The `writer` context (`CMS_OWN_DELETER`, no force publish) creates `own` as published. It shares
    the admin's storage, and the admin's storage has the workflow.
  - Add `{ name: "workflows", forcePublish: [{ app: "cms", targets: ["author"] }] }` to the writer's
    `permissions`. Do not switch to `CMS_FORCE_PUBLISHER`: it grants non-own access and breaks what
    the test proves.
  - If the test passes without the change, leave it as it is.

No new test files or fixtures. The rule's identity, authorization and scope guards are already
covered by `forcePublishRule.test.ts`.

## 5. Risks and out of scope

- **Behaviour change for imports that run with authorization off.** Background tasks or scripts that
  create published entries on bound models will now be refused: the rule requires authorization on.
  - In this repo no non-test code creates entries with a status. Only `api-headless-cms`'s own
    factories handle it. The AI `CreateEntryTool` and the admin app pass none.
  - External integrations must use an API key with force publish.
- **No audit record.** A revision created as published by a force publisher has no review and no
  `overridden` record. The trace is the entry's `createdBy` / `firstPublishedBy`. Adding an audit
  fact is out of scope.
- The historical design docs (`docs/.bruno/plans/2026-10-11-workflows-phase-2/00-shared.md`, R83)
  are not edited.
- Website Builder: nothing to change (see Problem).

## 6. Verification

```bash
yarn build -p @webiny/api-headless-cms-workflows --safe-replace 2>&1 | tail -30
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows/__tests__/hooks/publishAndMove.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows/__tests__/hooks/trashAndDelete.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows/__tests__/hooks/forcePublishRule.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows/__tests__/registration.test.ts 2>&1 | tail -50
# Other tests may create entries as published with a non-force identity; run the package once.
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows 2>&1 | tail -50
yarn build -p @webiny/api-website-builder-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-workflows --safe-replace 2>&1 | tail -30
# The exemption wording is gone from source.
grep -rn "D134 point 2" packages/*/src | grep -v "/dist/"   # expect no output
```

Check that each run reports tests as passed, not skipped. Without `WEBINY_STORAGE` the suites skip.

## Review corrections (apply these; they override the text above)

1. Tests, unpublished case: `WITHOUT_FORCE_PUBLISH` (`publishAndMove.test.ts:28`) is `CMS_PUBLISHER` with `pw: "p"` only, so creating `unpublished` fails with NotAuthorized. Instead: in a context with `{ permissions: [...CMS_PUBLISHER, { name: "cms.contentEntry", rwd: "rwd", pw: "pu" }, WORKFLOWS_EDITOR] }`, creating with `status: "unpublished"` succeeds. Declare it as a local const next to `WITHOUT_FORCE_PUBLISH`; don't change `WITHOUT_FORCE_PUBLISH`.
2. Comment texts: `publishAndMove.test.ts:233` and `forcePublishRule.test.ts:218` ("Created as published without a review (D134 point 2, R83)") become "Created as published by a force publisher." The three `trashAndDelete.test.ts:249,278,416` comments ("OpenSearch deleteMultiple needs a published record; created as published (R83).") become "OpenSearch deleteMultiple needs a published record; created as published by a force publisher."
3. The trashAndDelete writer change is required (no hedge): `permissions: [...CMS_OWN_DELETER, { name: "workflows", forcePublish: [{ app: "cms", targets: ["author"] }] }]`.
4. Step 1 code: build `const params: ApprovedReviewPublishRule.Params = { namespace, targetRevisionId: entry.id, allowForcePublish: true };` first, then `await this.forcePublishMarkers.run(() => this.publishRule.check(params))`.
5. Paths: `entryDataFactories/CreateEntryDataFactory/CreateEntryDataFactory.ts` and `entryDataFactories/CreateEntryRevisionFromDataFactory/CreateEntryRevisionFromDataFactory.ts`.
6. Ordering note: O5 moves `ApprovedReviewPublishRule`/`ForcePublishMarkers` into api-workflows and O2 replaces `getCmsNamespace`; both must include the two new hook files in their importer lists.
7. Step 4: also update `ApprovedReviewPublishRule/abstractions.ts:31-40` ("never outside a marker scope") to say the create-as-published handlers open their own scope.
