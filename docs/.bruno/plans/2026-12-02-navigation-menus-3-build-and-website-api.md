# Navigation Menus 3 — Build Pipeline and Website API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Published menus are built into ready-to-render trees by a background task, one task per menu group, and served to websites through a read query and an SDK method.

**Architecture:** Requests never write builds: they only ask for a build through a group trigger. The trigger updates a request record, checks an owner record, and starts a background task when nobody owns the group. The task builds every published menu of the group (node types `resolve` and `expand`, settings cascade, URL rule) and writes one `NavigationMenuBuild` per (slug, language) pair. The website reads that record with one get. Language copies, sync, adopt and re-map are plan 6: this plan builds every published menu of a group as it is, root and copies alike.

**Decisions made here (reviewed):**
- The build record id is derived from (slug, language), not from the menu id: the website read and the slug-conflict check are one get, never a list query over trees. `menuId` and `groupId` are fields. Both slug and language are fixed once a group is built (slug lock, language fixed at creation). Each pass deletes the group's builds whose key no longer matches one of its published menus, so a renamed slug or a detached copy leaves no stale build.
- The website query returns a flat node list with `parentId`; the SDK nests it (GraphQL cannot select a tree of unknown depth).
- Node problems found by the build are stored on the build as `nodeIssues`; the admin reads them.
- Apps trigger rebuilds through `NavigationMenuWatchTrigger` in `api-core` (optional dependency), so they never depend on `navigation-menus`.

**Tech Stack:** TypeScript (ESM, `.js` import suffixes), `@webiny/feature/api`, `@webiny/api-core/exports/api/tasks.js` (`TaskDefinition`, `TaskHandler`, `TaskService`), `@webiny/background-tasks/api` (`GetTaskUseCase`), `@webiny/api-headless-cms` private models and entry repositories, `@webiny/api-graphql`, `@webiny/sdk`, zod 4, vitest.

**Spec:** `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` sections 5.10 and 5.11 (and the build parts of 5.3, 5.5, 5.8). Roadmap and notes carried from plans 1 and 2: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md`. Designer brief: `docs/.bruno/specs/2026-12-03-navigation-menus-ui-implementation-brief.md` (build status per language, one "Rebuild menu" for the whole group).

## Global Constraints

- All plan 1 and plan 2 Global Constraints still apply (webhooks layout, one abstraction / implementation / feature per file, named interfaces only, `Result` inline, minimal barrels, CMS repository layer with `CmsWhereMapper` / `CmsSortMapper`, private `$hidden` models with `lifecycleEvents: false`, public API never mentions CMS, `Object.hasOwn` for user keys).
- Record ids (never share an entry id across models): build `b-<buildKeyHash>` where `buildKeyHash` is the first 32 hex characters of SHA-256 of `slug + "\n" + (language ?? "")`; group request `r-<groupKey>`; group owner `o-<groupKey>`; sync state `y-<menuId>`. `groupKey` is a group id, or the reserved key `all-menus` for "rebuild all". Entry ids must match `/^([a-zA-Z0-9])([a-zA-Z0-9-]+)([a-zA-Z0-9])$/` (`packages/api-headless-cms/src/features/contentEntry/entryDataFactories/CreateEntryDataFactory/CreateEntryDataFactory.ts:93`), so `__all__` is not possible (`_` is refused); generated group ids never equal `all-menus`.
- New models (all private, `lifecycleEvents: false`, tags `["$publishing:false", "$hidden:true"]`):
  - `navMenuBuild` — `menuId`, `groupId`, `slug`, `language` (text), `fingerprint` (text, `.compress()`, JSON), `resolvedTree` (text, `.compress()`, JSON), `nodeIssues` (text, `.compress()`, JSON), `builtAt` (datetime).
  - `navMenuGroupRequest` — `groupKey`, `requestId` (text), `deletedMenuIds` (text, JSON map menu id → ISO time), `touchedMenuIds` (text, JSON map menu id → ISO time; menus a trigger named, so the task builds them even when a list query lags).
  - `navMenuGroupOwner` — `groupKey`, `ownerToken`, `buildTaskId` (text), `heartbeatAt` (datetime), `everBuilt` (boolean), `slugConflict` (boolean), `handledRequestId` (text), `deletionsHandledAt` (text, JSON map menu id → ISO time), `buildErrors` (text, JSON map menu id → `{ message, at }`).
  - `navMenuSyncState` — `menuId` (text), `systemWatchIds` (text, `.list()`). Plan 6 adds its sync fields; a sync state is deleted only when its menu is deleted.
- Owner and request records are changed with `update(groupKey, patch)` (only the given fields change; `undefined` = not updated, `null` = clear), never by writing back a whole record read earlier. Owner `update` takes an optional `expectedOwnerToken`: the repository applies the patch only when the stored token equals it, in the same read. Accepted in writing: `update` is still a whole-entry read-merge-write in storage, so two writers racing on one owner record (Stop against a task patch) can lose one patch; the next trigger or pass repairs it.
- Re-reads that must see another process's write need a fresh read after this process's last write (the DDB data loader caches reads in a container until its own writes clear them); order reads accordingly.
- List queries on watch ids use `<field>_in: ids` (exact membership on DDB, OpenSearch and SQL), never `_contains`. OpenSearch throws on an empty `_in` array: skip the query when `ids` is empty.
- Owner is alive when `ownerToken` is set, `heartbeatAt` is less than `OWNER_STALE_AFTER_MS = 5 * 60 * 1000` ago, and `buildTaskId` is empty or `BuildTaskStatus.isActive(buildTaskId)` is true. `BuildTaskStatus` (Task 4) wraps `GetTaskUseCase`: not found → inactive; pending or running → active; a persistence error → active (never start a second task on a read error).
- Task definitions: `NAVIGATION_MENUS_BUILD_TASK = "navigationMenusBuildGroup"` and `NAVIGATION_MENUS_REBUILD_ALL_TASK = "navigationMenusRebuildAll"`; `isPrivate: true`, `databaseLogs: false`, `selfCleanup: "always"`, `maxIterations: 50`; files start with `import "@webiny/background-tasks/api/types.js"`. Tasks return `continue` with their progress when `controller.runtime.isCloseToTimeout()` is true (exact name from `packages/background-tasks/src/api/features/TaskController/TaskController.ts`). Stop works only through the owner re-read, not `isAborted()`. A task's input on `continue` is merged into the stored input, so progress fields are always written in full.
- Every URL in a build passes `isSafeMenuUrl` twice: on the value a node type returned, before `buildMenuUrl`, and on the result. A value that fails either check, or a `buildMenuUrl` result of `undefined`, means "URL could not be built". Path values from node types start with `/`.
- Generated node ids are `<listNodeId>:<key>`. Generated nodes have empty `extensions`, inherit the list node's `openIn`, and never expand.
- Build rules (spec 5.5, 5.10): hidden nodes, `excludedFromSync` nodes, nodes of unknown types and not-live nodes are removed with their subtree. A live node without a URL is kept as a label (`url: null`, `path: null`) when it has live children, else removed. A node of a type marked `linkless` (core `group`) never has a URL and never gets `urlNotBuilt`. A linkless node left without children is removed. A list node with `expandPlacement: "inline"` is never emitted: its generated nodes take its place. A list node in `children` placement is a label with its generated nodes as children.
- Node issues (`nodeIssues`, map node id → issue list): `{ code: "urlNotBuilt" }`, `{ code: "notLive" }`, `{ code: "unknownType" }`, `{ code: "queryInvalid", reason, field }`, `{ code: "generatedUrlNotBuilt", count }`. A list node in `children` placement and a linkless node get no `urlNotBuilt`; an `inline` node gets no `urlNotBuilt`.
- Requests never write builds, sync states, or the owner's `everBuilt`, `buildErrors`, `deletionsHandledAt` or `handledRequestId`; only the build task does.
- Event handlers that trigger builds log failures and never throw (the event publisher awaits them after the change is stored).
- No storage calls in loops inside a request, except the per-group trigger writes, which run through `forEachWithConcurrency` (copy `packages/api-workflows/src/domain/forEachWithConcurrency.ts` into `packages/navigation-menus/src/api/domain/`). In tasks, reads are batched up front; per-menu writes are inherent and allowed.
- Website read: needs an identity that is not anonymous (`IdentityContext.getIdentity().isAnonymous()` is false) and `navigationMenus.menu` read permission (API keys qualify); permission check like `packages/api-website-builder/src/features/pages/GetPageByPath/GetPageByPathUseCase.ts:15-19`.
- Tests: one file at a time, by path (`yarn test:ddb packages/navigation-menus/__tests__/<file>`; pure tests with `yarn test`). From Task 4 on, `__tests__/helpers/useHandler.ts` and `useGraphQLHandler.ts` register `NoopTaskService` and a fake `BuildTaskStatus` by default with `container.registerInstance` (precedent `packages/webhooks/__tests__/helpers/useHandler.ts:77`), and tests read them back from the container to assert. Task handlers are run directly with a hand-made controller (precedent `packages/webhooks/__tests__/SendWebhookTask.test.ts:85-97`).
- Before each commit: build changed dependency packages, then `yarn build -p @webiny/navigation-menus 2>&1 | tail -5`; `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5`. Conventional Commits.

## Review Focus

1. **Unsafe and odd URLs from node types**: a node type that resolves `javascript:alert(1)`, `" "`, or a path without a leading `/` gets no URL and a `urlNotBuilt` issue, never a link (Tasks 2, 3).
2. **Everything under a group disappears**: a group whose only children are hidden, not live or URL-less leaves is removed, and so is its parent group if that leaves it empty; a group with children never gets `urlNotBuilt` (Task 3).
3. **A trigger during a long build**: a trigger that arrives while the task is mid-run, including between two `continue` iterations, is built before the task finishes (Task 6).
4. **Stale owner**: an owner whose task failed, or whose heartbeat is older than 5 minutes, is taken over by the next trigger (Task 5).
5. **Website asks for a missing language**: `getNavigationMenu("main", "fr")` without a French copy returns not found, not the language-less menu (Task 11).

---

### Task 1: Build, coordination and sync state records

**Files:**
- Modify: `packages/navigation-menus/src/api/NavigationMenusFeature.ts` (register this task's features)
- Modify: `packages/navigation-menus/src/api/domain/recordIds.ts` (add `buildRecordId(slug, language?)`, `groupRequestRecordId`, `groupOwnerRecordId`, `syncStateRecordId`), `src/api/domain/constants.ts` (model ids `navMenuBuild`, `navMenuGroupRequest`, `navMenuGroupOwner`, `navMenuSyncState`; `REBUILD_ALL_GROUP_KEY = "all-menus"`; `OWNER_STALE_AFTER_MS`; both task ids)
- Create: `src/api/domain/NavigationMenuBuild.ts`, `NavigationMenuGroupRequest.ts`, `NavigationMenuGroupOwner.ts`, `NavigationMenuSyncState.ts`, `src/api/domain/resolvedMenu.ts`
- Create: `src/api/models/{NavigationMenuBuildModel,NavigationMenuGroupRequestModel,NavigationMenuGroupOwnerModel,NavigationMenuSyncStateModel}.ts`
- Create: one transformer per model under `src/api/features/Transformers/` (register in `Transformers/feature.ts`)
- Create: `src/api/features/MenuBuilds/`, `GroupRequests/`, `GroupOwners/`, `SyncStates/` — each `{abstractions.ts,<Name>Repository.ts,feature.ts}`
- Test: `packages/navigation-menus/__tests__/records/buildRecords.test.ts`

**Interfaces:**
- Produces:

```ts
// domain/resolvedMenu.ts — the website shape (spec 5.10)
export interface ResolvedNavigationNode {
    id: string; type: string; title: string;
    url: string | null; path: string | null;
    openIn?: "self" | "blank"; generated: boolean;
    extensions: Record<string, unknown>;
    children: ResolvedNavigationNode[];
}
export interface ResolvedNavigationMenu { slug: string; language?: string; nodes: ResolvedNavigationNode[]; }
export type NavigationNodeIssueCode = "urlNotBuilt" | "notLive" | "unknownType" | "queryInvalid" | "generatedUrlNotBuilt";
export interface NavigationNodeIssue { code: NavigationNodeIssueCode; reason?: string; field?: string; count?: number; }
export type NavigationNodeIssues = Record<string, NavigationNodeIssue[]>;
export interface NavigationBuildFingerprint {
    nodeTypes: Record<string, string>; nodeFields: string; settings: string;
    contributions: Record<string, string>;   // keys "<nodeType>:<part>"
}

// domain/NavigationMenuBuild.ts
export interface NavigationMenuBuildKey { slug: string; language?: string; }
export interface NavigationMenuBuild extends NavigationMenuBuildKey {
    menuId: string; groupId: string;
    fingerprint: NavigationBuildFingerprint; resolvedTree: ResolvedNavigationNode[];
    nodeIssues: NavigationNodeIssues; builtAt: string;
}
// domain/NavigationMenuGroupRequest.ts
export interface NavigationMenuGroupRequest {
    groupKey: string; requestId: string;
    deletedMenuIds: Record<string, string>; touchedMenuIds: Record<string, string>;
}
export interface NavigationMenuGroupRequestPatch {
    requestId?: string;
    deletedMenuIds?: Record<string, string>;   // merged into the stored map
    touchedMenuIds?: Record<string, string>;   // merged into the stored map
}
// domain/NavigationMenuGroupOwner.ts
export interface NavigationMenuBuildError { message: string; at: string; }
export interface NavigationMenuGroupOwner {
    groupKey: string; ownerToken?: string; buildTaskId?: string; heartbeatAt?: string;
    everBuilt: boolean; slugConflict: boolean; handledRequestId?: string;
    deletionsHandledAt: Record<string, string>; buildErrors: Record<string, NavigationMenuBuildError>;
}
export interface NavigationMenuGroupOwnerPatch {   // undefined = not updated, null = clear
    ownerToken?: string | null; buildTaskId?: string | null; heartbeatAt?: string | null;
    everBuilt?: boolean; slugConflict?: boolean; handledRequestId?: string | null;
    deletionsHandledAt?: Record<string, string>;                  // merged
    buildErrors?: Record<string, NavigationMenuBuildError | null>; // merged; null removes a menu's entry
}
// domain/NavigationMenuSyncState.ts
export interface NavigationMenuSyncState { menuId: string; systemWatchIds: string[]; }

// repositories (Result<..., NavigationMenuPersistenceError>)
MenuBuildRepository:
    get(key: NavigationMenuBuildKey) → NavigationMenuBuild | null
    getMany(keys: NavigationMenuBuildKey[]) → NavigationMenuBuild[]        // one batched get by ids
    listByGroup(groupId) → NavigationMenuBuild[]
    listBySlug(slug) → NavigationMenuBuild[]      // editor-time slug checks only, never on website reads
    listPage(after: string | undefined, limit: number) → { items: NavigationMenuBuild[]; cursor?: string }
    save(build) /* create or replace */; deleteMany(keys: NavigationMenuBuildKey[])
GroupRequestRepository: get(groupKey) → NavigationMenuGroupRequest | null; update(groupKey, patch) /* creates when missing */
GroupOwnerRepository: get(groupKey) → NavigationMenuGroupOwner | null; getMany(groupKeys);
    update(groupKey, patch, expectedOwnerToken?) → NavigationMenuGroupOwner | null   /* creates when missing; null = token did not match, nothing written */
SyncStateRepository: getMany(menuIds) /* batched get by ids */; listByWatchIds(watchIds); save(state); deleteMany(menuIds)
```

  `update` re-reads the stored record and applies the patch (read-merge-write in the repository, one call for the caller). Missing records read as `null` only for `ENTRY_NOT_FOUND_CODE`; other errors are persistence errors. `getMany` is a batched get by ids (CMS `GetLatestEntriesByIds`, which reads the primary store on every storage), never a list query. `deleteMany` is one call. `listBy...` page through all results with page size 1000 (the single-query cap `MAX_RECORDS_PER_GROUP` at `MenuSettingsRecordRepository.ts:25`).

- [ ] **Step 1: Write the failing test** `buildRecords.test.ts`: write (`save` or `update`) and get each record type round-trips every field (JSON maps and `resolvedTree` included); `get({ slug: "main" })` returns the language-less build and not the `de` one; `get({ slug: "main", language: "de" })` returns the `de` one; `getMany` returns the existing ones of three keys; owner `update` with `{ buildErrors: { m1: null } }` removes only `m1` and leaves `everBuilt` as stored; owner `update` with a wrong `expectedOwnerToken` returns `null` and writes nothing; request `update` merges `deletedMenuIds`; `listByWatchIds(["wbPage:1"])` returns only states whose `systemWatchIds` contains exactly `wbPage:1` (a state with `wbPage:10` is not returned); `listByWatchIds([])` returns `[]` without a query; `deleteMany` removes only the named records; owner `update` for key `all-menus` creates the record; `getMany` of sync states returns only existing ones.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/records/buildRecords.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** models, transformers, repositories, ids; register in `NavigationMenusFeature`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): build and group coordination records`

---

### Task 2: Node URL resolution

**Files:**
- Create: `packages/navigation-menus/src/api/domain/nodeUrl.ts`
- Test: `packages/navigation-menus/__tests__/domain/nodeUrl.test.ts`

**Interfaces:**
- Consumes: `buildMenuUrl`, `isAbsoluteMenuValue` (`domain/urls.ts`), `isSafeMenuUrl` (api-core barrel), `NavigationResolvedSettings`.
- Produces:

```ts
export interface ResolvedNodeUrl { url: string; path: string | null; }
export function resolveNodeUrl(value: string | undefined, settings: NavigationResolvedSettings): ResolvedNodeUrl | undefined;
```

  `undefined` means "URL could not be built". Steps: `value` missing → `undefined`; trimmed value fails `isSafeMenuUrl` → `undefined`; `buildMenuUrl(value, { baseUrl: settings.value("baseUrl"), trailingSlash: settings.value("trailingSlash") })` → `undefined` → `undefined`; result fails `isSafeMenuUrl` → `undefined`. `path`: `null` when the value was used as entered (`isAbsoluteMenuValue`), otherwise the built URL without the `baseUrl` prefix, where the prefix is `baseUrl` with its trailing slashes removed (as `urls.ts:29` joins it); an empty remainder is `"/"`. Without `baseUrl`, `path` equals `url`.

- [ ] **Step 1: Write the failing test** with these rows (settings built with a stub `NavigationResolvedSettings`):

| value | baseUrl | trailingSlash | expected |
|---|---|---|---|
| `/about` | `https://a.com/de` | — | `{ url: "https://a.com/de/about", path: "/about" }` |
| `/about` | — | `add` | `{ url: "/about/", path: "/about/" }` |
| `https://x.com` | `https://a.com` | — | `{ url: "https://x.com", path: null }` |
| `#top` | `https://a.com` | — | `{ url: "#top", path: null }` |
| `javascript:alert(1)` | `https://a.com` | — | `undefined` |
| `about` | `https://a.com` | — | `undefined` |
| `/` | `https://a.com/` | `remove` | `{ url: "https://a.com", path: "/" }` |
| `  ` | — | — | `undefined` |
| `undefined` | — | — | `undefined` |

- [ ] **Step 2: Run** `yarn test packages/navigation-menus/__tests__/domain/nodeUrl.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `nodeUrl.ts`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): node URL resolution`

---

### Task 3: Menu builder

**Files:**
- Modify: `packages/navigation-menus/src/api/NavigationMenusFeature.ts` (register this task's features)
- Modify: `packages/api-core/src/features/navigationMenus/NodeType/types.ts` — on `INavigationNodeType` add `readonly linkless?: boolean` (doc: "nodes of this type never have a URL, such as groups") and `fingerprint?(nodes: NavigationMenuNode[]): Promise<Record<string, string>>` (doc: "parts this type adds to the build fingerprint, such as a hash of the models its nodes use; called once per build with all nodes of this type")
- Modify: `packages/navigation-menus/src/api/nodeTypes/GroupNodeType.ts` (`linkless = true`)
- Create: `packages/navigation-menus/src/api/features/MenuBuilder/{abstractions.ts,MenuBuilder.ts,feature.ts}`
- Create: `packages/navigation-menus/__tests__/helpers/buildNodeTypes.ts` (controllable test node types: `testLink` resolving from `data.url` / `data.live` / `data.title` with watch ids `testLink:<data.ref>`; `testList` expanding `data.items` (`{ key, title, url, watchIds }`) and returning `data.error` as a query error; both count their calls; `testLink` implements `fingerprint` returning `{ models: <first node's data.model ?? "none"> }`; a minimal `testExtra` type (required members only) for fingerprint tests; generated items carry `type: "testLink"`)
- Test: `packages/navigation-menus/__tests__/build/menuBuilder.test.ts`

**Interfaces:**
- Consumes: `NodeTypeRegistry`, `SettingsCascade` (`forMenu`, `forNode`), `resolveNodeUrl` (Task 2), `NavigationSettings`, Task 1 domain types.
- Produces:

```ts
export interface MenuBuilderInput { menu: NavigationMenu; settings: NavigationSettings; }
export interface MenuBuilderOutput {
    nodes: ResolvedNavigationNode[];
    nodeIssues: NavigationNodeIssues;
    generatedWatchIds: string[];   // union of every generated node's watchIds
}
interface IMenuBuilder { execute(input: MenuBuilderInput): Promise<MenuBuilderOutput>; }   // rejects only when a node type throws
```

  Order: pre-filter (hidden, `excludedFromSync`, unknown type → removed with subtree; unknown types get `unknownType`); group the surviving nodes by type; call `resolve` once per type with all its nodes and `expand` once per expanding type, all calls in parallel (`Promise.all`); `context.settings(nodeId)` returns `forNode(menuResolved, node)`; assemble the tree with the Global Constraints rules. Title: the node's own trimmed title, else the resolution's title, else `""`. Generated node URLs go through `resolveNodeUrl` with the list node's settings; a generated node whose URL fails is left out and counted in `generatedUrlNotBuilt`. A resolution missing for a node counts as not live.

- [ ] **Step 1: Write the failing test** `menuBuilder.test.ts`, one `it` per rule, using `buildNodeTypes.ts`:
  - a live `testLink` with `/a` and `baseUrl` `https://a.com` → `{ id, type: "testLink", url: "https://a.com/a", path: "/a", generated: false, children: [] }`.
  - hidden node with children → node and children absent.
  - not-live node → absent with its subtree; issue `notLive`.
  - unknown type node → absent with its subtree; issue `unknownType`.
  - `javascript:x` link → absent; issue `urlNotBuilt`; the same link with a live child → kept with `url: null, path: null` and still `urlNotBuilt`.
  - `group` with one live link → kept with `url: null`, no issue; `group` with only a hidden child → absent; a group whose only child is such an empty group → both absent.
  - `testList` in `children` placement with 2 items → label node with 2 children ids `<listId>:<key>`, `generated: true`, `openIn` copied; no `urlNotBuilt` on the list node.
  - `testList` `inline` with 2 items between two links → 4 siblings in order; the list node itself absent.
  - `testList` item with a bad URL → left out; list node issue `{ code: "generatedUrlNotBuilt", count: 1 }`.
  - `testList` in `children` placement with zero items → removed, no issue.
  - `testList` returning `error` `{ code: "fieldRemoved", field: "region", message: "Field removed." }` → no generated nodes; issue `{ code: "queryInvalid", reason: "fieldRemoved", field: "region" }`.
  - `resolve` called once per type with all that type's nodes.
  - a node override (the `testOverride` type and `test.template` field from `__tests__/helpers/settings.ts` are fine, or a link type with an overridable `baseUrl`-like test setting) changes that node's URL only.
  - `generatedWatchIds` equals the union of the items' watch ids.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/menuBuilder.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `MenuBuilder` and the contract additions; build `api-core`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu builder`

---

### Task 4: Fingerprint, task status and task test wiring

**Files:**
- Modify: `packages/navigation-menus/src/api/NavigationMenusFeature.ts` (register this task's features)
- Create: `src/api/features/BuildFingerprint/{abstractions.ts,BuildFingerprint.ts,feature.ts}`
- Create: `src/api/features/BuildTaskStatus/{abstractions.ts,BuildTaskStatus.ts,feature.ts}`
- Create: `__tests__/helpers/FakeBuildTaskStatus.ts` (map task id → active; default inactive), `__tests__/helpers/NoopTaskService.ts` (copy of `packages/webhooks/__tests__/helpers/NoopTaskService.ts`, plus an `aborted: string[]` list that `abort` fills)
- Modify: `__tests__/helpers/useHandler.ts`, `__tests__/helpers/useGraphQLHandler.ts` (register both fakes by default with `registerInstance`, before `register`)
- Modify: `packages/navigation-menus/package.json` (depend on `@webiny/background-tasks` like `packages/webhooks/package.json`), `packages/navigation-menus/tsconfig.json`, `tsconfig.build.json` (references, generated)
- Test: `__tests__/build/fingerprint.test.ts`, `__tests__/build/buildTaskStatus.test.ts` (real implementation built in a bare `Container` with `registerInstance(GetTaskUseCase, fake)`, not `useHandler`, because the default fake `BuildTaskStatus` instance would win: not found → false, running → true, persistence error → true)

**Interfaces:**
- Produces:

```ts
export interface FingerprintChange { part: "nodeTypes" | "nodeFields" | "settings" | "contributions"; names: string[]; }
interface IBuildFingerprint {
    compute(menu: NavigationMenu): Promise<NavigationBuildFingerprint>;
    diff(stored: NavigationBuildFingerprint, current: NavigationBuildFingerprint): FingerprintChange[];
}
interface IBuildTaskStatus { isActive(taskId: string): Promise<boolean>; }
```

  Hash = first 16 hex characters of SHA-256. `nodeTypes`: per registered type, a hash of `type`, `expands`, `linkless` and its `overridableSettings`; `nodeFields`: a hash of the node field definitions; `settings`: a hash of the registered settings field keys; `contributions`: results of `fingerprint(nodes)` of the types used in the menu, one call per type, keys prefixed `<type>:`. `diff` lists added, removed and changed node type names, `nodeFields` and `settings` when changed, and each changed contribution key; empty parts are left out. `BuildTaskStatus` uses `GetTaskUseCase`: an error with code `BackgroundTasks/Task/NotFoundError` (`packages/background-tasks/src/api/domain/errors.ts:19-20`, compare by code) → inactive; any other error → active; statuses pending and running → active.

- [ ] **Step 1: Write the failing tests** `buildTaskStatus.test.ts` (cases in Files) and `fingerprint.test.ts`: the same registrations give equal fingerprints and `diff` `[]`; one more node type gives `[{ part: "nodeTypes", names: ["testExtra"] }]`; a changed contribution value gives `[{ part: "contributions", names: ["testLink:models"] }]`.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/fingerprint.test.ts`, then `buildTaskStatus.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**; register both features; `yarn > /dev/null 2>&1`, `node scripts/generateTsConfigsInPackages.js`, `yarn adio 2>&1 | tail -3`.
- [ ] **Step 4: Run** both, then `__tests__/smoke.test.ts`, one at a time — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): build fingerprint and task status`

---

### Task 5: Group trigger

**Files:**
- Modify: `packages/navigation-menus/src/api/NavigationMenusFeature.ts` (register this task's features)
- Create: `src/api/domain/forEachWithConcurrency.ts` (copy)
- Create: `src/api/features/TriggerGroupBuild/{abstractions.ts,TriggerGroupBuild.ts,feature.ts}`
- Test: `__tests__/build/triggerGroupBuild.test.ts`

**Interfaces:**
- Consumes: Task 1 repositories, `BuildTaskStatus`, `TaskService`.
- Produces:

```ts
export interface TriggerGroupBuildInput {
    groupKeys: string[];
    touchedMenuIds?: string[];                  // only with one group key
    deletedMenuIds?: Record<string, string>;    // only with one group key
}
interface ITriggerGroupBuild { execute(input: TriggerGroupBuildInput): Promise<Result<void, NavigationMenuPersistenceError>>; }
```

  Internal, no permission check (callers check). Order (spec 5.11): first, per group key with `forEachWithConcurrency` (limit 10), request `update` with a fresh `requestId` (and the given maps); then read all owners with one `getMany`; then, per group key whose owner is not alive, with `forEachWithConcurrency`: owner `update` with a fresh `ownerToken`, `heartbeatAt = now`, `buildTaskId: null`; trigger the task (`all-menus` → rebuild-all task, else build task; input `{ groupKey, ownerToken }`); trigger failed → owner `update` `{ ownerToken: null }` with `expectedOwnerToken`; else owner `update` `{ buildTaskId }` with `expectedOwnerToken`. All keys are processed even when one fails; the result is the first failure, wrapped with `NavigationMenuPersistenceError.from`. Accepted cost: a change watched by hundreds of groups runs these writes in the editor's request (concurrency 10).

- [ ] **Step 1: Write the failing test** (default fakes from the container): first trigger starts one task with `{ groupKey, ownerToken }` and stores its id; a second trigger while the task is active only changes `requestId`; when the task is inactive it starts a new task; an owner with `heartbeatAt` 6 minutes old and an active task is taken over; a trigger failure (`nextFailure`) leaves no `ownerToken`, the other key still starts its task, and the result fails; `all-menus` starts the rebuild-all task; two group keys start two tasks; `touchedMenuIds` are merged into the request.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/triggerGroupBuild.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): group build trigger`

---

### Task 6: Group build task

**Files:**
- Modify: `packages/navigation-menus/src/api/NavigationMenusFeature.ts` (register this task's features)
- Create: `src/api/features/BuildGroupTask/{types.ts,BuildGroupTask.ts,feature.ts}` (definition + handler, precedent `packages/webhooks/src/api/features/SendWebhookTask/`)
- Modify: `src/api/features/MenuSettingsRecords/` (add `getMany(menuIds)`, a batched get by ids)
- Modify: `__tests__/helpers/menus.ts` (add `createCopy(container, rootMenuId, language)`: `CreateMenuRepository` plus `MenuSettingsRecordRepository.create` with the root's `groupId`, because `CreateMenuUseCase` always starts a new group)
- Create: `src/api/features/ListPublishedMenus/{abstractions.ts,ListPublishedMenusRepository.ts,feature.ts}` (published revisions by menu ids, one call, CMS `GetPublishedEntriesByIds` repository)
- Create: `__tests__/helpers/runBuildTask.ts` (resolves the handler, runs it with a hand-made controller whose `isCloseToTimeout` the test controls, and merges `continue` output into the previous input like `DatabaseResponse.ts:76-80` until `done`; returns the responses)
- Test: `__tests__/build/buildGroupTask.test.ts`

**Interfaces:**
- Consumes: Tasks 1–5; `MenuSettingsRecordRepository.listByGroup` / `getMany`, `MenuGroupRepository.get`, `GetNavigationSettingsRepository`, `collectWatchIds` (`domain/watchIds.ts`).
- Produces: task definition `NAVIGATION_MENUS_BUILD_TASK` with

```ts
export interface BuildGroupTaskInput {
    groupKey: string; ownerToken: string;
    requestId?: string;        // the request this pass builds
    doneMenuIds?: string[];    // menus already built in this pass
}
```

  The input on `continue` is merged into the stored input (`packages/background-tasks/src/api/response/DatabaseResponse.ts:76-80`), so `groupKey` and `ownerToken` stay; write `requestId` and `doneMenuIds` in full every time.

  Run, following spec 5.11 "Task" without the sync steps:
  1. Read owner and request; token not ours → `done` without writing. Owner `update` `heartbeatAt`. If `input.requestId` differs from the stored `requestId`, start a new pass: `requestId` = stored, `doneMenuIds` = `[]`.
  2. Read in one call each: settings, the group record, the group's settings records (`listByGroup`), settings records of `touchedMenuIds` by batched get (`MenuSettingsRecordRepository.getMany`, added in this task; a touched record counts only when its `groupId` equals `groupKey`), published revisions of all those menus, existing builds of the group, sync states by `getMany`.
  3. No group record (the root was deleted): menu ids = builds of the group + `deletedMenuIds`; delete their sync states first, then their builds; record `deletionsHandledAt`; go to 7.
  4. Every pass: `getMany` the keys (group slug, each published menu's language). Any of them held by a build of another group → owner `update` `{ slugConflict: true }`, write no build, go to 7. Else `slugConflict: false`. A build is never saved over a build of another group.
  5. Per published menu not in `doneMenuIds`: `MenuBuilder` + `BuildFingerprint.compute`; re-read the owner before writing (not ours → `done`); save the build (`slug` from the group record, `language` from the menu); save the sync state with `systemWatchIds` = union of `collectWatchIds(published tree)` and `generatedWatchIds`; owner `update` `{ buildErrors: { [menuId]: null }, everBuilt: true, heartbeatAt }` with `expectedOwnerToken`. A rejected builder or a failed write → owner `update` `{ buildErrors: { [menuId]: { message, at } }, heartbeatAt }` with `expectedOwnerToken`, continue. Add the menu to `doneMenuIds`. Close to timeout → `continue` with `{ requestId, doneMenuIds }`.
  6. Cleanup: every build of this group (`listByGroup`) whose key is not one of this pass's (group slug, published menu language) keys is deleted; when its menu still exists, that menu's sync state stays with `systemWatchIds` `[]`. Every `deletedMenuIds` entry not in `deletionsHandledAt` → delete its sync state, then its builds; record it.
  7. Re-read the request: `requestId` changed → back to 1 with a new pass. Else owner `update` `{ ownerToken: null, buildTaskId: null, handledRequestId: requestId }` with `expectedOwnerToken`. Re-read the request: changed and owner empty → `TriggerGroupBuild` for this group. Return `done`.

- [ ] **Step 1: Write the failing test** `buildGroupTask.test.ts`:
  - a published root and a published `de` copy (same group) → two builds with the group slug and their languages, `everBuilt` true, `handledRequestId` equals the request's `requestId`.
  - an unpublished draft-only menu → no build; a menu unpublished after a build → its build deleted, its sync state kept with `systemWatchIds` `[]`.
  - `systemWatchIds` contains the published tree's watch ids even after a newer draft removes that node.
  - a menu whose node type throws → its previous build stays, `buildErrors[menuId]` set, the other menu builds; the next successful run clears the entry.
  - a deleted menu id in the request → its sync state and build removed and recorded in `deletionsHandledAt`.
  - root deleted (no group record) → all builds and sync states of the group removed, no build written.
  - another group's build already holds (`main`, no language) → `slugConflict` true, no build.
  - a wrong `ownerToken` → nothing written.
  - close to timeout after the first menu → `continue` with `doneMenuIds` of one; the next iteration builds only the second; a `requestId` changed between the two iterations (fake task status active) → the second iteration builds both menus again.
  - a `requestId` changed during the run (from a test node type's `resolve`, with the fake task status set to active so no takeover happens) → the task runs a second pass; owner cleared at the end.
  - after a slug change before the first build completed, the old-slug builds are deleted by the next pass.
  - a published menu touched in the request whose record has another `groupId` is not built by this group.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/buildGroupTask.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): group build task`

---

### Task 7: Menu lifecycle triggers, slug lock and slug checks

**Files:**
- Modify: `packages/navigation-menus/src/api/NavigationMenusFeature.ts` (register this task's features)
- Create: `src/api/features/BuildTriggers/{OnMenuPublished.ts,OnMenuUnpublished.ts,OnMenuDeleted.ts,OnGroupSlugChanged.ts,feature.ts}`
- Create: `src/api/features/MenuGroupSlugLock/EverBuiltMenuGroupSlugLock.ts`; Modify: `MenuGroupSlugLock/feature.ts` (register it; delete `UnlockedMenuGroupSlugLock.ts`)
- Modify: `src/api/features/CreateMenu/CreateMenuUseCase.ts` (near line 65) and `src/api/features/ChangeMenuSlug/ChangeMenuSlugUseCase.ts` (near line 56): the slug is also taken when `MenuBuildRepository.listBySlug(slug)` returns a build of another group (`NavigationMenuSlugTakenError`)
- Test: `__tests__/build/lifecycleTriggers.test.ts`

**Interfaces:**
- Consumes: `TriggerGroupBuild`, `MenuSettingsRecordRepository.get`, `GroupOwnerRepository.get`, the four event handler abstractions, `Logger`.

  Published (only `origin` other than `"system"`) and unpublished: read the menu's settings record for its `groupId`; trigger it with `touchedMenuIds: [menuId]`. Deleted: trigger `groupId` with `deletedMenuIds: { [menuId]: now }`. Slug changed: trigger `groupId`. Every handler logs a failure and returns; a published or unpublished menu without a settings record is logged and skipped. The lock reports `owner?.everBuilt === true`; an owner read failure counts as locked.

- [ ] **Step 1: Write the failing test**: publish, unpublish, delete and slug change each start exactly one task for the right group (read `NoopTaskService` from the container); a `"system"`-origin publish starts none (publish the event directly if the use case input does not allow that origin); delete records the menu id in `deletedMenuIds`; a handler whose trigger fails does not fail the publish; changing a slug after a build fails with `NavigationMenuSlugLockedError`, before a build it succeeds; creating a menu with the slug of another group's leftover build fails with `NavigationMenuSlugTakenError`.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/lifecycleTriggers.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** it, then every file in `__tests__/useCases/` and `__tests__/graphql/`, one at a time — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): rebuild on menu changes and lock built slugs`

---

### Task 8: Watch trigger for node type events

**Files:**
- Modify: `packages/navigation-menus/src/api/NavigationMenusFeature.ts` (register this task's features)
- Create: `packages/api-core/src/features/navigationMenus/WatchTrigger/abstractions.ts` (interface and abstraction in one file, like `packages/navigation-menus/src/api/features/MenuGroupSlugLock/abstractions.ts`); Modify: `packages/api-core/src/features/navigationMenus/index.ts`
- Create: `packages/navigation-menus/src/api/features/WatchTrigger/{NavigationMenuWatchTrigger.ts,feature.ts}`
- Modify: `src/api/features/MenuSettingsRecords/` (add `listByWatchIds(watchIds)` with `editorWatchIds_in`)
- Test: `__tests__/build/watchTrigger.test.ts`

**Interfaces:**
- Produces (api-core, so apps call it without depending on `navigation-menus`):

```ts
export interface INavigationMenuWatchTrigger { execute(watchIds: string[]): Promise<void>; }  // never rejects; logs failures
export const NavigationMenuWatchTrigger = createAbstraction<INavigationMenuWatchTrigger>("NavigationMenus/WatchTrigger");
```

  Implementation: empty list → return; `MenuSettingsRecordRepository.listByWatchIds` and `SyncStateRepository.listByWatchIds` in parallel; sync-state menu ids not already known map to groups through one `MenuSettingsRecordRepository.getMany`; trigger the distinct group ids. The abstraction's doc says: apps resolve it as an optional dependency, because projects without navigation menus register no implementation.

- [ ] **Step 1: Write the failing test**: a menu whose latest tree watches `testLink:1` and another whose sync state holds `testItem:9` → `execute(["testLink:1", "testItem:9"])` triggers both groups once; `execute(["testLink:10"])` triggers none; `execute([])` makes no storage call.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/watchTrigger.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**; build `api-core`.
- [ ] **Step 4: Run** — Expected: PASS. Say in the report whether you could also run it with `yarn test:os` and on SQL; if not, say so.
- [ ] **Step 5: Commit** — `feat(navigation-menus): rebuild menus that watch changed targets`

---

### Task 9: Rebuild all

**Files:**
- Modify: `packages/navigation-menus/src/api/NavigationMenusFeature.ts` (register this task's features)
- Create: `src/api/features/RebuildAllTask/{types.ts,RebuildAllTask.ts,feature.ts}`
- Create: `src/api/features/BuildTriggers/OnSettingsUpdated.ts` (register in `BuildTriggers/feature.ts`)
- Create: `src/api/features/RebuildAllMenus/{abstractions.ts,RebuildAllMenusUseCase.ts,feature.ts}`
- Modify: `src/api/features/MenuGroups/` (add `listPage(after: string | undefined, limit: number)` and `getMany(groupIds)`, a batched get by ids)
- Test: `__tests__/build/rebuildAll.test.ts`

**Interfaces:**
- Produces: `RebuildAllMenusUseCase.execute(): Promise<Result<void, NavigationMenuNotAuthorizedError | NavigationMenuPersistenceError>>` (`canEdit("settings")`, triggers `all-menus`); task `NAVIGATION_MENUS_REBUILD_ALL_TASK` with

```ts
export interface RebuildAllTaskInput {
    groupKey: string; ownerToken: string;    // groupKey is always "all-menus"
    requestId?: string;
    phase?: "groups" | "sweep" | "delete";
    cursor?: string;
    orphanBuilds?: RebuildAllOrphanBuild[];   // builds whose group is gone
    pageSize?: number;          // default 50; tests pass 1
}
export interface RebuildAllOrphanBuild { menuId: string; slug: string; language?: string; }
```

  Settings updated → trigger `all-menus`. Task: owner and pass handling as Task 6 steps 1 and 7; phase `groups`: page through group records (page size 50), `TriggerGroupBuild` with each page's group ids; phase `sweep`: page through builds, `MenuGroupRepository.getMany` once per page, and collect builds whose group record is gone into `orphanBuilds` (no deletes while paging: list cursors are offsets); phase `delete`: `SyncStateRepository.deleteMany(menuIds)`, then `MenuBuildRepository.deleteMany(keys)`. Check close-to-timeout after each page and `continue` with `{ requestId, phase, cursor, orphanBuilds }`.

- [ ] **Step 1: Write the failing test**: saving settings starts the rebuild-all task; running it with 3 groups triggers 3 group tasks; a build whose group record is gone is deleted with its sync state, other builds stay; with `pageSize: 1` and close-to-timeout after the first page, the run resumes at its cursor and still triggers all 3; `RebuildAllMenusUseCase` without settings edit permission fails with `NavigationMenuNotAuthorizedError`.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/rebuildAll.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**; rerun `__tests__/useCases/navigationSettings.test.ts`.
- [ ] **Step 4: Run** both — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): rebuild all menus`

---

### Task 10: Rebuild, stop and build status

**Files:**
- Modify: `packages/navigation-menus/src/api/NavigationMenusFeature.ts` (register this task's features and schema)
- Create: `src/api/features/RebuildMenu/`, `StopMenuBuild/`, `GetMenuBuildStatus/` — each `{abstractions.ts,<Name>UseCase.ts,feature.ts}`
- Create: `src/api/features/ListLatestMenus/{abstractions.ts,ListLatestMenusRepository.ts,feature.ts}` (latest revisions by menu ids, one call, CMS `GetLatestEntriesByIds` repository)
- Create: `src/api/graphql/NavigationBuildSchema.ts` (register in `NavigationMenusFeature.ts`)
- Test: `__tests__/useCases/buildStatus.test.ts`, `__tests__/graphql/build.test.ts`

**Interfaces:**
- Produces:

```ts
RebuildMenuUseCase.execute({ menuId })      // canEdit("menu"); triggers the menu's group
StopMenuBuildUseCase.execute({ menuId })    // canEdit("menu"); owner update { ownerToken: null, buildTaskId: null }, then TaskService.abort on the old buildTaskId (abort failure logged and ignored)
GetMenuBuildStatusUseCase.execute({ menuId }) → Result<MenuBuildStatus, ...>   // canRead("menu")
export interface MenuBuildLanguageStatus { menuId: string; language?: string; builtAt?: string; error?: NavigationMenuBuildError; }
export interface MenuBuildStatus {
    building: boolean;                    // owner alive
    outdated: boolean;                    // not building and the request's requestId differs from owner.handledRequestId
    slugConflict: boolean;
    languages: MenuBuildLanguageStatus[]; // every menu of the group: language from the latest revisions, builtAt from builds, error from owner.buildErrors
    nodeIssues: NavigationNodeIssues;     // of the requested menu's build ({} when none)
    codeChanges: FingerprintChange[];     // diff(stored fingerprint of the requested menu's build, compute(its published revision)); [] without a build
}
```

  GraphQL (manage, under `NavigationMenusQuery` / `NavigationMenusMutation`, same response conventions): `getMenuBuildStatus(menuId: ID!)`, `rebuildMenu(menuId: ID!)`, `stopMenuBuild(menuId: ID!)`, `rebuildAllMenus`. Types mirror the interfaces; `nodeIssues: JSON!`.

- [ ] **Step 1: Write the failing tests**: a never-built menu → `building` false, `outdated` false before any trigger and true after a trigger whose task never ran, languages with their language and no `builtAt`; after a build run: `builtAt` per language, `nodeIssues` from the build, `codeChanges` `[]`, `outdated` false; registering an extra node type afterwards → `codeChanges` names it; an error recorded for the `de` copy shows on that language only; `stopMenuBuild` while building (fake task status active) clears the owner and records the abort in `NoopTaskService.aborted`; `rebuildMenu` triggers the group; each operation through GraphQL once, plus `NAVIGATION_MENU_NOT_AUTHORIZED` without menu read.
- [ ] **Step 2: Run** both files, one at a time — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): rebuild, stop and build status`

---

### Task 11: Website read API

**Files:**
- Modify: `packages/navigation-menus/src/api/NavigationMenusFeature.ts` (register this task's features and schema)
- Create: `src/api/features/GetWebsiteMenu/{abstractions.ts,GetWebsiteMenuUseCase.ts,feature.ts}`
- Create: `src/api/graphql/NavigationWebsiteSchema.ts` (register in `NavigationMenusFeature.ts`)
- Test: `__tests__/graphql/websiteMenu.test.ts`

**Interfaces:**
- Produces:

```ts
export interface GetWebsiteMenuInput { slug: string; language?: string; }
GetWebsiteMenuUseCase.execute(input) → Result<ResolvedNavigationMenu, NavigationMenuNotAuthorizedError | NavigationMenuNotFoundError | NavigationMenuPersistenceError>
```

  Anonymous identity or no `canRead("menu")` → not authorized. One get: `MenuBuildRepository.get({ slug, language })`; none → not found (no fallback to the language-less menu). Extensions are mapped onto the current node fields: unknown keys dropped, missing ones `null`.

```graphql
type NavigationWebsiteNode { id: ID! parentId: ID type: String! title: String! url: String path: String openIn: String generated: Boolean! extensions: NavigationMenuNodeExtensions }
type NavigationWebsiteMenu { slug: String! language: String nodes: [NavigationWebsiteNode!]! }
extend type NavigationMenusQuery { getNavigationMenu(slug: String!, language: String): NavigationWebsiteMenuResponse! }
```

  Nodes are listed depth-first in tree order. `NavigationMenuNodeExtensions` is generated from the registered node fields (text, longText, select, date → `String`; number → `Float`; boolean → `Boolean`); the `extensions` field and type are left out when no node fields are registered.

- [ ] **Step 1: Write the failing test** `websiteMenu.test.ts` (build by running the task, then query): nodes in depth-first order with `parentId`; `language: "de"` returns the copy; `language: "fr"` without a copy → `NAVIGATION_MENU_NOT_FOUND`; no `language` returns the language-less menu only; a stored extension key for a removed field is dropped and a missing field is `null`; anonymous identity → `NAVIGATION_MENU_NOT_AUTHORIZED`; an identity with only `navigationMenus.menu` read works; without node fields the schema has no `extensions` (introspection).
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/graphql/websiteMenu.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): website menu read API`

---

### Task 12: SDK method

**Files:**
- Create: `packages/sdk/src/NavigationMenusSdk.ts`, `packages/sdk/src/methods/navigationMenus/{getNavigationMenu.ts,schemas.ts,types.ts}` (follow `packages/sdk/src/methods/websiteBuilder/getPageByPath.ts`: `createMethod(zodSchema, fn)`, execute helper, types)
- Modify: `packages/sdk/src/Webiny.ts`, `packages/sdk/src/index.ts`
- Test: `packages/sdk/__tests__/navigationMenus.test.ts` (fake `fetch`, precedent `packages/sdk/__tests__/websiteBuilder.test.ts`)

**Interfaces:**
- Produces: `sdk.navigationMenus.getNavigationMenu({ slug, language?, extensionFields? })` → `Result<NavigationMenu, HttpError | ApiError | NetworkError | ValidationError>` (like `packages/sdk/src/WebhooksSdk.ts:43`); `extensionFields` entries must match `/^[_A-Za-z][_0-9A-Za-z]*$/` (zod), else `ValidationError`. SDK types mirror spec 5.10 (`NavigationMenu` flat with `parentId`; `getNavigationMenuTree` returns `NavigationMenuTree` of `NavigationMenuTreeNode` with `children`). One query; `extensions { <fields> }` is selected only when `extensionFields` is non-empty (precedent: `fields` in `getPageByPath`); the flat list is nested by `parentId`, keeping order.

- [ ] **Step 1: Write the failing test**: the fake fetch returns 4 nodes (two roots, a child, a grandchild) → 2 roots with nested children in order; the sent variables are `{ slug, language }`; `extensionFields: ["icon"]` puts `extensions { icon }` in the query and none without it; an error response → `ApiError` with its code; `extensionFields: ["bad name"]` → `ValidationError` without a request.
- [ ] **Step 2: Run** `yarn test packages/sdk/__tests__/navigationMenus.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**; `yarn build -p @webiny/sdk 2>&1 | tail -5`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(sdk): navigation menus get method`

---

### Task 13: Exports, checks, roadmap

**Files:**
- Modify: `packages/navigation-menus/src/exports/api/navigation-menus.ts`, `__tests__/exports.test.ts`
- Modify: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` (plan 3 status; notes below), `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` (5.3: build record keyed by slug and language, `nodeIssues`, request `touchedMenuIds`, owner `handledRequestId`, sync state holds only `systemWatchIds` until plan 6; 5.5: `linkless`, `fingerprint`; 5.10: flat GraphQL list nested by the SDK, `extensionFields`; 5.11: `BuildTaskStatus`, task progress input, reserved key `all-menus` instead of `__all__`, cleanup by build key instead of "left alone", `slugConflict` checked every pass, owner `update` with `expectedOwnerToken`, rebuild-all phases `groups` / `sweep` / `delete`)

**Interfaces:**
- Produces in the barrel: `NavigationMenuWatchTrigger` and `INavigationMenuWatchTrigger` (from api-core), types `ResolvedNavigationMenu`, `ResolvedNavigationNode`. Nothing else.

- [ ] **Step 1: Extend** `exports.test.ts`, run it with `yarn test:ddb` (FAIL), add the exports (PASS).
- [ ] **Step 2: Run** `yarn adio 2>&1 | tail -5`, `yarn check-ts-configs 2>&1 | tail -5`, builds of `@webiny/api-core`, `@webiny/navigation-menus`, `@webiny/sdk`, and `yarn check:test:types -p navigation-menus,sdk --report cli 2>&1 | tail -5` (0 errors in both).
- [ ] **Step 3: Update the roadmap and the spec.** Notes: plans 4 and 5: node types call `NavigationMenuWatchTrigger` from their own event handlers (optional dependency), set `linkless` where nodes never link, and implement `fingerprint` where they depend on runtime data (CMS models). Plan 6: sync writes publish with `origin: "system"` (no trigger); the build task gains the sync steps of spec 5.11 step 3; the request and owner records gain `syncRequestedAt`, `syncSuggestedAt`, `syncHandledAt` through `update` patches; Detach, clone and mode switches call `TriggerGroupBuild` (Detach for both groups: the old group's pass deletes the detached copy's build under the old slug). Plan 7: build status (`building`, `outdated`, per-language `builtAt` and `error`), `nodeIssues`, `codeChanges` and `slugConflict` drive the admin. OpenSearch and SQL runs of the watch-id queries if Task 8 could not do them.
- [ ] **Step 4: Commit** — `feat(navigation-menus): export build API` and `docs: navigation menus plan 3 outcome`
