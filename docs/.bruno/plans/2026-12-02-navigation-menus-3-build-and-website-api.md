# Navigation Menus 3 — Build Pipeline and Website API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Published menus are built into ready-to-render trees by a background task, one task per menu group, and served to websites through a read query and an SDK method.

**Architecture:** Requests never write builds: they only ask for a build through a group trigger. The trigger writes a request record, checks an owner record, and starts a background task when nobody owns the group. The task builds every published menu of the group (node types `resolve` and `expand`, settings cascade, URL rule) and writes one `NavigationMenuBuild` per menu. The website reads that record in one query. Language copies, sync, adopt and re-map are plan 6: this plan builds every published menu of a group as it is, root and copies alike.

**Tech Stack:** TypeScript (ESM, `.js` import suffixes), `@webiny/feature/api` (`createFeature`, `createAbstraction`, `Result`, `BaseError`), `@webiny/background-tasks` (`TaskDefinition`, `TaskHandler`, `TaskService`, `GetTaskUseCase`, `AbortTaskUseCase`), `@webiny/api-headless-cms` private models and entry repositories, `@webiny/api-graphql`, `@webiny/sdk`, zod 4, vitest.

**Spec:** `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` sections 5.10 and 5.11 (and the build parts of 5.3, 5.5, 5.8). Roadmap and notes carried from plans 1 and 2: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md`. Designer brief: `docs/.bruno/specs/2026-12-03-navigation-menus-ui-implementation-brief.md` (build status per language, one "Rebuild menu" for the whole group).

## Global Constraints

- All plan 1 and plan 2 Global Constraints still apply (webhooks layout, one abstraction / implementation / feature per file, named interfaces only, `Result` inline, minimal barrels, CMS repository layer with `CmsWhereMapper` / `CmsSortMapper`, private `$hidden` models with `lifecycleEvents: false`, public API never mentions CMS, `Object.hasOwn` for user keys).
- Record ids (never share an entry id across models): build `b-<menuId>`, group request `r-<groupKey>`, group owner `o-<groupKey>`, sync state `y-<menuId>`. `groupKey` is a group id, or the reserved key `__all__` for "rebuild all". If the CMS refuses `__all__` as part of an entry id, use `all-menus` and record the ruling (generated group ids never equal it).
- New models (all private, `lifecycleEvents: false`, tags `["$publishing:false", "$hidden:true"]`):
  - `navMenuBuild` — `menuId`, `groupId`, `slug`, `language` (text), `fingerprint` (text, `.compress()`, JSON), `resolvedTree` (text, `.compress()`, JSON), `nodeIssues` (text, `.compress()`, JSON), `builtAt` (datetime).
  - `navMenuGroupRequest` — `groupKey`, `requestId` (text), `deletedMenuIds` (text, JSON map menu id → ISO time).
  - `navMenuGroupOwner` — `groupKey`, `ownerToken`, `buildTaskId` (text), `heartbeatAt` (datetime), `everBuilt` (boolean), `slugConflict` (boolean), `deletionsHandledAt` (text, JSON map menu id → ISO time), `buildErrors` (text, JSON map menu id → `{ message, at }`).
  - `navMenuSyncState` — `menuId` (text), `systemWatchIds` (text, `.list()`). Plan 6 adds its sync fields.
- List queries on watch ids use `<field>_in: ids` (exact membership on DDB, OpenSearch and SQL), never `_contains` (substring match). OpenSearch throws on an empty `_in` array: skip the query when `ids` is empty.
- Owner is alive when `ownerToken` is set, `heartbeatAt` is less than `OWNER_STALE_AFTER_MS = 5 * 60 * 1000` ago, and `buildTaskId` is empty or names a task whose status is pending or running. Task status is read through the `BuildTaskStatus` abstraction (Task 4), never `GetTaskUseCase` directly, so tests can replace it.
- Task definitions: `NAVIGATION_MENUS_BUILD_TASK = "navigationMenusBuildGroup"` (input `{ groupKey, ownerToken }`) and `NAVIGATION_MENUS_REBUILD_ALL_TASK = "navigationMenusRebuildAll"` (input `{ ownerToken }`); `isPrivate: true`, `databaseLogs: false`, `selfCleanup: "always"`, `maxIterations: 50`. Before each long step the task checks `controller.runtime.isAborted()` / `isCloseToTimeout()` (exact names from `packages/background-tasks/src/api/features/TaskController/TaskController.ts`) and returns `continue` with its progress when close to timeout.
- Every URL in a build passes `isSafeMenuUrl` twice: on the value a node type returned, before `buildMenuUrl`, and on the result. A value that fails either check, or a `buildMenuUrl` result of `undefined`, means "URL could not be built".
- Generated node ids are `<listNodeId>:<key>`. Generated nodes have empty `extensions`, inherit the list node's `openIn`, and never expand.
- Build rules (spec 5.5, 5.10): hidden nodes, `excludedFromSync` nodes, nodes of unknown types and not-live nodes are removed with their subtree. A live node without a URL is kept as a label (`url: null`, `path: null`) when it has live children, else removed. A group left without children is removed. A list node with `expandPlacement: "inline"` is never emitted: its generated nodes take its place. A list node in `children` placement is a label with its generated nodes as children.
- Node issues (`nodeIssues`, map node id → issue list) are what the admin shows: `{ code: "urlNotBuilt" }`, `{ code: "notLive" }`, `{ code: "unknownType" }`, `{ code: "queryInvalid", reason, field }`, `{ code: "generatedUrlNotBuilt", count }`. A list node in `children` placement gets no `urlNotBuilt` (label by design); an `inline` node gets neither `urlNotBuilt` nor title issues.
- Requests never write builds, sync states or owner `everBuilt`; only the build task does.
- No storage calls in loops inside a request. In tasks, reads are batched up front; per-menu writes are inherent (one build per menu) and allowed. Triggering many groups uses `forEachWithConcurrency` (accepted exception).
- Website read: needs an identity that is not anonymous and `navigationMenus.menu` read permission (API keys qualify), like `getPageByPath` in `packages/api-website-builder/src/features/pages/GetPageByPath/GetPageByPathUseCase.ts`.
- Tests: one file at a time, by path (`yarn test:ddb packages/navigation-menus/__tests__/<file>`; pure tests with `yarn test`). Tests replace `TaskService` with a `NoopTaskService` helper and `BuildTaskStatus` with a controllable fake, and run task handlers directly with a hand-made controller (precedent `packages/webhooks/__tests__/SendWebhookTask.test.ts:62-72`).
- Before each commit: build changed dependency packages, then `yarn build -p @webiny/navigation-menus 2>&1 | tail -5`; `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5`. Conventional Commits.

## Review Focus

1. **Unsafe and odd URLs from node types**: a node type that resolves `javascript:alert(1)`, `" "`, or a path without a leading `/` gets no URL and a `urlNotBuilt` issue, never a link (Tasks 2, 3).
2. **Everything under a group disappears**: a group whose only children are hidden, not live or URL-less leaves is removed, and so is its parent group if that leaves it empty (Task 3).
3. **Two triggers at once**: a second trigger while the owner is alive writes a new `requestId` and starts no second task; the running task sees the new `requestId` and builds again before it finishes (Tasks 5, 6).
4. **Stale owner**: an owner whose task failed, or whose heartbeat is older than 5 minutes, is taken over by the next trigger (Task 6).
5. **Website asks for a missing language**: `getNavigationMenu("main", "fr")` without a French copy returns not found, not the language-less menu (Task 11).

---

### Task 1: Build, coordination and sync state records

**Files:**
- Modify: `packages/navigation-menus/src/api/domain/recordIds.ts` (add `buildRecordId`, `groupRequestRecordId`, `groupOwnerRecordId`, `syncStateRecordId`), `src/api/domain/constants.ts` (model ids `navMenuBuild`, `navMenuGroupRequest`, `navMenuGroupOwner`, `navMenuSyncState`; `REBUILD_ALL_GROUP_KEY = "__all__"`; `OWNER_STALE_AFTER_MS`; both task ids)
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
    contributions: Record<string, string>;
}

// domain/NavigationMenuBuild.ts
export interface NavigationMenuBuild {
    menuId: string; groupId: string; slug: string; language?: string;
    fingerprint: NavigationBuildFingerprint; resolvedTree: ResolvedNavigationNode[];
    nodeIssues: NavigationNodeIssues; builtAt: string;
}
// domain/NavigationMenuGroupRequest.ts
export interface NavigationMenuGroupRequest { groupKey: string; requestId: string; deletedMenuIds: Record<string, string>; }
// domain/NavigationMenuGroupOwner.ts
export interface NavigationMenuBuildError { message: string; at: string; }
export interface NavigationMenuGroupOwner {
    groupKey: string; ownerToken?: string; buildTaskId?: string; heartbeatAt?: string;
    everBuilt: boolean; slugConflict: boolean;
    deletionsHandledAt: Record<string, string>; buildErrors: Record<string, NavigationMenuBuildError>;
}
// domain/NavigationMenuSyncState.ts
export interface NavigationMenuSyncState { menuId: string; systemWatchIds: string[]; }

// repositories (Result<..., NavigationMenuPersistenceError>)
MenuBuildRepository: get(menuId) → NavigationMenuBuild | null; listByMenuIds(menuIds); listByGroup(groupId);
    findBySlug(slug, language?) → NavigationMenuBuild | null   // language undefined = builds without a language
    listBySlug(slug) → NavigationMenuBuild[]; listPage(after?: string, limit: number) → { items, cursor? };
    save(build) /* create or replace */; deleteMany(menuIds)
GroupRequestRepository: get(groupKey) → NavigationMenuGroupRequest | null; save(request)
GroupOwnerRepository: get(groupKey) → NavigationMenuGroupOwner | null; getMany(groupKeys); save(owner)
SyncStateRepository: listByMenuIds(menuIds); listByWatchIds(watchIds); save(state); deleteMany(menuIds)
```

  `save` creates the record when missing and replaces it otherwise (read-merge-write is the repository's business). `deleteMany` and `listBy...` take id arrays and run one storage call each (CMS delete-multiple / `_in` queries). Missing records read as `null` only for `ENTRY_NOT_FOUND_CODE`; other errors are persistence errors.

- [ ] **Step 1: Write the failing test** `buildRecords.test.ts`: save and get each record type round-trips every field (JSON maps and `resolvedTree` included); `findBySlug("main", undefined)` returns the language-less build and not the `de` one; `findBySlug("main", "de")` returns the `de` one; `listByWatchIds(["wbPage:1"])` returns only states whose `systemWatchIds` contains exactly `wbPage:1` (a state with `wbPage:10` is not returned); `listByWatchIds([])` returns `[]` without a query; `deleteMany` removes only the named ids; a save of a group owner for key `__all__` works.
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

  `undefined` means "URL could not be built". Steps: `value` missing → `undefined`; trimmed value fails `isSafeMenuUrl` → `undefined`; `buildMenuUrl(value, { baseUrl: settings.value("baseUrl"), trailingSlash: settings.value("trailingSlash") })` → `undefined` → `undefined`; result fails `isSafeMenuUrl` → `undefined`. `path`: `null` when the value was used as entered (`isAbsoluteMenuValue`), otherwise the built URL without the `baseUrl` prefix (equal to `url` when no `baseUrl`).

- [ ] **Step 1: Write the failing test** with these rows (settings built with a stub `NavigationResolvedSettings`):

| value | baseUrl | trailingSlash | expected |
|---|---|---|---|
| `/about` | `https://a.com/de` | — | `{ url: "https://a.com/de/about", path: "/about" }` |
| `/about` | — | `add` | `{ url: "/about/", path: "/about/" }` |
| `https://x.com` | `https://a.com` | — | `{ url: "https://x.com", path: null }` |
| `#top` | `https://a.com` | — | `{ url: "#top", path: null }` |
| `javascript:alert(1)` | `https://a.com` | — | `undefined` |
| `about` | `https://a.com` | — | `undefined` |
| `  ` | — | — | `undefined` |
| `undefined` | — | — | `undefined` |

- [ ] **Step 2: Run** `yarn test packages/navigation-menus/__tests__/domain/nodeUrl.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `nodeUrl.ts`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): node URL resolution`

---

### Task 3: Menu builder

**Files:**
- Modify: `packages/api-core/src/features/navigationMenus/NodeType/types.ts` (optional `fingerprint?(nodes: NavigationMenuNode[]): Promise<Record<string, string>>` on `INavigationNodeType`, doc: "parts this type adds to the build fingerprint, such as a hash of the models its nodes use")
- Create: `packages/navigation-menus/src/api/features/MenuBuilder/{abstractions.ts,MenuBuilder.ts,feature.ts}`
- Create: `packages/navigation-menus/__tests__/helpers/buildNodeTypes.ts` (controllable test node types: `testLink` resolving from `data.url`/`data.live`/`data.title`; `testList` expanding `data.items` and returning `data.error` as a query error)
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
interface IMenuBuilder { execute(input: MenuBuilderInput): Promise<MenuBuilderOutput>; }   // throws only when a node type throws
```

  Order: collect the nodes that survive the pre-filter (hidden, `excludedFromSync`, unknown type removed with subtree; unknown types get `unknownType`); group them by type; call `resolve` once per type with all its nodes and `expand` once per expanding type, the two calls of all types in parallel (`Promise.all`); `context.settings(nodeId)` returns `forNode(menuResolved, node)`; then assemble the tree with the Global Constraints rules. Title: the node's own trimmed title, else the resolution's title, else `""`. Generated node title from the expansion; their URL through `resolveNodeUrl` with the list node's settings; a generated node whose URL fails is left out and counted in `generatedUrlNotBuilt`. A resolution missing for a node counts as not live.

- [ ] **Step 1: Write the failing test** `menuBuilder.test.ts`, one `it` per rule, using `buildNodeTypes.ts`:
  - a live `testLink` with `/a` and `baseUrl` `https://a.com` → `{ id, type: "testLink", url: "https://a.com/a", path: "/a", generated: false, children: [] }`.
  - hidden node with children → node and children absent.
  - not-live node → absent with its subtree; issue `notLive`.
  - unknown type node → absent with its subtree; issue `unknownType`.
  - `javascript:x` link → absent (no children); issue `urlNotBuilt`; same link with a live child → kept with `url: null, path: null`.
  - group with only a hidden child → group absent; nested group whose only child group becomes empty → both absent.
  - `testList` in `children` placement with 2 items → label node with 2 children ids `<listId>:<key>`, `generated: true`, `openIn` copied; no `urlNotBuilt` on the list node.
  - `testList` `inline` with 2 items between two links → 4 siblings in order, list node itself absent.
  - `testList` item with a bad URL → left out; list node issue `{ code: "generatedUrlNotBuilt", count: 1 }`.
  - `testList` returning `error` `{ code: "fieldRemoved", field: "region" }` → no generated nodes; issue `{ code: "queryInvalid", reason: "fieldRemoved", field: "region" }`.
  - `resolve` called once per type with all that type's nodes (count calls).
  - a node override for `baseUrl`-like test setting changes that node's URL only (cascade wired through `forNode`).
  - `generatedWatchIds` equals the union of the items' watch ids.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/menuBuilder.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `MenuBuilder` and the contract addition; build `api-core`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): menu builder`

---

### Task 4: Fingerprint and task status

**Files:**
- Create: `src/api/features/BuildFingerprint/{abstractions.ts,BuildFingerprint.ts,feature.ts}`
- Create: `src/api/features/BuildTaskStatus/{abstractions.ts,BuildTaskStatus.ts,feature.ts}`
- Create: `__tests__/helpers/fakeBuildTaskStatus.ts`, `__tests__/helpers/NoopTaskService.ts` (copy of `packages/webhooks/__tests__/helpers/NoopTaskService.ts`)
- Modify: `packages/navigation-menus/package.json` (depend on `@webiny/background-tasks` like `packages/webhooks/package.json`)
- Test: `__tests__/build/fingerprint.test.ts`

**Interfaces:**
- Produces:

```ts
export interface FingerprintChange { part: "nodeTypes" | "nodeFields" | "settings" | "contributions"; names: string[]; }
interface IBuildFingerprint {
    compute(menu: NavigationMenu): Promise<NavigationBuildFingerprint>;
    diff(stored: NavigationBuildFingerprint, current: NavigationBuildFingerprint): FingerprintChange[];
}
interface IBuildTaskStatus { isActive(taskId: string): Promise<boolean>; }   // pending or running
```

  `nodeTypes`: per registered type, SHA-256 hex (first 16 chars) of `type` plus its `overridableSettings` and `expands`; `nodeFields`: hash of the node field definitions; `settings`: hash of the registered settings field keys; `contributions`: merged results of `fingerprint(nodes)` of the types used in the menu, called once per type. `diff` names added, removed and changed node types, and names `nodeFields`, `settings` or each changed contribution key. `BuildTaskStatus` uses `GetTaskUseCase`; a not-found task is inactive; statuses pending and running are active.

- [ ] **Step 1: Write the failing test** `fingerprint.test.ts`: the same registrations give equal fingerprints; registering one more node type gives `diff` `[{ part: "nodeTypes", names: ["testExtra"] }]`; a changed contribution value is named; equal fingerprints give `[]`.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/fingerprint.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**; register both features; `yarn > /dev/null 2>&1`, `yarn adio 2>&1 | tail -3`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): build fingerprint and task status`

---

### Task 5: Group trigger

**Files:**
- Create: `src/api/features/TriggerGroupBuild/{abstractions.ts,TriggerGroupBuild.ts,feature.ts}`
- Test: `__tests__/build/triggerGroupBuild.test.ts`

**Interfaces:**
- Consumes: Task 1 repositories, `BuildTaskStatus`, `TaskService` (`webiny/api/tasks` or its source path).
- Produces:

```ts
export interface TriggerGroupBuildInput { groupKeys: string[]; deletedMenuIds?: Record<string, string>; }  // deletedMenuIds only with one group key
interface ITriggerGroupBuild { execute(input: TriggerGroupBuildInput): Promise<Result<void, NavigationMenuPersistenceError>>; }
```

  Internal, no permission check (callers check). Per group key, with `forEachWithConcurrency` (limit 5): write the request with a fresh `requestId` (merge `deletedMenuIds`); read the owner; alive → done; else save owner with a fresh `ownerToken`, `heartbeatAt = now`, empty `buildTaskId`; trigger the task (`__all__` → rebuild-all task, else build task, input `{ groupKey, ownerToken }`); trigger failed → clear the token; else re-read the owner and write `buildTaskId` only when the token is still ours.

- [ ] **Step 1: Write the failing test** (NoopTaskService and fake task status through `useHandler({ register })`): first trigger starts one task with `{ groupKey, ownerToken }` and stores its id; second trigger while the task is active only changes `requestId`; second trigger when the task is inactive starts a new task; owner with `heartbeatAt` 6 minutes old and an active task is taken over; trigger failure leaves no `ownerToken`; `__all__` starts the rebuild-all task; two group keys start two tasks.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/triggerGroupBuild.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): group build trigger`

---

### Task 6: Group build task

**Files:**
- Create: `src/api/features/BuildGroupTask/{types.ts,BuildGroupTask.ts,feature.ts}` (definition + handler, precedent `packages/webhooks/src/api/features/SendWebhookTask/`)
- Create: `src/api/features/ListPublishedMenus/{abstractions.ts,ListPublishedMenusRepository.ts,feature.ts}` (published revisions by menu ids in one call, CMS `GetPublishedEntriesByIds` repository)
- Create: `__tests__/helpers/runBuildTask.ts` (resolves the handler and runs it with a hand-made controller; returns the response)
- Test: `__tests__/build/buildGroupTask.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 3, 4, 5; `MenuSettingsRecordRepository.listByGroup`, `MenuGroupRepository.get`, `GetNavigationSettingsRepository`.
- Produces: task definition `NAVIGATION_MENUS_BUILD_TASK`; `runBuildTask(container, input)` test helper.

  Run, following spec 5.11 "Task" without the sync steps:
  1. Read owner; token not ours → `done` without writing. Write `heartbeatAt`. Remember `requestId`.
  2. Read settings once; list the group's settings records; read published revisions of those menus in one call; read existing builds, sync states and the group record in one call each.
  2a. No group record (the root was deleted): skip building, run step 5 for the `deletedMenuIds` and every build or sync state whose `groupId` is this group, then finish.
  3. Before the group's first build (`everBuilt` false): `MenuBuildRepository.listBySlug(slug)` — a build of another group → set `slugConflict`, write no build, finish. Else clear `slugConflict`.
  4. Per published menu: re-read owner (not ours → stop with `done`); `MenuBuilder` + `BuildFingerprint.compute`; save the build (`slug` from the group record, `language` from the menu); save the sync state with `systemWatchIds` = `generatedWatchIds`; clear its `buildErrors` entry; set `everBuilt`. A thrown builder or a failed write records `buildErrors[menuId] = { message, at }` and continues. Write `heartbeatAt` after each menu. Close to timeout → `continue` with the menus done so far in the input.
  5. Delete builds and sync states of menus in the group that are not published, and of every `deletedMenuIds` entry not yet in `deletionsHandledAt` (then record it there). A build whose `groupId` is another group is left alone.
  6. Re-read the request: `requestId` changed → back to 2. Else clear `ownerToken` and `buildTaskId` (ownership-checked), then re-read the request: changed and owner empty → call `TriggerGroupBuild`.

- [ ] **Step 1: Write the failing test** `buildGroupTask.test.ts`: a published root and a published `de` copy (same group) → two builds with the group slug and their languages, `everBuilt` true; an unpublished draft-only menu → no build; a menu whose node type throws → its previous build stays, `buildErrors[menuId]` set, the other menu builds; a deleted menu id in the request → its build and sync state removed and recorded in `deletionsHandledAt`; another group already has a build with this slug → `slugConflict` true and no build; a wrong `ownerToken` → nothing written; a group whose record is gone (root deleted) → its builds and sync states are deleted and no build is written; a `requestId` changed during the run (change it from a test node type's `resolve`) → the task builds twice; owner cleared at the end.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/buildGroupTask.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): group build task`

---

### Task 7: Menu lifecycle triggers and the slug lock

**Files:**
- Create: `src/api/features/BuildTriggers/{OnMenuPublished.ts,OnMenuUnpublished.ts,OnMenuDeleted.ts,OnGroupSlugChanged.ts,feature.ts}`
- Create: `src/api/features/MenuGroupSlugLock/EverBuiltMenuGroupSlugLock.ts`; Modify: `MenuGroupSlugLock/feature.ts` (register it instead of `UnlockedMenuGroupSlugLock`; delete the unlocked one)
- Test: `__tests__/build/lifecycleTriggers.test.ts`

**Interfaces:**
- Consumes: `TriggerGroupBuild`, `MenuSettingsRecordRepository.get`, `GroupOwnerRepository.get`, the four event handler abstractions.

  Published (only `origin` other than `"system"`) and unpublished: read the menu's settings record for its `groupId`, trigger it. Deleted: trigger `groupId` with `deletedMenuIds: { [menuId]: now }`. Slug changed: trigger `groupId`. The lock reports `owner?.everBuilt === true`.

- [ ] **Step 1: Write the failing test**: publish, unpublish, delete and slug change each start exactly one task for the right group (NoopTaskService records); a `"system"`-origin publish (call the publish use case with that origin if the input allows it, else publish the event directly) starts none; delete records the menu id in the request's `deletedMenuIds`; changing a slug after a build fails with `NavigationMenuSlugLockedError`, before a build it succeeds.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/lifecycleTriggers.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**; run `__tests__/useCases/changeMenuSlug.test.ts` too.
- [ ] **Step 4: Run** both — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): rebuild on menu changes and lock built slugs`

---

### Task 8: Watch trigger for node type events

**Files:**
- Create: `packages/api-core/src/features/navigationMenus/WatchTrigger/{abstractions.ts,types.ts}`; Modify: `packages/api-core/src/features/navigationMenus/index.ts`
- Create: `packages/navigation-menus/src/api/features/WatchTrigger/{NavigationMenuWatchTrigger.ts,feature.ts}`
- Modify: `src/api/features/MenuSettingsRecords/` (add `listByWatchIds(watchIds)`, `editorWatchIds_in`)
- Test: `__tests__/build/watchTrigger.test.ts`

**Interfaces:**
- Produces (api-core, so apps call it without depending on `navigation-menus`):

```ts
export interface INavigationMenuWatchTrigger { execute(watchIds: string[]): Promise<void>; }  // never throws; logs failures
export const NavigationMenuWatchTrigger = createAbstraction<INavigationMenuWatchTrigger>("NavigationMenus/WatchTrigger");
```

  Implementation: empty list → return; `MenuSettingsRecordRepository.listByWatchIds` and `SyncStateRepository.listByWatchIds` in parallel; the sync-state menu ids not already known map to groups through `listByMenuIds` (one call); trigger the distinct group ids. Apps without `navigation-menus` installed resolve no implementation: they must resolve it as optional (document this on the abstraction).

- [ ] **Step 1: Write the failing test**: a menu whose tree watches `testLink:1` (editor watch ids) and another whose sync state holds `testItem:9` → `execute(["testLink:1", "testItem:9"])` triggers both groups once each; `execute(["testLink:10"])` triggers none; `execute([])` makes no storage call (spy on the repository).
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/watchTrigger.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**; build `api-core`.
- [ ] **Step 4: Run** — Expected: PASS. Note in the report whether you could also run it with `yarn test:os` (OpenSearch) and the SQL storage; if not, say so.
- [ ] **Step 5: Commit** — `feat(navigation-menus): rebuild menus that watch changed targets`

---

### Task 9: Rebuild all

**Files:**
- Create: `src/api/features/RebuildAllTask/{types.ts,RebuildAllTask.ts,feature.ts}`
- Create: `src/api/features/BuildTriggers/OnSettingsUpdated.ts` (register in `BuildTriggers/feature.ts`)
- Create: `src/api/features/RebuildAllMenus/{abstractions.ts,RebuildAllMenusUseCase.ts,feature.ts}`
- Modify: `src/api/features/MenuGroups/` (add `listPage(after?: string, limit: number)`)
- Test: `__tests__/build/rebuildAll.test.ts`

**Interfaces:**
- Produces: `RebuildAllMenusUseCase.execute(): Promise<Result<void, NavigationMenuNotAuthorizedError | NavigationMenuPersistenceError>>` (`canEdit("settings")`, triggers `__all__`); task `NAVIGATION_MENUS_REBUILD_ALL_TASK`.

  Settings updated → trigger `__all__`. Task: owner check as Task 6; page through group records (page size 50), `TriggerGroupBuild` with each page's group ids; then page through builds and `deleteMany` those whose `groupId` has no group record (one `listByGroupIds` per page); `continue` with the cursor when close to timeout; finish with the same requestId loop as Task 6 step 6.

- [ ] **Step 1: Write the failing test**: saving settings starts the rebuild-all task; running it with 3 groups triggers 3 group tasks; a build whose group record is gone is deleted and other builds stay; `RebuildAllMenusUseCase` without settings edit permission fails with `NavigationMenuNotAuthorizedError`.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/build/rebuildAll.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): rebuild all menus`

---

### Task 10: Rebuild, stop and build status

**Files:**
- Create: `src/api/features/RebuildMenu/`, `StopMenuBuild/`, `GetMenuBuildStatus/` — each `{abstractions.ts,<Name>UseCase.ts,feature.ts}`
- Modify: `src/api/graphql/NavigationMenuSchema.ts` or a new `src/api/graphql/NavigationBuildSchema.ts` (manage operations below)
- Test: `__tests__/useCases/buildStatus.test.ts`, `__tests__/graphql/build.test.ts`

**Interfaces:**
- Produces:

```ts
RebuildMenuUseCase.execute({ menuId }) // canEdit("menu"); triggers the menu's group
StopMenuBuildUseCase.execute({ menuId }) // canEdit("menu"); clears ownerToken/buildTaskId, then AbortTaskUseCase on the old buildTaskId (abort failure ignored)
GetMenuBuildStatusUseCase.execute({ menuId }) → Result<MenuBuildStatus, ...> // canRead("menu")
export interface MenuBuildLanguageStatus { menuId: string; language?: string; builtAt?: string; error?: NavigationMenuBuildError; }
export interface MenuBuildStatus {
    building: boolean;                    // owner alive
    slugConflict: boolean;
    languages: MenuBuildLanguageStatus[]; // every menu of the group, from settings records + builds + owner.buildErrors
    nodeIssues: NavigationNodeIssues;     // of the requested menu's build ({} when none)
    codeChanges: FingerprintChange[];     // diff(stored fingerprint of the requested menu's build, compute(its published revision)); [] without a build
}
```

  GraphQL (manage, under `NavigationMenusQuery` / `NavigationMenusMutation`, same response conventions): `getMenuBuildStatus(menuId: ID!)`, `rebuildMenu(menuId: ID!)`, `stopMenuBuild(menuId: ID!)`, `rebuildAllMenus`. Types mirror the interfaces; `nodeIssues: JSON!`.

- [ ] **Step 1: Write the failing tests**: status of a never-built menu (`building` false, languages without `builtAt`); after a run of the build task: `builtAt` per language, `nodeIssues` from the build, `codeChanges` `[]`; registering an extra node type afterwards → `codeChanges` names it; an error recorded for the `de` copy shows on that language only; `stopMenuBuild` while building clears the owner and calls abort; `rebuildMenu` triggers the group; each operation through GraphQL once, plus `NAVIGATION_MENU_NOT_AUTHORIZED` without menu read.
- [ ] **Step 2: Run** both files, one at a time — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): rebuild, stop and build status`

---

### Task 11: Website read API

**Files:**
- Create: `src/api/features/GetWebsiteMenu/{abstractions.ts,GetWebsiteMenuUseCase.ts,feature.ts}`
- Create: `src/api/graphql/NavigationWebsiteSchema.ts` (register in `NavigationMenusFeature.ts`)
- Test: `__tests__/graphql/websiteMenu.test.ts`

**Interfaces:**
- Produces:

```ts
export interface GetWebsiteMenuInput { slug: string; language?: string; }
GetWebsiteMenuUseCase.execute(input) → Result<ResolvedNavigationMenu, NavigationMenuNotAuthorizedError | NavigationMenuNotFoundError | NavigationMenuPersistenceError>
```

  Anonymous identity or no `canRead("menu")` → not authorized. One read: `findBySlug(slug, language)`; none → not found (no fallback to the language-less menu). Extensions are mapped onto the current node fields: unknown keys dropped, missing ones `null`.

  GraphQL decision (spec says "e.g."; recursive selections cannot express any depth): the query returns a flat list, and the SDK (Task 12) rebuilds the tree.

```graphql
type NavigationWebsiteNode { id: ID! parentId: ID type: String! title: String! url: String path: String openIn: String generated: Boolean! extensions: NavigationMenuNodeExtensions }
type NavigationWebsiteMenu { slug: String! language: String nodes: [NavigationWebsiteNode!]! }
extend type NavigationMenusQuery { getNavigationMenu(slug: String!, language: String): NavigationWebsiteMenuResponse! }
```

  Nodes are listed depth-first in tree order. `NavigationMenuNodeExtensions` is generated from the registered node fields (text, longText, select, date → `String`; number → `Float`; boolean → `Boolean`), and the `extensions` field is left out of the type when no node fields are registered.

- [ ] **Step 1: Write the failing test** `websiteMenu.test.ts` (build a menu by running the task, then query): returns nodes in depth-first order with `parentId`; `language: "de"` returns the copy; `language: "fr"` without a copy → `NAVIGATION_MENU_NOT_FOUND`; no `language` returns the language-less menu only; a stored extension key for a removed field is dropped and a missing field is `null`; anonymous identity → `NAVIGATION_MENU_NOT_AUTHORIZED`; an identity with only `navigationMenus.menu` read works; with no node fields registered, `extensions` is not in the schema (introspection).
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/graphql/websiteMenu.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): website menu read API`

---

### Task 12: SDK method

**Files:**
- Create: `packages/sdk/src/NavigationMenusSdk.ts`, `packages/sdk/src/methods/navigationMenus/getNavigationMenu.ts`
- Modify: `packages/sdk/src/Webiny.ts`, `packages/sdk/src/index.ts`
- Test: `packages/sdk/__tests__/navigationMenus.test.ts` (fake `fetch`, precedent `packages/sdk/__tests__/websiteBuilder.test.ts`)

**Interfaces:**
- Produces: `sdk.navigationMenus.get({ slug, language? })` → `Result<NavigationMenu, ApiError>` where the SDK's own types mirror spec 5.10 (`NavigationMenu { slug; language?; nodes: NavigationMenuNode[] }`, `NavigationMenuNode` with `children`, `extensions?`). The method sends one query, then nests the flat list by `parentId`. It selects `extensions` only when asked (`includeExtensions?: boolean`, default `false`), because a project without node fields has no such field.

- [ ] **Step 1: Write the failing test**: the fake fetch returns a flat list of 4 nodes (two roots, one child, one grandchild) → result has 2 roots with nested children in order; the sent variables are `{ slug, language }`; an error response → `ApiError` with its code.
- [ ] **Step 2: Run** `yarn test packages/sdk/__tests__/navigationMenus.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**; `yarn build -p @webiny/sdk 2>&1 | tail -5`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(sdk): navigation menus get method`

---

### Task 13: Exports, checks, roadmap

**Files:**
- Modify: `packages/navigation-menus/src/exports/api/navigation-menus.ts`, `__tests__/exports.test.ts`
- Modify: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` (plan 3 status; notes below), `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` (5.10: flat GraphQL list rebuilt by the SDK; 5.11: record ids, `nodeIssues` on the build, `BuildTaskStatus`, sync state holds only `systemWatchIds` until plan 6)

**Interfaces:**
- Produces in the barrel: `NavigationMenuWatchTrigger` and `INavigationMenuWatchTrigger` (from api-core), types `ResolvedNavigationMenu`, `ResolvedNavigationNode`. Nothing else.

- [ ] **Step 1: Extend** `exports.test.ts`, run it with `yarn test:ddb` (FAIL), add the exports (PASS).
- [ ] **Step 2: Run** `yarn adio 2>&1 | tail -5`, `yarn check-ts-configs 2>&1 | tail -5`, builds of `@webiny/api-core`, `@webiny/navigation-menus`, `@webiny/sdk`, and `yarn check:test:types -p navigation-menus --report cli 2>&1 | tail -5` (0 errors).
- [ ] **Step 3: Update the roadmap and the spec.** Notes: plan 4 and 5 node types call `NavigationMenuWatchTrigger` from their own event handlers and implement `fingerprint` where they depend on runtime data (CMS models); plan 6: sync writes publish with `origin: "system"` (no trigger), the build task gains the sync steps of spec 5.11 step 3, the request and owner records gain `syncRequestedAt`, `syncSuggestedAt`, `syncHandledAt`, and Detach / clone / mode switches call `TriggerGroupBuild`; plan 7: build status, `nodeIssues`, `codeChanges` and `slugConflict` drive the admin; OpenSearch and SQL runs of the watch-id queries (if not done in Task 8).
- [ ] **Step 4: Commit** — `feat(navigation-menus): export build API` and `docs: navigation menus plan 3 outcome`
