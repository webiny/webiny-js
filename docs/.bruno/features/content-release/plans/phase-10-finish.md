# Content Releases Phase 10: Finish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prove that Content Releases works in a real, licensed project and at the expected size, close every point the other plans could not verify, and publish the documentation and the release.

**Architecture:** One new e2e area with three journeys, run by the existing `/e2e` workflow on the licensed variants. Costs that must not grow are pinned by normal tests; times are measured on deployed AWS projects by a load script that uses only the public GraphQL API. Documentation goes to the docs repository, the step guide also to the MCP skills in this one.

**Tech Stack:** `e2e` / `@e2e-dev/web` (TesterArmy) in `e2e/`, GitHub Actions through `github-actions-wac`, vitest, `tsx` scripts, MDX in `docs.webiny.com`.

**Spec:** [spec.md](../spec.md), all sections, as a whole. Decisions D90–D113 where the documentation must state them. Master plan: [plan.md](../plan.md), "Risks" and "Order of work". Names: [contracts.md](./contracts.md).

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
2. Somebody with an AWS account deploys two licensed projects, DynamoDB only and DynamoDB with OpenSearch (tasks 5 and 6).
3. The designer's answers, or the confirmed defaults of phases 8 and 9, before the user guide is written (task 7).

## Review Focus

1. A project is upgraded, not newly created: its OpenSearch cluster has no index for the new models. Lists must still filter and sort correctly (task 6, V1).
2. A step from a project fails on its first run, and the release manager retries: only that step repeats (task 3).
3. The content user and the release manager are two people, and the manager has no access to the content: marking, running and undoing still work (task 2).
4. The run history of a release that is run and reverted often reaches the size limit of a DynamoDB record (task 4).
5. Years of finished releases slow down the lists on DynamoDB without OpenSearch (tasks 4 and 5).

## Decisions made here

- **Three journeys, not one per rule.** The rules are covered by the tests of phases 1 to 9. A journey exists only where the risk lies between packages, processes or users.
- **E2e never runs licensed on AWS today.** `WCP_VARIANTS` are all standalone, `AWS_VARIANTS` are unlicensed (`.github/workflows/wac/e2e/variants.ts`). The journeys therefore run in CI on standalone, and a person runs the same area against the two AWS projects (task 6). A licensed AWS variant would automate that, but costs a deployment per run. That is the owner's choice and not part of this plan.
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
- The step has the id `e2eStep` and the label "E2E step". `execute`: state null → `wait` 15 seconds; then, when `context.previous` is null, `failed` with `stop` and the message "Fails on the first run."; otherwise `done`. `undo` answers `done`. It imports only `webiny/api/content-releases`.
- The step is added to every project, also unlicensed ones. That checks for free that a project with a step builds and starts without the license.
- Finished releases cannot be deleted, so they stay behind, as reviews do. Everything else is deleted.

- [ ] **Step 1:** add the areas entry without tests and run `yarn e2e:areas`. Expected: FAIL, the area has no tests.
- [ ] **Step 2:** write the helpers and one test, `releasesOpen.e2e.ts`: "the release manager sees Releases and Eligible content, and nothing of the Headless CMS"; "the content user sees neither", tagged `["wcp", "content-releases"]`.
- [ ] **Step 3:** run `configureReleaseStep.js` on a local licensed standalone project, rebuild it and run `yarn e2e --tag content-releases`, `yarn e2e:areas`, `yarn e2e:ts` and `yarn vitest run --config .github/workflows/wac/vitest.config.ts`. Expected: PASS.
- [ ] **Step 4: Commit** `test(e2e): add the content releases area`

**Order:** a slash command runs the workflow as it is on `next` (`e2e/README.md`, "Running some areas"). The commit of this task must be merged before `/e2e content-releases` works and before CI projects contain the step. Until then, task 3 runs only locally.

### Task 2: Journey 1, a mixed release by two people

**Files:** Create `e2e/tests/contentReleases/mixedRelease.e2e.ts`.

Created through the API: entry A (draft), entry B (published), page P (draft), redirect R (disabled).

- [ ] **Step 1: Write the test**, one `test` per line, in this order
  - "the content user marks an entry in its editor, and the form becomes read-only": ⋯ menu, dialog, release bar
  - "the content user marks a live entry, a page and a redirect from their lists": the dialog for B says that the release will unpublish it; each row shows the state in the Release column
  - "the release manager finds all four in the eligible content and builds a release": "Add to release…" with "New release" for A, "Add content" for the other three; the table shows 3 to publish and 1 to unpublish
  - "the release runs and everything changes": "Run now", confirm, status Released; through the API as admin: A published, B not published, P published, R enabled
  - "the undo puts everything back": status Reverted; A and P not published, B published at its earlier revision, R disabled
  - "no page error was recorded" (`support/pageErrors.ts`)
- [ ] **Step 2: Run** `yarn e2e tests/contentReleases/mixedRelease.e2e.ts` against the local project. Expected: PASS. Then change one expected end state and see it fail, so the test is known to check the content and not only the screen.
- [ ] **Step 3: Commit** `test(e2e): release and undo mixed content`

Use locators only. An `agent.act` step calls the model in every run until its recording is merged ("Recording in CI"); none is needed here, so `needs` stays `["wcp"]`.

### Task 3: Journeys 2 and 3, a scheduled release and a custom step

**Files:** Create `e2e/tests/contentReleases/scheduledRelease.e2e.ts`, `customStep.e2e.ts`.

Entries are marked and releases created through the API; the run time is set there too, 3 minutes ahead. The picker's own rules are tested in phase 9.

- [ ] **Step 1: Write `scheduledRelease`** (`timeout: 600_000`)
  - "editing a scheduled entry returns the release to Draft": the release is scheduled in the UI; the content user updates the entry through the API; the release is Draft, the entry is no longer in it, the run time is kept
  - "the release runs at its time, once": the entry is marked, added and scheduled again; `waitForRelease` until `released`; the release has exactly one run, with `trigger` `"schedule"`, and the entry is published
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
  - "the largest run history fits a DynamoDB record": 10 runs with 100 failed items each, every message 500 different characters, and step states of 10,000 bytes in the last run and one retry. The stored record, after the JSON fields were compressed, is smaller than 400 KB. If it is not, stop and report: the limits in contracts.md ("Step states and the 400 KB limit") must become smaller, and that is a contract change
- [ ] **Step 2: Run them** with `yarn test`. Expected: PASS; a failure is a bug in phases 2 to 4.
- [ ] **Step 3: Write `releaseLists.test.ts`**: 10,000 link records and 500 releases, each with one run of 10 failed items. Times of: first page and name search of `listReleases`; `listReleaseItems` with counts for a release with 1,000 items; `getTargetsReleaseState` for 50 targets. The eligible list is not measured again: phase 2, task 7, has its numbers. Like `packages/api-aco/__tests__/folderCatalog.pg.bench.test.ts`, also write the lines to the file in `CONTENT_RELEASES_PERF_OUT`, because the test output is swallowed; add this to phase 2's test too.
- [ ] **Step 4: Run it** once with `yarn test` and once with `yarn test:os`. Write the numbers below. They only show growth; the limits apply to AWS (task 5).
- [ ] **Step 5: Commit** `test(content-releases): pin the cost of runs and lists`

### Task 5: Measure on AWS

**Files:** Create `scripts/contentReleasesLoad/src/bin.ts`, `LoadClient.ts`, `scenario.ts`; add the script `"content-releases:load": "tsx ./scripts/contentReleasesLoad/src/bin.ts"` to `package.json`.

The script gets the API URL and an API key with full access from the environment, never as arguments. It uses only the GraphQL API, so its records are real. It prints one table and, with `--clean`, deletes what can be deleted.

**Data:** one model with 1,000 entries. A run finishes its links, so the same entries are marked again: 10 rounds of mark (10 at a time), add, check and run give 9,000 finished and then 1,000 more records, and alternate between publishing and unpublishing. Plus 500 empty Draft releases.

**How each number is taken:** requests: median and slowest of 20 calls, seen by the client. Operations: `startedOn` and `finishedOn` of the run and undo in `getRelease`; for a check, a clone and a large add, the time from the request until it is no longer in progress. Lambda memory: the highest "Max Memory Used" in the CloudWatch reports of the functions. Step Functions: number of history events of the run's execution.

| Measured on both projects | Limit | DynamoDB | with OpenSearch |
| --- | --- | --- | --- |
| Eligible list, first page and with a filter, 10,000 records | 3 s | from phase 2 | |
| `listReleases`, first page and search | 3 s | | |
| `listReleaseItems` with counts, 1,000 items | 3 s | | |
| `getRelease`, polled every 3 seconds | 1 s | | |
| `getTargetsReleaseState`, 50 targets | 1 s | | |
| Add 1,000 items; clone | 5 min each | | |
| Check, 1,000 items | 2 min | | |
| Run, 1,000 items; undo | 15 min each | | |
| Growth: run in round 10 against round 1 | 1.2 times | | |
| Run, 10,000 items, once | no time limit; hard limits apply | | |

The 3 seconds come from phase 2. The other limits are proposals of this plan: a check must finish well inside the shortest early check (15 minutes), and 15 minutes per 1,000 items is just under one second per item. **The owner confirms them before the measurement.**

**Hard limits**, at every size: every request under 30 seconds, no function out of memory, a run under 1,400 iterations and 25,000 history events, the release record under 400 KB.

- [ ] **Step 1: Write the script** and run it against a local project with 20 entries. Expected: the table is printed, and the content ends as it began.
- [ ] **Step 2: Run it** on both AWS projects. Marking through an API key identity was not verified; if it is refused, use a user's token and renew it.
- [ ] **Step 3: Run once with 10,000 items** on the DynamoDB project. From the time per item and per page of links, confirm or correct the 30 seconds per call of phase 4.
- [ ] **Step 4: Fill in the table**, with date, commit and region.
- [ ] **Step 5: Commit** `chore(content-releases): add the load script and its results`

**When a limit is missed:** a hard limit blocks the release. For every other limit, stop and report the number with these options; the owner decides, because each changes contracts.md or the product:

| Missed | Options, the recommended one first |
| --- | --- |
| Items of one release, DynamoDB only | Read them by id from the item index, as the check does, and filter and count in memory. The cost then follows the size of the release, not of the model |
| Eligible list, DynamoDB only | The same with a new `KeyValueStore` collection of eligible link ids, kept like the item index. Or accept it and document a size from which OpenSearch is recommended; the docs already recommend it for larger projects ("Database Setups") |
| Release list, DynamoDB only | Move the run history out of the release record, since every list loads it |
| Any list with OpenSearch | Look at the query first; nothing in the design loads all records there |
| Run or undo | Find the slowest call per item and fix that. Items are not run in parallel: order and recovery depend on one at a time |

### Task 6: Close the open points

Every point that a plan or a review could not verify. "Test" is automatic, "AWS" is a person with the two projects of task 5, "Person" needs a browser or mailbox.

| # | Point, and where it was raised | How it is checked | Who |
| --- | --- | --- | --- |
| V1 | An upgraded DynamoDB + OpenSearch project has no index for the new models. Code models get none at a deployment as far as the code shows, and lists hide a missing index (`DdbEsListEntries.ts`). OpenSearch then creates it with default settings (this plan) | Deploy the last release without this feature, upgrade, mark 3 entries. Compare the index mapping with that of a new project; filter by title, user and date, sort by both columns | AWS |
| V2 | Upgraded SQL projects store the new models without a manual step (this plan) | The same on standalone, SQLite and Postgres | Person |
| V3 | Restoring and publishing on SQL (plan.md, risk 5; phase 4) | `yarn test:sql` for the three packages, no skipped tests; journey 1 in CI | Test |
| V4 | Trash and restore on SQL and OpenSearch (review of 6 and 8) | The trash tests of phase 6, task 4, on all three presets | Test |
| V5 | About 10 history events per iteration, 2 per wait (phase 4) | Task 5 counts them | AWS |
| V6 | Time per item and per page of links (phase 4; reviews) | Task 5 | AWS |
| V7 | A task killed on AWS is resumed after about 20 minutes (phase 4) | A temporary step that remembers in `KeyValueStore` that it ran, then calls `process.exit(1)` once. The release must finish without help, with attempt 2 | AWS |
| V8 | Lambda repeats a failed asynchronous call (phase 5) | Temporarily let the run job throw on its first call; the release still runs | AWS |
| V9 | A schedule is moved at the moment EventBridge fires it (review of 4 and 5) | Change the run time within the last 5 seconds, 10 times. Each time the release either ran once or is a Draft, never Scheduled in the past | AWS |
| V10 | The early-check mail is sent twice when the platform repeats the task (review of 7 and 9) | Count the mails during V7 and V8. A duplicate is written down as a known limit | AWS |
| V11 | A slow mail server delays saving an entry that is in a release; no timeout was found (review of 7 and 9) | An SMTP host that accepts and never answers; edit an entry in a release. If saving takes over 5 seconds, sending must move out of the request: report it | Person |
| V12 | How mail clients show the six mails (phase 7) | Send each once to Gmail, Outlook and Apple Mail | Person |
| V13 | Confirmation on top of the open redirect dialog; screens against 1a–1e, 5e and 2–8; rendering (reviews) | Walk through all screens with the canvas next to them, in light and dark mode, together with the designer | Person |
| V14 | Marking during autosave in the page editor (phase 8) | Mark immediately after typing, 10 times; the marked revision contains the text, or the item was withdrawn and says so | Person |
| V15 | Two locks on one editor with real data (plan.md, risk 3) | A page and an entry under a workflow: approve, mark, withdraw. The form stays locked until both allow editing | Person |
| V16 | The step API in the published package (phase 4) | Journey 3; `webiny.config.tsx` uses it through Verdaccio | Test |
| V17 | The generated skills page (review of 4 and 5) | Task 8 | Test |
| V18 | The journeys on AWS | `E2E_ADMIN_URL=… yarn e2e --tag content-releases` on both projects, with the step of task 1 | AWS |

**Accepted, not checked again:** the known limits of phases 2, 4, 6 and 8, for example two calls within the replication delay of DynamoDB, a lost notification after a crash, "select all" in bulk publish, and experiments. Task 7 documents those a user can notice.

- [ ] **Step 1:** run the rows with "Test". **Step 2:** the rows with "Person". **Step 3:** the rows with "AWS", V1 first, because it needs a project from before the upgrade.
- [ ] **Step 4:** write result, date and commit behind each row. A failure becomes a fix with a test, or a decision of the owner. No row stays empty.
- [ ] **Step 5: Commit** `docs(content-release): record the verification results`

If V1 shows a different mapping that breaks a filter or a sort, the fix is to create the indexes of the new models on upgrade. `api-search-index-tasks` has a task for all models, `CreateIndexesTask`; whether running it once is enough was not checked.

### Task 7: Documentation in `docs.webiny.com`

**Files** (in that repository, on its own branch):
- Create in `docs/user-guides/6.x/content-releases/essentials/`: `glossary.mdx`, `mark-content.mdx`, `create-and-run-a-release.mdx`, `retry-and-undo.mdx`; modify `docs/user-guides/6.x/navigation.tsx`: group "Content Releases" after "Website Builder"
- Create `docs/developer-docs/6.x/content-releases/release-steps.mdx` and `release-steps.ai.txt` (the pair is checked by `yarn validate:mdx`); modify `docs/developer-docs/6.x/navigation.tsx`: group "Content Releases" under "Apps"

| Page | Must say |
| --- | --- |
| Glossary | The terms of spec section 1, the statuses of section 8, "a release is not a transaction" |
| Mark content | Who can mark, why the action can be disabled, own schedules, what an edit does, withdrawing, redirects as on/off |
| Create and run | Items, steps, check results and what blocks, schedule and early check, what returns a Scheduled release to Draft, "If items fail", the three permissions and that a license is needed |
| Retry and undo | Both ways to retry, the undo window, that undo overwrites later changes, "Retry undo" and dismissing |
| Limits, at the end of the page they belong to | References are not checked; content in the trash is not restored; bulk "select all" can publish marked entries; a page experiment is not handled |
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
            const build = await this.request("POST", "/builds");
            return { type: "wait", seconds: POLL_SECONDS, state: { [key]: build.id } };
        } catch (error) {
            const message = `The build could not be started: ${this.getMessage(error)}`;
            return { type: "failed", decision: "stop", message };
        }
    }

    private async poll(buildId: string, key: BuildKey): Promise<ReleaseStep.Result> {
        const state = { [key]: buildId };
        let build: Build;
        try {
            build = await this.request("GET", `/builds/${encodeURIComponent(buildId)}`);
        } catch {
            // One failed request says nothing about the build. The time limit ends this.
            return { type: "wait", seconds: POLL_SECONDS, state };
        }
        if (build.status === "succeeded") {
            return { type: "done", state };
        }
        if (build.status === "failed") {
            // "stop" keeps the content live and lets the release manager retry this step.
            return { type: "failed", decision: "stop", message: `Build ${buildId} failed.` };
        }
        return { type: "wait", seconds: POLL_SECONDS, state };
    }

    private async request(method: "GET" | "POST", path: string): Promise<Build> {
        const url = this.buildParams.get<string>("frontendBuildUrl");
        const token = this.buildParams.get<string>("frontendBuildToken");
        if (!url || !token) {
            throw new Error("frontendBuildUrl and frontendBuildToken are not set.");
        }
        const response = await fetch(`${url}${path}`, {
            method,
            headers: { authorization: `Bearer ${token}` },
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        });
        if (!response.ok) {
            throw new Error(`the build service answered ${response.status}`);
        }
        return (await response.json()) as Build;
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
- [ ] **Step 2:** run the sample once in a local project against a small HTTP server: build succeeds → Released; build fails → Partially released, and "Retry" starts a new build; undo → a second build is started; the server is stopped during the wait → the step keeps waiting.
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
- `webiny-upgrades-v6` therefore needs no code change for this feature, only its normal version bump. V1 and V2 of task 6 must confirm this; V1 can add an upgrade step.
- Roles: `contentReleases.*` is new. Users with full access have it at once, custom roles get it only when somebody adds it. The upgrade guide says so.

- [ ] **Shipping rules**
  - [ ] The release contains phase 4 if it contains phase 3, and phases 8 and 9 together (plan.md, "Order of work"). Check the release branch, not `next`.
  - [ ] Phase 9 has the notification links of phase 7.
  - [ ] All approvals listed in contracts.md ("Needs approval") are recorded in `decisions.md`, and "Partially released" is confirmed or renamed everywhere, also in the docs.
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
- [ ] **Changelog.** `docs/release-notes/<version>/changelog.mdx` is generated from the pull requests in the version's GitHub milestone. Give every feature pull request that milestone, so they become one entry, and label internal ones `no-changelog`. The author checks the generated entry against this text and removes its `REVIEW-PENDING` line:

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

None. Task 4 (record size) and task 5 (missed limits) can lead to some; both stop and report first.

## Not verified

- That the CI license project can get the flag, and who maintains the license server.
- How OpenSearch creates the missing index in practice, and whether the default settings are enough (V1).
- Signing in as a created user on standalone: `e2e/README.md` says it was only read from source, while the workflows tests do it in the licensed standalone variants.
- The example step was checked only against hand-written types that follow plan.md. The real check is task 7, step 1.
- The limits in task 5 are estimates; nothing was measured.

## Done when

- [ ] The three journeys pass in CI on all licensed variants, and on both AWS projects.
- [ ] The table of task 5 is filled in, every limit is met or decided by the owner, and no hard limit is exceeded.
- [ ] Every row of task 6 has a result.
- [ ] The user guide, the step guide, the skill and the upgrade guide are published with the version that contains the feature.
- [ ] The checklist of task 9 is ticked.
