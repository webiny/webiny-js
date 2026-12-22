# C1 — Consolidate the workflows packages into three webhooks-shaped packages

Six packages become three, each shaped like `packages/webhooks`:

| New package             | From                                                              | Depends on (workflows-wise) |
| ----------------------- | ----------------------------------------------------------------- | --------------------------- |
| `@webiny/workflows`     | `api-workflows` + `app-workflows` (engine)                        | nothing                     |
| `@webiny/workflows-cms` | `api-headless-cms-workflows` + `app-headless-cms-workflows`       | `@webiny/workflows`         |
| `@webiny/workflows-wb`  | `api-website-builder-workflows` + `app-website-builder-workflows` | `@webiny/workflows`         |

Strict direction: `workflows-cms → workflows`, `workflows-wb → workflows`, no adapter → adapter, and the engine
never imports an adapter. This is a move-and-rewire plan: no behaviour change, no new abstractions, and the only
code moved between packages is the 2-file `CmsEntryReviewNamespace` abstraction (step 1).

## 1. Current state

### Packages

| Package                         | src files¹ | src LOC (non-test) | test files          | test LOC | `ci.config.json` storageOps | test env        |
| ------------------------------- | ---------- | ------------------ | ------------------- | -------- | --------------------------- | --------------- |
| `api-workflows`                 | 515        | 22,124             | 169 (`__tests__/`)  | 39,385   | `ddb`, `ddb-os,ddb`         | node + presets  |
| `api-headless-cms-workflows`    | 175        | 7,553              | 53 (`__tests__/`)   | 13,304   | `ddb`, `ddb-os,ddb`         | node + presets  |
| `api-website-builder-workflows` | 142        | 5,606              | 42 (`__tests__/`)   | 9,733    | `ddb`, `ddb-os,ddb`         | node + presets  |
| `app-workflows`                 | 1,176      | 42,438             | 329 (328 in `src/`) | 61,671   | none (no-storage job)       | jsdom, parallel |
| `app-headless-cms-workflows`    | 172        | 4,586              | 49 (in `src/`)      | 8,872    | none                        | jsdom, parallel |
| `app-website-builder-workflows` | 158        | 3,104              | 49 (in `src/`)      | 7,882    | none                        | jsdom, parallel |

¹ app-* counts include colocated tests. Vitest configs: `api-workflows/vitest.config.ts` adds
`__tests__/setup/resetTestFakes.ts`; `api-website-builder-workflows/vitest.config.ts` adds WB and ACO presets; the
three app configs set `environment: "jsdom"`, `fileParallelism: true`, `setupDom.ts` and an svg alias.

### Dependency graph (today)

- `api-workflows` → `api-headless-cms` (storage only, see 2.3), api-aco, api-core, api-graphql, api-mailer,
  api-scheduler, api-websockets, background-tasks, feature, utils.
- `api-headless-cms-workflows` → `api-workflows` (227 `features/` + 178 `domain/` deep imports).
- `api-website-builder-workflows` → `api-workflows` (190 + 155) **and `api-headless-cms-workflows`**:
  - src: `src/features/target/WbPageReviewNamespace.ts:3` (`CmsEntryReviewNamespace`), only one.
  - tests: `__tests__/__helpers/handler.ts:10` (registers `CmsWorkflowsFeature`, :49),
    `__tests__/wrappers/cancelReviewsForDelete.test.ts:34,244`, `__tests__/wrappers/requestAndGetReview.test.ts:28,219`,
    `__tests__/registration.test.ts:13`, `__tests__/target/WbPageAccess.test.ts:4`.
- `app-headless-cms-workflows` → `app-workflows` (242 `review/`, 63 `editor/`, 9 other deep imports).
- `app-website-builder-workflows` → `app-workflows` (230 + 58 + 5, incl. `src/index.tsx:15`), devDep
  **`app-headless-cms-workflows`**, tests only: `src/index.test.tsx:34` (+ :375, :504, :550 cases),
  `src/editorGlue.wiring.test.tsx:14-16`, `src/features/gateway/contentReviewsBindings.test.ts:10-13,21`,
  `src/features/gateway/feature.test.ts:10`.
- `app-workflows` → no CMS or WB package.

### External consumers

Runtime (src):

- `api-composition-core/src/registerApiRequestStack.ts:16,27,30` (imports), `:185` (`WebsiteBuilderWorkflowsFeature`,
  between `WebsiteBuilderFeature` and `WebsiteBuilderSchedulerFeature`), `:200-201` (`WorkflowsFeature`,
  `CmsWorkflowsFeature`, before `SchedulerFeature`), `:159` "ORDER IS LOAD-BEARING", extensions apply at `:215`.
- `app-serverless-cms/src/Admin.tsx:20-22` (imports), `:55-57` (`<WorkflowsAdminApp/> <CmsWorkflows/> <WebsiteBuilderWorkflows/>`).
- `ai-powerups/src/api/features/WorkflowReview/**` (6 files: `AiStepRunner/AiStepRunner.ts:5-19`,
  `AiStepType/AiStepType.ts:3-10`, `ListWorkflowAiModels/{abstractions.ts:2,6, ListWorkflowAiModelsUseCase.ts:2-5}`,
  `aiReviewOutputSchema.ts:2`, `buildAiStepPrompt.ts:1-2`) → engine only; registered in `src/api/Extension.ts:30-33`
  behind a second `advancedPublishingWorkflow` gate at `:108`.
- `notifications-integrations/src/api/workflows/*` (5 files: `WorkflowApprovedNotificationHandler.ts:1-8`,
  `WorkflowRejectedNotificationHandler.ts:1-9`, `WorkflowReviewRequestedNotificationSink.ts:3-5`,
  `getReviewNotificationLink.ts:1`, `toNotificationActor.ts:1`) → engine only.
- `activity-log/src/api/**` → engine (13 files under `features/captureReviewActivity/`, `domain/ActivityActor.ts:2`)
  and CMS adapter: `features/captureReviewActivity/ReviewActivityRecorder.ts:2` (`isCmsNamespace`).

Tests: activity-log (4 files under `__tests__/api/`), ai-powerups (18 files; `__tests__/__helpers/createAiStepContext.ts:18`
uses the CMS adapter), notifications-integrations (3 files).

Package lists / templates:

- `activity-log/package.json:23-24`, `ai-powerups/package.json:27,55`, `notifications-integrations/package.json:19`,
  `api-composition-core/package.json:32,39,41`, `app-serverless-cms/package.json:25,32,34`.
- `project-aws-template/package.json:35,46,51` and `adio.ignore` `:93,101,106`.
- `project-aws/_templates/appTemplates/api/graphql/package.json:19,25,27`;
  `project-standalone-template/template/appTemplates/api/graphql/package.json:19`.

Generated tsconfig references: `activity-log`, `ai-powerups`, `api-composition-core`, `app-serverless-cms`,
`notifications-integrations` (`tsconfig.json` / `tsconfig.build.json`, by `scripts/generateTsConfigsInPackages.js`).

Other references: `.oxlintrc.json:144-153` (`no-await-in-loop` override for the three api `src` globs);
`.claude/skills/preflight/SKILL.md:111,119,166`; `.claude/skills/tester/SKILL.md:39`;
`ai-context/core-features-reference.md:774-799`; `plans/workflows-review/*.md` (all); historical `docs/.bruno/**`
(leave).

Not referenced: `packages/webiny` (no workflows re-export; webhooks has `packages/webiny/src/api/webhooks.ts`),
`project-template-base` (webhooks is wired there: `src/DefaultExtensions.tsx:11,33`), `e2e/` (area `workflows`,
`e2e/areas.ts:84-89`, is not keyed on package names), `.github/` (CI discovers packages by folder:
`.github/workflows/wac/utils/runNodeScripts/listVitestTestCommands.js:7-31` + `TestablePackage.js` reads
`storageOps`/`sharding`), docs.webiny.com (no hits).

### How webhooks is shaped and wired (the reference)

- `packages/webhooks/package.json`: exports `"."`, `"./api"`, `"./admin/*"`, `"./*"`; keyword `webhooks:base`
  (read by nothing; `build-tools/testing/presets.js:84-91` only matches `storage-operations` preset packages);
  `publishConfig.access: public`, `webiny.publishFrom: dist`; depends on `api-headless-cms` for its CMS private models.
- `src/Webhooks.tsx:10-19`: project component, `<Api.Extension src=".../api/Extension.js"/>` +
  `<Admin.Extension src=".../admin/Extension.js"/>` inside `FeatureFlag.CanUseWebhooks` (a deploy-time project flag);
  rendered by `project-template-base/src/DefaultExtensions.tsx:33`.
- `src/api/Extension.ts` → `WebhooksFeature`; `src/admin/Extension.tsx` → `Webhooks`; `src/exports/api/webhooks.ts`
  is the public surface.
- Mixed api+admin test precedent: `packages/activity-log/vitest.config.ts` (node + storage presets, admin files opt
  into jsdom with a first-line `// @vitest-environment jsdom`), `ci.config.json` with storageOps.

## 2. Target structure

### 2.1 Layout (per package)

```
packages/workflows/                         packages/workflows-cms/            packages/workflows-wb/
  package.json  ci.config.json                (same shape)                       (same shape)
  vitest.config.ts  webiny.config.js
  tsconfig.json  tsconfig.build.json (generated)
  src/
    api/      ← api-workflows/src/*            ← api-headless-cms-workflows/src/*  ← api-website-builder-workflows/src/*
    admin/    ← app-workflows/src/*  (+ colocated tests)  ← app-headless-cms-workflows/src/*  ← app-website-builder-workflows/src/*
  __tests__/
    api/      ← api-*/__tests__/*  (incl. setup/, __helpers/)
    admin/    ← app-*/__tests__/*  (setup/setupDom.ts, setup/svgStub.tsx, reviewFields.test.ts)
```

No `src/shared`, `src/exports`, `src/index.ts` or project component is created: the folder appears when it has
content (footprint rule). Today nothing is shared between api and admin (they were separate packages), `webiny`
re-exports nothing from workflows (D5), and registration stays at the composition roots (D1). When D1 flips,
`src/Workflows.tsx` + `src/index.ts` + `"."` are added as in webhooks.

### 2.2 `package.json` (engine shown; adapters analogous)

```json
{
  "name": "@webiny/workflows",
  "version": "0.0.0",
  "type": "module",
  "exports": {
    "./api": "./api/index.js",
    "./admin": "./admin/index.js",
    "./admin/*": "./admin/*",
    "./*": "./*"
  },
  "description": "Workflows engine for Webiny",
  "keywords": ["workflows:base"],
  "repository": {
    "type": "git",
    "url": "https://github.com/webiny/webiny-js.git",
    "directory": "packages/workflows"
  },
  "license": "MIT",
  "publishConfig": { "access": "public" },
  "webiny": { "publishFrom": "dist" }
}
```

`"./admin"` is the one addition to the webhooks map. It mirrors `@webiny/feature` (`./api`, `./admin`, `./*`) so
the composition root can import `@webiny/workflows/admin`; `./*` alone maps to a directory, which Node and webpack
don't resolve. Bare package imports are rewritten to `@webiny/<pkg>/api` / `@webiny/<pkg>/admin`, never to
`.../index.js` (`.oxlintrc.json:60-62` forbids explicit `index` imports).

Dependencies are the union of the two merged packages, then `yarn adio` is the judge:

- `@webiny/workflows`: api, api-aco, api-core, api-graphql, api-headless-cms, api-mailer, api-scheduler,
  api-websockets, background-tasks, feature, utils, admin-ui, app, app-admin, app-websockets, di, icons
  (+ third-party). Dev: api-core-testing, api-headless-cms-testing, build-tools, plugins, wcp, react-composition.
- `@webiny/workflows-cms`: workflows, api-headless-cms, api-headless-cms-scheduler, api-headless-cms-tasks,
  app-headless-cms, app-headless-cms-common, app-aco + the shared platform set. Dev as today (incl. feature-flags).
- `@webiny/workflows-wb`: workflows, api-website-builder, api-website-builder-scheduler, app-website-builder,
  api-headless-cms (pages are entries of the private CMS model `wbyWbPage`: `WbPageReviewNamespace.ts:1-2,7-9`;
  that is CMS core, not the CMS adapter) + the platform set. Dev as today **minus** both CMS-adapter packages.

### 2.3 Is the engine's `api-headless-cms` dependency engine-level? Yes, as storage

Every engine import of `@webiny/api-headless-cms` is persistence: the four private models
(`domain/{workflow,review,assignment,settings}/*.model.ts` via `features/modelBuilder`), their model providers
(`features/{workflow,review,assignment,settings}/shared/*ModelProvider.ts` via `contentModel/GetModel`), repositories
(`features/*/shared/*Repository.ts` via Create/Update/Get/List/Delete entry use cases), and `CmsModel`/`CmsEntry`
types in `domain/*/abstractions` and `features/workflow/ListWorkflows/abstractions.ts`. That is the same pattern as
webhooks (`src/api/WebhooksFeature.ts:35-37`). The engine imports no `app-headless-cms`, `api-website-builder` or
`app-website-builder` symbol. After step 1 it also hosts the `CmsEntryReviewNamespace` abstraction (a `CmsModel` →
namespace port); that fits the storage-level CMS dependency and keeps the WB adapter off the CMS adapter.

### 2.4 Install shapes and gating

- Today every API and Admin composition registers both CMS and WB (`registerApiRequestStack.ts:173-186`,
  `Admin.tsx:44-57`), so CMS-only installs do not exist. The split keeps them possible: a composition without WB
  omits `@webiny/workflows-wb`, and the engine runs with any subset of adapters.
- Licence gating is unchanged and runtime: `WorkflowsFeature.ts:86`, `CmsWorkflowsFeature.ts:16`,
  `WebsiteBuilderWorkflowsFeature.ts:14` (register time), `app.tsx:26`, `app-headless-cms-workflows/src/index.tsx:32`,
  `app-website-builder-workflows/src/index.tsx:21` (render time). Do **not** wrap anything in
  `FeatureFlag.CanUseWorkflows` (deploy-time); ai-powerups moved away from that on purpose (`AiPowerups.tsx:5-16`).

## 3. Dependency rules

1. Inside a package: `src/api/**` never imports `src/admin/**` and vice versa (different runtimes). `~/api/...` from
   admin or `~/admin/...` from api is a bug.
2. `@webiny/workflows` imports neither adapter, nor `api-website-builder*`, `app-headless-cms*`, `app-website-builder*`.
3. `@webiny/workflows-cms` and `@webiny/workflows-wb` import the engine through `@webiny/workflows/api/...` and
   `@webiny/workflows/admin/...` (deep paths as today), never each other, not even in tests or devDependencies.
   Something both adapters need goes into the engine; WB-specific test doubles of CMS behaviour are fakes, as the CMS
   adapter already does for WB (`api-headless-cms-workflows/__tests__/__helpers/FakeWbWorkflowModelParser.ts`,
   `FakeWbPageTargetLoader.ts`).
4. Plugins depend on the engine and the engine never on them: `ai-powerups → workflows` (devDep `workflows-cms` for
   `createAiStepContext.ts:18`), `notifications-integrations → workflows`, `activity-log → workflows + workflows-cms`
   (`isCmsNamespace`, `ReviewActivityRecorder.ts:2`; it is a CMS activity log). The AI step type and notification
   sinks stay where they are (D4): they are gated by those features' licences, and moving them in would make the
   engine depend on AI and notification stacks.
5. Composition roots depend on all three: `api-composition-core` (api), `app-serverless-cms` (admin).
6. No cycles: none of the six packages depends on ai-powerups, notifications-integrations, activity-log or the
   composition packages today (their `package.json`s, 1.1), and the move adds no edge.

## 4. Migration steps

Each step ends buildable and tested, and is its own commit (`refactor(workflows): ...`). Run tests one command at a
time. Use `yarn test:ddb` / `yarn test:os` for storage suites; plain `yarn test` silently skips them (AGENTS.md).

### Step 0 — Preconditions and baseline (no changes)

- P1 is already in `next` (merged with #6419). Merge any other open branch that touches the six packages first: every file moves and gets its `~/` imports rewritten, so later merges conflict.
  that touches the six packages. Every file moves and gets its `~/` imports rewritten, so later merges conflict.
- Record the baseline (files, tests, skipped) to compare after each step:

```bash
for p in api-workflows api-headless-cms-workflows api-website-builder-workflows; do
  yarn test:ddb packages/$p 2>&1 | tail -4; yarn test:os packages/$p 2>&1 | tail -4; done
for p in app-workflows app-headless-cms-workflows app-website-builder-workflows; do
  yarn test packages/$p 2>&1 | tail -4; done
```

### Step 1 — Remove WB → CMS-adapter coupling (old layout)

1. Move the port into the engine, token unchanged (`"CmsEntryReviewNamespace"`), so DI behaviour is identical:

```bash
mkdir -p packages/api-workflows/src/features/review/CmsEntryReviewNamespace
git mv packages/api-headless-cms-workflows/src/features/target/CmsEntryReviewNamespace/abstractions.ts \
       packages/api-headless-cms-workflows/src/features/target/CmsEntryReviewNamespace/index.ts \
       packages/api-workflows/src/features/review/CmsEntryReviewNamespace/
```

`CmsModelReviewNamespace.ts` stays in the CMS adapter. Repoint imports to
`@webiny/api-workflows/features/review/CmsEntryReviewNamespace/index.js`: `CmsModelReviewNamespace.ts`,
`features/hooks/BlockUpdateWhileInReview.ts:3`, `features/hooks/BlockFolderChangeWhileInReview.ts:3`,
`WbPageReviewNamespace.ts:3`, WB `__tests__/registration.test.ts:13`, `__tests__/target/WbPageAccess.test.ts:4`.
(Conflicting evidence on whether `WbPageReviewNamespace` is live: the comment at
`BlockUpdateWhileInReview.ts:9-10` says pages publish no CMS entry events, but `UpdatePageRepository.ts:2,36` goes
through `UpdateEntryUseCase`, which publishes `EntryBeforeUpdateEvent` at `UpdateEntryUseCase.ts:98`. Moving the
port keeps behaviour either way; whether to delete it is out of scope.) 2. WB API tests, without the CMS adapter (D2): drop `CmsWorkflowsFeature` from `__tests__/__helpers/handler.ts:10,49`.
In `cancelReviewsForDelete.test.ts:240-250` and `requestAndGetReview.test.ts:198-230`, the "through the Headless
CMS wrapper (R46)" cases assert CMS-adapter behaviour. Delete each one the CMS suite already mirrors
(`api-headless-cms-workflows/__tests__/wrappers/{routingWrappers,restartReviewStep}.test.ts` "reports a Website
Builder review as not found (R46)"); otherwise move it into the CMS suite using its `FakeWb*` helpers.
In `registration.test.ts:76`, "beside the CMS ones" asserts against a fake second adapter. 3. WB admin tests: replace real CMS-adapter registrations with a fake second app under the shared token in
`src/index.test.tsx` (:34, :375, :446, :504, :550, :557), `src/editorGlue.wiring.test.tsx:14-16,110`,
`src/features/gateway/contentReviewsBindings.test.ts:10-21`, `src/features/gateway/feature.test.ts:10,62`. 4. Remove `@webiny/api-headless-cms-workflows` from `api-website-builder-workflows/package.json` and
`@webiny/app-headless-cms-workflows` from `app-website-builder-workflows/package.json` (devDependencies). 5. Verify:

```bash
git grep -n "headless-cms-workflows" -- packages/api-website-builder-workflows packages/app-website-builder-workflows   # empty
yarn build -p @webiny/api-workflows --safe-replace 2>&1 | tail -5
yarn build -p @webiny/api-headless-cms-workflows --safe-replace 2>&1 | tail -5
yarn build -p @webiny/api-website-builder-workflows --safe-replace 2>&1 | tail -5
yarn test:ddb packages/api-headless-cms-workflows 2>&1 | tail -4
yarn test:ddb packages/api-website-builder-workflows 2>&1 | tail -4
yarn test packages/app-website-builder-workflows 2>&1 | tail -4
```

### Shared scripts (steps 2–4)

```bash
# Rewrite `~/` and `~tests/` aliases inside a moved tree (run ONCE per tree; not idempotent).
rewrite_alias() { # $1 dir, $2 api|admin
  git ls-files -z -- "$1/*.ts" "$1/*.tsx" \
    | xargs -0 perl -pi -e "s#([\"'\`])~/#\1~/$2/#g; s#([\"'\`])~tests/#\1~tests/$2/#g"
}

# Rewrite a package name repo-wide in code (package.json handled separately).
rewrite_pkg() { # $1 old, $2 new, $3 api|admin
  git grep -lz -E "@webiny/$1[\"/]" -- packages e2e extensions \
      ':!**/package.json' ':!**/tsconfig*.json' ':!**/CHANGELOG.md' \
    | xargs -0 perl -pi -e "s#\@webiny/$1\"#\@webiny/$2/$3\"#g; s#\@webiny/$1/#\@webiny/$2/$3/#g"
}

# Rename dependency keys in every package.json (deps, devDeps, peerDeps, adio.ignore), dedupe.
rename_deps() { # $1 JSON map {"old":"new",...}
  node -e '
    const fs = require("fs"); const map = JSON.parse(process.argv[1]);
    const files = require("child_process").execSync("git ls-files \"*package.json\"").toString().trim().split("\n");
    for (const f of files) {
      const src = fs.readFileSync(f, "utf8");
      if (!Object.keys(map).some(k => src.includes(`"${k}"`))) continue;
      const j = JSON.parse(src);
      for (const key of ["dependencies", "devDependencies", "peerDependencies"]) {
        const d = j[key]; if (!d) continue;
        for (const [o, n] of Object.entries(map)) if (o in d) { if (!(n in d)) d[n] = d[o]; delete d[o]; }
        j[key] = Object.fromEntries(Object.entries(d).sort(([a], [b]) => a.localeCompare(b)));
      }
      const ign = j.adio?.ignore?.dependencies;
      if (ign) j.adio.ignore.dependencies = [...new Set(ign.map(x => map[x] ?? x))];
      fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n");
    }' "$1"
}

# Mark admin tests as jsdom (activity-log precedent).
mark_jsdom() { # $1 package dir
  git ls-files -z -- "$1/src/admin/*.test.ts" "$1/src/admin/*.test.tsx" "$1/__tests__/admin/*.test.ts" "$1/__tests__/admin/*.test.tsx" \
    | xargs -0 perl -0pi -e 's#\A(?!// \@vitest-environment)#// \@vitest-environment jsdom\n#'
}
```

`@webiny/api-workflows` cannot match `@webiny/api-headless-cms-workflows` (different prefix), so the pairs are
independent. `rename_deps` also covers the template `package.json`s (`"latest"` versions are kept).

### Step 2 — `@webiny/workflows` (engine)

```bash
mkdir -p packages/workflows/src packages/workflows/__tests__
git mv packages/api-workflows/src       packages/workflows/src/api
git mv packages/app-workflows/src       packages/workflows/src/admin
git mv packages/api-workflows/__tests__ packages/workflows/__tests__/api
git mv packages/app-workflows/__tests__ packages/workflows/__tests__/admin
git mv packages/api-workflows/package.json packages/workflows/package.json
git mv packages/api-workflows/ci.config.json packages/workflows/ci.config.json
git mv packages/api-workflows/vitest.config.ts packages/workflows/vitest.config.ts
git mv packages/api-workflows/webiny.config.js packages/workflows/webiny.config.js
git rm -q packages/api-workflows/tsconfig*.json packages/app-workflows/tsconfig*.json \
          packages/app-workflows/package.json packages/app-workflows/vitest.config.ts packages/app-workflows/webiny.config.js
rm -rf packages/api-workflows packages/app-workflows      # dist, node_modules, tsbuildinfo (untracked)

rewrite_alias packages/workflows/src/api api;      rewrite_alias packages/workflows/__tests__/api api
rewrite_alias packages/workflows/src/admin admin;  rewrite_alias packages/workflows/__tests__/admin admin
rewrite_pkg api-workflows workflows api
rewrite_pkg app-workflows workflows admin
rename_deps '{"@webiny/api-workflows":"@webiny/workflows","@webiny/app-workflows":"@webiny/workflows"}'
mark_jsdom packages/workflows
```

Hand edits:

- `packages/workflows/package.json`: name, description, keywords, `repository.directory`, exports (2.2); merge in
  `app-workflows`' dependencies/devDependencies (from `git show HEAD:packages/app-workflows/package.json`).
- `vitest.config.ts`: activity-log shape. Storage presets as today; `setupFiles`
  `__tests__/api/setup/resetTestFakes.ts` and `__tests__/admin/setup/setupDom.ts`; svg alias to
  `__tests__/admin/setup/svgStub.tsx`; keep the activity-log header comment.
- `__tests__/admin/setup/setupDom.ts`: guard the DOM stubs with `if (typeof window !== "undefined")`. It now also runs
  for node files, where `Element` is undefined. `resetTestFakes.ts` only resets module state, so it stays as is (it
  loads API helpers into admin files: a cost, not a failure).
- `ci.config.json`: `{"vitest":{"storageOps":["ddb","ddb-os,ddb"]},"sharding":{"shardsCount":4}}`. Precedent:
  `api-headless-cms/ci.config.json` uses 6. Admin suites now run serially (`fileParallelism` default `false`) and in
  both storage jobs; tune the count from CI timings.
- Composition imports are rewritten by `rewrite_pkg` to `@webiny/workflows/api` (`registerApiRequestStack.ts:30`)
  and `@webiny/workflows/admin` (`Admin.tsx:20`); the registration lines and their order stay.

Then:

```bash
yarn > /dev/null 2>&1
node scripts/generateTsConfigsInPackages.js     # verify ~/ and ~tests/ paths + rootDirs are emitted (webhooks has them)
yarn build -p @webiny/workflows --safe-replace 2>&1 | tail -10
yarn check -p @webiny/workflows 2>&1 | tail -10
yarn test:ddb packages/workflows 2>&1 | tail -4     # = api-workflows(ddb) + app-workflows counts, 0 new skips
yarn test:os  packages/workflows 2>&1 | tail -4
for p in api-headless-cms-workflows api-website-builder-workflows app-headless-cms-workflows app-website-builder-workflows \
         ai-powerups notifications-integrations activity-log api-composition-core app-serverless-cms; do
  yarn build -p @webiny/$p --safe-replace 2>&1 | tail -3; done
```

### Step 3 — `@webiny/workflows-cms`

Same as step 2, with `api-headless-cms-workflows` → `src/api` + `__tests__/api` and `app-headless-cms-workflows` →
`src/admin` + `__tests__/admin`. Also move the API `LICENSE` and drop the admin `LICENSE`, if present.
`rewrite_pkg api-headless-cms-workflows workflows-cms api`, `rewrite_pkg app-headless-cms-workflows workflows-cms admin`,
the matching `rename_deps`, `mark_jsdom`. The api index keeps `export type * from "./types.js"` (the
`ICmsEntrySystem` augmentation every consumer needs). ci.config sharding: 2. Verify with build, check and
`test:ddb`/`test:os` on `packages/workflows-cms`; rebuild WB adapters, ai-powerups, activity-log and the composition
packages.

### Step 4 — `@webiny/workflows-wb`

Same with the two Website Builder packages → `packages/workflows-wb`. The vitest presets keep WB + CMS + core + ACO
(`api-website-builder-workflows/vitest.config.ts:5-11`). ci.config sharding: 2. Verify as above, plus
`git grep -n "workflows-cms" -- packages/workflows-wb` is empty.

### Step 5 — Repo-level references

- `.oxlintrc.json:144-153`: globs → `packages/workflows/src/api/**/*.ts`, `packages/workflows-cms/src/api/**/*.ts`,
  `packages/workflows-wb/src/api/**/*.ts`.
- `.claude/skills/preflight/SKILL.md:111,119,166`, `.claude/skills/tester/SKILL.md:39`: replace with `workflows`,
  `workflows-cms`, `workflows-wb` (all three have `ddb` + `ddb-os,ddb`; WB is missing from preflight today).
- `ai-context/core-features-reference.md:774-799`: `@webiny/api-workflows/` → `@webiny/workflows/api/`,
  `packages/api-workflows/src/` → `packages/workflows/src/api/`.
- Plans: run the path rewrite in section 5 over `plans/workflows-review/*.md` (and `plans/workflows-force-publish-permission.plan.md`,
  `plans/retire-request-context-initializer.md` if they are still active). Leave `docs/.bruno/**` (history).

### Step 6 — Pre-commit, link, deploy

```bash
git add .
yarn > /dev/null 2>&1
node scripts/generateTsConfigsInPackages.js
yarn adio
yarn format > /dev/null 2>&1   # or npx oxfmt on the three packages; then yarn format:check
yarn lint
yarn webiny sync-dependencies
git add .
yarn link-workspaces            # new package folders must be linked before a deploy
```

If any step fixes something, rerun from the top. Then deploy the dev project and run the smoke tests (section 7).

## 5. Interaction with pending plans

Done in HEAD (no action): S1, S3, S5, S7, O4, O5, O7, P7, P8, P9, P11, P12. Dropped: S4, P2, P10.
Pending: S6, S2, O1, O2, O3, O6, O8, P3, P4, P5, P6, P13. (P1 is in `next` via #6419.)

Recommended order: **C1 → the README build order unchanged (S6, S2, O1, O2, O3, O6, O2 rest, O8) with
the perf plans at their stated placements.** C1 is mechanical and verifiable by test counts. Doing it first means
every later plan lands in the final layout, O8's lint override and commands target three packages, and any
code that O1/O6 move "into core" lands in `@webiny/workflows` under rule 3.3. Doing it last saves only the doc rewrite
below.

Per-plan notes:

- O1, O6 (move adapter code into the engine): target `packages/workflows/src/{api,admin}`; anything shared by CMS and
  WB goes to the engine, never adapter → adapter.
- O2, O3, P6: path rewrite only (`app-workflows/src/editor` → `workflows/src/admin/editor`).
- O8: `.oxlintrc.json` override and the `npx oxlint`/`oxfmt` commands (O8:156-157, :259) list three packages; the
  jsdom docblock added by C1 is a `//` single-line comment and fits O8's comment rule.
- P3, P4, P5, P13, S2, S6: path rewrite only; P13 and S6 span all three packages.

Plan path rewrite:

```bash
perl -pi -e '
  s#packages/api-workflows/src/#packages/workflows/src/api/#g;              s#packages/api-workflows/__tests__/#packages/workflows/__tests__/api/#g;
  s#packages/app-workflows/src/#packages/workflows/src/admin/#g;            s#packages/app-workflows/__tests__/#packages/workflows/__tests__/admin/#g;
  s#packages/api-headless-cms-workflows/src/#packages/workflows-cms/src/api/#g;   s#packages/api-headless-cms-workflows/__tests__/#packages/workflows-cms/__tests__/api/#g;
  s#packages/app-headless-cms-workflows/src/#packages/workflows-cms/src/admin/#g; s#packages/app-headless-cms-workflows/__tests__/#packages/workflows-cms/__tests__/admin/#g;
  s#packages/api-website-builder-workflows/src/#packages/workflows-wb/src/api/#g;   s#packages/api-website-builder-workflows/__tests__/#packages/workflows-wb/__tests__/api/#g;
  s#packages/app-website-builder-workflows/src/#packages/workflows-wb/src/admin/#g; s#packages/app-website-builder-workflows/__tests__/#packages/workflows-wb/__tests__/admin/#g;
  s#packages/(api|app)-workflows\b#packages/workflows#g;
  s#packages/(api|app)-headless-cms-workflows\b#packages/workflows-cms#g;
  s#packages/(api|app)-website-builder-workflows\b#packages/workflows-wb#g;
  s#\@webiny/api-workflows/#\@webiny/workflows/api/#g;   s#\@webiny/app-workflows/#\@webiny/workflows/admin/#g;
  s#\@webiny/api-headless-cms-workflows/#\@webiny/workflows-cms/api/#g;   s#\@webiny/app-headless-cms-workflows/#\@webiny/workflows-cms/admin/#g;
  s#\@webiny/api-website-builder-workflows/#\@webiny/workflows-wb/api/#g; s#\@webiny/app-website-builder-workflows/#\@webiny/workflows-wb/admin/#g;
' plans/workflows-review/*.md
```

Package-relative `~/...` paths in plan prose now mean `~/api/...` or `~/admin/...`; fix them by hand when each plan
is picked up. Bare package names in prose ("moves to api-workflows") are fixed by hand too.

## 6. Risks

- **Published names.** The six names stop publishing; the three new ones publish on the next release
  (`publishConfig.access: public` is needed for a first scoped publish). Supported user imports don't break:
  `webiny` re-exports no workflows symbol and `ai-context/code-style/users-import-from-webiny.md` makes `@webiny/*`
  internal. Custom extensions that deep-import `@webiny/api-workflows/...` break (D6: deprecate with a pointer).
- **Existing projects.** `apps/api/graphql/package.json` from `project-aws/_templates/appTemplates/api/graphql/package.json:19,25,27`
  keeps the old names at `latest` after an upgrade, so old and new versions install side by side. This needs an
  upgrade note or codemod (D6).
- **Registration order.** Unchanged by design (D1). Moving to a project extension later must prove that the scheduler
  decorators (`RequireApprovedReviewOnSchedulePublishDecorator`, `RequireApprovedReviewOnPageSchedulePublishDecorator`,
  `DisableForcePublishOnScheduledRunDecorator`) still apply when registered after `SchedulerFeature`.
- **Tests.** A missing jsdom docblock fails loudly (`document is not defined`). Admin suites lose
  `fileParallelism: true` (slower locally) and run in both storage jobs in CI (2×); sharding offsets it. Engine API
  helpers load in admin files through the shared `setupFiles`.
- **Bundles.** The API bundle imports only `@webiny/<pkg>/api`, so admin code and React aren't pulled into Lambda
  (webhooks precedent); compare the GraphQL Lambda bundle size before and after. P11's lazy chunks use relative imports
  (`src/admin/settings/mounting/ExclusionsSettings.tsx:10-12`, `src/admin/editor/mounting/components/WorkflowEditorRoute.tsx:11-13`)
  and survive the move; check the `workflow-editor` / `workflow-exclusions` chunks in the admin build. Tree-shaking WB
  out of CMS-only installs is not applicable today (2.4).
- **Branches.** Every file is renamed and most get alias edits; git rename detection still pairs them (small diffs),
  but open branches should merge first (step 0).
- **CI selection** is per changed package folder; the first PR touches everything, so comment `/vitest` and
  `/e2e workflows`.

## 7. Verification

Per area (after step 4 and again after step 6):

```bash
for p in workflows workflows-cms workflows-wb; do
  yarn build -p @webiny/$p --safe-replace 2>&1 | tail -5
  yarn check -p @webiny/$p 2>&1 | tail -5
done
yarn test:ddb packages/workflows 2>&1 | tail -4;     yarn test:os packages/workflows 2>&1 | tail -4
yarn test:ddb packages/workflows-cms 2>&1 | tail -4; yarn test:os packages/workflows-cms 2>&1 | tail -4
yarn test:ddb packages/workflows-wb 2>&1 | tail -4;  yarn test:os packages/workflows-wb 2>&1 | tail -4
yarn test:ddb packages/ai-powerups 2>&1 | tail -4
yarn test:ddb packages/activity-log 2>&1 | tail -4
yarn test:ddb packages/notifications-integrations 2>&1 | tail -4
yarn test packages/api-composition-core 2>&1 | tail -4
```

Test totals per new package = the sum of its two old packages' baselines (step 0), minus the WB→CMS cases deleted in
step 1, with no new skips.

Greps (all must print nothing):

```bash
git grep -nE "@webiny/(api|app)-(headless-cms-|website-builder-)?workflows|packages/(api|app)-(headless-cms-|website-builder-)?workflows" \
  -- ':!docs/.bruno/**' ':!**/CHANGELOG.md'
ls packages | grep -E '^(api|app)-.*workflows$'
git grep -nE '~/(api/api|admin/admin)/|~tests/(api/api|admin/admin)/' -- 'packages/workflows*'
git grep -n '~/admin/' -- 'packages/workflows*/src/api' 'packages/workflows*/__tests__/api'
git grep -n '~/api/'   -- 'packages/workflows*/src/admin' 'packages/workflows*/__tests__/admin'
git grep -nE '@webiny/workflows-(cms|wb)' -- packages/workflows
git grep -n  '@webiny/workflows-cms' -- packages/workflows-wb
git grep -n  '@webiny/workflows-wb'  -- packages/workflows-cms
git grep -nE '@webiny/(api-website-builder|app-headless-cms|app-website-builder)' -- packages/workflows
```

Deploy and smoke test: `yarn link-workspaces`, deploy the dev project (`yarn webiny deploy`), then:

- The webiny-scenarios `workflows` category against the deployment.
- The e2e `workflows` area (`e2e/areas.ts:84-89`, needs WCP).
- By hand, with the licence on: open Settings → Workflows, edit a workflow (lazy chunk loads), request a review on a
  CMS entry and on a WB page, approve, publish. Check the Content Reviews list shows both apps.
- With the licence off: no workflows menu and no workflows GraphQL fields.

## Decisions needed

- **D1 Registration site**: keep registration in `api-composition-core` / `app-serverless-cms` (recommended; no `"."`/`src/index.ts`/`Workflows.tsx` yet) vs. a webhooks-style `<Workflows/>` project extension (reorders registration around scheduler decorators; unverified).
- **D2 WB tests using CMS-adapter symbols**: rewrite with fakes (recommended) vs. devDependency exception vs. moving them to composition-root packages.
- **D3 Order**: C1 first (recommended).
- **D4 AI step type and notification sinks**: stay in `ai-powerups` / `notifications-integrations`, depending on the engine (recommended).
- **D5 `webiny` re-exports (`src/exports`)**: none for now (recommended).
- **D6 Old npm packages**: `npm deprecate` the six names after the first release, plus an upgrade note for existing projects (recommended).
- Naming note: the owner chose `-wb`; elsewhere the repo spells it `website-builder` (e.g. `api-website-builder-scheduler`).

## Review corrections (apply these; they override the text above)

1. **Step 1.2 misses most WB tests that need the CMS adapter.** `api-website-builder-workflows/__tests__/__helpers/cmsReview.ts:13-37` (`createCmsReview`) stores a workflow for `cms.article` and requests a review; without `CmsWorkflowsFeature` there is no `cms.*` model parser/target loader. ~16 files use it or `ARTICLE_NAMESPACE`: graphql/{pageRestart,pageReviewLists,pageReviews,pageRouting,pageStepRun,pageWorkflows}, wrappers/{cancelReviewsForDelete,getReviewStepRun,listReviews,listReviewsAcrossApps,requestAndGetReview,restartReviewStep,reviewTransitions,routingWrappers,workflowWrappers}. After "drop `CmsWorkflowsFeature`…": add `__tests__/__helpers/FakeCmsWorkflowModelParser.ts` and `FakeCmsEntryTargetLoader.ts` accepting `cms.article` only (mirroring CMS `__tests__/__helpers/FakeWbWorkflowModelParser.ts` / `FakeWbPageTargetLoader.ts`), register them in `handler.ts` so `createCmsReview` keeps working. Move the CMS read-count assertions in `listReviewsAcrossApps.test.ts:86-93` into the CMS suite or relax them to page reads. Run `yarn test:ddb packages/api-website-builder-workflows`; every failure is a CMS-adapter dependency to fake or move.
2. **Step 1.1 repoint list**: also `api-headless-cms-workflows/__tests__/registration.test.ts:15` and `__tests__/target/CmsEntryAccess.test.ts:27`; `CmsModelReviewNamespace.ts:3` imports `./abstractions.js` — replace that.
3. **Step 1.3**: also delete the seven `vi.mock("@webiny/app-headless-cms-workflows/...")` calls in `src/index.test.tsx:107-147` with the real `CmsWorkflows` registration.
4. **Step 1.5**: run `yarn > /dev/null 2>&1; node scripts/generateTsConfigsInPackages.js` before the grep (tsconfigs still reference the CMS adapter, e.g. `api-website-builder-workflows/tsconfig.json:10,42-43`); add `yarn build -p @webiny/app-website-builder-workflows --safe-replace`.
5. **ci.config.json**: `sharding` goes under `vitest` (`TestablePackage.js:27` reads `vitestCiConfig?.sharding`; precedent `api-headless-cms/ci.config.json`). Step 2: `{"$schema":"../../.github/workflows/ci.config.schema.json","vitest":{"storageOps":["ddb","ddb-os,ddb"],"sharding":{"shardsCount":4}}}`; steps 3/4: `vitest.sharding.shardsCount: 2`.
6. **Text fixes**: delete the duplicated sentence in step 0 (the second "that touches the six packages. Every file moves…" line). In step 1, put items 2., 3., 4., 5. each on its own line (they are run into paragraphs) so the package.json removal and verify block aren't skipped.
7. **External consumers**: add `packages/cli-core/files/references.json` (paths like `/packages/api-workflows/`; hand-updated in the earlier rename #6306, `ab19c3ae25`) — rewrite the six paths to the three new folders. `packages/dependency-versions/references.json` is regenerated by `yarn webiny sync-dependencies`. Comment-only, no change: `.gitleaks.toml:29`, `api-website-builder/src/features/experiments/EndExperimentOnPublish/EndExperimentOnPublishHandler.ts:15`, `api-website-builder/src/graphql/pages/pages.typeDefs.ts:2`. `extensions/`, `e2e/`, `scripts/`: no hits (verified).
8. **Plans rewrite**: the §5 perl must not touch C1 itself or done plans: target `$(ls plans/workflows-review/*.md | grep -v C1-)` and leave done plans (O4, O5, O7, P1, P7, P8, P9, P10–P12) with historical paths if preferred; add `':!plans/**'` to the first §7 grep.
9. **setupDom guard**: only the engine needs it (`app-workflows/__tests__/setup/setupDom.ts:13` touches `Element.prototype`); CMS/WB copies only set `globalThis.ResizeObserver` (harmless in node). Steps 3/4: no guard. In step 5's skills update note that admin tests of the three packages now need `yarn test:ddb` (plain `yarn test` throws "Missing required --storage parameter!", `build-tools/testing/presets.js:63-64`).
10. **Shared scripts**: run them in `bash` (the default shell here is zsh): paste into a bash session or a script file.
11. **D2 cost**: ≈16 WB test files depend on the CMS adapter through `createCmsReview` (correction 1); fakes add 2 helper files. D1–D6 recommendations otherwise fine; §5 order (C1 first) is consistent with the README.

## Owner decision (2026-12-15)

D6 dropped: no npm deprecation and no upgrade note for the six old package names; nobody uses them outside Webiny.
