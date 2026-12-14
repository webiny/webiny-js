# P10 — Cache a refused `listWorkflows` for the session

Verdict: **drop**. The premise doesn't hold.

## 1. Problem

The finding says a user without workflows read permission gets `NotAuthorized` from `listWorkflows`
on every editor open and row-menu open. The repository does not cache failures, so each open would
repeat the request (`app-workflows/src/review/repository/ReviewRepository.ts:55-77`).

The repository part is true: a failure drops the cached promise (`:69-75`). But the API does not
refuse the users who reach those screens:

- **CMS.** `ListCmsEntryWorkflowsUseCase` fails only for an anonymous identity (`viewer.getActor()`,
  `api-headless-cms-workflows/src/features/wrappers/ListCmsEntryWorkflows/ListCmsEntryWorkflowsUseCase.ts:28-32`;
  `CurrentReviewViewer.getActor` refuses only anonymous). Every other user gets the workflows they
  can read, filtered per model (`:56-74`, `features/wrappers/shared/canReadCmsWorkflow.ts:37-47`).
  A user with no workflow permission gets `[]`, which is cached.
- **WB.** `ListWebsiteBuilderPageWorkflowsUseCase` refuses (`Workflows/Workflow/NotAuthorized`) only
  when the identity can neither edit workflows nor read pages
  (`api-website-builder-workflows/src/features/wrappers/ListWebsiteBuilderPageWorkflows/ListWebsiteBuilderPageWorkflowsUseCase.ts:28-39`,
  `features/wrappers/shared/canReadWbWorkflows.ts`). The callers are the page editor bar, the
  page list row menu and Request review (`GetBoundWorkflowUseCase`, through
  `TargetReviewPresenter`, `RequestReviewPresenter` and `BoundWorkflowPresenter`). All of them
  require page read to be on screen at all.

What remains uncached is a transient failure (network, 5xx). Retrying that on the next open is the
correct behaviour. A session-long negative cache would turn one blip into a missing review bar until
reload.

## 2. Approach

None. No code change.

## 3. Steps

None.

## 4. Tests

None.

## 5. Risks and out of scope

Noted, not perf: the per-session workflow-list cache (`ReviewRepository.ts:51`, invalidated only by
`invalidateWorkflows` after this admin's own edits) does not see workflows that another admin
creates, binds or deletes until a reload. The API enforces the bound workflow, so a stale list
shows the wrong bar but grants nothing. If this becomes a support issue, invalidate on the
`ReviewActivity` signals of a workflow change. Out of scope here.

## 6. Verification

The claims above can be re-checked with:

```bash
grep -n "WorkflowsNotAuthorizedError\|getActor" packages/api-headless-cms-workflows/src/features/wrappers/ListCmsEntryWorkflows/ListCmsEntryWorkflowsUseCase.ts packages/api-website-builder-workflows/src/features/wrappers/ListWebsiteBuilderPageWorkflows/ListWebsiteBuilderPageWorkflowsUseCase.ts
```
