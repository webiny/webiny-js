# Navigation Menus 6 — Language Copies and Lifecycle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Editors clone a root menu into other languages, copies stay in sync with their root by mode (`manual`, `draft`, `publish`, `publishWhenTranslated`), and menus can be detached, duplicated under a new slug and deleted safely.

**Architecture:** Everything lives in `@webiny/navigation-menus`, plus one fix in the Website Builder bridge's `wbPageList.mapToLanguage`. Requests (clone, mode switch, "Sync now", restore, detach, duplicate) write only request-owned records and call `TriggerGroupBuild`; the build task gains a sync step (new feature `SyncGroupCopies`, called from `BuildGroupTask` before it builds) that creates sync state, adopts, syncs, re-maps and publishes copies through a system write path (`WriteMenuBySystem`, `SystemPublishMenu`) that sets `systemStamp` and never triggers a build. Tree logic (clone, sync, re-map, editor-save merge, diff) is pure domain code with its own tests; node types are reached only through one batched `MenuLanguageMapper` (one `mapToLanguage` call per node type). "Duplicate as new menu" is its own background task.

**Tech Stack:** TypeScript (ESM, `.js` suffixes), `@webiny/feature/api` (Result, DI), CMS repositories and data factories of `@webiny/api-headless-cms` (as the existing navigation menus repositories), `@webiny/api-core` tasks (`TaskService`, `TaskDefinition`), `@webiny/utils` (`forEachWithConcurrency`, `mdbid`), `fast-json-stable-stringify`, `node:crypto`, zod 4, vitest.

**Spec:** `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` sections 5.3 (records, deletes, Detach, Duplicate), 5.5 (`languageAware`, `mapToLanguage`), 5.6 (node sync fields, task-only repairs), 5.9 (clone, sync, modes), 5.11 (step 3, write order, triggers). Roadmap and carried notes: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md`. Designer brief: `docs/.bruno/specs/2026-12-03-navigation-menus-ui-implementation-brief.md` (sections "Copies and sync", 5, 6, 8–10). Template: plan 5 (`2026-12-04-navigation-menus-5-cms-node-types.md`).

## Decisions (accepted by the user, 2026-12-04)

Review 1 (`docs/.bruno/plans/2026-12-04-navigation-menus-6-review-1.md`, C1, I1–I9, M1–M11, plus its scoped check) is applied below.
Review 2 (`docs/.bruno/plans/2026-12-04-navigation-menus-6-review-2.md`, I1–I8, M1–M10) is applied below; it splits old Tasks 10, 14, 18 and 22, so tasks are numbered 1–33.

1. **The server owns the sync fields on editor saves** (`mergeEditorSyncFields`, Task 10). `sourceNodeId`, `sourceTextHash` and `excludedFromSync` always come from the previous latest tree. The client can only clear `needsTranslation`, `changedBySync` and `movedBySync` ("Mark as translated", "Mark as reviewed", dismiss), never set them. An edit of title, translatable fields or overrides clears `needsTranslation`; an edit of type or data clears `missingTranslation`; any edit or move clears `changedBySync` / `movedBySync`. A source-linked node the editor removes becomes a tombstone on the server; only the `restoreMenuNodes` mutation (Task 21) removes a tombstone, and it requests a forced sync. Roots and detached menus lose every sync field and every tombstone on their next save. (Tasks 10, 12, 21)
2. **Permissions of copy actions.** Clone `canCreate`; mode switch, "Sync now", restore, detach `canEdit`; clone into or switch to `publish` / `publishWhenTranslated` also `canPublish`; duplicate and retry `canCreate`; the new queries `canRead`. Sync writes are system writes without any check. (Tasks 8, 9, 20, 21, 23–25, 29)
3. **The "was …" title** (`sourceTitleBefore`) comes from the source revision whose `menuTreeHash` equals the copy's `lastSyncedSourceHash`, read once per pass when a sync runs; no such revision (deleted) → no "was" text. (Tasks 14, 18)
4. **Page lists copied into the pages' default language** (roadmap plan 4 note): when the target language is the default language of `ListLanguages` (`isDefault`), a leading supported code is removed instead of set (`/de/blog/` → `/blog/`, `/de` → `/`); other languages unchanged. Root pages carry no prefix (`TranslatePageUseCase.ts:61-65`). Limitation recorded: a project whose original pages are not in the default language still needs a manual edit. (Task 31)
5. **"Duplicating…" groups**: the server blocks only the slug change of a duplicating group (the duplicate task clears `duplicating` on the group record, so a parallel slug write could be lost); everything else is read-only in the admin (plan 7). (Tasks 28, 29, 30)

## Global Constraints

- Plan 1–5 conventions apply: one abstraction / implementation / feature per file (`features/<Feature>/{abstractions.ts,<Name>UseCase.ts|<Name>Repository.ts,feature.ts}`), registered from `NavigationMenusFeature`; named interfaces and types only (no inline object types, casts and tests included); no `Impl` / `Abstraction` suffix on exports, files or test classes; `Result` inline, no helper functions or private methods wrapping a use case or repository call; minimal barrels; `Object.hasOwn` for user keys (node ids, menu ids in maps, extension keys). Types that flow into `Record<string, unknown>` (node `data`, mapped data) are `type` aliases.
- No storage calls in loops. Every pass reads with one batched call per record kind (`getMany`, `listByGroup`, `ListLatestMenusRepository`, `ListPublishedMenusRepository`, `MenuRevisionTrees.findByTreeHashes`). `MenuLanguageMapper` makes one `mapToLanguage` call per node type, with `forEachWithConcurrency` (limit 5) from `@webiny/utils`. Per-copy writes in the task are the spec's write order (5.9) and run one copy after another with the owner re-read, like the existing per-menu build loop (`BuildGroupTask.ts:440-512`); per copy at most one `MenuLanguageMapper` call per pass (spec 5.5: one call per node type per menu), and one settings-record get right before a system publish (Task 17).
- Settings records that drive a decision are read by id, never taken from a list: `GroupMembers` (Task 7) takes ids from `listByGroup` ∪ the group request's touched ids, then one `getMany(ids)` filtered by `groupId` (OpenSearch list results can be stale).
- Source trees: every tree used as a sync source (clone, preflight, sync, re-map, diff, and every `menuTreeHash` of a source) first goes through `toSourceTree` (Task 4): `excludedFromSync` nodes are dropped with their subtree and sync fields are stripped, so a detached menu's tombstones never come back in its new copies.
- Tombstones (`excludedFromSync`) always live at the end of the root level, without children; their position carries nothing (matched by `sourceNodeId`).
- Trigger failures: once a request's own records are written, a `TriggerGroupBuild` failure is logged, as in `BuildTriggers/OnMenuPublished.ts:39-44`, and the operation succeeds; `syncMenuCopy` and `retryMenuGroupDuplicate`, whose whole effect is the trigger, return it. The duplicate request's own task trigger keeps its rule (Task 29).
- `navigation-menus` never references a bridge; bridges self-register; `@webiny/api-headless-cms` and `@webiny/api-website-builder` get no change. Check: `grep -rn "navigation-menus-wb\|navigation-menus-cms" packages/navigation-menus/src` is empty; `git diff --stat 6002cbcffd -- packages/api-headless-cms packages/api-website-builder packages/navigation-menus-cms` is empty.
- Menus are not per-user: no editor access checks on node content (node `validate` stays structural and runs only on editor saves). Sync, re-map, adopt and system publish are system writes: no permission check, validator mode `"system"`, `origin: "system"` on publish, no build trigger, no `validate` calls.
- Storage: only new fields on the private models `navMenuSyncState`, `navMenuGroupRequest`, `navMenuGroupOwner`, `navMenuGroup` and new entries with derived ids. No CMS storage key or format changes (DDB / DDB-ES formats are frozen; none is touched). Storage-form data never leaves a repository; transformers map new fields both ways.
- Sync modes: `manual`, `draft`, `publish`, `publishWhenTranslated` (default for new copies). Publishing modes are `publish` and `publishWhenTranslated` (`isPublishingMode`, Task 4).
- Copies: a copy is a menu whose settings record has `source` (the root's menu id). A copy has a non-empty `language` that differs from every other menu of its group, the root included. Clone of a copy clones its root. Copy title on clone = the root's title.
- Node ids in copies: clone keeps the source node ids (`sourceNodeId === id`); a node a sync adds takes the source id when no copy node (tombstones included) uses it, else `generateNodeId()` (Task 4).
- Pending publish (spec 5.3): the latest revision's `systemStamp` is set and equals `pendingStamp` or `nextStamp`, and the published revision's `systemStamp` does not (or nothing is published). Flags that block `publishWhenTranslated`: `needsTranslation` or `missingTranslation` on any node that is not a tombstone.
- `syncHandledAt[copy]` stores the `syncRequestedAt[copy]` value the task handled (not the handling time), so a request that arrives during a sync stays pending. A forced sync is pending while `syncRequestedAt[copy] > (syncHandledAt[copy] ?? "")`; "sync recommended" while `syncSuggestedAt[copy] > (syncHandledAt[copy] ?? "")`. `adoptHandledAt` likewise stores the handled `adoptRequestedAt`.
- `systemWatchIds`: the build keeps writing the published tree's and the generated nodes' ids (`BuildGroupTask.ts:471-478`, unchanged); the sync step adds the ids of a tree it wrote, so a system-written draft's ids last until that menu's next build. The spec text is updated to this in Task 33.
- New GraphQL types are marked "new" in their task with their fields; responses follow the existing `{ data, error: NavigationMenuError }` shape. Every new operation is called through GraphQL in `packages/navigation-menus/__tests__/graphql/copies.test.ts` (new; style of `__tests__/graphql/menus.test.ts:127-447`): one happy-path call per operation and at least one error shape per task, added by the task that adds the operation.
- Tests: one file at a time, by path (`yarn test:ddb <path>`; `yarn test:os <path>` once where a task says so, OpenSearch runs locally; record the outcome). Type gate: `yarn check:test:types -p <package> --report cli` (0 errors), then `yarn build -p <package>`; build a changed dependency before the type gate of its importer. After `package.json` changes: `yarn > /dev/null 2>&1`, `node scripts/generateTsConfigsInPackages.js`, `yarn adio 2>&1 | tail -5`, `yarn webiny sync-dependencies 2>&1 | tail -5` (on stale workspace links: `yarn link-workspaces`, then repeat). Before each commit: `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5`; files under `__tests__/build/` are not formatted by `format:fix` (`.oxfmtrc.json` ignores `**/build/`): run `yarn oxfmt <file>` on them. Conventional Commits.
- Test node types: Task 5 adds `testPage` (`languageAware = true`, `mapToLanguage` from a mutable table `testPageTranslations`, data `{ pageId }`, watch id `testPage:<pageId>`) to `packages/navigation-menus/__tests__/helpers/buildNodeTypes.ts`; `testLink` stays non-language-aware. Permission cases of Decision 2 go to `packages/navigation-menus/__tests__/useCases/permissions.test.ts`, one "not authorized" case per operation, in the task that adds the operation.

## Review Focus

1. **A copy editor's save after a sync wrote the copy** is rejected with `NAVIGATION_MENU_STALE` cause `sync`; a client that sends `sourceNodeId`, `excludedFromSync: false` or `needsTranslation: true` cannot change them (Tasks 10, 12, 18).
2. **Interrupted write order heals**: after step 1 only (`nextStamp` written) the next pass syncs again and the earlier pending publish survives; after step 2 (revision written) the next pass publishes; after step 3 the forced sync runs again and writes no revision (Task 19).
3. **Copy-only nodes are never dropped**: their source-linked parent disappears or becomes a list node → they move up with `movedBySync`, in order (Tasks 14, 32).
4. **Tombstones hold**: a source child added under a tombstoned node is not added; a tombstone removed by an editor save comes back; restore brings the node back on the next build; a tombstone never blocks a save or a sync (Tasks 10, 11, 14, 21).
5. **Mode switches stop automatic publishing**: an editor unpublish or rollback of a `publish` copy switches it to `draft` before the publish state changes, and the next build — or a pass already running — does not publish the latest revision (Tasks 17, 20, 32).
6. **`publishWhenTranslated` never publishes with flags** and publishes once an editor save clears the last flag (Tasks 17, 32).
7. **OpenSearch lag right after clone or detach**: a root delete right after a clone is still blocked; a clone right after another clone of the same language is rejected (Tasks 7, 8; `yarn test:os`).
8. **Permission matrix of Decision 2**: every new operation refuses a caller without its permission; system writes are never stopped (Tasks 8, 9, 13, 20, 21, 23–25, 29).
9. **An editor save made after the step read the copy is not overwritten**: the system write of that copy fails as changed, the editor's tree survives, the next iteration syncs on top. Compare and write are two storage calls (CMS updates are unconditional), so a save landing between them can still be lost, as with two editors saving at once (Tasks 13, 18).
10. **A publish-only system change** gives the stale cause `publish`, without naming an editor (Tasks 1, 17).
11. **OpenSearch: mode switch, unpublish and detach right before a build** use directly read records (Tasks 7, 16, 17, 20, 25).
12. **A failed duplicate is visible once the root is written, and retryable**: the new root exists before the task starts; a trigger failure leaves it with Retry (Tasks 29, 30).

---

### Task 1: Stale error says who saved and when (plan 1 follow-up)

**Files:**
- Modify: `packages/navigation-menus/src/api/domain/errors.ts:92-105` (`NavigationMenuStaleError`), `features/StaleMenuGuard/{abstractions.ts,StaleMenuGuard.ts}`, `domain/MenuEditToken.ts` (`MenuLastSave`), `features/GetMenu/abstractions.ts` + `GetMenuRepository.ts` (output gains `latestSavedBy`), callers `UpdateMenuUseCase`, `PublishMenuUseCase`, `UnpublishMenuUseCase`
- Test: `packages/navigation-menus/__tests__/useCases/updateMenu.test.ts`, `__tests__/graphql/menus.test.ts`

**Interfaces:**
- Produces:

```ts
export type NavigationMenuStaleCause = "sync" | "editor" | "publish";
export interface NavigationMenuStaleErrorData { cause: NavigationMenuStaleCause; savedBy?: string | null; savedOn?: string; }
export interface MenuLastSave { savedBy: string | null; savedOn: string; }   // domain/MenuEditToken.ts
StaleMenuGuard.check(current: MenuEditToken, token: MenuEditToken, lastSave: MenuLastSave): Result<void, NavigationMenuStaleError>
GetMenuRepositoryOutput.latestSavedBy: NavigationMenuIdentity   // of the latest revision, whichever revision was requested
```

  Causes: `systemStamp` differs → `sync`; `savedOn` or `latestRevisionId` differs → `editor` with `savedBy` (display name) and `savedOn`; only `publishedRevisionId` differs → `publish`, no who / when (a publish keeps `savedOn` / `savedBy`, `CreatePublishEntryDataFactory.ts:60,65`).

- [ ] **Step 1: Write the failing test:** editor B saves after editor A loaded → A's save fails with `data: { cause: "editor", savedBy: "<B's display name>", savedOn: <B's savedOn> }`; a stale publish and unpublish carry the same; cause `sync` has neither field; a publish of the latest revision after A loaded → cause `publish` without `savedBy`; GraphQL returns the data. Run `yarn test:ddb packages/navigation-menus/__tests__/useCases/updateMenu.test.ts` — FAIL.
- [ ] **Step 2: Implement** (`new NavigationMenuStaleError(cause, lastSave?)`); run both files, `domain/errors.test.ts` and `useCases/publishMenu.test.ts` — PASS (`updateMenu.test.ts:147` expects `editor` after a publish and becomes `publish`); type gate `navigation-menus`.
- [ ] **Step 3: Commit** — `feat(navigation-menus): stale menu error names who saved and when`

---

### Task 2: Sync state fields and patch `update`

**Files:**
- Modify: `domain/NavigationMenuSyncState.ts`, `models/NavigationMenuSyncStateModel.ts` (text fields `lastSyncedSourceHash`, `pendingStamp`, `nextStamp`; datetime `adoptHandledAt`), `features/Transformers/NavigationMenuSyncStateTransformer/*` (cleared or missing values come back as `undefined`), `features/SyncStates/{abstractions.ts,SyncStateRepository.ts}` (replace `save` with `update`), every `save` caller (`BuildGroupTask.ts:471-481,555`; test callers `__tests__/build/rebuildAll.test.ts:200,225`, `__tests__/records/buildRecords.test.ts:219-222`, `__tests__/build/watchTrigger.test.ts:51-53,64-66` → `update(menuId, { systemWatchIds })`)
- Test: `packages/navigation-menus/__tests__/records/syncStates.test.ts` (new), `__tests__/models/transformers.test.ts`

**Interfaces:**
- Produces:

```ts
export interface NavigationMenuSyncState {
    menuId: string; systemWatchIds: string[];
    lastSyncedSourceHash?: string; pendingStamp?: string; nextStamp?: string; adoptHandledAt?: string;
}
/** undefined = not updated, null = clear. */
export interface NavigationMenuSyncStatePatch {
    systemWatchIds?: string[]; lastSyncedSourceHash?: string | null; pendingStamp?: string | null;
    nextStamp?: string | null; adoptHandledAt?: string | null;
}
SyncStateRepository.update(menuId: string, patch: NavigationMenuSyncStatePatch): Promise<Result<NavigationMenuSyncState, NavigationMenuPersistenceError>>
```

  `update` re-reads the stored record, applies the patch and writes it (creates it when missing); same contract as `GroupOwnerRepository.update` without the token.

- [ ] **Step 1: Write the failing test:** `update` creates a missing state; a patch with only `pendingStamp` keeps `systemWatchIds` and `lastSyncedSourceHash`; `null` clears and reads back `undefined`; transformers round-trip every field. Run — FAIL.
- [ ] **Step 2: Implement**; switch every caller to `update(menuId, { systemWatchIds })`; run the new file, `transformers.test.ts`, `build/buildGroupTask.test.ts`, `build/watchTrigger.test.ts`, `build/rebuildAll.test.ts`, `records/buildRecords.test.ts` — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): sync state fields with patch updates`

---

### Task 3: Request and owner sync fields; trigger input

**Files:**
- Modify: `domain/NavigationMenuGroupRequest.ts` (`syncRequestedAt`, `syncSuggestedAt`: maps menu id → ISO time, merged by patches), `domain/NavigationMenuGroupOwner.ts` (`syncHandledAt` merged; `syncErrors: Record<string, NavigationMenuBuildError>` merged, `null` removes), both models (text JSON fields), both transformers, `features/GroupRequests/GroupRequestRepository.ts`, `features/GroupOwners/GroupOwnerRepository.ts`, `features/TriggerGroupBuild/{abstractions.ts,TriggerGroupBuild.ts}` (`namesMenus`, line 68, and `holdsPatch`, `TriggerGroupBuild.ts:32-42`, also check the new maps; for them the stored value must be ≥ the patch value, not just present)
- Test: `__tests__/build/triggerGroupBuild.test.ts`, `__tests__/models/transformers.test.ts`

**Interfaces:**
- Produces: `TriggerGroupBuild.Input` gains `syncRequestedMenuIds?: string[]` and `syncSuggestedMenuIds?: string[]` (only with one group key; stored as `{ [id]: now }`); owner patch gains `syncHandledAt?: Record<string, string>` and `syncErrors?: Record<string, NavigationMenuBuildError | null>`.

- [ ] **Step 1: Write the failing test:** a trigger with `syncRequestedMenuIds: ["c1"]` stores `syncRequestedAt.c1`, keeps an earlier `syncRequestedAt.c2`; the racing-writes retry re-applies a dropped `syncRequestedAt` and one a racer put back with an earlier time under the same id; owner `update` merges `syncHandledAt` and removes a `syncErrors` entry on `null`. Run `yarn test:ddb packages/navigation-menus/__tests__/build/triggerGroupBuild.test.ts` — FAIL.
- [ ] **Step 2: Implement**; run both files — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): sync request fields on group request and owner records`

---

### Task 4: Tree hashes, flags, stamps and source trees (pure)

**Files:**
- Create: `domain/menuTreeHash.ts`, `domain/nodeTextHash.ts`, `domain/translationFlags.ts`, `domain/isPublishPending.ts`, `domain/isPublishingMode.ts`, `domain/generateNodeId.ts`, `domain/sourceTree.ts`, `domain/MappedNodeData.ts`
- Test: `packages/navigation-menus/__tests__/domain/copyDomain.test.ts`

**Interfaces:**
- Produces:

```ts
menuTreeHash(tree: NavigationMenuNode[]): string        // first 32 hex of SHA-256 of fast-json-stable-stringify(tree)
nodeTextHash(node: NavigationMenuNode, translatableFieldIds: string[]): string  // over { title: node.title ?? "", fields: own translatable extension values }
export interface TranslationFlagCounts { nodes: number; needsTranslation: number; missingTranslation: number; }
countTranslationFlags(tree: NavigationMenuNode[]): TranslationFlagCounts   // tombstones and their subtrees not counted
isPublishPending(latest: NavigationMenu, published: NavigationMenu | null, state: NavigationMenuSyncState | null): boolean
isPublishingMode(mode: NavigationMenuSyncMode | undefined): boolean
generateNodeId(): string                                 // 32 hex characters, matches NODE_ID_PATTERN
toSourceTree(tree: NavigationMenuNode[]): NavigationMenuNode[]   // drops excludedFromSync nodes with their subtree, strips sync fields
// sync fields = sourceNodeId, sourceTextHash, sourceTitleBefore, excludedFromSync, needsTranslation, missingTranslation, changedBySync, movedBySync (api-core NodeType/types.ts:18-25)
/** Node id → data in the language; null = no equivalent. */
export type MappedNodeData = Map<string, Record<string, unknown> | null>;
```

- [ ] **Step 1: Write the failing test:** equal trees with different key order hash equal; a title change changes `nodeTextHash`, a non-translatable field change does not; counts skip a tombstone; `isPublishPending` for: stamp = `pendingStamp` and nothing published → true; = `nextStamp` → true; published revision has the same stamp → false; no state → false; a latest revision without a stamp (`null`) and a state without stamps → false; `generateNodeId()` matches `NODE_ID_PATTERN`; `toSourceTree` drops a tombstone with its subtree and strips `sourceNodeId` and flags. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): tree hashes and translation flags for language copies`

---

### Task 5: Language mapper

**Files:**
- Create: `features/MenuLanguageMapper/{abstractions.ts,MenuLanguageMapper.ts,feature.ts}`; register
- Modify: `__tests__/helpers/buildNodeTypes.ts` (add `testPage`, `testPageTranslations` (page id → language → page id), a `mapToLanguage` recorder in `buildNodeTypeCalls`, all reset in `resetBuildNodeTypeCalls`; register `testPage` in the tests that use it)
- Test: `packages/navigation-menus/__tests__/copies/languageMapper.test.ts`

**Interfaces:**
- Consumes: Task 4 `MappedNodeData`.
- Produces: `MenuLanguageMapper.execute(nodes: NavigationMenuNode[], language: string): Promise<Result<MappedNodeData, NavigationMenuPersistenceError>>`.

  `nodes` is a flat list; callers pass `flattenNodes(tree)` (`domain/tree.ts:23`), children are not walked. Groups `nodes` by type; one `mapToLanguage` call per registered type that has it (`forEachWithConcurrency`, limit 5; each per-type task catches its own error, `forEachWithConcurrency` tasks must not throw, `packages/utils/src/forEachWithConcurrency.ts:1`); types without it and unknown types map to their data unchanged; a node a type does not return maps to `null`; a throwing type → `NavigationMenuPersistenceError.from(error)`.

- [ ] **Step 1: Write the failing test:** three `testPage` nodes → one `mapToLanguage` call, a missing translation → `null`; `group`, `testLink` and an unknown type → data unchanged, no call; `[]` → no call; a throwing type → a failed result. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): batched language mapping of menu nodes`

---

### Task 6: Clone tree (pure)

**Files:**
- Create: `domain/cloneMenuTree.ts`, `domain/NodeTypeLookup.ts` (`export type NodeTypeLookup = (type: string) => INavigationNodeType | undefined;`)
- Test: `packages/navigation-menus/__tests__/copies/cloneMenuTree.test.ts`

**Interfaces:**
- Consumes: Task 4.
- Produces:

```ts
export interface CloneMenuTreeInput { sourceTree: NavigationMenuNode[]; mapped: MappedNodeData; getType: NodeTypeLookup; translatableFieldIds: string[]; }
cloneMenuTree(input: CloneMenuTreeInput): NavigationMenuNode[]
cloneMenuNode(node: NavigationMenuNode, input: CloneMenuTreeInput): NavigationMenuNode   // one node, no children; used by Task 14
```

  `sourceTree` goes through `toSourceTree` first. Clone rule (spec 5.9): every node keeps its id, gets `sourceNodeId = id` and `sourceTextHash`, and no other sync field; `data` = mapped data, or the source data with `missingTranslation: true` when the mapping is `null`; `needsTranslation: true` when the node has a non-empty title, a non-empty translatable field, a non-empty `overrides`, or no title and a known type that is not `languageAware` (not for `expandPlacement: "inline"`). Hidden nodes are copied as they are.

- [ ] **Step 1: Write the failing test:** a titled `group` → `needsTranslation`; a titleless `testPage` with a mapping → mapped data, no flag; a titleless `testPage` without one → source data, `missingTranslation`; a titleless `testLink` (not language-aware) → `needsTranslation`; the same as an inline list node → no flag; a node with `overrides` → flagged; every node has `sourceNodeId === id`; a tombstone in the source (a detached menu's) is not cloned. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): clone a menu tree into a language`

---

### Task 7: Group members, read by id; root delete

**Files:**
- Create: `features/GroupMembers/{abstractions.ts,GroupMembersRepository.ts,feature.ts}`; register
- Modify: `features/DeleteMenu/DeleteMenuUseCase.ts` (the copies check uses `GroupMembers`)
- Test: `packages/navigation-menus/__tests__/useCases/deleteMenu.test.ts`

**Interfaces:**
- Produces: `GroupMembersRepository.execute(groupId: string): Promise<Result<NavigationMenuSettingsRecord[], NavigationMenuPersistenceError>>` — ids from `listByGroup(groupId)` ∪ `Object.keys(request.touchedMenuIds)` of the group request, then one `getMany(ids)` (direct gets are consistent on OpenSearch, roadmap plan 1 note) filtered by `groupId === groupId`.

- [ ] **Step 1: Write the failing test:** a decorator on `MenuSettingsRecordRepository.listByGroup` that hides a copy created through `createCopy` plus a trigger naming it (simulated index lag) → deleting the root still fails with `NAVIGATION_MENU_HAS_COPIES`; a decorator that lists a detached copy with its old `groupId` → not counted (the direct read has the new one). Run — FAIL.
- [ ] **Step 2: Implement**; run — PASS; then once `yarn test:os packages/navigation-menus/__tests__/useCases/deleteMenu.test.ts` (record the outcome); type gate.
- [ ] **Step 3: Commit** — `fix(navigation-menus): root delete sees copies the list index has not caught up with`

---

### Task 8: Clone use case

**Files:**
- Create: `features/CreateMenuCopy/{abstractions.ts,CreateMenuCopyUseCase.ts,schema.ts,feature.ts}`; register
- Modify: `domain/errors.ts` (`NavigationMenuLanguageTakenError`, code `NAVIGATION_MENU_LANGUAGE_TAKEN`, data `{ language, menuId }`; `NavigationMenuNotACopyError`, code `NAVIGATION_MENU_NOT_A_COPY`), `graphql/NavigationMenuSchema.ts` (`createMenuCopy(input: NavigationMenuCopyInput!): NavigationMenuWriteResultResponse!`; new input `NavigationMenuCopyInput { menuId: ID!, language: String!, syncMode: String }`), `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/copies/createMenuCopy.test.ts`, `__tests__/useCases/permissions.test.ts`, `__tests__/graphql/copies.test.ts` (new)

**Interfaces:**
- Consumes: Tasks 4–7; `NodeFieldRegistry.list()` (translatable ids), `CreateMenuRepository`, `MenuSettingsRecordRepository.create`, `TriggerGroupBuild`, `NavigationMenuAfterCreateEvent`.
- Produces:

```ts
export interface CreateMenuCopyInput { menuId: string; language: string; syncMode?: NavigationMenuSyncMode; }
CreateMenuCopyUseCase.execute(input): Promise<Result<NavigationMenuWriteResult, CreateMenuCopyUseCase.Error>>
```

  Steps: `canCreate` (+ `canPublish` for a publishing mode); schema (`language` trimmed 1–35, `syncMode` enum, default `publishWhenTranslated`); the menu's record → its group → the root (`group.rootMenuId`); the root's published revision, else its latest, through `toSourceTree`; `GroupMembers` + `ListLatestMenusRepository` → a language already used in the group, the root's included → `NavigationMenuLanguageTakenError`; `MenuLanguageMapper` (a failure is returned, nothing written) + `cloneMenuTree`; create the menu (title of the root, `language`, cloned tree); create the record `{ menuId, groupId, source: rootMenuId, syncMode, editorWatchIds, clonedSourceHash: menuTreeHash(<source tree>), adoptRequestedAt: now for a publishing mode }`; publish `NavigationMenuAfterCreateEvent`; `TriggerGroupBuild({ groupKeys: [groupId], touchedMenuIds: [menuId] })` (a failure is logged). No sync state write (spec 5.9).

- [ ] **Step 1: Write the failing test:** cloning the root into `de` creates a copy in the root's group with mapped `testPage` data, `sourceNodeId` on every node, the record fields above and a triggered group; cloning a copy clones its root (`source` = root id); `de` again → `NAVIGATION_MENU_LANGUAGE_TAKEN` (also when the first `de` copy is hidden from `listByGroup`); the root's own language → taken; empty language → validation error; an unpublished root clones its latest revision; menu settings of the root are not copied; with `NoopTaskService.nextFailure` set the clone still succeeds. `permissions.test.ts`: without create → not authorized; `publish` mode without publish → not authorized. `copies.test.ts`: `createMenuCopy` happy path and the language-taken error. Run — FAIL.
- [ ] **Step 2: Implement**; run all three — PASS; `createMenuCopy.test.ts` once with `yarn test:os` (record); type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): clone a menu into another language`

---

### Task 9: Clone preflight

**Files:**
- Create: `features/PreviewMenuCopy/{abstractions.ts,PreviewMenuCopyUseCase.ts,feature.ts}`; register
- Modify: `graphql/NavigationMenuSchema.ts` (`previewMenuCopy(menuId: ID!, language: String!): NavigationMenuCopyPreviewResponse!`; new type `NavigationMenuCopyPreview { nodes: Int!, mapped: Int!, missingTranslation: Int!, needsTranslation: Int!, languageTaken: Boolean! }` and its response), `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/copies/previewMenuCopy.test.ts`, `__tests__/useCases/permissions.test.ts`, `__tests__/graphql/copies.test.ts`

**Interfaces:**
- Produces: `PreviewMenuCopyUseCase.execute({ menuId, language }) → Result<MenuCopyPreview, …>` with `MenuCopyPreview { nodes: number; mapped: number; missingTranslation: number; needsTranslation: number; languageTaken: boolean }`: a dry run of Task 8's read, map and clone steps (`mapped` = nodes of `languageAware` types with an equivalent); `canRead`; writes nothing.

- [ ] **Step 1: Write the failing test:** counts for a tree with two mappable `testPage` nodes (one without translation), a group and a `testLink`; `languageTaken` for an existing language; no record or menu is created; `permissions.test.ts`: without read → not authorized; `copies.test.ts`: `previewMenuCopy` happy path and a not-found menu. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): clone preflight for a language`

---

### Task 10: Editor-save sync-field merge (pure, Decision 1)

**Files:**
- Create: `domain/mergeEditorSyncFields.ts`
- Test: `packages/navigation-menus/__tests__/copies/mergeEditorSyncFields.test.ts`

**Interfaces:**
- Consumes: Task 4.
- Produces:

```ts
export interface MergeEditorSyncFieldsInput { tree: NavigationMenuNode[]; previousTree: NavigationMenuNode[]; isCopy: boolean; translatableFieldIds: string[]; }
mergeEditorSyncFields(input: MergeEditorSyncFieldsInput): NavigationMenuNode[]
```

  Rules of Decision 1, plus: `sourceTitleBefore` is kept only while the saved node keeps `needsTranslation`. A node whose previous version is a tombstone is taken whole from the previous tree (content, no children), whatever the client sent. A removed source-linked node becomes `{ ...previousNode, excludedFromSync: true, children: [] }` without flags; only the topmost removed source-linked node of a removed subtree gets one. Tombstones go to the end of the root level (Global Constraints). A node counts as moved when its parent id changed, or when it is outside the longest common subsequence of the ids present under that parent in both trees (new nodes and tombstones ignored). `isCopy: false` → every sync field and every tombstone (with its subtree) is removed.

- [ ] **Step 1: Write the failing test:** client `sourceNodeId` / `sourceTextHash` ignored; `needsTranslation: true` on a node that had none ignored, `false` clears; a title edit clears `needsTranslation` and `sourceTitleBefore`, a data edit clears `missingTranslation`; a move to another parent clears `movedBySync` and `changedBySync`; inserting a node above a flagged sibling and deleting another sibling keep the flags; a client edit of a tombstone is ignored; removing a linked node with a linked and a copy-only child gives one tombstone without children at the end of the root level; a removed tombstone comes back; a new node loses sync fields; `isCopy: false` strips fields and drops tombstones. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): server-owned sync fields of editor saves`

---

### Task 11: Validator limits and tombstones

**Files:**
- Modify: `features/MenuTreeValidator/MenuTreeValidator.ts:115-124,136-153,228-235`
- Test: `packages/navigation-menus/__tests__/tree/validator.test.ts`

**Interfaces:**
- Produces: editor mode — `maxDepth` and `maxListNodes` are reported only when the saved tree is worse than `previousTree` (deeper, or more list nodes); tombstones are not counted (sync may push a copy over the limits, spec 5.5; brief: never block saving); when the depth issue is not reported the walk still descends. Every mode — an `excludedFromSync` node is checked only for shape and a unique id (no data, title, children, placement or field checks).

- [ ] **Step 1: Write the failing test:** a copy at 23 list nodes saves a title change; adding a 24th fails; a tombstone with invalid data and a title over 200 characters passes in editor and system mode; a duplicate id on a tombstone fails. Run `yarn test:ddb packages/navigation-menus/__tests__/tree/validator.test.ts` — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): copies saved over editor limits; tombstones checked for shape only`

---

### Task 12: Editor saves of copies

**Files:**
- Modify: `features/UpdateMenu/UpdateMenuUseCase.ts` (read the record once; merge before validation; trigger for `publishWhenTranslated`), `features/CreateMenu/CreateMenuUseCase.ts` (strip: a new root has no sync fields)
- Test: `packages/navigation-menus/__tests__/useCases/updateMenu.test.ts`

**Interfaces:**
- Consumes: Tasks 10, 11.
- Produces: `UpdateMenuUseCase`: `isCopy = !!record.source`; `mergeEditorSyncFields` before validation; when the record's mode is `publishWhenTranslated`, `countTranslationFlags` of the previous latest tree was > 0 and of the saved tree is 0 → `TriggerGroupBuild({ groupKeys: [record.groupId], touchedMenuIds: [menuId] })` after the write (a failure is logged; a build that finds nothing pending is harmless).

- [ ] **Step 1: Write the failing test:** saving a `publishWhenTranslated` copy that clears its last flag triggers its group; a save that leaves a flag does not; a copy editor changing a node with a source-linked child into `testList` after deleting the child saves (the tombstone sits at the root level); a client-sent `sourceNodeId` on a root save is stripped. Run — FAIL.
- [ ] **Step 2: Implement**; run it and `useCases/createMenu.test.ts` — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): editor saves of language copies keep server-owned sync fields`

---

### Task 13: System write path

**Files:**
- Create: `features/WriteMenuBySystem/{abstractions.ts,WriteMenuBySystemUseCase.ts,WriteMenuBySystemRepository.ts,feature.ts}`, `features/SystemPublishMenu/{abstractions.ts,SystemPublishMenuUseCase.ts,feature.ts}`; register
- Modify: `domain/errors.ts` (`NavigationMenuChangedError`, code `NAVIGATION_MENU_CHANGED`, data `{ menuId }`; internal)
- Test: `packages/navigation-menus/__tests__/copies/systemWrites.test.ts`

**Interfaces:**
- Produces:

```ts
/** The latest revision the tree was computed from. */
export interface MenuWriteBase { revisionId: string; savedOn: string; }
export interface SystemMenuWriteContent { tree: NavigationMenuNode[]; base: MenuWriteBase; }
export interface WriteMenuBySystemInput { menuId: string; systemStamp: string; content?: SystemMenuWriteContent; }
WriteMenuBySystemUseCase.execute(input): Promise<Result<NavigationMenu, NavigationMenuValidationError | NavigationMenuChangedError | NavigationMenuNotFoundError | NavigationMenuPersistenceError>>
SystemPublishMenuUseCase.execute(revisionId: string): Promise<Result<NavigationMenu, NavigationMenuNotFoundError | NavigationMenuPersistenceError>>
```

  Internal, no permission check. `WriteMenuBySystem`: `content.tree` is checked by `MenuTreeValidator` mode `"system"` (issues → validation error, nothing written); the repository reads the latest revision, and with `content` returns `NavigationMenuChangedError` without writing when the latest's id or `savedOn` differs from `content.base` (read, then write; CMS has no conditional update, so this narrows the window to one read and one write); otherwise `UpdateMenuRepository`'s write rule (latest unlocked draft in place, else a new revision from the latest), also writing `systemStamp`. Without `content` (adopt) only the stamp is written over the latest. Returns the written revision. No event, no settings-record write (`editorWatchIds` are editor-owned). `SystemPublishMenu`: `PublishMenuRepository` then `NavigationMenuAfterPublishEvent({ menu, origin: "system", isRollback: false })`, which `OnMenuPublished` ignores.

- [ ] **Step 1: Write the failing test:** writing into an unlocked draft keeps the version and sets the stamp; into a published latest creates version 2 with tree and stamp; a base whose `savedOn` is older than the latest → `NAVIGATION_MENU_CHANGED`, nothing written; a later editor save keeps the stamp (`UpdateMenuRepository` merge); a tree with 25 list nodes and depth 12 is accepted (system mode), a duplicate node id is rejected; an identity without any permission is not stopped in either use case; system publish triggers no build (`NoopTaskService.triggered` unchanged). Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): system write and publish path for language copies`

---

### Task 14: Sync tree (pure)

**Files:**
- Create: `domain/syncCopyTree.ts`
- Test: `packages/navigation-menus/__tests__/copies/syncCopyTree.test.ts`

**Interfaces:**
- Consumes: Tasks 4, 6 (`cloneMenuNode`).
- Produces:

```ts
export interface SyncCopyTreeInput {
    sourceTree: NavigationMenuNode[];          // through toSourceTree
    /** The source tree at the copy's last sync, when found (Decision 3). */
    previousSourceTree?: NavigationMenuNode[];
    copyTree: NavigationMenuNode[];
    mapped: MappedNodeData;            // source node id → data in the copy's language
    getType: NodeTypeLookup;
    translatableFieldIds: string[];
    createNodeId(): string;
}
export interface CopyTreeChange { tree: NavigationMenuNode[]; changed: boolean; }
syncCopyTree(input: SyncCopyTreeInput): CopyTreeChange
```

  Rules (spec 5.6, 5.9), output in source order: a source node under a tombstone (matched by `sourceNodeId`) is skipped with its subtree; a linked copy node whose source node lies inside a tombstoned subtree is placed by the copy-only rule below (content still synced; after the sibling it followed; `movedBySync` only when its copy parent is gone or cannot take children); a linked copy node takes the source's structure position, `type`, mapped `data` (`null` → source data + `missingTranslation`; non-null clears it), `openIn`, `expandPlacement`, `hidden` and non-translatable extensions, and keeps its `title`, translatable extensions and `overrides` (on a type change only the override keys the new type lists); a source text change (`nodeTextHash` ≠ `sourceTextHash`) sets `needsTranslation`, `sourceTitleBefore` (the previous source title, when known and different) and the new `sourceTextHash`; a new source node is built by `cloneMenuNode` (same flags, `missingTranslation` on a `null` mapping) with the source id or `createNodeId()` as `id`; `sourceNodeId` is always the source id; a linked node whose source node is gone is removed; copy-only nodes stay after the sibling they followed (first, when they had none) when their parent survives and can take children, else move up to the nearest surviving ancestor that can, right after the branch they came from, or to the root level, with `movedBySync`; tombstones go to the end of the root level, and a tombstone whose source node is gone is dropped; task-only repair: a node whose type needs a title and has none takes the source title and `needsTranslation`. Every node sync added, moved, re-targeted or re-flagged gets `changedBySync`. `changed` = the result differs from `copyTree` (`deepEqual`).

- [ ] **Step 1: Write the failing test:** a translated title survives a source data change and the node gets `changedBySync`; a source title change flags `needsTranslation` with `sourceTitleBefore`; a new titled source node arrives flagged; a new titleless `testPage` with a mapping arrives unflagged with `changedBySync`; a source node removed; a source reorder is followed; a copy-only node under a removed source parent moves up, in place, with `movedBySync`; a copy-only child of a node that became a list node moves out right after it; a new source child under a tombstone is not added; "ungroup" — children moved out in the copy and their group tombstoned — the children stay in place, translated; the source turning a tombstone's former parent into a list gives a tree the system validator accepts; a tombstone of a removed source node disappears; a titleless copy node of a type that now needs a title gets the source title; mapping `null` keeps source data with `missingTranslation`; a source id already used in the copy gets a new id; syncing the result again with the same input reports `changed: false`. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): sync a language copy's tree from its source`

---

### Task 15: Re-map (pure)

**Files:**
- Create: `domain/remapCopyTree.ts`
- Test: `packages/navigation-menus/__tests__/copies/remapCopyTree.test.ts`

**Interfaces:**
- Consumes: Tasks 4, 14 (`CopyTreeChange`).
- Produces:

```ts
export interface RemapCopyTreeInput { copyTree: NavigationMenuNode[]; sourceTree: NavigationMenuNode[]; deadNodeIds: string[]; }
/** Source nodes to map: linked to a copy node with `missingTranslation` or a dead target, not tombstoned. */
remapCandidates(input: RemapCopyTreeInput): NavigationMenuNode[]
remapCopyTree(input: RemapCopyTreeInput, mapped: MappedNodeData): CopyTreeChange
```

  `sourceTree` goes through `toSourceTree`. Dead target = the copy node id has an issue with code `notLive` in the copy's last build `nodeIssues`. A non-null mapping clears `missingTranslation`; it replaces `data` and sets `changedBySync` only when the mapped data differs from the node's data. `null` leaves the node as it is (a dead target stays dead).

- [ ] **Step 1: Write the failing test:** a `missingTranslation` node with a new mapping is re-targeted and cleared; a dead node whose mapping equals its data is unchanged and `changed: false` (no marker after "Mark as reviewed"); a dead node without an equivalent stays; a tombstone is never a candidate; a node whose source node is gone is not a candidate. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): re-map missing and dead copy targets`

---

### Task 16: Build pass on group members, with an empty sync step

**Files:**
- Create: `features/SyncGroupCopies/{abstractions.ts,SyncGroupCopies.ts,feature.ts}` (returns its input's `published` and `states`, status `finished`); register
- Modify: `features/BuildGroupTask/BuildGroupTask.ts` (`runPass`: records and menu ids from `GroupMembers` instead of `BuildGroupTask.ts:322-340`, the `deletedMenuIds` filter of line 340 stays; call the step; build from its `published`; remove its `publishedMenuIds` from `doneMenuIds` in place, not by reassigning, `BuildGroupTask.ts:62-63,133,196-202`)
- Test: `packages/navigation-menus/__tests__/build/buildGroupTask.test.ts`

**Interfaces:**
- Consumes: Task 7.
- Produces:

```ts
export interface SyncGroupCopiesInput {
    groupKey: string; ownerToken: string;
    records: NavigationMenuSettingsRecord[];       // menus of the pass, read by id
    published: NavigationMenu[];
    states: NavigationMenuSyncState[];
    builds: NavigationMenuBuild[];                  // the group's builds (nodeIssues for re-map)
    request: NavigationMenuGroupRequest | null;
    owner: NavigationMenuGroupOwner;
    isCloseToTimeout(): boolean;
}
export interface SyncGroupCopiesOutput {
    status: "finished" | "continue" | "released";
    published: NavigationMenu[];                    // after system publishes
    publishedMenuIds: string[];                     // published by the step in this call
    states: NavigationMenuSyncState[];
}
SyncGroupCopies.execute(input): Promise<Result<SyncGroupCopiesOutput, NavigationMenuPersistenceError>>
```

  `runPass` order: all reads (group, builds, settings, `GroupMembers`, published, latest of unpublished, candidate builds, states) → `SyncGroupCopies` → keys from the returned `published`, slug-conflict check, build, cleanup (keys move below the step).

- [ ] **Step 1: Write the failing test:** a decorator on `listByGroup` that lists a detached copy with its old `groupId` → the old group does not build it; the existing cases stay green. Run `yarn test:ddb packages/navigation-menus/__tests__/build/buildGroupTask.test.ts` — FAIL.
- [ ] **Step 2: Implement**; run it, `build/lifecycleTriggers.test.ts`, `build/watchTrigger.test.ts`, `build/rebuildAll.test.ts` — PASS; `yarn oxfmt` the build test; type gate.
- [ ] **Step 3: Commit** — `refactor(navigation-menus): build pass reads group members by id and calls a sync step`

---

### Task 17: Sync step — state, adopt, pending publish

**Files:**
- Modify: `features/SyncGroupCopies/SyncGroupCopies.ts`
- Test: `packages/navigation-menus/__tests__/build/copySync.test.ts`

**Interfaces:**
- Consumes: Tasks 2–4, 8, 12, 13, 16; `ListLatestMenusRepository`, `GroupOwnerRepository`, `MenuSettingsRecordRepository.get`.
- Produces (per copy, records with `source`, in menu id order): a missing state is created with `lastSyncedSourceHash = record.clonedSourceHash`; adopt pending (publishing mode) → one write with a new stamp (`randomUUID()`) in the write order of spec 5.9 — (1) `nextStamp`, (2) `WriteMenuBySystem` without `content`, (3) `pendingStamp = stamp`, `nextStamp: null`, `adoptHandledAt`. A failure in (1)–(3) ends that copy's turn without a publish. Then publish: `publish` mode with a pending publish, or `publishWhenTranslated` with a pending publish and no flags in the written (else latest) tree → read the copy's settings record by id; skip when it is no longer a copy of this group or the publish rule above no longer holds for the re-read mode; else `SystemPublishMenu(<revision the write returned, else latest>.id)`. The owner record is re-read before steps (1) and (2) and before a publish; not ours → `released`. After a copy that had a write, a `syncErrors` entry to set or clear, or (Task 18) a `syncHandledAt` to record, one token-guarded owner update writes `heartbeatAt` with them (set `syncErrors` on failure, `null` on success). A failed write is recorded in `syncErrors` and the step goes on. `isCloseToTimeout()` after a copy → `continue` (a rerun is idempotent through the stamps and `adoptHandledAt`). One `ListLatestMenusRepository` call for all copies.

- [ ] **Step 1: Write the failing test** (`runBuildTask`, test node types, copies through `CreateMenuCopyUseCase`): a `publish` clone is published by the first build with source-language text and its build exists; a `publishWhenTranslated` clone with flags is not published; clearing its flags by an editor save triggers, and the build publishes it; a `draft` clone is never published; a `publish` copy whose latest is locked gets a new revision; the system publish adds no group request (`requestId` unchanged); an editor token loaded before a system publish that wrote no new stamp is rejected with cause `publish`; a copy built in an earlier iteration and then published by the step is rebuilt; a rerun of the pass writes nothing new; a failing `WriteMenuBySystem` (decorator) records `syncErrors` and the root still builds; a mode switched to `draft` that the list index still shows as `publish` (decorator on `listByGroup`) is not published; a decorator that switches the mode to `draft` between the step's read and its publish → not published. Run `yarn test:ddb packages/navigation-menus/__tests__/build/copySync.test.ts` — FAIL.
- [ ] **Step 2: Implement**; run it, `build/buildGroupTask.test.ts`, `build/lifecycleTriggers.test.ts` — PASS; `yarn oxfmt` the build test; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): build task adopts and publishes language copies`

---

### Task 18: Sync step — sync and forced sync

**Files:**
- Create: `features/MenuRevisionTrees/{abstractions.ts,MenuRevisionTreesRepository.ts,feature.ts}`; register
- Modify: `features/SyncGroupCopies/SyncGroupCopies.ts`
- Test: `packages/navigation-menus/__tests__/build/copySync.test.ts`

**Interfaces:**
- Consumes: Tasks 5, 14, 17; Decision 3.
- Produces:
  - `MenuRevisionTreesRepository.findByTreeHashes(menuId: string, hashes: string[]): Promise<Result<Map<string, NavigationMenuNode[]>, NavigationMenuPersistenceError>>` — one read of all revisions (as `DeleteMenuRevisionRepository.listRevisions`, `DeleteMenuRevision/DeleteMenuRevisionRepository.ts:22-45`), hashed (`menuTreeHash(toSourceTree(tree))`) newest first, stopping when every hash is found. Called once before the copy loop with the last-synced hashes (`state.lastSyncedSourceHash`, else `record.clonedSourceHash`) of the copies that will sync; skipped when none syncs or no hash is set.
  - Per copy, the root is the source and must have a published revision; otherwise nothing here runs and a forced sync stays pending. Source tree = `toSourceTree(root.tree)`, hashed with `menuTreeHash`. `forced` = forced sync pending; `sync` = `forced`, or mode ≠ `manual` and the source hash `!== state.lastSyncedSourceHash`. Mapping: one `MenuLanguageMapper` call for all source nodes. `syncCopyTree` on the copy's latest tree; adopt pending, or a changed tree → one write in the spec order with `content: { tree, base: { revisionId: latest.id, savedOn: latest.savedOn } }`; in `manual` / `draft` mode step (1) and the `pendingStamp` part of (3) are skipped; step (3) also adds the written tree's watch ids to `systemWatchIds` (Global Constraints). A sync that changed nothing writes only `lastSyncedSourceHash`. After a forced sync the copy's owner update sets `syncHandledAt: { [copy]: requestedAt }`. `NavigationMenuChangedError` (an editor saved after the read) → that copy is left unhandled (no hash, no `syncHandledAt`, no `syncErrors`), is not published in this pass, and the step returns `continue` after the other copies. Publish as Task 17.

- [ ] **Step 1: Write the failing test:** publishing the root with a renamed node and a new node syncs a `publish` copy (translated titles kept, the renamed node flagged with "was" title, the new node flagged) and publishes it; after the root's previous revision is deleted, the next sync flags the renamed node without "was" text; a `publishWhenTranslated` copy gets the change in its draft and stays as it was live; a `manual` copy is untouched until `syncRequestedAt` is set (trigger input), then synced into its draft, not published, and `syncHandledAt` equals the request time; a forced sync with an unpublished root stays pending; two syncing copies → one revisions read (counting decorator); a decorator that saves the copy as an editor between the step's read and its write → the editor's tree survives, the next iteration syncs on top of it; an editor token loaded before the sync is rejected with cause `sync`. Run — FAIL.
- [ ] **Step 2: Implement**; run `build/copySync.test.ts`, `build/buildGroupTask.test.ts` — PASS; `yarn oxfmt` the build test; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): build task syncs language copies`

---

### Task 19: Sync step — re-map and crash healing

**Files:**
- Modify: `features/SyncGroupCopies/SyncGroupCopies.ts`
- Test: `packages/navigation-menus/__tests__/build/copySync.test.ts`

**Interfaces:**
- Consumes: Tasks 15, 18.
- Produces: `remap` = `forced` or mode ≠ `manual` (root published). The mapper call of Task 18 covers re-map when the copy also syncs; otherwise one call for `remapCandidates` (none → no call). Dead ids from the copy's build `nodeIssues`. `remapCopyTree` runs after `syncCopyTree`; adopt pending, or a changed tree → the one write of Task 18. `WriteMenuBySystem` validation issues (system mode still checks `dataSchema`, children, placement and node fields, `MenuTreeValidator.ts:195-253`) or a mapper failure → `syncErrors[menuId]` with a message naming the node id and issue code, no write, the hash is not advanced.

- [ ] **Step 1: Write the failing test:** publishing a `testPage` translation (`testPageTranslations`) and rebuilding re-maps a `missingTranslation` node of a `draft` copy; a dead node without a new equivalent writes nothing on repeated builds; a copy-only node with invalid stored data blocks the sync with a `syncErrors` message naming it; crash healing: after step (1) — a `WriteMenuBySystemRepository` decorator that fails once after `nextStamp` was written → the next pass syncs and publishes, and the earlier pending publish survives; after step (2) — a `SyncStateRepository.update` decorator that fails once, only on the patch carrying `pendingStamp` (the revision is written) → the next pass publishes without a second revision; after step (3) — a `GroupOwnerRepository.update` decorator that fails once on the `syncHandledAt` write → the forced sync runs again and writes no revision. Run — FAIL.
- [ ] **Step 2: Implement**; run `build/copySync.test.ts`, `build/buildGroupTask.test.ts` — PASS; `yarn oxfmt` the build test; `yarn test:os` once for `copySync.test.ts` (record); type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): build task re-maps language copies and heals interrupted syncs`

---

### Task 20: Mode switches

**Files:**
- Create: `features/ChangeMenuSyncMode/{abstractions.ts,ChangeMenuSyncModeUseCase.ts,schema.ts,feature.ts}`; register
- Modify: `domain/MenuEditToken.ts` (`NavigationMenuWriteResult.syncModeChanged?: NavigationMenuSyncMode`), `features/UnpublishMenu/UnpublishMenuUseCase.ts:55-61`, `features/PublishMenu/PublishMenuUseCase.ts:70-78` (editor origin), `graphql/NavigationMenuSchema.ts` (`changeMenuSyncMode(menuId: ID!, syncMode: String!): NavigationMenuRecordResponse!`; new `NavigationMenuRecordResponse { data: NavigationMenuRecord, error: NavigationMenuError }`; `NavigationMenuWriteResult.syncModeChanged: String`), `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/copies/syncMode.test.ts`, `__tests__/useCases/permissions.test.ts`, `__tests__/graphql/copies.test.ts`

**Interfaces:**
- Produces: `ChangeMenuSyncModeUseCase.execute({ menuId, syncMode }) → Result<NavigationMenuSettingsRecord, …>`: `canEdit` (+ `canPublish` into a publishing mode); not a copy → `NavigationMenuNotACopyError`; same mode → no write; into a publishing mode → `adoptRequestedAt = now` and `TriggerGroupBuild({ groupKeys: [groupId], touchedMenuIds: [menuId] })` (a failure is logged); other modes → record only. An editor unpublish of a copy in a publishing mode, and an editor publish of a revision that is not the latest (rollback), first set the record to `syncMode: "draft"`, then unpublish / publish, then publish the event; the result carries `syncModeChanged: "draft"`.

- [ ] **Step 1: Write the failing test:** switching `draft` → `publish` sets `adoptRequestedAt` and triggers, and the next build publishes the latest; switching back to `draft` triggers nothing; a root → not a copy; unpublishing a `publish` copy returns `syncModeChanged: "draft"` and the next build does not republish it; a failing unpublish repository (decorator) leaves the mode already `draft`; a rollback publish does the same; unpublishing a `draft` copy returns no `syncModeChanged`. `permissions.test.ts`: without edit → not authorized; switch to `publish` without publish → not authorized. `copies.test.ts`: `changeMenuSyncMode` happy path and the not-a-copy error; `unpublishMenu` returns `syncModeChanged`. Once with `yarn test:os`, with a `listByGroup` decorator returning the pre-switch record: the next build still does not publish. Run — FAIL.
- [ ] **Step 2: Implement**; run them and `useCases/publishMenu.test.ts` — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): language copy sync mode switches`

---

### Task 21: Sync now and restore from source

**Files:**
- Create: `features/SyncMenuCopy/{abstractions.ts,SyncMenuCopyUseCase.ts,feature.ts}`, `features/RestoreMenuNodes/{abstractions.ts,RestoreMenuNodesUseCase.ts,schema.ts,feature.ts}`; register
- Modify: `graphql/NavigationMenuSchema.ts` (`syncMenuCopy(menuId: ID!): NavigationMenuBooleanResponse!`, `restoreMenuNodes(menuId: ID!, nodeIds: [ID!]!, token: NavigationMenuEditTokenInput!): NavigationMenuWriteResultResponse!`), `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/copies/forcedSync.test.ts`, `__tests__/useCases/permissions.test.ts`, `__tests__/graphql/copies.test.ts`

**Interfaces:**
- Produces:
  - `SyncMenuCopyUseCase.execute(menuId)`: `canEdit`; copy only; `TriggerGroupBuild({ groupKeys: [groupId], touchedMenuIds: [menuId], syncRequestedMenuIds: [menuId] })`; a trigger failure is returned.
  - `RestoreMenuNodesUseCase.execute({ menuId, nodeIds, token })`: `canEdit`; copy only; stale guard (Task 1); every id must be a tombstone of the latest tree (else validation error at `nodes.<id>`); the tombstones are removed and the tree is written through `UpdateMenuRepository` (not `UpdateMenuUseCase`, whose merge would restore them), `editorWatchIds` updated, then the trigger of `syncMenuCopy` (a failure is logged). Returns the write result.

- [ ] **Step 1: Write the failing test:** "Sync now" on a `draft` copy whose root has not changed still writes the source's changes the copy lacks (a tombstone restored meanwhile); "Sync now" with `NoopTaskService.nextFailure` returns the error; restoring a tombstone brings the node back after the next build; restoring a non-tombstone id fails. `permissions.test.ts`: `syncMenuCopy` and `restoreMenuNodes` without edit → not authorized. `copies.test.ts`: both happy paths, and `restoreMenuNodes` with a stale token. Run — FAIL.
- [ ] **Step 2: Implement**; run — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): sync now and restore from source for copies`

---

### Task 22: Revision delete on a copy

**Files:**
- Create: `features/BuildTriggers/OnMenuRevisionDeleted.ts`; register in `features/BuildTriggers/feature.ts`
- Test: `packages/navigation-menus/__tests__/build/lifecycleTriggers.test.ts`

**Interfaces:**
- Produces: `OnMenuRevisionDeleted` (on `NavigationMenuRevisionAfterDeleteEvent`): copy in `manual` mode → `TriggerGroupBuild` with `syncSuggestedMenuIds`; other modes → `syncRequestedMenuIds`; roots → nothing. Errors are logged, like the other `BuildTriggers` handlers.

- [ ] **Step 1: Write the failing test:** deleting a revision of a `publish` copy requests a forced sync; of a `manual` copy sets `syncSuggestedAt` and no forced sync; of a root triggers nothing new. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; `yarn oxfmt` the build test; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): revision delete on a copy requests or suggests a sync`

---

### Task 23: Copies overview

**Files:**
- Create: `features/GetMenuCopies/{abstractions.ts,GetMenuCopiesUseCase.ts,feature.ts}`; register
- Modify: `graphql/NavigationMenuSchema.ts` (`getMenuCopies(menuId: ID!): NavigationMenuCopiesResponse!`; new types `NavigationMenuCopies { rootMenuId: ID!, copies: [NavigationMenuCopyStatus!]! }`, `NavigationMenuCopyStatus` with the fields of `MenuCopyStatus` (`flags: NavigationMenuTranslationFlags { nodes, needsTranslation, missingTranslation }`, `syncError: NavigationMenuBuildError`), response), `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/copies/getMenuCopies.test.ts`, `__tests__/useCases/permissions.test.ts`, `__tests__/graphql/copies.test.ts`

**Interfaces:**
- Produces:

```ts
export interface MenuCopyStatus {
    menuId: string; title: string; language?: string; status: NavigationMenuStatus; syncMode: NavigationMenuSyncMode;
    sourceHasChanges: boolean;   // root published and its source hash ≠ lastSyncedSourceHash
    syncPending: boolean; syncRecommended: boolean; publishPending: boolean;
    flags: TranslationFlagCounts; syncError?: NavigationMenuBuildError;
}
export interface MenuCopies { rootMenuId: string; copies: MenuCopyStatus[]; }
GetMenuCopiesUseCase.execute(menuId: string): Promise<Result<MenuCopies, …>>
```

  `canRead`; works from the root or any copy; reads: `GroupMembers`, latest and published revisions (one call each), sync states, request, owner.

- [ ] **Step 1: Write the failing test:** after a root publish a `manual` copy shows `sourceHasChanges`; after "Sync now" and a build it does not; a revision delete on it shows `syncRecommended`; a `publishWhenTranslated` copy with two flagged nodes shows the counts and `publishPending`; `permissions.test.ts`: without read → not authorized; `copies.test.ts`: `getMenuCopies` happy path and a not-found menu. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): language copies overview`

---

### Task 24: What changed since the last sync

**Files:**
- Create: `domain/diffSourceChanges.ts`, `features/GetMenuSourceChanges/{abstractions.ts,GetMenuSourceChangesUseCase.ts,feature.ts}`; register
- Modify: `graphql/NavigationMenuSchema.ts` (`getMenuSourceChanges(menuId: ID!): NavigationMenuSourceChangesResponse!`; new type `NavigationMenuSourceChange { kind: String!, sourceNodeId: ID!, nodeId: ID, title: String }`, response with `data: [NavigationMenuSourceChange!]`), `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/copies/sourceChanges.test.ts`, `__tests__/useCases/permissions.test.ts`, `__tests__/graphql/copies.test.ts`

**Interfaces:**
- Produces:

```ts
export type MenuSourceChangeKind = "added" | "moved" | "renamed" | "relinked" | "removed";
export interface MenuSourceChange { kind: MenuSourceChangeKind; sourceNodeId: string; nodeId?: string; title?: string; }
export interface DiffSourceChangesInput { sourceTree: NavigationMenuNode[]; copyTree: NavigationMenuNode[]; mapped: MappedNodeData; translatableFieldIds: string[]; }
diffSourceChanges(input: DiffSourceChangesInput): MenuSourceChange[]
```

  Source published tree (through `toSourceTree`) against the copy's latest tree, matched by `sourceNodeId`: `added` = a source node with no linked copy node, outside tombstoned subtrees; `removed` = a linked copy node whose source node is gone; `moved` = the linked parent differs, or the node is outside the longest common subsequence of linked siblings (the moved rule of Task 10); linked copy nodes whose source lies inside a tombstoned subtree are neither `moved` nor `removed` (Task 14 rule); `renamed` = `nodeTextHash(source) ≠ sourceTextHash`; `relinked` = mapped source data differs from the copy's data (nodes with `missingTranslation` skipped). `title` is the source title. The use case: `canRead`; copy only; no published root → `[]`; one `MenuLanguageMapper` call.

- [ ] **Step 1: Write the failing test:** one change of each kind; a tombstoned subtree reports nothing, also for an "ungrouped" child kept in the copy; an unchanged copy reports `[]`; `permissions.test.ts`: without read → not authorized; `copies.test.ts`: `getMenuSourceChanges` happy path and the not-a-copy error. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): what changed in the source since the last sync`

---

### Task 25: Detach and slug check

**Files:**
- Create: `features/DetachMenuCopy/{abstractions.ts,DetachMenuCopyUseCase.ts,schema.ts,feature.ts}`, `features/CheckMenuSlug/{abstractions.ts,CheckMenuSlugUseCase.ts,feature.ts}`; register
- Modify: `graphql/NavigationMenuSchema.ts` (`detachMenuCopy(menuId: ID!, slug: String!): NavigationMenuGroupResponse!`, `checkMenuSlug(slug: String!, groupId: ID): NavigationMenuSlugCheckResponse!`; new types `NavigationMenuSlugCheck { available: Boolean!, takenBy: NavigationMenuSlugOwner }`, `NavigationMenuSlugOwner { groupId: ID!, rootMenuId: ID!, title: String! }`, response), `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/copies/detach.test.ts`, `__tests__/useCases/checkMenuSlug.test.ts`, `__tests__/useCases/permissions.test.ts`, `__tests__/graphql/copies.test.ts`

**Interfaces:**
- Produces:
  - `DetachMenuCopyUseCase.execute({ menuId, slug }) → Result<NavigationMenuGroup, …>`: `canEdit`; copy only; `MenuSlugSchema`; slug free as in `CreateMenuUseCase` (`findBySlug` — a group whose id is `menuId` counts as free — and `builds.listBySlug`); `groups.get(menuId)`: missing → `groups.create({ groupId: menuId, rootMenuId: menuId, slug })`; a group left by a half-done detach → `groups.updateSlug(menuId, slug)` when its slug differs (never a second `create`: it is a plain insert on SQL, `api-headless-cms-sql/src/operations/entry/SqlCreateEntry.ts:43`; `MenuGroupRepository.updateSlug` writes the slug without a lock check, the lock lives in `ChangeMenuSlugUseCase.ts:41-75`); then `settingsRecords.update(menuId, { groupId: menuId, source: null, syncMode: null, clonedSourceHash: null, adoptRequestedAt: null })` (the record is the retry anchor, written last); then `TriggerGroupBuild` for the old group and for the new one, both with `touchedMenuIds: [menuId]` (the old group's direct read sees the new `groupId` and drops the menu; a failure is logged). Tombstones and sync fields go on the next editor save (Task 12).
  - `CheckMenuSlugUseCase.execute({ slug, groupId? }) → Result<MenuSlugCheck, …>` with `MenuSlugCheck { available: boolean; takenBy?: MenuSlugOwner }`, `MenuSlugOwner { groupId: string; rootMenuId: string; title: string }`; `canRead`; invalid slug → validation error; the slug of `groupId` itself is available; a build held by another group counts as taken (`takenBy` from that build's group, title of its root's latest revision).

- [ ] **Step 1: Write the failing test:** detach moves the copy into its own group with the new slug, both groups are triggered, the old group's build removes the copy's build under the old slug and the new group builds it under the new slug; a taken slug fails; a root → not a copy; a detach whose record update failed (decorator) succeeds when repeated; with `NoopTaskService.nextFailure` the detach still succeeds; `checkMenuSlug` reports a free slug, a taken one with the other menu's title, and the own group's slug as available; `permissions.test.ts`: detach without edit and `checkMenuSlug` without read → not authorized; `copies.test.ts`: both happy paths and a taken slug. Run — FAIL.
- [ ] **Step 2: Implement**; run — PASS; `yarn test:os` once for `detach.test.ts` with a `listByGroup` decorator returning the copy's pre-detach record: the old group does not rebuild it under the old slug (record); type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): detach a language copy and check slugs`

---

### Task 26: One language per group in the build

**Files:**
- Modify: `features/BuildGroupTask/BuildGroupTask.ts` (key computation)
- Test: `__tests__/build/buildGroupTask.test.ts`

**Interfaces:**
- Produces: two published menus of one group with the same build key (a clone race) → the root wins, else the earlier `createdOn`, else the lower menu id; the other is not built and gets `buildErrors[menuId] = { message: "Another menu of this group has the same language.", at: now() }`.

- [ ] **Step 1: Write the failing test:** two published `de` copies written through `createCopy` → one build, the other menu's error. Run — FAIL.
- [ ] **Step 2: Implement**; run — PASS; `yarn oxfmt` the build test; type gate.
- [ ] **Step 3: Commit** — `fix(navigation-menus): one language per group in builds`

---

### Task 27: Error maps and orphan sync states

**Files:**
- Modify: `features/BuildGroupTask/BuildGroupTask.ts` (cleanup), `features/RebuildAllTask/RebuildAllTask.ts:290-318`
- Test: `__tests__/build/buildGroupTask.test.ts`, `__tests__/build/rebuildAll.test.ts`

**Interfaces:**
- Produces: cleanup — owner `buildErrors` and `syncErrors` entries of menus whose deletion is handled, and of menus no longer members of the group, are removed (`null`) in the owner update of the cleanup. Rebuild all — orphan builds that another group has since taken (not `stillOrphaned`) still lose their menu's sync state when that menu has no settings record (one `settingsRecords.getMany` of their menu ids, roadmap plan 3 note).

- [ ] **Step 1: Write the failing test:** deleting a copy with a `syncErrors` entry clears it; detaching one clears its entry in the old group; a deleted root's orphan build taken by a new group → the old menu's sync state is deleted, the new group's build stays. Run both — FAIL.
- [ ] **Step 2: Implement**; run — PASS; `yarn oxfmt` both build tests; type gate.
- [ ] **Step 3: Commit** — `fix(navigation-menus): clean up error entries and orphan sync states`

---

### Task 28: Duplicate — records

**Files:**
- Modify: `domain/NavigationMenuGroup.ts` + model + transformer (`duplicating` boolean, default false; `duplicateOf` text; `duplicateTaskId` text), `features/MenuGroups/{abstractions.ts,MenuGroupRepository.ts}` (new `update(groupId, patch: NavigationMenuGroupPatch)`; new type `NavigationMenuGroupPatch { duplicating?: boolean; duplicateTaskId?: string | null }`; a missing record → `NavigationMenuNotFoundError`, never created), `features/CreateMenu/{abstractions.ts,CreateMenuRepository.ts}` (optional `id`, `settings`; `CreateEntryDataFactory` accepts an id matching `/^([a-zA-Z0-9])([a-zA-Z0-9-]+)([a-zA-Z0-9])$/`, `CreateEntryDataFactory.ts:92-102`), `features/ChangeMenuSlug/ChangeMenuSlugUseCase.ts` (a `duplicating` group → `NavigationMenuDuplicatingError`, code `NAVIGATION_MENU_DUPLICATING`; Decision 5), `graphql/NavigationMenuSchema.ts` (`NavigationMenuGroup.duplicating: Boolean!`, `NavigationMenuListItem.duplicating: Boolean!`), `features/ListMenus/*` (item field)
- Create: `domain/duplicateMenuId.ts` (`duplicateMenuId(oldMenuId: string, newGroupId: string): string` — first 24 hex of SHA-256 of `<oldMenuId>\n<newGroupId>`)
- Test: `__tests__/useCases/changeMenuSlug.test.ts`, `__tests__/models/transformers.test.ts`, `__tests__/copies/duplicateRecords.test.ts`

**Interfaces:**
- Produces: `MenuGroupRepository.update(groupId, patch)`; `CreateMenuRepository.Input` gains `id?: string`, `settings?: Record<string, unknown>`; `duplicateMenuId`.

- [ ] **Step 1: Write the failing test:** a menu created with a given id gets that entry id and its settings; `duplicateMenuId` is stable and differs per group; `update` of a missing group → not found, nothing created; a slug change of a duplicating group fails; list items and groups expose `duplicating`. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): records for duplicating a menu group`

---

### Task 29: Duplicate — request, retry, status

**Files:**
- Create: `features/DuplicateMenuGroup/{abstractions.ts,DuplicateMenuGroupUseCase.ts,schema.ts,feature.ts}`, `features/RetryMenuGroupDuplicate/{abstractions.ts,RetryMenuGroupDuplicateUseCase.ts,feature.ts}`, `features/GetMenuGroupDuplicateStatus/{abstractions.ts,GetMenuGroupDuplicateStatusUseCase.ts,feature.ts}`, `features/DuplicateGroupTask/types.ts` (`DuplicateGroupTaskInput { groupId: string }`); register; task id `navigationMenusDuplicateGroup` in `domain/constants.ts`
- Modify: `graphql/NavigationMenuSchema.ts` (`duplicateMenuGroup(menuId: ID!, slug: String!, title: String!): NavigationMenuGroupResponse!`, `retryMenuGroupDuplicate(groupId: ID!): NavigationMenuBooleanResponse!`, `getMenuGroupDuplicateStatus(groupId: ID!): NavigationMenuDuplicateStatusResponse!`; new type `NavigationMenuDuplicateStatus { duplicating: Boolean!, running: Boolean!, created: Int!, total: Int! }` and its response), `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/copies/duplicateMenuGroup.test.ts`, `__tests__/useCases/permissions.test.ts`, `__tests__/graphql/copies.test.ts`

**Interfaces:**
- Consumes: Task 28, `GroupMembers`, `BuildTaskStatus`, `TaskService`.
- Produces:
  - `DuplicateMenuGroupUseCase.execute({ menuId, slug, title })`: `canCreate`; the menu's group; slug free (as Task 25); new group id = `mdbid()`; then in the order of `CreateMenuUseCase` (menu, group, record; `CreateMenuUseCase.ts:83-104`): the new root menu (id = new group id, `title`, the old root's language, latest tree and menu settings, unpublished); `groups.create({ groupId, rootMenuId: groupId, slug, duplicating: true, duplicateOf: oldGroupId })`; its settings record (`{ menuId, groupId, editorWatchIds }`); then the task through `TaskService` with `DuplicateGroupTaskInput { groupId }`; then `groups.update(groupId, { duplicateTaskId })`. A task trigger failure returns the error; the visible `duplicating` root stays for Retry.
  - `RetryMenuGroupDuplicateUseCase.execute(groupId)`: `canCreate`; the group must be `duplicating` (else validation error) and its task not active (`BuildTaskStatus`); triggers a new task and stores its id; a trigger failure is returned. An active task → no-op `true`.
  - `GetMenuGroupDuplicateStatusUseCase.execute(groupId) → MenuGroupDuplicateStatus { duplicating: boolean; running: boolean; created: number; total: number }` (`created` / `total` = `GroupMembers` of the new / old group); `canRead`.

- [ ] **Step 1: Write the failing test:** duplicate returns a `duplicating` group whose root exists and is listed, and starts one task (`NoopTaskService.triggered`); a failing trigger (`NoopTaskService.nextFailure`) returns the error and the root stays listed as duplicating; retry then starts a task; a taken slug fails; status reports `running` and counts; retry with an active task does nothing; a group that is not duplicating → validation error; `permissions.test.ts`: duplicate and retry without create, status without read → not authorized; `copies.test.ts`: the three operations' happy paths and a taken slug. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): duplicate a menu group under a new slug`

---

### Task 30: Duplicate — task

**Files:**
- Create: `features/DuplicateGroupTask/{DuplicateGroupTask.ts,feature.ts}`; register
- Create: `packages/navigation-menus/__tests__/helpers/runDuplicateGroupTask.ts` (like `runRebuildAllTask.ts`; `runBuildTask` is bound to the build task, `src/testing/runBuildTask.ts:27-34`)
- Test: `packages/navigation-menus/__tests__/copies/duplicateGroupTask.test.ts`

**Interfaces:**
- Consumes: Tasks 28, 29, `GroupMembers`, `ListLatestMenusRepository`, `MenuSettingsRecordRepository`, `TriggerGroupBuild`.
- Produces: input `DuplicateGroupTaskInput`. Reads the new group (gone → `done`), its `duplicateOf`, the old group's members and their latest revisions, and which derived copies and records already exist (one `ListLatestMenusRepository` and one `getMany` call). Creates the missing copies and the missing records of existing copies (`duplicateMenuId(oldId, newGroupId)`; title, language, tree and menu settings as they are, unpublished; record `{ groupId: new, source: newGroupId, syncMode, editorWatchIds }` without `clonedSourceHash` and `adoptRequestedAt`) in slices of 10, each slice with `forEachWithConcurrency` (limit 5); before each slice the group is re-read (gone → `done`), after each slice `isCloseToTimeout()` → `continue`. Then `groups.update(newGroupId, { duplicating: false })` (`NavigationMenuNotFoundError` → `done`) and `TriggerGroupBuild({ groupKeys: [newGroupId], touchedMenuIds: <new copy ids> })` (a failure is logged). Returns `continue` on storage failures (a rerun continues where it stopped); `maxIterations` 50.

- [ ] **Step 1: Write the failing test:** a root with a `publish` copy (with a tombstone) is duplicated: the copy exists unpublished, its record points at the new root with the same mode, the tombstone is kept, `duplicating` is cleared, the new group is triggered; a run that fails after one of two copies (decorator) and runs again creates only the other; a copy whose menu exists but whose record is missing gets its record; a run after the new group was deleted ends without writing; publishing the unchanged new root publishes no copy; after a root change and publish the `publish` copy syncs and goes live. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): background task duplicating a menu group`

---

### Task 31: Page lists into the default language (Decision 4)

**Files:**
- Modify: `packages/navigation-menus-wb/src/api/domain/rewritePageListWherePaths.ts` (input gains `defaultCode?: string`), `src/api/nodeTypes/WbPageListNodeType.ts:134-174` (pass the default language's code)
- Test: `packages/navigation-menus-wb/__tests__/wbPageListNodeType.test.ts`

**Interfaces:**
- Produces: target language = `defaultCode` → a leading supported code is removed (`/de/blog/` → `/blog/`, `/de` → `/`, `/blog/` unchanged); otherwise `PagePath.setLanguageCode` as today; the 200-character guard stays.

- [ ] **Step 1: Write the failing test:** with languages `en` (default) and `de`, mapping `{ path_startsWith: "/de/blog/" }` to `en` gives `/blog/`, to `de` from `/blog/` gives `/de/blog/`; nested `OR` too. Run `yarn test:ddb packages/navigation-menus-wb/__tests__/wbPageListNodeType.test.ts` — FAIL.
- [ ] **Step 2: Implement**; run — PASS; build `navigation-menus-wb`, type gate.
- [ ] **Step 3: Commit** — `fix(navigation-menus-wb): page lists copied into the default language drop the language prefix`

---

### Task 32: End-to-end language copies

**Files:**
- Test: `packages/navigation-menus/__tests__/build/languageCopies.test.ts`, `packages/navigation-menus-wb/__tests__/build/languageCopies.test.ts`

- [ ] **Step 1: Write the tests.** Navigation menus (test types): root `en` (slug `main`) with a group holding a `testPage` and a `testLink`, published; clone `de` (`publishWhenTranslated`) and `fr` (`publish`); build → `fr` live with `en` titles, `de` not live; mark `de` translated (editor save) → triggered, built, live; editor deletes a source node in `de` (tombstone), root renames a node, adds a child under the deleted node and removes the parent of a `de` copy-only node, root published → build: `de` keeps translations, flags the renamed node, does not add the tombstoned child, moves the copy-only node up, stays live with its previous build until translated; `fr` publishes the change; editor deletes a node in `fr` (tombstone); unpublish `fr` → mode `draft`, next root publish does not publish `fr`; detach `fr` with slug `menu-fr` and publish it → website reads `menu-fr` / `fr` and no longer `main` / `fr`; clone the detached `fr` into `it` → the node deleted in `fr` is absent; delete the root → fails until `de` is deleted. Website Builder bridge: root `en` menu with a `wbPage` (root page) and a `wbPageList` (`path_startsWith: "/blog/"`); clone `de` → the `wbPage` node points at the published `de` translation, the list at `/de/blog/`; a page without translation gives `missingTranslation`; publishing its translation and rebuilding re-maps it; a `de` root cloned into `en` (default) lists `/blog/` pages (Task 31).
- [ ] **Step 2: Run** each file — fix what fails within the plan's tasks; PASS; `yarn test:os` once for both (record); `yarn oxfmt` both; type gates.
- [ ] **Step 3: Commit** — `test(navigation-menus): end-to-end language copies`

---

### Task 33: Checks, roadmap, spec

**Files:**
- Modify: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` (plan 6 status; notes for plan 7: the GraphQL operations of Tasks 8, 9, 20, 21, 23–25, 29 and their shapes; `syncModeChanged`; stale error data and the three causes — brief section 8 has two wordings, `publish` needs a third: question for the designer; `getMenuCopies` drives the copies drawer and "n to translate" — the menu list itself has no translation counts yet; the brief's "Sync activity" tab has no API and goes to the designer; task-written revisions carry the task identity's `savedBy` (`Transformers/NavigationMenuTransformer/NavigationMenuTransformer.ts:30-34`) — the admin must not show it as the last editor; `wbPage.mapToLanguage` reads a list query (`navigation-menus-wb/src/api/features/ListPageTranslations/ListPageTranslationsRepository.ts:37-65`), so on OpenSearch a build triggered by a translation's publish can miss it and `missingTranslation` / `publishWhenTranslated` wait for the next build; Decisions 1–5; OpenSearch outcomes; deferred items below)
- Modify: `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` (5.3: new record fields, `syncErrors`, duplicate fields and derived ids, the request creates the new root, the task clears `duplicating`; `systemWatchIds` = published and generated ids, plus a system-written tree's ids until that menu's next build (Global Constraints); stale causes; trigger failures after a request's writes are logged; 5.6/5.9: editor-save ownership, tombstones from deletions at the end of the root level, checked for shape only, restore mutation, source trees without tombstones, "ungroup" rule, `sourceTitleBefore` source, node ids in copies, one write per copy per pass, a system write does not overwrite an editor save made after the pass read the copy, editor limits only when a save makes them worse; 5.7 WB: default-language rule)

- [ ] **Step 1:** `yarn adio 2>&1 | tail -5`, `yarn check-ts-configs 2>&1 | tail -5`, builds of `api-core`, `navigation-menus`, `navigation-menus-wb`, `navigation-menus-cms`, type gates for each; rerun every test file this plan touched, one at a time; the Global Constraints greps are empty.
- [ ] **Step 2:** Update the roadmap and the spec.
- [ ] **Step 3: Commit** — `docs: navigation menus plan 6 outcome`

---

## Roadmap notes for plan 6 and where they are handled

- Sync writes publish with `origin: "system"` and trigger no build (plan 3 note): Task 13. Build task gains the sync steps of spec 5.11 step 3: Tasks 16–19. Request / owner records gain `syncRequestedAt`, `syncSuggestedAt`, `syncHandledAt` through `update` patches: Task 3. Detach, clone and mode switches call `TriggerGroupBuild`, Detach both groups: Tasks 8, 20, 25.
- Sync state gets a patch `update` before new fields; it holds only `systemWatchIds` until plan 6: Task 2. Orphan sync-state cleanup in "Rebuild all": Task 27. One language per group: Tasks 8 (request) and 26 (build).
- Sync needs its own write path (`UpdateMenuRepository` never writes `systemStamp`; validator mode `"system"` and `NavigationMenuStorageInput.systemStamp` are ready): Task 13. Which sync fields the server keeps on editor saves: Tasks 10–12 (Decision 1).
- OpenSearch eventual consistency: root delete — Task 7 (`GroupMembers` reads records by id, touched menus included); clone language check — Task 8; mode switch, unpublish and detach before a build — Tasks 16, 17, 20, 25. **Deferred:** a double-submitted create (or detach / duplicate) with the same slug on OpenSearch. The build-side slug conflict check (`BuildGroupTask.ts:398-419`) already stops the second group from overwriting a build and flags it for the editor; a slug reservation record would need its own rename, detach, duplicate and delete protocol. Revisit if it shows up in practice.
- `mapToLanguage` has no caller yet: Task 5 (`MenuLanguageMapper`), used by clone, preflight, sync, re-map and the diff. The "copy a list into the source language" prefix problem: Task 31 (Decision 4). CMS types return data unchanged (plan 5 note): nothing changes in `navigation-menus-cms`; their titleless nodes are flagged by the generic `languageAware = false` rule (Task 6).
- Picked URL templates are checked again at resolve time (plan 5 note): sync copies `overrides` only into new nodes; templates there are re-checked by the existing resolve rule, no task needed.
- `NavigationMenuStaleError` with `savedBy` / `savedOn` (plan 1 follow-up before plan 7): Task 1.
- Slug lock and slug change while unlocked already exist (plans 1 and 3, `MenuGroupSlugLock`, `ChangeMenuSlugUseCase`); plan 6 adds only the as-you-type check (brief, section 10): Task 25.
- Not plan 6 and left where they are: OpenSearch staleness of list reads (build pipeline, plans 4 and 5 notes); `o-` / `r-` records of deleted groups and "Rebuild all" batch size (plan 3 "Later"); list preview endpoint (plan 7); more sync modes (spec 5.9, "may come later").
