# Content Releases Phase 6: Pages and Redirects Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let Website Builder pages and redirects be marked, checked, scheduled, run and undone in releases, with the same rules as CMS entries.

**Architecture:** A new package, `@webiny/content-releases-wb`, registers two `ReleaseTargetHandler` implementations and thin handlers for page, redirect and review events. All rules stay in the main package; nothing there gets a branch per target type. Pages and redirects are entries of private CMS models without CMS events, so single reads that need the user's rights and all writes go through the Website Builder use cases, and batched reads go through the CMS use cases by id.

**Tech Stack:** as phases 2–5, plus `@webiny/api-website-builder`, `@webiny/api-website-builder-scheduler`, and `@webiny/api-aco` for the folder rights.

**Spec:** [spec.md](../spec.md). Master plan: [plan.md](../plan.md). Names: [contracts.md](./contracts.md).

**Covers, for pages and redirects:**

| Spec section | Decisions |
| --- | --- |
| 1 (redirects as on/off items), 2 (conditions, updates, own schedules, re-marking) | D42, D47, D85, D86, D88, D89, D92, D118 |
| 4, 5 (findings) | D13–D15, D74, D76, D96 |
| 6 ("Release Content": order, attribution, skipping), 7 (restore without validation and approval) | D52, D87, D90, D93 |
| `getContentPath` for "Open content" | D98 |

## Global Constraints

- All constraints of [phase 1](./phase-1-foundation.md) to [phase 3](./phase-3-releases.md) and the rules in contracts.md.
- Needs phase 4 (`skipValidation` in `api-headless-cms`, `RestorePublishRun`, the run task) and phase 5 (scheduling). Tasks 1, 2 and 4 need only phase 3.
- Redirects have no revisions, drafts, publish right, validation or workflow. `revisionId`, `revisionNumber` and `liveRevisionId` are null. "Live" means `isEnabled`.
- Marking a redirect needs the edit right, marking a page the publish right. Both rights cover both actions.
- `skipValidation` is internal: no GraphQL input, scheduler action or tool sets it.
- `content-releases` never imports from `content-releases-wb`, and `content-releases-wb` does not import from `content-releases-cms` outside its tests.
- Page experiments (A/B testing) are out of scope.

## Review Focus

1. A page is moved to the trash while it is in a Draft or Scheduled release; the check reports it as deleted (plan.md, case 4; tasks 4 and 5).
2. A redirect is passed with its Website Builder id, `<id>#0001`, once and without the suffix another time: both must find the same link record (`TargetInputToRefMapper`, phase 2; tested with real redirects in task 2).
3. Undoing release A turns a redirect off that is eligible in release B: it is withdrawn from B, and A's own change to its own redirect withdraws nothing (task 4).
4. Publishing a page is refused by a "before publish" handler. `PublishPageUseCase` then throws instead of returning a failed result, and the item must fail, not the whole run (task 3).
5. An older revision of a page is marked and a newer one is edited: the marked one must not be reported as edited (task 1).

## Not in this phase

Every button, bar, dialog and list column (phase 8), notifications (phase 7). No new rules: a test here that needs a change in the main package shows a missing seam in `ReleaseTargetHandler`; report it instead of adding a branch.

## Contract changes needed

None open: [contracts.md](./contracts.md) contains the changes this phase asked for.

"Open content" of a redirect can only open the redirect list, because `getContentPath(ref)` knows neither its path nor its folder, and redirects have no route of their own. See "Known limits".

## Facts from the code

| Fact | Where |
| --- | --- |
| Pages and redirects are private CMS models with `lifecycleEvents: false`, so the handlers of `content-releases-cms` never see them | `api-website-builder/src/domain/page/page.model.ts`, `domain/redirect/redirect.model.ts` |
| `WbPage.savedOn` is the save time of the whole entry. Only the CMS entry has `revisionSavedOn` | `domain/page/EntryToPageMapper.ts` |
| Publishing keeps `revisionSavedOn`; updating a redirect changes it | `api-headless-cms/…/CreatePublishEntryDataFactory.ts`, `UpdateEntryDataFactory.ts` |
| A "before" handler that throws makes `UpdatePageUseCase`, `PublishPageUseCase`, `TrashPageUseCase`, `DeletePageUseCase`, `DeletePageRevisionUseCase`, `UpdateRedirectUseCase` and `DeleteRedirectUseCase` **reject**. GraphQL keeps the error code (`utils/resolve.ts`) | `features/pages/*/…UseCase.ts` |
| `UnpublishPageUseCase` accepts only the id of the live revision | `api-headless-cms/…/UnpublishEntryUseCase.ts` ("Entry is not published!") |
| Reads by ids leave out entries in the trash | `GetEntriesByIdsNotDeletedDecorator` and its siblings |
| Deleting a page from the trash publishes `PageBeforeDelete` as well | `features/pages/DeletePage/DeletePageUseCase.ts` |
| Redirects are deleted permanently and have no trash | `features/redirects/DeleteRedirect/DeleteRedirectRepository.ts` |
| Deleting the only revision of a page also publishes the page-delete events | `features/pages/DeletePageRevision/DeletePageRevisionUseCase.ts` |
| Moving publishes its own events; the review sync writes with `UpdateEntrySystemUseCase`. Neither is an update | `features/pages/MovePage/`, `workflows-wb/src/api/features/target/WbPageReviewTargetSync.ts` |

---

### Task 1: Package and the page target handler

**Files:**
- Create `packages/content-releases-wb/` with the same root files as `packages/content-releases-cms` (phase 2, task 5); `src/ContentReleasesWb.tsx`, `src/index.ts`, `src/api/Extension.ts`
- Create `src/api/features/pageTarget/WbPageReleaseTargetHandler.ts`, `WbPageApproval/` (`abstractions.ts`, `WbPageApproval.ts`, `index.ts`; internal), `feature.ts`
- Modify `packages/project-template-base/src/DefaultExtensions.tsx` (`<ContentReleasesWb />` after `<ContentReleasesCms />`) and `package.json`
- Create `__tests__/__helpers/context.ts`: copy `workflows-wb/__tests__/api/__helpers/handler.ts`; register `CmsWorkflowsFeature` (`@webiny/workflows-cms/api`, a dev dependency) in place of its stand-ins `FakeCmsWorkflowModelParser` and `FakeCmsEntryTargetLoader`, because task 5 also runs entries with a workflow; add `SchedulerFeature`, `WebsiteBuilderSchedulerFeature` and `CmsSchedulerFeature` as in `api-website-builder-scheduler/__tests__/__mocks/context/useHandler.ts`, then the three content-releases extensions. An option leaves the workflows features out, another replaces `NoopFolderLevelPermissions` by a fake that allows read and refuses write for one folder. Create `pages.ts` (copy `createPage` from the `pages.ts` next to that handler) and `redirects.ts`
- Test: `__tests__/project/extension.test.tsx`, `__tests__/api/pages/describe.test.ts`, `check.test.ts`, `liveState.test.ts`, `schedules.test.ts`

**Interfaces:**
- Consumes: `ReleaseTargetHandler` and its types.
- Produces: the handler for `wbPage`; `WbPageApproval.listNotApproved(p: { revisionIds: string[] }): Promise<Result<string[], ReleaseTargetFailedError>>`.

| Method | Built on |
| --- | --- |
| `describe` | `GetPageByIdUseCase` as the current user, which applies page and "own" rights, but folder **read** only. `PageNotFoundError` → `NotFound`, `PageNotAuthorizedError` → `NotAuthorized`, any other → `Failed`. Then `WbPermissions.canPublish("page")`, `canAccess("page", page)`, and write access to `page.location.folderId` (contracts.md, "`ReleaseTargetHandler`"). `status === "published"` → `unpublish`. `targetId` is `page.entryId`, `revisionId` is `page.id`. `title` is `properties.title`, or the page id when it is empty; `path` is `properties.path` or null; `modelName` is null. `savedOn` is `revisionSavedOn` of the entry read by id. |
| Validation | `ValidateEntryUseCase` with the page model, in `withoutAuthorization`, as for entries. This is the same validation publishing runs. The page model has no validators today, so nothing fails. |
| Approval | like `CmsEntryApproval` (phase 2), with the namespace `wb.page` and `ListReviewsByTargetsUseCase` with page ids. Two small classes instead of a shared one, because the main package must not depend on workflows. |
| `check` | `GetEntriesByIdsUseCase` for publish items, `GetLatestEntriesByIdsUseCase` for unpublish items, `GetPublishedEntriesByIdsUseCase` for all; one model, so the number of calls is fixed. |
| `getLiveState` | the same three reads by id. They return CMS entries, so `changedBy` and `changedOn` are `revisionLastPublishedBy` and `revisionLastPublishedOn` of the published one, as for entries. `WbPage` does not have these fields (`EntryToPageMapper.ts`) and needs no change |
| `getOwnSchedules` | `[ListScheduledActionsUseCase, { optional: true }]` in `withoutAuthorization`, `limit` 10000, namespace `WebsiteBuilder/Type/page`. One target: `targetId_startsWith: "<pageId>#"`; several: the whole namespace, matched in memory. |
| `fromSchedule` | `extractModelIdFromNamespace` from `@webiny/api-website-builder-scheduler/utils/namespace.js` returns `"page"`; page id from `parseIdentifier` |
| `getContentPath` | `/website-builder/pages/editor/<revisionId>`, encoded, as `WbPageReviewTargetLink.ts` |
| `apply`, `restore` | `ReleaseTargetNotSupportedError` until task 3 |

- [ ] **Step 1: Write the failing tests**
  - Extension: `extensionSources(config, "Api/Extension")` equals `["api/Extension.js"]`; both handlers are found with the extensions registered in any order
  - `describe`: "a draft will be published", "an unpublished revision will be published", "a live revision will be unpublished"; "title, path and revision number are copied": `"Home"`, `"/home"`, `1`; `modelId` and `modelName` are null
  - "refuses a user without the publish right": `Target/NotAuthorized`; "… who may only use their own pages, for someone else's page"; "allows a user with the publish right but without the unpublish right to mark a live page"; "refuses a viewer of the page's folder, for a draft and for a live page": `Target/NotAuthorized`; "allows an editor of the folder, and a page in the root folder"
  - "a missing page and one in the trash are not found": `Target/NotFound`
  - "refuses an invalid draft": a `ValidateEntryUseCase` decorator that returns one error → `Target/NotReady`, `reason` `"invalid"`; "does not validate a live page"
  - With a workflow bound to pages: "refuses a revision without an approved review" (`reason` `"notApproved"`), "allows an approved and an overridden one", "asks for no approval when unpublishing", "a failed review lookup is a failure, not an approval"; without the workflows features: "marks without approval"
  - `check`: one test per finding with its exact code and severity: `deleted`, `invalid`, `editedAfterMarking`, `notApproved`, `rollback` (revision 1 marked, revision 2 live), `alreadyPublished`, `alreadyUnpublished`
  - "editing a newer revision does not report the marked one": revision 1 marked, revision 2 updated → no `editedAfterMarking`
  - "a page in the trash is reported as deleted", for a publish and for an unpublish item
  - "an unpublish item is only checked for existence and being live"
  - "50 pages need a fixed number of reads": equal call counts for 5 and 50 items
  - `getLiveState`: live, not live, live in another revision, in the trash (`exists` false, `isLive` false); "names who published the live revision and when, also after publishing it again"; "both are null when it is not live or in the trash"
  - `getOwnSchedules`: "finds a schedule on another revision of the page"; "ignores other pages and redirects"
  - `fromSchedule`: `("WebsiteBuilder/Type/page", "abc#0002")` → type `wbPage`, `targetId` `"abc"`; `Cms/Entry/article` and `WebsiteBuilder/Type/redirect` → null
  - `getContentPath`: `{ revisionId: "abc#0002" }` → `"/website-builder/pages/editor/abc%230002"`
- [ ] **Step 2: Run them.** `yarn test packages/content-releases-wb/__tests__/api/pages/describe.test.ts`, then the others. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases-wb): add the page target handler`

### Task 2: The redirect target handler

**Files:**
- Create `src/api/features/redirectTarget/WbRedirectReleaseTargetHandler.ts`, `feature.ts`
- Test: `__tests__/api/redirects/describe.test.ts`, `check.test.ts`, `liveState.test.ts`, `schedules.test.ts`, `__tests__/api/graphql/targetIds.test.ts`

**Interfaces:** Produces: the handler for `wbRedirect`.

| Method | Built on |
| --- | --- |
| `describe` | `GetLatestEntriesByIdsUseCase` with the redirect model in `withoutAuthorization` gives the stored id and `revisionSavedOn`; none → `NotFound`. Then `GetRedirectByIdUseCase` as the current user, `WbPermissions.canEdit("redirect", redirect)`, and write access to the redirect's folder, because `GetRedirectByIdUseCase` checks folder read only. Enabled → `unpublish`, disabled → `publish`. `title` is `redirectFrom`, `path` is `redirectTo`. No validation, no approval. |
| `check`, `getLiveState` | one `GetLatestEntriesByIdsUseCase` call. Findings: `deleted`, `editedAfterMarking` for both actions (D112; the other types report it for publish items only), `alreadyPublished`, `alreadyUnpublished`. `isLive` is `isEnabled === true`: the field can be empty. `changedBy` and `changedOn` are `revisionSavedBy` and `revisionSavedOn` of the same entry, on or off: the CMS stores no user for the switch itself, so a later edit of the path replaces them (D123). |
| `getOwnSchedules`, `fromSchedule` | as for pages, namespace `WebsiteBuilder/Type/redirect`. `fromSchedule` returns `revisionId: null`. |
| `getContentPath` | `/website-builder/redirects` |

The stored redirect id is read, never built from the target id, so nothing relies on the version always being 1.

- [ ] **Step 1: Write the failing tests**
  - `describe`: "a disabled redirect will be turned on": action `"publish"`; "an enabled one will be turned off": `"unpublish"`; "a redirect without a value for isEnabled counts as disabled"
  - "revision fields are null, the title is the from path and the path is the target": `"/old"`, `"/new"`
  - "needs the edit right": a user who can only read → `Target/NotAuthorized`; "… only own redirects, for someone else's redirect"; "refuses a viewer of the redirect's folder, to turn it on and off": `Target/NotAuthorized`; "allows an editor of the folder"
  - "a deleted redirect is not found"
  - "is marked without validation and approval, also while a workflow is bound to pages"
  - `check`: each finding above with code and severity; "a redirect edited after marking is an error for both actions": one to turn on and one to turn off, `targetSavedOn` older → `editedAfterMarking`, severity `error`; "an unchanged one has no such finding"; "never returns `rollback`, `invalid` or `notApproved`"
  - "50 redirects need one read"
  - `getLiveState`: "names the user who switched it, on and off"; "after a later edit of the path it names that user and time"; "saving without a change keeps both"; "a user without a name gives `changedBy` null and keeps `changedOn`"; "a deleted redirect has neither"
  - `getOwnSchedules`: "finds enable and disable schedules": `actionType` `"publish"` and `"unpublish"`
  - `fromSchedule`: `("WebsiteBuilder/Type/redirect", "abc#0001")` → `{ type: "wbRedirect", targetId: "abc", revisionId: null, modelId: null }`
  - GraphQL: "the same redirect with and without a revision suffix is one target": `markEligible` with `"abc#0001"`, then `withdraw` with `"abc"` → no record and no claim remain; the same for a page id
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases-wb): add the redirect target handler`

### Task 3: Apply and restore

**Files:**
- Modify in `packages/api-website-builder/src/features/pages/PublishPage/`: `abstractions.ts` (`IPublishWbPageParams.skipValidation`, as in contracts.md), `PublishPageUseCase.ts` (pass it to the repository), `PublishPageRepository.ts` (pass it to `PublishEntryUseCase`)
- Modify both handlers: `apply`, `restore`
- Test: `packages/api-website-builder/__tests__/pages.publishSkipValidation.test.ts`; `packages/content-releases-wb/__tests__/api/pages/apply.test.ts`, `restore.test.ts`; `__tests__/api/redirects/apply.test.ts`, `restore.test.ts`

**Interfaces:**
- Consumes: phase 4: `skipValidation` on `PublishEntryUseCase`, `RestorePublishRun` (`{ optional: true }`).
- Produces: `apply` and `restore` for both types.

| Call | Page | Redirect |
| --- | --- | --- |
| `apply`, publish | `PublishPageUseCase.execute({ id: revisionId })` unless that revision is live | `UpdateRedirectUseCase.execute(id, { isEnabled: true })` unless enabled |
| `apply`, unpublish | `UnpublishPageUseCase` with the id of whichever revision is live; nothing live → ok | `{ isEnabled: false }` unless disabled |
| `restore` to live | `PublishPageUseCase.execute({ id: liveRevisionId, skipValidation: true })` inside `RestorePublishRun.run`, unless that revision is live | `{ isEnabled: true }` |
| `restore` to not live | unpublish whichever revision is live; nothing live → ok | `{ isEnabled: false }` |

- The caller sets the identity (phase 4). The handlers run in `withoutAuthorization` and check no rights, as for entries.
- Every use case call is wrapped. A thrown error and a failed `Result` get the codes of contracts.md, "`ReleaseTargetHandler`": a missing page or redirect → `Target/NotFound`; `Workflows/Review/PublishBlocked`, which the before-publish handler of the workflows package throws → `Target/NotReady` `"notApproved"`; everything else, also a failed page validation → `Target/Failed` with the original code in `data.code`.
- `restore` still publishes the page events, so caches, webhooks and page schedules react as for every publish.
- **Save time of a redirect.** Switching it changes `revisionSavedOn`. The read after it can return the old record (DynamoDB), and reading again does not help: the first read fills the DataLoader, which only a write empties. A stale time on the link would later show as a false `editedAfterMarking`, and block the Draft after an automatic revert. The redirect handler therefore keeps `{ isEnabled, savedOn, savedBy }` of what `UpdateRedirectUseCase` returned, per target, and `getLiveState` answers with it while the record it read is older. `savedOn` and `revisionSavedOn` get the same time in an update, and `savedBy` and `revisionSavedBy` the same user, so `changedBy` always belongs to `changedOn`. The handler is registered `.inSingletonScope()`, so `apply`, `restore` and `getLiveState` of one iteration share it. Entries and pages do not need this: publishing keeps their save time.
- Only `isEnabled` is written to a redirect, never the whole record, so a restore cannot bring back an old target.

- [ ] **Step 1: Write the failing tests**
  - `api-website-builder`: "publishes an invalid page only with skipValidation", with a `CreatePublishEntryDataFactory` decorator that records its options: `skipValidation` reaches it as `true`, and is absent for a normal publish; "`publishPage` in GraphQL has no such argument" (introspection)
  - Page `apply`: "publishes the marked revision"; "replaces another live revision"; "does nothing when it is live already" (no `page.afterPublish` event); "takes whichever revision is live offline": marked revision 1, live revision 2 → nothing live; "nothing live is ok"
  - "a throwing before-publish handler becomes a failed result": code `ContentReleases/Target/Failed`, `data.code` is the handler's code
  - "an unapproved revision is still refused by apply", with a workflow bound: `ContentReleases/Target/NotReady`, `reason` `"notApproved"`, page not live
  - Page `restore`: "publishes the previous revision without validation and approval"; "takes the page offline when nothing was live before"; "does nothing when the state is already right"; "works without the workflows features"; "a deleted previous revision fails": `ContentReleases/Target/NotFound`; "works for a user without any rights"
  - "the approval rule applies again right after a restore": a normal publish of an unapproved revision is refused
  - Redirect: "turns it on and off"; "does nothing when it is already in that state" (no `redirect.afterUpdate` event); "keeps a target path that was changed since": target changed to `/other` after the state was saved → restored `isEnabled`, target still `/other`; "the state read afterwards has the new save time"; "… also while the storage still returns the old record", after `apply` and after `restore` (with a copy of `StaleReads` of phase 4); "a later change by someone else wins over the remembered one"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`, then the existing suites of the changed code, one at a time: `packages/api-website-builder/__tests__/pages.test.ts`, `pages.beforeEvents.test.ts`, `pages.permissions.test.ts`, and `packages/api-website-builder-scheduler/__tests__/pageActionHandlers.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases-wb): publish, unpublish and restore pages and redirects`

### Task 4: Page, redirect and review event handlers

**Files** (in `packages/content-releases-wb`, one class per file):
- Create `src/api/features/pageGuards/`: `RefusePageUpdateWhileLocked.ts` (`PageBeforeUpdateEventHandler`), `RefusePageTrashWhileLocked.ts` (`PageBeforeTrashEventHandler`), `RefusePageDeleteWhileLocked.ts` (`PageBeforeDeleteEventHandler`), `RefusePageRevisionDeleteWhileLocked.ts` (`PageRevisionBeforeDeleteEventHandler`), `WithdrawOnPageUpdate.ts` (`PageAfterUpdateEventHandler`), and check resets on `PageAfterPublish`, `PageAfterUnpublish`, `PageAfterTrash`, `PageAfterRestore`, `PageAfterDelete`, `PageRevisionAfterDelete`; `feature.ts`
- Create `src/api/features/redirectGuards/`: `RefuseRedirectUpdateWhileLocked.ts` (`RedirectBeforeUpdateEventHandler`), `RefuseRedirectDeleteWhileLocked.ts` (`RedirectBeforeDeleteEventHandler`), `WithdrawOnRedirectUpdate.ts` (`RedirectAfterUpdateEventHandler`), a check reset on `RedirectAfterDelete`; `feature.ts`
- Create `src/api/features/reviewGuards/`: resets for the six review events of phase 2, task 6, for reviews whose `model` is `wb.page`; `feature.ts`
- Test: `__tests__/api/guards/pageUpdate.test.ts`, `pageDelete.test.ts`, `redirectUpdate.test.ts`, `redirectDelete.test.ts`, `events.test.ts`, `reviewEvents.test.ts`, `schedule.test.ts`

**Interfaces:** Consumes: `GuardTargetUpdateUseCase`, `GuardTargetsDeleteUseCase`, `WithdrawUpdatedTargetUseCase`, `ResetTargetsCheckUseCase`, and the schedule refusal of phase 2, which works for these types through `fromSchedule`.

Handler abstractions come from `@webiny/api-website-builder/features/pages/<Name>/index.js` and `features/redirects/<Name>/index.js`. The rules are those of phase 2, task 6: before-handlers throw the guard's error, after-handlers log and never throw. Moves, duplicates, new draft revisions and revision descriptions are not handled. An update that also changes the folder is an update. A delete is refused for the whole page, whichever revision it names. Deleting the only revision calls the guard twice, because it publishes both before-events; that is harmless.

- [ ] **Step 1: Write the failing tests**, through the real Website Builder use cases
  - Pages
    - "updating a marked draft withdraws it"; "so does a save without changes"; "updating another revision does not"; "moving the page does not"
    - "updating a draft in a Scheduled release returns the release to Draft"
    - "while Running the update is refused and the page is unchanged": `UpdatePageUseCase` rejects with `ContentReleases/Target/Locked`; through GraphQL `updatePage` returns the same `error.code`
    - "while Running the page cannot be moved to the trash, deleted permanently, or lose a revision, the marked one or another": the use cases reject with `ContentReleases/Target/Locked`, the page and its revisions are still there; through GraphQL the same `error.code`; "deleting works again when the run has ended"
    - "while a retry or undo changes the page (a placed marker) the same is refused, and another revision can be edited"
    - "when the release is busy the save succeeds, the record stays and the check reports editedAfterMarking"
    - **"moving a page to the trash keeps it in the release and the check reports it as deleted"**: a Scheduled release stays `"scheduled"`, `checkStatus` is `"notChecked"`; after `checkRelease` it is `"failed"` with finding `deleted`
    - "restoring it from the trash resets the check, which then passes"
    - "deleting the marked revision reports `deleted`, deleting another revision does not"; "deleting the only revision does too"
  - Redirects
    - "any update withdraws it, for a redirect to turn on and for one to turn off": change the target path; change only `isEnabled`; a scheduled enable that ran
    - "when the release is busy the save succeeds, the record stays and the check reports editedAfterMarking", for both actions
    - "while Running the update is refused": `ContentReleases/Target/Locked`, `isEnabled` unchanged, also through GraphQL; "… and so is deleting it"; "both also while a retry or undo changes it" (a placed marker), and inside the scope of that release the update passes
    - "a change inside the scope of its own release withdraws nothing"; "a change inside the scope of release A withdraws it from release B, and B returns to Draft"
    - "a deleted redirect stays in the release and the check reports `deleted`"
  - "each event resets the check and keeps a Scheduled release Scheduled": table over all reset handlers
  - Reviews: "a cancelled review of `wb.page` resets the check"; "a review of `cms.article` with the same target id does not reset a page"
  - Schedules: "a publish and an unpublish schedule for a marked page is refused, on every revision": `ContentReleases/Target/InRelease`; the same for redirects; "works again after withdrawing"; "a schedule of a redirect that is due while a marker is in place fails with an error and changes nothing", for enabling and disabling; "a page with its own schedule cannot be marked": `ContentReleases/Target/HasSchedule`
  - "without the license an update leaves the record and passes, and so does a delete; both are refused while Running and while there is a marker"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`; then `packages/api-website-builder-scheduler/__tests__/redirectActionHandlers.test.ts` and `packages/workflows-wb/__tests__/api/registration.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases-wb): react to page, redirect and review changes`

### Task 5: The rules of phases 2–5 for all three types

**Files:**
- Create `packages/content-releases-wb/__tests__/targets/drivers/`: `TargetDriver.ts` (interface), `CmsEntryDriver.ts`, `WbPageDriver.ts`, `WbRedirectDriver.ts`
- Create `__tests__/targets/marking.test.ts`, `releases.test.ts`, `runs.test.ts`, `scheduling.test.ts`, `mixedRelease.test.ts`, `__tests__/api/graphql/targets.test.ts`
- Modify `package.json`: `@webiny/content-releases-cms` as a dev dependency

The tests of phases 2–5 with fake handlers prove the rules of the main package once; they do not depend on a type. This task runs the ones that depend on real content for every type, with `describe.each` over three drivers in one place. The fake task service and controller are those of phase 3.

```ts
interface TargetDriver {
    readonly type: ReleaseTargetType;
    readonly supports: { revisions: boolean; approval: boolean; trash: boolean };
    createOffline(title: string): Promise<ReleaseTargetRef>;       // a draft, or a disabled redirect
    createLive(title: string): Promise<ReleaseTargetRef>;
    update(ref: ReleaseTargetRef): Promise<void>;                   // through the use case of the app
    setLive(ref: ReleaseTargetRef, isLive: boolean): Promise<void>; // outside a release
    newRevision?(ref: ReleaseTargetRef): Promise<ReleaseTargetRef>;
    isLive(ref: ReleaseTargetRef): Promise<boolean>;
    remove(ref: ReleaseTargetRef): Promise<void>;                   // to the trash where there is one
    schedule(ref: ReleaseTargetRef, action: ReleaseAction): Promise<Result<unknown, { code: string }>>;
    changedBy(ref: ReleaseTargetRef): Promise<string>;              // id of the user the last change is attributed to
}
```

- [ ] **Step 1: Write the failing tests**; a case that needs revisions, approval or a trash is skipped by `supports`, with the reason in its name
  - Marking (phase 2): "mark, list, withdraw"; "an update withdraws"; "an own schedule prevents marking, a mark prevents scheduling"; "marking another revision keeps the record"; "the marking user needs the right"; "open content has the right path"
  - Releases (phase 3): "add, check, remove"; "an offline item gives `publish`, a live one `unpublish`"; "removed content fails the check with `deleted`"; "an already reached state is a warning"; "a clone keeps the action, and content changed since the run has no `editedAfterMarking`"
  - Runs (phase 4): "publish and unpublish, then undo restores both"; "the change is attributed to the marking user, not to the user who started the run"; "an item in its target state is skipped"; "a failing item ends as Partially released and retry fixes it"; "with Revert everything the content is back, the release is a Draft and its next check has no `editedAfterMarking`"; "the task is killed between the change and saving its result: undo restores the item"; "an update and a delete while Running are refused"; "… and during an undo and a retry, for the items they change": tried in the undo of a fake step (entries and pages: delete and mark only, because their revision is published by then), and in a step before "Release Content" of a retry from the start; each refusal has the code `ContentReleases/Target/Locked`; "an undo switches a redirect that is eligible again, and withdraws it"; "undo overwrites a change made after the run, and the preview lists it with its `change`, the user and the time" (another live state; an edited redirect path is neither listed nor overwritten)
  - Scheduling (phase 5): "a scheduled release runs at its time"; "removed content fails the final check, nothing is changed and the release is a Draft"
  - Mixed release: one publish and one unpublish item of each type → the recorded order of changes is entry publish, entry unpublish, page publish, page unpublish, redirect on, redirect off; `byActionAndType` has six keys with 1 each; the list filter by type returns 2 items per type; the release has `publishCount` 3 and `unpublishCount` 3; before adding, the eligible list with `types` `["wbPage", "wbRedirect"]` returns 4 items
  - "one release holds an entry and a page with the same id": two claims, two records
  - "turning redirect `/a` off and `/b` with the same from path on works in one release" (spec section 1): afterwards only the second is enabled
  - GraphQL: "mark, add, check, run and undo a page and a redirect", with `revisionNumber` null for the redirect
- [ ] **Step 2: Run them.** A failure here is a bug in a handler or in an earlier phase, not a missing feature: fix the handler, or stop and report when the main package has to change.
- [ ] **Step 3: Run the task's files** with `yarn test`, `yarn test:os` and `yarn test:sql`, then the phase 2–5 suites: `yarn test packages/content-releases`, `yarn test packages/content-releases-cms`. Expected: PASS.
- [ ] **Step 4: Commit** `test(content-releases-wb): run the release rules for all target types`

## Known limits

- "Open content" of a redirect opens the redirect list, not the redirect. Opening it directly needs a route parameter in `app-website-builder` and a dialog that can load a redirect that is not in the list; neither exists. The release manager sees the from path as the title and can search for it.
- Undo of a page in the trash reports it as restored when it was offline before the run. The trash keeps the published record (`DdbRestoreFromBin.ts`), so restoring the page from the trash later puts the released revision live again. The same holds for entries.
- Graduating an experiment variant creates a page revision directly in the CMS and publishes no page event, so the check is not reset (D95). The final check still sees the real state.
- `ValidateEntryUseCase` finds nothing for pages today, because the page model has no validators. The code runs so that later validators count without a change here.

## Done when

- [ ] The tests of phases 2–5 pass for all three types on all four storage presets, with no skipped tests except those a type does not support.
- [ ] Case 4 of "Review focus" in plan.md is pinned by the trash test in task 4.
- [ ] `yarn check -p` passes for `@webiny/content-releases-wb`, `@webiny/content-releases` and `@webiny/api-website-builder`.
