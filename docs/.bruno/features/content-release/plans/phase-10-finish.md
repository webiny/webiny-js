# Content Releases Phase 10: Finish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prove that Content Releases works in a real, licensed project and at the expected size, close every point the other plans could not verify, and publish the documentation and the release.

**Architecture:** One new e2e area with three journeys, run by the existing `/e2e` workflow on the licensed variants. Costs that must not grow are pinned by normal tests; times are measured on deployed AWS projects by a load script that uses only the public GraphQL API. Documentation goes to the docs repository, the step guide also to the MCP skills in this one.

**Tech Stack:** `e2e` / `@e2e-dev/web` (TesterArmy) in `e2e/`, GitHub Actions through `github-actions-wac`, vitest, `tsx` scripts, MDX in `docs.webiny.com`.

**Spec:** [spec.md](../spec.md), all sections, as a whole. Decisions D90–D126 where the documentation must state them. Master plan: [plan.md](../plan.md), "Risks" and "Order of work". Names: [contracts.md](./contracts.md).

## Global Constraints

- The rules of contracts.md and the constraints of phases 1 to 9 apply. This phase adds no product feature. A bug found here is fixed in the package that owns it, with a test there.
- Every e2e test carries exactly one area tag. A test that needs the license is tagged `wcp` and **fails** on an unlicensed project; it never skips (`e2e/README.md`).
- Names in e2e tests are unique per run. No assertion on total counts or empty lists, because shards share a database.
- Workflow changes are made in `.github/workflows/wac/*.ts` and emitted with `yarn ci-workflows:build`.
- Examples for projects import from `webiny/...` only, never from `@webiny/*` (D112).
- `docs.webiny.com` is a separate repository with its own branch and pull request. Its `AGENTS.md` applies there.
- One test command at a time. Never push.

**Blocked until:**

1. The license server sends `contentReleases` for the project in the CI secret `E2E_WEBINY_PROJECT_ID` (task 1), and for one AWS test project (task 5).
2. Somebody with an AWS account deploys three licensed projects: DynamoDB only and DynamoDB with OpenSearch (tasks 5 and 6), and Postgres (task 6 only).
3. The texts of phases 7, 8 and 9 that are not on the canvas (section "Provisional texts" in each plan) are confirmed by the owner, all at once, before the user guide is written (task 7).

## Review Focus

1. The first record of a new model decides how OpenSearch maps its fields: a release named "2026-12-24" must not make later names fail (task 4).
2. A step from a project fails on its first run, and the release manager retries: only that step repeats (task 3).
3. The content user and the release manager are two people, and the manager has no access to the content: marking, running and undoing still work (task 2).
4. The run history of a release that is run and reverted often reaches the size limit of a DynamoDB record (task 4).
5. Years of finished releases slow down the lists on DynamoDB without OpenSearch (tasks 4 and 5).

## Decisions made here

- **Three journeys, not one per rule.** The rules are covered by the tests of phases 1 to 9. A journey exists only where the risk lies between packages, processes or users.
- **E2e never runs licensed on AWS today.** `WCP_VARIANTS` are all standalone, `AWS_VARIANTS` are unlicensed (`.github/workflows/wac/e2e/variants.ts`). The journeys therefore run in CI on standalone, and a person runs the same area against the AWS projects (task 6). A licensed AWS variant would automate that, but costs a deployment per run. That is the owner's choice and not part of this plan.
- **Pages and redirects are marked from their lists**, not in the page editor, because its canvas loads the project's website, which no e2e variant runs.
- **Times are not asserted in CI.** Shared runners vary too much. CI asserts counts of reads and writes instead.
- **1,000 items is the size with limits; 10,000 is run once.** The spec has no item limit, and phase 4 asks for a measurement at 10,000.

## Not in this phase

A licensed AWS e2e variant, e2e tests for Website Builder itself, scenarios in the `webiny-js-testing` repository, any change to the storage design (task 5 only proposes one), and the server side of the license.

---

## What unit tests leave open

| Risk | Covered by |
| --- | --- |
| A handler, task, menu or decorator is registered in tests but not in the shipped project | Tasks 2, 3 |
| Real sign-in and roles instead of test identities; a manager without content access | Task 2 |
| Three packages, two editors and the lists against the real schema | Task 2 |
| `webiny/api/content-releases` missing from the published package, or a step that cannot be bundled | Task 3 |
| A real timer, two API processes, and a run in another process than the request | Task 3 |
| EventBridge, Step Functions, Lambda limits, the DynamoDB stream to OpenSearch | Tasks 5, 6, by a person |

### Task 1: The e2e area and its setup

**Files:**
- Modify `e2e/areas.ts`: `{ name: "content-releases", folder: "contentReleases", aliases: ["cr"], description: "Releases of entries, pages and redirects: marked, run, scheduled, retried and undone.", needs: ["wcp"] }`, and an entry for the existing folder `scheduler` (`needs: []`). Without it `yarn e2e:areas` fails already today: "tests/scheduler/ has no entry in areas.ts"
- Modify `e2e/README.md`: the area table, the folder tree, a section "Content Releases"
- Create `e2e/support/page.ts`, `e2e/support/redirect.ts`: create, read and delete through `websiteBuilder { createPage, getPageById, deletePage(permanently: true) }` and `{ createRedirect, listRedirects, deleteRedirect }`
- Create `e2e/tests/contentReleases/support/releaseCast.ts` (like `workflows/support/reviewCast.ts`), `releaseApi.ts` (reads `getRelease`, waits for a status, marks and withdraws through the API), `releaseScreen.ts` (row menus, dialogs, status)
- Create `.github/workflows/wac/utils/runNodeScripts/configureReleaseStep.js`, a copy of `configureApiRoute.js`: writes `/extensions/E2eReleaseStep.ts` and adds `<Api.Extension src={"/extensions/E2eReleaseStep.ts"} />`
- Modify `.github/workflows/wac/steps/createConfigureTestProjectSteps.ts` (option `releaseStepIf`) and its callers, as for `apiRouteIf`; `pullRequestsCommandE2e.wac.ts`: `PR_FEATURE_PATHS["release-step"] = nodeScriptPath("configureReleaseStep")`; run `yarn ci-workflows:build`

**Interfaces:** Produces:

```ts
interface ReleaseCast { roleIds: string[]; contentUser: TestUser; releaseManager: TestUser }
createReleaseCast(session: ApiSession, runId: string): Promise<ReleaseCast>;
deleteReleaseCast(session: ApiSession, cast: ReleaseCast): Promise<string[]>;                  // error messages
waitForRelease(session: ApiSession, id: string, status: string, timeoutMs?: number): Promise<TestRelease>;
```

- Roles: the content user has `cms.*`, `wb.*` and `contentReleases.eligibility`; the release manager has only `contentReleases.manage`.
- The step has the id `e2eStep`, the label "E2E step" and `timeLimitInMinutes` 5. `execute`: state null → `{ type: "wait", seconds: 15, state: { waited: true } }`; without a state in the answer it would wait forever. Then, when `context.previous` is null, `failed` with `stop` and the message "Fails on the first run."; otherwise `done`. `undo` answers `done`. It imports only `webiny/api/content-releases`.
- The step is added to every project, also unlicensed ones. That checks for free that a project with a step builds and starts without the license.
- Finished releases cannot be deleted, so they stay behind, as reviews do. Everything else is deleted.

- [ ] **Step 1:** add the areas entry without tests and run `yarn e2e:areas`. Expected: FAIL, the area has no tests.
- [ ] **Step 2:** write the helpers and one test, `releasesOpen.e2e.ts`: "the release manager sees Releases and Eligible content, and nothing of the Headless CMS"; "the content user sees neither", tagged `["wcp", "content-releases"]`.
- [ ] **Step 3:** run `configureReleaseStep.js` on a local licensed standalone project, rebuild it and run `yarn e2e --tag content-releases`, `yarn e2e:areas`, `yarn e2e:ts` and `yarn vitest run --config .github/workflows/wac/vitest.config.ts`. Expected: PASS.
- [ ] **Step 4: Commit** `test(e2e): add the content releases area`

**Order:** a slash command runs the workflow as it is on `next` (`e2e/README.md`, "Running some areas"). The commit of this task must be merged before `/e2e content-releases` works and before CI projects contain the step. Until then, task 3 runs only locally.

### Task 2: Journey 1, a mixed release by two people

**Files:** Create `e2e/tests/contentReleases/mixedRelease.e2e.ts`.

The tests of a journey build on each other, so each file has one `describe` with `serial: true` and `session: "admin"`, as `workflows/reviewLifecycle.e2e.ts`: page errors are recorded in `beforeEach` and checked in `afterEach`, and `afterAll` cleans up. The same holds for task 3.

Created through the API: entry A (draft), entry B (published), page P (draft), redirect R (disabled).

- [ ] **Step 1: Write the test**, one `test` per line, in this order
  - "the content user marks an entry in its editor, and the form becomes read-only": ⋯ menu, dialog, release bar
  - "the content user marks a live entry, a page and a redirect from their lists": the dialog for B says that the release will unpublish it; each row shows the state in the Release column
  - "the release manager finds all four in the eligible content and builds a release": "Add to release…" with "New release" for A, "Add content" for the other three; the table shows 3 to publish and 1 to unpublish
  - "the release runs and everything changes": "Run now", confirm, status Released; through the API as admin: A published, B not published, P published, R enabled
  - "the undo puts everything back": status Reverted; A and P not published, B published at its earlier revision, R disabled
- [ ] **Step 2: Run** `yarn e2e tests/contentReleases/mixedRelease.e2e.ts` against the local project. Expected: PASS. Then change one expected end state and see it fail, so the test is known to check the content and not only the screen.
- [ ] **Step 3: Commit** `test(e2e): release and undo mixed content`

Use locators only. An `agent.act` step calls the model in every run until its recording is merged ("Recording in CI"); none is needed here, so `needs` stays `["wcp"]`.

### Task 3: Journeys 2 and 3, a scheduled release and a custom step

**Files:** Create `e2e/tests/contentReleases/scheduledRelease.e2e.ts`, `customStep.e2e.ts`.

Entries are marked and releases created through the API; the run time is set there too, 3 minutes ahead. The picker's own rules are tested in phase 9.

- [ ] **Step 1: Write `scheduledRelease`** (`timeout: 900_000`)
  - "editing a scheduled entry returns the release to Draft": the release is scheduled in the UI; the content user updates the entry through the API; the release is Draft, the entry is no longer in it, the run time is kept
  - "the release runs at its new time, once": the entry is marked and added again, the run time is set 3 minutes after the **old** one, and the release is scheduled. One minute after the old time it is still Scheduled without a run, so the old job did nothing. `waitForRelease` until `released`: exactly one run, with `trigger` `"schedule"`, started at or after the new time, and the entry is published
- [ ] **Step 2: Write `customStep`**
  - "a project's step can be added after Release Content": "Add step" offers "E2E step" with its label
  - "a step that stops leaves the content live": Partially released, the step's message is shown, the entry is published
  - "Retry continues from the failure": "Continue from the failure" → Released; the retry has "Release Content" as not run
  - "the undo calls the step's undo": Reverted, the undo of "E2E step" is `succeeded`
- [ ] **Step 3: Run both** locally, one at a time. Expected: PASS. After task 1 is merged, comment `/e2e content-releases` on the pull request. Expected: PASS on the three licensed variants, no tests on the others. "2 API processes" proves "once".
- [ ] **Step 4:** look at the duration of the shards. When this area makes a licensed variant slower than the slowest one today, raise `shards` in `variants.ts` by 1.
- [ ] **Step 5: Commit** `test(e2e): cover scheduled releases and custom steps`

### Task 4: Costs that must not grow

**Files** (in `packages/content-releases`):
- Create `__tests__/api/performance/support/createLinkRecords.ts`, taken out of phase 2's `eligibleList.test.ts`; it and that test share it
- Create `__tests__/api/performance/operationCost.test.ts`, `releaseRecordSize.test.ts`: always on
- Create `__tests__/api/performance/releaseLists.test.ts`: only with `CONTENT_RELEASES_PERF=1`

- [ ] **Step 1: Write the tests that always run**, with fake target handlers and a counting storage
  - "a run, an undo, a check and a clone never list link records": 0 calls of the CMS list use case, with 300 finished links of other releases present
  - "the cost per item is constant": reads and writes for 100 and for 200 items; the difference per item is the same as for the first 100, plus at most one page read per 200 items (`CHECK_PASS_SIZE`)
  - "a check calls each handler once per 200 items"
  - "a preview calls each handler once and never lists link records": `getUndoPreview` and `getRetryPreview` of a release with 200 items of all three types
  - "the largest run history fits a DynamoDB record": 10 runs of 5 steps, each run with 100 failed items, and a failure report with 100 items. Every error message is a normal sentence, like "Cannot publish entry <id>: the field <name> references <id>, which does not exist.", with its own ids, repeated with other ids up to 500 characters. Four steps of the last run have states of 10,000 bytes: a JSON list of ids. The stored record, after the JSON fields were compressed, is smaller than 400 KB. Do not use random characters: they hardly compress and exceed the limit (about 564 KB in the review; random words gave about 163 KB), and no real message looks like that. Two more records must fit in the same way: the undo of that run with four step undo states of 10,000 bytes, which are kept next to the step states; and a release that adds 10,000 items of which all are skipped, so that `operationReport.skipped` and `activeOperation.input.linkIds` are at their largest. If the test fails, stop and report: the limits in contracts.md ("Step states and the 400 KB limit") must become smaller
- [ ] **Step 2: Run them** with `yarn test`. Expected: PASS; a failure is a bug in phases 2 to 4.
- [ ] **Step 2b: Date-like texts.** Create `__tests__/api/releases/dateLikeNames.test.ts` and run it with `yarn test:os`: in an empty index, create a release "2026-12-24", then "Spring launch" → `listReleases` returns both, and the name search finds each. The same for link records with these two titles in the eligible list. The index must be the one OpenSearch creates by itself, as in production; if the test setup creates it from a configuration, delete it first
  - Why: `date_detection` is set nowhere, so the first text that looks like a date can map the field as a date. OpenSearch then rejects "Spring launch", and one rejected record makes the whole sync throw (`api-sync-to-opensearch`, `ExecuteSync.ts`)
  - **If it fails, the fix is in the index setup, in two parts.** (a) `packages/api-opensearch/src/indexConfiguration/common.ts`: a dynamic template for `text@*` that maps to text with a `keyword` field, whatever OpenSearch detects. Do not set `date_detection: false`: the `dates` template covers only `createdOn`, `savedOn` and `publishedOn`, so other times such as `runAt` rely on the detection. (b) The indexes of the three models must be created from this configuration before the first record (see V1); (a) alone has no effect on an index that OpenSearch creates by itself. Both touch shared packages, so report before changing them. The model cannot fix it
- [ ] **Step 3: Write `releaseLists.test.ts`**: 10,000 link records and 500 releases, 450 of them with one run and 10 failed items: every list loads the run history of every release on DynamoDB. Times of: first page and name search of `listReleases`; `listReleaseItems` with counts for a release with 1,000 items; `getTargetsReleaseState` for 50 targets. The eligible list is measured in phase 2, task 7, not here. Like `packages/api-aco/__tests__/folderCatalog.pg.bench.test.ts`, also write the lines to the file in `CONTENT_RELEASES_PERF_OUT`, because the test output is swallowed; add this to phase 2's test too.
- [ ] **Step 4: Run it** once with `yarn test` and once with `yarn test:os`. Write the numbers below. They only show growth; the limits apply to AWS (task 5).
- [ ] **Step 5: Commit** `test(content-releases): pin the cost of runs and lists`

### Task 5: Measure on AWS

**Files:** Create `scripts/contentReleasesLoad/src/bin.ts`, `LoadClient.ts`, `scenario.ts`; add the script `"content-releases:load": "tsx ./scripts/contentReleasesLoad/src/bin.ts"` to `package.json`.

The script gets the API URL and an API key with full access from the environment, never as arguments. It uses only the GraphQL API, so its records are real. It prints one table and, with `--clean`, deletes what can be deleted.

**Data**, all in one model:

- 1,000 entries, marked again after every run, because a run finishes its links: 10 rounds of mark (10 calls at a time), add, check and run give 10,000 link records and alternate between publishing and unpublishing. The eligible list is measured in round 10 after marking, with 9,000 finished and 1,000 eligible records.
- After round 10, so that their 4,500 links do not distort the numbers of the eligible list: 100 entries whose publishing fails, in groups of 10: 450 releases of 10 items, 10 at a time, each ending as Partially released with 10 failed items. Another 50 empty Drafts make 500 releases. The failures come from a small extension in the two test projects only, an `EntryBeforePublishEventHandler` that throws for titles starting with "Fail"; the readiness check does not call it. Its source is `scripts/contentReleasesLoad/extension/FailPublishing.ts`; it is copied into the test projects by hand and never shipped.
- For step 3 only: 9,000 more entries, so that one release holds 10,000.

**Duration.** At the limits below, the 10 rounds alone take over 4 hours, plus marking about 24,000 items. Plan a day per project. The script prints its progress, and started again with the same run id it skips finished rounds.

**How each number is taken:** requests: 20 calls after one warm-up call, seen by the client. The **median** must meet the limit; the slowest is written down too and must stay under the 30 seconds. Operations: the **slowest** of rounds 2 to 10 must meet the limit; undo, clone and the large run are single values. They come from `startedOn` and `finishedOn` of the run and undo in `getRelease`; for a check, a clone and a large add, the time from the request until it is no longer in progress. Lambda memory: the highest "Max Memory Used" in the CloudWatch reports of the functions. Step Functions: number of history events of the run's execution.

| Measured on both projects | Limit | DynamoDB | with OpenSearch |
| --- | --- | --- | --- |
| Eligible list, first page, with a filter and the filter options, on the real records of round 10 | 3 s | | |
| `listReleases`, first page and search, 500 releases, 450 with failed items | 3 s | | |
| `listReleaseItems` with counts, 1,000 items | 3 s | | |
| `getRelease`, polled every 3 seconds | 1 s | | |
| `getTargetsReleaseState`, 50 targets | 1 s | | |
| `getUndoPreview`, 1,000 items; once with 10,000 | 3 s; under 30 s | | |
| `getRetryPreview`, 10 failed items in a release of 1,000 items | 3 s | | |
| Add 1,000 items; clone | 5 min each | | |
| Check, 1,000 items | 2 min | | |
| Run, 1,000 items; undo | 15 min each | | |
| Growth: run in round 10 against round 1 | 1.2 times | | |
| Run, 10,000 items, once | no time limit; hard limits apply | | |

The 3 seconds come from phase 2. The other limits are proposals of this plan: a check must finish well inside the shortest early check (15 minutes), and 15 minutes per 1,000 items is just under one second per item. **The owner confirms them before the measurement.**

**Hard limits**, at every size: every request under 30 seconds, no function out of memory, a run under 1,400 iterations and 25,000 history events, the release record under 400 KB.

- [ ] **Step 1: Write the script** and run it against a local project with 20 entries. Expected: the table is printed, and the content ends as it began.
- [ ] **Step 2: Run it** on both AWS projects. Marking through an API key identity was not verified; if it is refused, use a user's token and renew it.
- [ ] **Step 3: Run once with 10,000 items** on the DynamoDB project, then open the undo preview once. From the time per item and per page of links, confirm or correct the 30 seconds per call of phase 4.
- [ ] **Step 4: Fill in the table**, with date, commit and region.
- [ ] **Step 5: Commit** `chore(content-releases): add the load script and its results`

**When a limit is missed:** a hard limit blocks the release. For every other limit, stop and report the number with these options; the owner decides, because each changes contracts.md or the product:

| Missed | Options, the recommended one first |
| --- | --- |
| Items of one release, DynamoDB only | Read them by id from the item index, as the check does, and filter and count in memory. The cost then follows the size of the release, not of the model |
| Eligible list, DynamoDB only | The same with a new `KeyValueStore` collection of eligible link ids, kept like the item index. Or accept it and document a size from which OpenSearch is recommended; the docs already recommend it for larger projects ("Database Setups") |
| Release list, DynamoDB only | Move the run history out of the release record, since every list loads it |
| Undo or retry preview | Return the first 100 changed items without the exact count, or compute the preview in a background task |
| Any list with OpenSearch | Look at the query first; nothing in the design loads all records there |
| Run or undo | Find the slowest call per item and fix that. Items are not run in parallel: order and recovery depend on one at a time |

### Task 6: Close the open points

**Files:** Check that `ci.config.json` of `content-releases`, `content-releases-cms` and `content-releases-wb` lists all four presets of contracts.md, "Tests".

Every point that a plan or a review could not verify. "Test" is automatic, "AWS" is a person with the deployed projects, "Person" needs a browser or mailbox.

| # | Point, and where it was raised | How it is checked | Who |
| --- | --- | --- | --- |
| V1 | The new models have no index at first. As far as the code shows, no private model defined in code gets one at deployment, installation or upgrade: only `ModelAfterCreateHandler.ts` (models stored in the database) and the task `elasticsearchCreateIndexes` create indexes. Otherwise OpenSearch does on the first write, as for workflow reviews and scheduled actions. New and upgraded projects are therefore equal (this plan) | Smoke test on the OpenSearch project: name the first release "2026-12-24", the second "Spring launch"; mark 3 entries; filter by title, user and date; sort by both columns. Then compare the mapping of the three indexes with `getBaseConfiguration()` and write down what differs | AWS |
| V2 | Upgraded SQL projects store the new models without a manual step (this plan) | Create a standalone project with the last release without this feature, once with SQLite and once with Postgres; upgrade; mark, run and undo one entry | Person |
| V3 | Restoring and publishing on SQL (plan.md, risk 5; phase 4) | `yarn test:sql`, and `WEBINY_SQL_CLIENT=pglite WEBINY_STORAGE=pg,sql yarn test` for the three packages, no skipped tests; journey 1 in CI | Test |
| V4 | Trash and restore on SQL and OpenSearch (review of 6 and 8) | The trash tests of phase 6, task 4, on all four presets | Test |
| V5 | About 10 history events per iteration, 2 per wait (phase 4) | Task 5 counts them | AWS |
| V6 | Time per item and per page of links (phase 4; reviews) | Task 5 | AWS |
| V7 | A task killed on AWS is resumed after about 20 minutes (phase 4) | A temporary step that remembers in `KeyValueStore` that it ran, then calls `process.exit(1)` once. The release must finish without help, with attempt 2. Once more during an undo: the content stays locked until the undo continues (D120), and the undo finishes | AWS |
| V8 | Lambda repeats a failed asynchronous call (phase 5) | Temporarily let the run job throw on its first call; the release still runs. Then let `StartReleaseRun` return an error on every call (the job counts its attempts itself, so it must not throw): after 10 attempts, about 15 minutes, the release is a Draft with its failure report, and the recipients got one mail (D126) | AWS |
| V9 | A schedule is moved at the moment EventBridge fires it (review of 4 and 5) | Change the run time within the last 5 seconds, 10 times. Each time the release either ran once or is a Draft, never Scheduled in the past | AWS |
| V10 | The early-check mail is sent twice when the platform repeats the task (review of 7 and 9) | Count the mails during V7 and V8. A duplicate is written down as a known limit | AWS |
| V11 | A slow mail server delays saving an entry that is in a release; no timeout was found (review of 7 and 9) | An SMTP host that accepts and never answers; edit an entry in a release. If saving takes over 5 seconds, sending must move out of the request: report it | Person |
| V12 | How mail clients show the six mails (phase 7) | Send each once to Gmail, Outlook and Apple Mail | Person |
| V13 | Confirmation on top of the open redirect dialog; screens against 1a–1j and 2–8; rendering (reviews) | Walk through all screens with the canvas next to them, in light and dark mode, together with the designer | Person |
| V14 | Marking during autosave in the page editor (phase 8) | Mark immediately after typing, 10 times; the marked revision contains the text, or the item was withdrawn and says so | Person |
| V15 | Two locks on one editor with real data (plan.md, risk 3) | A page and an entry under a workflow: approve, mark, withdraw. The form stays locked until both allow editing | Person |
| V16 | The step API in the published package (phase 4) | Journey 3; `webiny.config.tsx` uses it through Verdaccio | Test |
| V17 | The generated skills page (review of 4 and 5) | Task 8 | Test |
| V18 | The journeys on AWS | `E2E_ADMIN_URL=… yarn e2e --tag content-releases` on the DynamoDB and the OpenSearch project, with the step of task 1 | AWS |
| V19 | Postgres on AWS, which `create-webiny-project` offers as a template (`_templates/aws/pg`) (review of 10) | Smoke test: mark an entry and a page, schedule, run, undo; one run with a step that waits | AWS |
| V20 | A second tenant (review of 10) | In a tenant other than root: schedule a release, let it run, undo it. The root tenant has a release of the same name and an entry of the same title: both stay unchanged, and neither tenant lists the other's releases or eligible content. Once on standalone, once on AWS, because jobs and tasks must find their tenant again there | AWS, Person |
| V21 | Going back to the version before this feature, and forward again (review of 10) | See "Rollback" in task 9: once following the procedure, once without it | AWS |

**Accepted, not checked again:** the known limits of phases 2, 4, 6 and 8, for example two calls within the replication delay of DynamoDB, a lost notification after a crash, "select all" in bulk publish, and experiments. Task 7 documents those a user can notice.

- [ ] **Step 1:** add the preset, then run the rows with "Test". **Step 2:** the rows with "Person". **Step 3:** the rows with "AWS", V1 first, on the OpenSearch project before task 5 fills it.
- [ ] **Step 4:** write result, date and commit behind each row. A failure becomes a fix with a test, or a decision of the owner. No row stays empty.
- [ ] **Step 5: Commit** `docs(content-release): record the verification results`

If V1 or the test of task 4, step 2b, shows a mapping that breaks a filter, a sort or a name, the indexes must be created before the first record. The task `elasticsearchCreateIndexes` can do that: it goes through `ListModelsUseCase`, which includes private models. It skips every index that exists, so it is too late once OpenSearch has created one; that index must then be deleted and filled again (`ReindexTask`). It would become a step of the upgrade guide **and** of new installations.

### Task 7: Documentation in `docs.webiny.com`

**Files** (in that repository, on its own branch):
- Create in `docs/user-guides/6.x/content-releases/essentials/`: `glossary.mdx`, `mark-content.mdx`, `create-and-run-a-release.mdx`, `retry-and-undo.mdx`; modify `docs/user-guides/6.x/navigation.tsx`: group "Content Releases" after "Website Builder"
- Create `docs/developer-docs/6.x/content-releases/release-steps.mdx` and `release-steps.ai.txt` (the pair is checked by `yarn validate:mdx`); modify `docs/developer-docs/6.x/navigation.tsx`: group "Content Releases" under "Apps"

| Page | Must say |
| --- | --- |
| Glossary | The terms of spec section 1, the statuses of section 8, "a release is not a transaction" |
| Mark content | Who can mark, why the action can be disabled and the reason it shows, own schedules, what an edit does, that content can be neither edited nor deleted while its release runs, or while a retry or undo of its release changes it, that during both no revision of it can be marked, that during a retry or undo it can still be withdrawn from another release, withdrawing, redirects as on/off |
| Create and run | Items, steps, check results and what blocks, that nothing runs when the final check fails, schedule and early check, why a release was not scheduled, what returns a Scheduled release to Draft, "If items fail", the global settings with the default steps and that an empty "Notify" means the creator of the release, while an empty list on an existing release notifies nobody, the three permissions and that a license is needed |
| Retry and undo | Both ways to retry and that there is no choice when the step that failed or stopped is the first one, the undo window, that undo and retry can overwrite later changes, what the dialogs show about them and when user and time are missing, which content is locked meanwhile (from a moment after the click; after a crash for 30 minutes or longer), "Retry undo" and dismissing its failures; the failure report of a Draft, that a scheduled run which could not be started because of system errors ends there too and can be scheduled again or run by hand, how long the report stays, and that dismissing it removes it for everyone |
| Limits, at the end of the page they belong to | References are not checked; content in the trash is not restored; bulk "select all" can publish marked entries; a page experiment is not handled; after a long outage on AWS a release can stay Scheduled past its run time and must be run by hand |
| Release steps | The guide below |

**The guide for `ReleaseStep`:** when to write a step; the four answers; what each decision does to the release (the table of spec section 6); `state`, `previous` and `items`; a step can be called twice for the same work; one call has at most a few minutes, waiting is done with `wait`; the state is JSON of at most 10,000 bytes; the time limit; undo; the user it runs as; the example; registering and deploying; that a release manager must add the step to a release; what happens to releases when a step is removed from the project.

The example is `extensions/releaseSteps/BuildFrontendStep.ts` of phase 4, task 13. Replace that file with this version, and copy it into the guide and the skill unchanged:

```ts
import { BuildParams } from "webiny/api";
import { ReleaseStep } from "webiny/api/content-releases";

interface Build {
    id: string;
    status: "running" | "succeeded" | "failed";
}

type BuildKey = "buildId" | "undoBuildId";

const POLL_SECONDS = 30;
const REQUEST_TIMEOUT_MS = 20_000;

class BuildFrontendStepImpl implements ReleaseStep.Interface {
    public readonly id = "buildFrontend";
    public readonly label = "Build frontend";
    public readonly description = "Builds the website with the released content.";
    public readonly timeLimitInMinutes = 30;

    public constructor(private readonly buildParams: BuildParams.Interface) {}

    public async execute(context: ReleaseStep.Context): Promise<ReleaseStep.Result> {
        return this.build(context, "buildId");
    }

    // Called after the content was put back. The first call gets the state of `execute`, which holds
    // the old `buildId`. Its own key makes sure that a new build is started.
    public async undo(context: ReleaseStep.Context): Promise<ReleaseStep.Result> {
        return this.build(context, "undoBuildId");
    }

    private async build(context: ReleaseStep.Context, key: BuildKey): Promise<ReleaseStep.Result> {
        const buildId = context.state?.[key];
        if (typeof buildId !== "string") {
            return this.start(key);
        }
        return this.poll(buildId, key);
    }

    // After a crash this can run twice. The second build has the same content, so that is harmless.
    private async start(key: BuildKey): Promise<ReleaseStep.Result> {
        try {
            const response = await this.request("POST", "/builds");
            if (!response.ok) {
                throw new Error(`the build service answered ${response.status}`);
            }
            const build = (await response.json()) as Build;
            return { type: "wait", seconds: POLL_SECONDS, state: { [key]: build.id } };
        } catch (error) {
            const message = `The build could not be started: ${this.getMessage(error)}`;
            return { type: "failed", decision: "stop", message };
        }
    }

    private async poll(buildId: string, key: BuildKey): Promise<ReleaseStep.Result> {
        const wait: ReleaseStep.Result = {
            type: "wait",
            seconds: POLL_SECONDS,
            state: { [key]: buildId }
        };
        let response: Response;
        try {
            response = await this.request("GET", `/builds/${encodeURIComponent(buildId)}`);
        } catch {
            // No answer says nothing about the build. The time limit ends this.
            return wait;
        }
        if (this.isTemporary(response.status)) {
            return wait;
        }
        if (!response.ok) {
            // A wrong token or an unknown build does not repair itself. Waiting would keep the
            // content of the release locked until the time limit.
            const message = `The build service answered ${response.status} for build ${buildId}.`;
            return { type: "failed", decision: "stop", message };
        }
        const build = (await response.json()) as Build;
        if (build.status === "succeeded") {
            return { type: "done", state: { [key]: buildId } };
        }
        if (build.status === "failed") {
            // "stop" keeps the content live and lets the release manager retry this step.
            return { type: "failed", decision: "stop", message: `Build ${buildId} failed.` };
        }
        return wait;
    }

    private async request(method: "GET" | "POST", path: string): Promise<Response> {
        const url = this.buildParams.get<string>("frontendBuildUrl");
        const token = this.buildParams.get<string>("frontendBuildToken");
        if (!url || !token) {
            throw new Error("frontendBuildUrl and frontendBuildToken are not set.");
        }
        return fetch(`${url}${path}`, {
            method,
            headers: { authorization: `Bearer ${token}` },
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        });
    }

    private isTemporary(status: number): boolean {
        return status >= 500 || status === 408 || status === 429;
    }

    private getMessage(error: unknown): string {
        return error instanceof Error ? error.message : String(error);
    }
}

export default ReleaseStep.createImplementation({
    implementation: BuildFrontendStepImpl,
    dependencies: [BuildParams]
});
```

```tsx
// webiny.config.tsx, inside the <Extensions> component
<Api.BuildParam paramName={"frontendBuildUrl"} value={process.env.FRONTEND_BUILD_URL || ""} />
<Api.BuildParam paramName={"frontendBuildToken"} value={process.env.FRONTEND_BUILD_TOKEN || ""} />
<Api.Extension src={"/extensions/releaseSteps/BuildFrontendStep.ts"} />
```

- `|| ""` is needed, because a build parameter must not be undefined. The step then fails with a clear message.
- The build service is an example with two calls: `POST /builds` answers `{ id, status }`, `GET /builds/{id}` the same. The guide says that only `request` and the comparison of `status` change for a real service. No vendor is named, because no vendor API was verified.
- The guide explains why `undo` uses its own key. Its first call gets the state of `execute`; with one key it would find the finished build and report success without building the old content.
- It also says that build parameters become part of the API bundle ("Build-Time Parameters" page), so the token needs only the right to start builds.

- [ ] **Step 1:** replace the sample in this repository; run `yarn tsc -p extensions/releaseSteps` and `grep -rn "@webiny/" extensions/releaseSteps`. Expected: PASS, no match. Commit `docs(content-releases): complete the build step example`.
- [ ] **Step 2:** run the sample once in a local project against a small HTTP server: build succeeds → Released; build fails → Partially released, and "Retry" starts a new build; undo → a second build is started; the server is stopped during the wait, or answers 503 → the step keeps waiting; it answers 401 or 404 → the step fails at once.
- [ ] **Step 3:** write the pages with screenshots from the finished admin. Run `yarn validate:mdx`. Expected: PASS.
- [ ] **Step 4:** a person who did not work on the feature follows both guides once. Fix what stopped them, then commit in the docs repository.

### Task 8: MCP skills and references in this repository

**Files:**
- Create `skills/user-skills/api/release-steps/SKILL.md`, name `webiny-release-steps`, in the format of `skills/user-skills/api/cms-bulk-actions/SKILL.md` and `.claude/skills/webiny-skill-creator/SKILL.md`: TL;DR, the pattern, a table of answers and decisions, the example of task 7, registration, `yarn webiny deploy api`, related skills `webiny-api-architect` and `webiny-use-case-pattern`
- Modify `scripts/generateSkills/src/config.ts`: `CATEGORY_MAP["api/content-releases"]` with the label "API — Content Releases" and the description "Steps of a content release." Without it the generated page has no description
- Run `yarn generate-skills`; it writes `skills/user-skills/generated/api/content-releases/SKILL.md`. Never edit that file
- Modify `ai-context/core-features-reference.md`: `ReleaseStep` with its public import

- [ ] **Step 1:** run `yarn generate-skills`. Expected: `ReleaseStep` is listed with the import `webiny/api/content-releases` and a description; only pages of changed exports differ.
- [ ] **Step 2:** ask an agent that has only the MCP server for "a release step that clears a CDN cache". Expected: it finds the skill, and its step passes `yarn tsc -p extensions/releaseSteps`.
- [ ] **Step 3: Commit** `docs(skills): add the release steps skill`

### Task 9: Release checklist

**Files:** none in this repository, except results in this plan. The version is not decided; the text below says `<version>`.

**Upgrade of existing projects.** No data migration is needed, for these reasons found in the code:

- The models are private and defined in code, and all records are new. No existing record changes.
- `DefaultExtensions` reaches existing projects with the packages: `webiny.config.base.tsx` is copied into the workspace on every build (`BuildProjectWorkspace.ts`).
- The feature uses the existing scheduler, background tasks and key-value table, so it adds no infrastructure.
- `webiny-upgrades-v6` therefore needs no code change for this feature, only its normal version bump. V1 and V2 of task 6 must confirm this; V1 can add a step.
- Roles: `contentReleases.*` is new. Users with full access have it at once, custom roles get it only when somebody adds it. The upgrade guide says so.

- [ ] **Shipping rules**
  - [ ] The release contains phase 4 if it contains phase 3, and phases 8 and 9 together (plan.md, "Order of work"). Check the release branch, not `next`.
  - [ ] Phase 9 has the notification links of phase 7.
  - [ ] All approvals listed in contracts.md ("Needs approval") are recorded in `decisions.md`.
- [ ] **License**
  - [ ] The license server sends `contentReleases: { enabled }`. It is on only for the test projects until the release is out, then for customers as sold. Merged but unfinished phases stay invisible this way.
  - [ ] An older license without the key: no menu, no `contentReleases` in the schema, content is not blocked.
  - [ ] Turning it off in the project with `<Project.FeatureFlags features={{ contentReleases: false }} />` hides the feature with a valid license.
  - [ ] Turning the license off with a Scheduled release: at its time it returns to Draft and the recipients are told.
- [ ] **Quality**
  - [ ] "Done when" of phases 1 to 9 is ticked, with no skipped tests except the performance ones.
  - [ ] `/vitest` and `/e2e` on the last pull request pass. CI otherwise runs only the tests of changed packages (`AGENTS.md`), and this feature changes shared ones.
  - [ ] Tables of tasks 5 and 6 are complete.
  - [ ] `skipValidation` and `RestorePublishRun` appear in no GraphQL type or resolver: `grep -rnE "skipValidation|RestorePublishRun" packages/*/src` (plan.md, risk 2).
- [ ] **Upgrade guide** in `docs/release-notes/<version>/upgrade-guide.mdx`, between the `custom-steps` markers, because the rest is regenerated: roles, the license, and a step for V1 if it needs one.
- [ ] **Rollback**, also in the upgrade guide. Turning the feature off is the safe way back; returning to the old version needs preparation, because that code knows neither the jobs nor the task of a release.
  - [ ] Procedure: in the new version, cancel all schedules, start nothing new, and wait until no release is Running or has an active operation (retry, undo, clone, delete, add). Then turn the feature off (`contentReleases: false`) and deploy, then deploy the old version. The feature must be on while waiting: with it off, the API is hidden and nobody can see what is still running.
  - [ ] Without it, a **Scheduled** release does not run: its job fires in the old version, finds no handler (`ExecuteScheduledActionUseCase.ts`) and only stores an error. After the next upgrade the release still says Scheduled with a time in the past; "Cancel schedule" or "Run now" must repair it.
  - [ ] Without it, a **Running** release stops where it is. Content that was already published stays live, and nothing puts it back. If its watchdog also fired in the old version, nothing resumes it after the next upgrade, and it stays Running without an action. That follows from the plans and is checked by V21. If it is confirmed, report it: the owner decides whether the procedure is enough.
  - [ ] In the old version nothing protects marked content. After the next upgrade the check reports what was edited or deleted meanwhile. The records themselves are kept.
- [ ] **Changelog.** `docs/release-notes/<version>/changelog.mdx` is generated from the pull requests in the version's GitHub milestone. Give every feature pull request that milestone, so they become one entry, and label internal ones `no-changelog`. The author checks the generated entry against this text and removes its `REVIEW-PENDING` line. Every manual change also goes into `changelog.ai.txt` next to it: a rewritten entry under `## Manual Rewrites`, a removed one under `## Skipped PRs`. Otherwise the next run of the generator does not know about it:

  > ### Content Releases
  >
  > You can now publish and unpublish many items together, right away or at a scheduled time. A release can contain Headless CMS entries, Website Builder pages and redirects. Editors mark content as ready, and release managers build, check, run and undo releases without needing access to the content itself.
  >
  > - **Checks:** problems such as missing approvals or deleted content are reported before the release runs.
  > - **Undo and retry:** a release can be undone within a configurable time, and failed parts can be run again.
  > - **Custom steps:** add your own steps to a release, for example a frontend build, with `ReleaseStep` from `webiny/api/content-releases`.
  >
  > Content Releases needs a license that includes it.

## Contract changes needed

None open. The `pg,sql` preset is in contracts.md, "Tests", and applies from phase 1 on; task 6 only checks that all three packages have it.

Task 4 (record size, date-like texts) and task 5 (missed limits) can lead to more; they stop and report first.

## Not verified

- That the CI license project can get the flag, and who maintains the license server.
- How OpenSearch maps the new models in practice, and whether a date-like first name breaks the index (task 4, step 2b, and V1).
- Signing in as a created user on standalone: `e2e/README.md` says it was only read from source, while the workflows tests do it in the licensed standalone variants.
- The example step was checked only against hand-written types that follow plan.md. The real check is task 7, step 1.
- The limits in task 5 are estimates; nothing was measured.

## Done when

- [ ] The three journeys pass in CI on all licensed variants, and on the DynamoDB and the OpenSearch project on AWS.
- [ ] The table of task 5 is filled in, every limit is met or decided by the owner, and no hard limit is exceeded.
- [ ] Every row of task 6 has a result.
- [ ] The user guide, the step guide, the skill and the upgrade guide are published with the version that contains the feature.
- [ ] The checklist of task 9 is ticked.
