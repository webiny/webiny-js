# Content Releases Phase 1: Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create `@webiny/content-releases` with its license flag, permissions, private models, settings and the conditional-write storage that later phases rely on.

**Architecture:** One full-stack extension package, laid out like `packages/activity-log`. Domain classes own the rules, repositories own storage, and use cases return `Result`. Records are private CMS entries; claims, locks, indexes and check tokens are `KeyValueStore` records.

**Tech Stack:** TypeScript, `@webiny/di` through `@webiny/feature/api`, Headless CMS private models, `KeyValueStore`, GraphQL, vitest.

**Spec:** [spec.md](../spec.md) sections 4 (settings), 7 (undo window), 8, 10, 11. Master plan: [plan.md](../plan.md). Names: [contracts.md](./contracts.md).

## Global Constraints

- Names, signatures, codes, keys and fields come from contracts.md. "Rules every task follows" there applies to every task.
- One class per file; `domain/` has no exported functions; `index.ts` exports abstractions only; `.js` import extensions; one named import per line. Read `ai-context/code-style/*.md` first.
- No storage or network calls inside loops.
- Times are stored in UTC.
- Undo window: 1 hour, 6 hours (default), 24 hours or 7 days, can be off. Early check: 15 minutes, 30 minutes (default), 1 hour or 4 hours. "If items fail": "Keep what succeeded" (default) or "Revert everything". Default steps of new releases: initially only "Release Content".
- Without the license the API rejects release operations: the GraphQL schema is not registered. Models, repositories and use cases always are.
- Test commands: contracts.md, "Tests". The code of each task is committed as described there.

## Review Focus

1. A claim is left by a crashed request: the next marker must take it over (task 6).
2. A lock expires while its owner still works: the old owner must not renew or release the new owner's lock (task 6).
3. Undo window set to off is saved, then read back as "off", not as the 6-hour default (task 7).
4. An existing project with a license that does not mention `contentReleases` keeps working and has the feature off (task 1).
5. More than 100 keys, or duplicate keys, are passed to `getMany` (task 2).

## Not in this phase

Marking, guards, `ReleaseRunScope` (phase 2); create, edit, lists of releases, tasks (phase 3); every admin screen (phases 8, 9). The license server must also send the flag; that is outside this repo.

---

### Task 1: License flag `contentReleases`

**Files** (each verified to exist; the top-level flag `abTesting` is the pattern to copy):

- Modify `packages/wcp/src/types.ts`: enum `PROJECT_PACKAGE_FEATURE_NAME`, `ProjectPackageFeatures`, `ILicense`
- Modify `packages/wcp/src/index.ts`: `WCP_FEATURE_LABEL.contentReleases = "Content Releases"`
- Modify `packages/wcp/src/License.ts`, `packages/wcp/src/NullLicense.ts`
- Modify `packages/wcp/src/testing/createTestWcpLicense.ts`: option `contentReleases?: boolean`, default `false`
- Modify `packages/feature-flags/src/FeatureFlags.ts`: `KnownFeatureFlag` and `toDto()`
- Modify `packages/feature-flags/src/types.ts`: `IFeatureFlagsDto`
- Modify `packages/api-core/src/features/featureFlags/decorators/FeatureFlagsWithLicenseDecorator.ts`: `LICENSE_CHECKS`
- Modify `packages/api-core/src/features/wcp/WcpContext/WcpContext.ts`
- Modify `packages/api-core/src/features/wcp/WcpContext/decorators/WcpContextWithFeatureFlagsDecorator.ts`: the project mapping and the method
- Modify `packages/api-core/src/graphql/wcp/WcpSchemaFactory.ts`: field on `WcpProjectPackageFeatures`
- Modify `packages/app-admin/src/features/wcp/ReactLicense.ts`, `packages/app-admin/src/features/wcp/WcpGateway.ts`
- Modify `packages/project/src/extensions/FeatureFlags.tsx`: `contentReleases: z.boolean().optional()`
- Modify `packages/project/src/decorators/GetFeatureFlagsWithLicense.ts`: `LICENSE_CHECKS`
- Test: `packages/api-core/__tests__/featureFlags/FeatureFlagsWithLicenseDecorator.test.ts` (its `LICENSE_CAPABILITIES` list must name every capability, or the file does not type-check), `packages/api-core/__tests__/wcp/getProject.test.ts`

Not changed on purpose: `packages/project/src/services/GetProjectConfigService/LicenseDecoratedFeatureFlags.ts`, `WcpProjectLicenseContext.tsx` and `packages/project/src/components/FeatureFlag.tsx`. They decide at build time which extensions ship, and this one always ships. `abTesting` and `collaboration` are missing there too.

**Interfaces:**
- Produces: `ILicense.canUseContentReleases(): boolean`; the flag `contentReleases`; `createTestWcpLicense({ contentReleases: true })`.

- [ ] **Step 1: Write the failing tests**
  - `FeatureFlagsWithLicenseDecorator.test.ts`, `describe("contentReleases")`:
    - "is off when the license does not sell it, even if config enables it": `flagsFor({ contentReleases: true }, { present: true }).isEnabled("contentReleases")` is `false`
    - "is on when the license sells it and config is unset": `flagsFor({}, { present: true, allows: ["canUseContentReleases"] })` → `true`, and `toDto().contentReleases` is `true`
    - "can be turned off by config": `{ contentReleases: false }` with the license → `false`
  - `getProject.test.ts`: request `contentReleases { enabled }`; expect `{ enabled: true }` when the license has it. New test "returns contentReleases as disabled for a license that does not mention it": delete the key from the license features; expect `{ enabled: false }` and no error.
- [ ] **Step 2: Run both files.** `yarn test packages/api-core/__tests__/featureFlags/FeatureFlagsWithLicenseDecorator.test.ts`, then the other. Expected: FAIL.
- [ ] **Step 3: Implement.** `License.canUseContentReleases()` is `this.canUseFeature("contentReleases")`; `NullLicense` returns `false`; the context decorator combines the license with the flag. `ProjectPackageFeatures` gets `{ enabled: boolean }`.
- [ ] **Step 4: Run both files.** Expected: PASS. Then `yarn check -p` for `@webiny/wcp`, `@webiny/api-core`, `@webiny/app-admin`, `@webiny/project`.
- [ ] **Step 5: Commit** `feat(wcp): add the contentReleases license flag`

### Task 2: `KeyValueStore.getMany` and consistent reads

**Files:**
- Modify `packages/api-core/src/features/keyValueStore/abstractions.ts`, `KeyValueStoreRepository.ts`, `KeyValueStore.ts`, `GlobalKeyValueStore.ts` (same folder)
- Modify `packages/api-core/src/features/tenancy/RootScope/RootScopeGlobalKeyValueStore.ts` (delegate, like `list`)
- Modify `packages/api-core-ddb/src/keyValueStore/KeyValueStoreStorageOperations.ts`, `packages/api-core-sql/src/keyValueStore/index.ts`
- Modify in `packages/db-dynamodb/src/utils/`: `get.ts`, `batch/batchRead.ts`, `entity/EntityReadBatch.ts`, `entity/Entity.ts` and `entity/types.ts` (`get`, `createEntityReader`): optional `consistent?: boolean`, passed as `table.batchGet(items, { consistent: true })` (supported by the installed dynamodb-toolbox 0.9.5; its `next()` keeps the option, because it resends `UnprocessedKeys`)
- Modify the full in-memory implementations so they still type-check: `packages/background-tasks-standalone/__tests__/helpers/createMemoryKeyValueStore.ts`, `packages/api-core/__tests__/tenancy/tenantStorages.test.ts` (`InMemoryKeyValue`), `packages/api-composition-standalone/__tests__/runScheduledActionOnce.test.ts`, `packages/api-file-manager-s3/__tests__/writeFileMetadata.test.ts`
- Test: `packages/api-core/__tests__/keyValueStore/keyValueStore.test.ts`

There is no other storage implementation: `api-core-sql` serves SQLite, Postgres and MySQL.

**Interfaces:**
- Produces: `getMany` and the `consistent` option as in contracts.md ("Read API").

- [ ] **Step 1: Write the failing tests**, `describe("getMany")` for both stores, and `describe("consistent reads")`:
  - "returns the values of the keys that exist": set `a`=1, `b`=2; `getMany(["a", "b", "c"])` → a `Map` with exactly `a → 1`, `b → 2`
  - "returns an empty map for no keys"
  - "leaves out expired records": record with `expiresAt` one minute ago → not in the map
  - "reads more than 100 keys": 150 records → `size` 150
  - "reads a repeated key once": `["a", "a"]` → `size` 1, no error (DynamoDB rejects duplicate keys in one batch)
  - "get and getMany return the same values with `consistent: true`", on DynamoDB and SQL, for a present, a missing and an expired key
  - "asks DynamoDB for a consistent read only when told to", in the new file `packages/api-core-ddb/__tests__/keyValueStore/consistentRead.test.ts`: spy on the document client's `send`; `get` and `getMany` with the option send `ConsistentRead: true`, without it they do not. The local emulator never returns stale data, so the request itself is asserted
  - "does not read another scope" for the global store; for `KeyValueStore`: a key of another tenant is absent
- [ ] **Step 2: Run** `yarn test packages/api-core/__tests__/keyValueStore/keyValueStore.test.ts` and `yarn test:sql` with the same file, and `yarn test packages/api-core-ddb/__tests__/keyValueStore/consistentRead.test.ts`. Expected: FAIL. (Both presets were checked for the first file while planning: 60 tests run and none are skipped.)
- [ ] **Step 3: Implement.** Duplicates are removed in `KeyValueStoreRepository`. DynamoDB: batch read of `createKeys({ scopedKey })`, consistent when asked. SQL: `whereIn("scopedKey", …)` in chunks of 500, because SQLite limits bound parameters. Neither deletes expired rows.
- [ ] **Step 4: Run all three commands again**, plus the four files with in-memory stores. Expected: PASS.
- [ ] **Step 5: Commit** `feat(api-core): add getMany and consistent reads to the key-value store`

### Task 3: Package skeleton and registration

**Files:**
- Create `packages/content-releases/`: `package.json`, `tsconfig.json`, `tsconfig.build.json`, `webiny.config.js`, `ci.config.json`, `vitest.config.ts`, `src/index.ts`, `src/ContentReleases.tsx`, `src/api/Extension.ts`, `src/shared/constants.ts`. Copy them from `packages/activity-log`. `vitest.config.ts` keeps the two storage presets and drops the svg alias until phase 8.
- Modify `packages/project-template-base/src/DefaultExtensions.tsx` (`<ContentReleases />` after `<NotificationsIntegrations />`) and `package.json` there. `node scripts/generateTsConfigsInPackages.js` updates its tsconfig files.
- Test: `packages/content-releases/__tests__/project/contentReleasesExtension.test.tsx`, copied from `activity-log/__tests__/project/activityLogExtension.test.tsx`

Dependencies in this task: `@webiny/feature`, `@webiny/project-extensions`, `react`. Each later task adds what it first imports: task 5 `@webiny/api-headless-cms` and `@webiny/utils`, task 6 `@webiny/api-core`, task 7 `@webiny/api-graphql`. Dev: `api-core-testing`, `api-headless-cms-testing`, `build-tools`, `di`, `project`, `wcp`, `typescript`, `vitest`. Later phases do the same; `yarn adio` fails on unused dependencies.

**Interfaces:**
- Produces: `ContentReleases` component with one `<Api.Extension>`; the shared types and constants of contracts.md.

- [ ] **Step 1: Write the failing test** "adds its API extension to the project": `extensionSources(config, "Api/Extension")` equals `["api/Extension.js"]`; `"Admin/Extension"` equals `[]`.
- [ ] **Step 2: Run it** after `yarn > /dev/null 2>&1` links the workspace. Expected: FAIL.
- [ ] **Step 3: Implement.** `Extension` is an empty `createFeature({ name: "ContentReleases" })` for now.
- [ ] **Step 4: Run it.** Expected: PASS. `yarn check -p @webiny/content-releases` passes.
- [ ] **Step 5: Commit** `feat(content-releases): add the package`

### Task 4: Domain classes

**Files:**
- Create in `src/api/domain/`: `types.ts`, `TargetKey.ts`, `TargetMarker.ts`, `LockKey.ts`, `ReleaseLink.ts`, `ItemCheck.ts`, `ReadinessCheck.ts`, `ContentRelease.ts`, `ReleaseSettings.ts`, `FilterFacet.ts`, `ReleaseTargetHandlers.ts`, `errors/<Class>.ts` (one per row of the error table without a phase)
- Create `src/api/features/targets/ReleaseTargetHandler/abstractions.ts` and `index.ts`
- Test: `__tests__/api/domain/<Class>.test.ts` for each class

**Interfaces:**
- Consumes: `shared/constants.ts`.
- Produces: every class in contracts.md "Domain classes" except `cloneInto`, `cloneOf` (phase 3) and `ReleaseAccess` (task 7); the types of "Runs, undo and scheduling" and `ReleaseStepResult` as declarations; the `ReleaseTargetHandler` token.

- [ ] **Step 1: Write the failing tests** (no storage, fixed `now`)
  - `TargetKey`: `{ type: "cmsEntry", targetId: "abc" }` → `"cmsEntry:abc"`
  - `TargetMarker`: `op-1`, `rel-1`, `abc#0002` → `"op-1:rel-1:abc#0002"` and back; "a redirect has no revision": `"op-1:rel-1:"` → `revisionId` null; "a revision id with a colon survives"; "a text without a release is null"
  - `ReleaseLink`
    - "is eligible and open when marked": status `"eligible"`, `releaseId` null, `markedOn` is `now`, user and display data copied, `actionAndType` `"publish:cmsEntry"`
    - "replace keeps the id, status and release, and updates revision, action, user, display data, targetSavedOn and markedOn"
    - "replace marks isReplaced only inside a release"; "replace clears the check"
    - "addTo fails for a link that is not eligible": `ContentReleases/Link/NotEligible`
    - "removeFromRelease returns it to eligible": `releaseId`, `check`, `run`, `runOutcome` and `undoOutcome` null, `isReplaced` false (start from a stored link that has them all)
    - "runOrder puts entries before pages before redirects, and publishes before unpublishes": the six values are 0, 1, 2, 3, 4, 5
    - "survives toDto and fromStored unchanged"
  - `ItemCheck`: worst severity wins (error over warning over info); no findings → `"ok"`; "survives toDto and fromStored unchanged"
  - `ReadinessCheck`
    - "is not checked when the token differs", "… when no token is stored", "… when the check has not completed", "… when it is empty"
    - "fails with an error, passes with warnings only"; "fails with an unavailable step and no item errors"; "passes without items when it is not empty by the release's rule"
    - "`empty` keeps the unavailable steps": `empty(token, ["buildFrontend"], now)` → `"failed"` when "Release Content" is not in the list, `"notChecked"` when it is
    - "withItemChange moves one item": counts `{ errors: 1, warnings: 0 }`, previous `error` → next `ok` gives `errors: 0`; previous null adds; next null removes; the new token is stored
    - "is in progress only for the current token, and only until 15 minutes after its last progress"; "withProgress extends it"; "a stopped check is not checked and not in progress"
    - "survives toDto and fromStored unchanged", for a started, a completed and a stopped check; `checkedOn` is set only for the completed one
  - `ContentRelease`
    - "create trims the name and rejects an empty one": `"   "` → `ContentReleases/Release/ValidationError`
    - "keeps the steps in the order it was given"; "rejects an empty list and a repeated step": `ContentReleases/Release/ValidationError`. Whether a step is registered is not the entity's business (phase 3)
    - "itemCount is the sum of the publish and unpublish counts"; "withItemCounts changes neither the status nor the check"; "no count goes below 0": `withItemsChanged` with `{ publish: -1, unpublish: 0 }` → 0 and 0
    - "isEmpty": 0 items with "Release Content" → true, without it → false
    - "accepts only 15, 30, 60 and 240 minutes"; "accepts a run time in the past on a Draft"; "rejects a run time that is not a date"
    - "accepts 100 recipients and rejects 101", in `create` and `updateSettings`; "a repeated recipient counts once"
    - "stores the run time in UTC": `"2027-01-10T10:00:00+02:00"` → `"2027-01-10T08:00:00.000Z"`
    - table test for `canEdit`, `canDelete`, `canClone`: draft (yes, yes, no), scheduled (yes, no, no), running (no, no, no), released, partiallyReleased and reverted (no, no, yes)
    - "canUndo": released with a deadline one second ahead → true; exactly at the deadline → false; deadline null → true; reverted → false; a run without "Release Content" → true only when a step that ran has `hasUndo`
    - "canRetry": partiallyReleased only, with the same deadline rule
    - "updateSettings of a Scheduled release": name, recipients or onFailure → status `"scheduled"`, both flags false; run time, early check, or steps added, removed or reordered → status `"draft"`, `runAt` as given, both flags true
    - "a value that did not change has no effect": the same run time, and the same steps in the same order → both flags false
    - "withItemsChanged returns a Scheduled release to Draft and keeps the run time"
    - "allows one operation at a time": second `startOperation` → `ContentReleases/Release/Busy`; `isBusy(sameId)` is false; `finishOperation` with another id changes nothing
    - "withOperationProgress sets `done` and `progressOn`, and `total` only when it is given"
    - "survives toDto and fromStored unchanged", with a check, an active operation and an operation report
  - `ReleaseSettings`
    - "defaults": 360, 30, `[]`, `"keep"`, `["releaseContent"]`
    - "accepts null, 60, 360, 1440 and 10080 minutes as the window, and rejects every other value, such as 0 and 120"; "rejects an unknown early check and 101 recipients"; "rejects an empty step list and a repeated step"
  - `FilterFacet`: "round-trips an id and a label with quotes and a pipe"; "parse returns null for other text"; "a long label is shortened so that the text has at most 255 characters", also with 300 quotes, which double in JSON; the id is never shortened
  - `ReleaseTargetHandlers`: "fails for a type without a handler": `ContentReleases/Target/NotSupported`; "fromSchedule returns the first match, or null"
- [ ] **Step 2: Run them** one file at a time. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add the domain model`

### Task 5: Models and record repositories

**Files:**
- Create `src/api/domain/ContentReleaseModel.ts`, `ReleaseLinkModel.ts`, `ReleaseSettingsModel.ts` (copy `activity-log/src/api/domain/ActivityRecordModel.ts`)
- Create `src/api/features/storage/ContentReleaseRepository/` and `ReleaseLinkRepository/`: `abstractions.ts`, the class, its entry mapper, `feature.ts`, `index.ts`
- Modify `src/api/Extension.ts`
- Create `__tests__/api/__helpers/context.ts` (copy `workflows/__tests__/api/__helpers/handler.ts`, without its workflows stand-ins: `createCmsTestHandler` with `setup: container => Extension.register(container)` and `testProjectLicense: createTestWcpLicense({ contentReleases: licensed ?? true })`) and `__tests__/api/__helpers/links.ts` (builders for a target description, link and release)
- Test: `__tests__/api/storage/ContentReleaseRepository.test.ts`, `ReleaseLinkRepository.test.ts`

Copy from `workflows/src/api/features/review/shared/ReviewRepository.ts` (`get`, `getMany`, `create`, `update`) and `ReviewEntryMapper` for the mapper. The model provider of that package is not needed: the repository calls `GetModelUseCase` itself, as activity-log does.

**Interfaces:**
- Produces: `IContentReleaseRepository` and `IReleaseLinkRepository` without the methods marked phase 2 or 3.

- [ ] **Step 1: Write the failing tests**
  - "stores and reads back every field" for both records, `steps` in the same order
  - "getMany keeps the order of the ids and leaves out missing ones"; "getMany with no ids makes no call"
  - "get fails with NotFound": `ContentReleases/Release/NotFound`, `ContentReleases/Link/NotFound`
  - "save stores the check with its severity": `link.withCheck(check)` → `checkSeverity` and findings read back
  - "delete of a missing link succeeds"; "a deleted record is really gone, not in the bin": `getMany` returns `[]` (delete with `{ permanently: true, force: true }`)
  - "saving changes neither the entity nor its objects, and reads back clean users": `creator` and `scheduledBy` have exactly `id`, `type` and `displayName` after reading, and the objects that were saved got no `_id`; `scheduledBy` null stays null
  - "writing publishes no CMS entry events": a recording `EntryAfterCreateEventHandler` sees nothing
  - "a storage error does not reach the message": failing `UpdateEntryUseCase` decorator with message `"secret"` → error code `ContentReleases/Release/PersistenceError`, message without `"secret"`
- [ ] **Step 2: Run** each file with `yarn test`. Expected: FAIL.
- [ ] **Step 3: Implement.** `create` passes `id` and `createdOn`, so the stored creation time equals the entity's. Headless CMS writes a generated `_id` into object values in place (see the comment in `api-scheduler/src/features/ScheduleAction/ScheduleActionUseCase.ts`), so the mapper passes copies of `creator` and `scheduledBy` and reads back only `id`, `type` and `displayName`.
- [ ] **Step 4: Run** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): store releases and link records`

### Task 6: Claims, locks, item index, check tokens, operation keys and markers

**Files:**
- Create `src/api/features/storage/TargetClaimRepository/`, `OperationLockRepository/`, `ReleaseItemIndexRepository/`, `CheckTokenRepository/`, `ReleaseOperationRepository/`, `TargetMarkerRepository/`
- Test: `__tests__/api/storage/<Name>.test.ts` for each

Copy the conditional writes from `background-tasks-standalone/src/claim/KeyValueTaskClaim.ts`. Differences: the tenant-scoped `KeyValueStore`, and an owner token per acquisition (`mdbid()` from `@webiny/utils`) instead of the process id, because two requests can share a process. `KeyValueConditionFailedError` means `false` or `null`, never a failure.

**Interfaces:**
- Consumes: `KeyValueStore.getMany` (task 2), `TargetKey`, `TargetMarker`, `LockKey` (task 4).
- Produces: the six key-value repositories in contracts.md. The guards of phase 2 read markers, through `TargetClaimRepository.getManyWithMarkers`; nothing places one before phase 4. The two key prefixes are shared constants of the storage folder.

- [ ] **Step 1: Write the failing tests**
  - Claims
    - "two parallel claims on one target give one winner": 10 parallel `claim(key, "link-n")` → exactly one `true`; `getMany` returns the winner's id
    - "an orphaned claim is taken over": claim by `link-1` without a record; `takeOver(key, "link-1", "link-2")` → `true`; `confirm(key, "link-1")` → `false`; `confirm(key, "link-2")` → `true`
    - "two parallel takeovers give one winner"
    - "release leaves someone else's claim": after the takeover, `release(key, "link-1")` succeeds and the claim is still `link-2`
    - "getManyWithMarkers returns claim, marker, both or nothing, in one read": four targets, one of each kind → three entries, one `KeyValueStore.getMany` call with 8 keys; "an expired marker is absent"
  - Locks
    - "is held by one owner": the second `acquire` returns `null`
    - "separates a release and a link with the same id"
    - "can be taken after it expired" (`ttlMs` 1000, wait 2100 ms; DynamoDB keeps whole seconds)
    - "an old owner cannot renew or release the new owner's lock": `renew` → `false`; after the old `release`, a third `acquire` is still `null`
    - "renew keeps the lock past its first expiry"
  - Item index
    - "lists the links of one release, in pages": 5 links, `limit` 2 → 2, 2, 1 and cursor `null`
    - "a link moved to another release leaves the first one"
    - "a late remove for the old release keeps the link in the new one": add to A, add to B, `remove(A, link)` → B still lists it
  - Check tokens
    - "reset returns a new token every time"
    - "replace fails when the token changed": read T1, `reset`, `replace(id, T1)` → `null`
  - Operation keys: "start is visible to getMany with its type and id"; "start writes only if absent": another operation gets `false` and the key stays, the same operation gets `true`; "finish of another operation keeps the key"; "an expired key is absent"
  - Target markers
    - "place writes free targets and returns the others": `op-1` of `rel-1` holds A; `place([A, B], { operationId: "op-2", releaseId: "rel-2" }, …)` → `[A]`; `getMany` gives A → `op-1`, B → `op-2`, each with its release and the revision of its ref
    - "placing a target twice with the same operation succeeds"; "two releases placing one target in parallel give one owner"; "**a later operation of the same release takes over a leftover marker**": `op-1` of `rel-1` holds A, `op-3` of `rel-1` places A → `[]`, the value names `op-3`, and `renew` and `remove` of `op-1` change nothing
    - "renew extends the lifetime by the given time and returns the targets it no longer holds"; "remove leaves another operation's marker"; "an expired marker can be placed by another release"
  - "every repository reads consistently": a `KeyValueStore` decorator records the options; each `getMany`, that of `getManyWithMarkers` included, had `consistent: true`
  - "an undo and a starting run never both pass": claim and item index in place, then 20 rounds of `Promise.all` over steps 1 and 2 of both columns in contracts.md → in every round at least one side sees the other
- [ ] **Step 2: Run them** with `yarn test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test`, then `yarn test:sql` for the claim, lock and marker files: these are the guarantee the feature rests on. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add claims, locks, item index, check tokens and markers`

`yarn test:sql` needs the SQL presets of `api-core` and `api-headless-cms`. `activity-log` uses the same two with `sql` in its `ci.config.json`, so they must load here too.

### Task 7: Permissions, settings and the GraphQL gate

**Files:**
- Create `src/api/domain/permissionsSchema.ts`, `src/api/domain/ReleaseAccess.ts`, `src/api/features/permissions/{abstractions,feature,index}.ts` (copy the same files of activity-log)
- Create `src/api/features/storage/ReleaseSettingsRepository/` (copy `workflows/src/api/features/settings/shared/WorkflowSettingsRepository.ts` and its mapper)
- Create `src/api/features/settings/GetReleaseSettings/`, `UpdateReleaseSettings/`
- Create `src/api/graphql/ContentReleasesSchema.ts`, `ReleaseSettingsToGraphQLMapper.ts`
- Modify `src/api/Extension.ts`: `container.register(ContentReleasesSchema)` only when `container.resolve(FeatureFlags).get().isEnabled("contentReleases")` (the check in `workflows/src/api/WorkflowsFeature.ts`)
- Test: `__tests__/api/domain/ReleaseAccess.test.ts`, `__tests__/api/settings/settings.test.ts`, `__tests__/api/graphql/license.test.ts` (copy `workflows/__tests__/api/graphql/workflowsSchemaLicense.test.ts`), `__tests__/api/graphql/settings.test.ts`

**Interfaces:**
- Consumes: `ReleaseSettings` (task 4).
- Produces: `ContentReleasesPermissions`, `ReleaseAccess`, `GetReleaseSettingsUseCase`, `UpdateReleaseSettingsUseCase`, root GraphQL types.

- [ ] **Step 1: Write the failing tests**
  - `ReleaseAccess`, one case per permission set
    - `contentReleases.eligibility` only: mark ok; view and manage → `ContentReleases/Release/NotAuthorized`
    - `contentReleases.view` only: view ok; mark and manage refused
    - `contentReleases.manage` only: manage and view ok; mark refused
    - `contentReleases.*` and `*`: all ok; none: all refused
  - Settings
    - "returns the defaults when nothing was saved": 360, 30, `[]`, `"keep"`, `["releaseContent"]`
    - "stores the default steps and reads them back in order"
    - "turns the undo window off and back on": save `null`, read `null`; save `1440`, read `1440`
    - "a partial update keeps the other values"
    - "reading and updating need Manage releases": view and eligibility alone → `ContentReleases/Release/NotAuthorized` for both
    - "rejects 45 minutes for the early check and 120 minutes for the undo window": `ContentReleases/Settings/ValidationError`
  - GraphQL
    - "without the license there is no contentReleases query, mutation or type": introspection has no type starting with `ContentRelease` and no `contentReleases` field on `Query` and `Mutation`
    - "with the license turned off in the feature flags it is absent too"
    - "models are registered without the license": `GetModelUseCase` finds `wbyContentRelease`
    - "updateSettings returns the saved settings; a validation error comes back in `error.code`"
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Each resolver calls one use case. `undoWindowMinutes: null` in the input turns the window off; a missing field changes nothing. Storage keeps "off" in `undoWindowOff`, so an empty number field is never read as "off". The GraphQL type and input get `steps` in phase 3, with the step registry.
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content-releases): add permissions, settings and the license gate`

## Done when

- [ ] Flag off hides the API (task 7); two parallel claims give one winner and an orphaned claim is taken over (task 6).
- [ ] `yarn test`, `yarn test:os`, `yarn test:sql` and the Postgres run (contracts.md, "Tests") pass for `packages/content-releases` with no skipped tests.
- [ ] `yarn check -p @webiny/content-releases` passes, and `ai-context/core-features-reference.md` mentions `KeyValueStore.getMany`, the `consistent` option and the new package.
