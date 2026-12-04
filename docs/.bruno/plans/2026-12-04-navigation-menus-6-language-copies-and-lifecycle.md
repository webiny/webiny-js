# Navigation Menus 6 — Language Copies and Lifecycle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Editors clone a root menu into other languages, copies stay in sync with their root by mode (`manual`, `draft`, `publish`, `publishWhenTranslated`), and menus can be detached, duplicated under a new slug and deleted safely.

**Architecture:** Everything lives in `@webiny/navigation-menus`, plus one fix in the Website Builder bridge's `wbPageList.mapToLanguage`. Requests (clone, mode switch, "Sync now", restore, detach, duplicate) write only request-owned records and call `TriggerGroupBuild`; the build task gains a sync step (new feature `SyncGroupCopies`, called from `BuildGroupTask` before it builds) that creates sync state, adopts, syncs, re-maps and publishes copies through a system write path (`WriteMenuBySystem`, `SystemPublishMenu`) that sets `systemStamp` and never triggers a build. Tree logic (clone, sync, re-map, editor-save merge, diff) is pure domain code with its own tests; node types are reached only through one batched `MenuLanguageMapper` (one `mapToLanguage` call per node type). "Duplicate as new menu" is its own background task.

**Tech Stack:** TypeScript (ESM, `.js` suffixes), `@webiny/feature/api` (Result, DI), CMS repositories and data factories of `@webiny/api-headless-cms` (as the existing navigation menus repositories), `@webiny/api-core` tasks (`TaskService`, `TaskDefinition`), `@webiny/utils` (`forEachWithConcurrency`), `fast-json-stable-stringify`, `node:crypto`, zod 4, vitest.

**Spec:** `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` sections 5.3 (records, deletes, Detach, Duplicate), 5.5 (`languageAware`, `mapToLanguage`), 5.6 (node sync fields, task-only repairs), 5.9 (clone, sync, modes), 5.11 (step 3, write order, triggers). Roadmap and carried notes: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md`. Designer brief: `docs/.bruno/specs/2026-12-03-navigation-menus-ui-implementation-brief.md` (sections "Copies and sync", 5, 6, 8–10). Template: plan 5 (`2026-12-04-navigation-menus-5-cms-node-types.md`).

## Decisions (accepted by the user, 2026-12-04: all five recommendations below)

Each item is written into the tasks with the recommendation; a different answer changes only the named tasks.

1. **Who owns the sync fields on an editor save.** The spec does not say what the server keeps when the client sends `sourceNodeId`, `excludedFromSync`, flags. **Recommend:** the server merges them from the previous latest tree (`mergeEditorSyncFields`, Task 10). `sourceNodeId`, `sourceTextHash` and `excludedFromSync` always come from the previous node; the client can only clear `needsTranslation`, `changedBySync` and `movedBySync` ("Mark as translated", "Mark as reviewed", dismiss), never set them; an edit of title, translatable fields or overrides clears `needsTranslation`, an edit of type or data clears `missingTranslation`, any edit or move clears `changedBySync` / `movedBySync`. A source-linked node the editor removes becomes a tombstone on the server (`excludedFromSync: true`, no children); a tombstone is removed only by the new `restoreMenuNodes` mutation (Task 17), which also requests a forced sync. Roots and detached menus lose every sync field and every tombstone on their next save. Alternative: the client sets the fields and the server only validates them. (Tasks 10, 17)
2. **Permissions of copy actions.** The permission schema has `menu` read / write / delete / publish only. **Recommend:** clone `canCreate`; mode switch, "Sync now", restore, detach `canEdit`; clone into or switch to `publish` / `publishWhenTranslated` also needs `canPublish` (the task then publishes for the editor); duplicate and retry `canCreate`; the new queries `canRead`. Sync writes themselves are system writes without any check (binding rule). (Tasks 8, 16, 17, 20, 24)
3. **Where the "was …" title (`sourceTitleBefore`) comes from.** Copy nodes keep only a hash of the source text. **Recommend:** when a sync runs, read the source's revisions once (one call) and take the previous source tree from the revision whose `menuTreeHash` equals the copy's `lastSyncedSourceHash`; no such revision (deleted) → no "was" text. Alternative: a new node field `sourceTitle` written by clone and sync. (Tasks 12, 15)
4. **Page lists copied into the pages' default language** (roadmap plan 4 note). `rewritePageListWherePaths` turns `/de/blog/` into `/en/blog/`, but root pages carry no language prefix (`TranslatePageUseCase.ts:61-65`), so the copy lists nothing. **Recommend:** when the target language is the default language of `ListLanguages` (`isDefault`), remove a leading supported code instead of setting one (`/de/blog/` → `/blog/`, `/de` → `/`); other languages unchanged. Limitation recorded: a project whose original pages are not in the default language still needs a manual edit. (Task 25)
5. **"Duplicating…" groups are not editable** (brief, section 10). **Recommend:** the server blocks only the slug change of a duplicating group (the duplicate task clears `duplicating` on the group record, so a parallel slug write could be lost); everything else is read-only in the admin (plan 7). Editing a half-duplicated root is harmless: the task skips menus that exist. (Tasks 22, 24)

## Global Constraints

- Plan 1–5 conventions apply: one abstraction / implementation / feature per file (`features/<Feature>/{abstractions.ts,<Name>UseCase.ts|<Name>Repository.ts,feature.ts}`), registered from `NavigationMenusFeature`; named interfaces and types only (no inline object types, casts and tests included); no `Impl` / `Abstraction` suffix on exports, files or test classes; `Result` inline, no helper functions or private methods wrapping a use case or repository call; minimal barrels; `Object.hasOwn` for user keys (node ids, menu ids in maps, extension keys). Types that flow into `Record<string, unknown>` (node `data`, mapped data) are `type` aliases.
- No storage calls in loops. Every pass reads with one batched call per record kind (`getMany`, `listByGroup`, `ListLatestMenusRepository`, `ListPublishedMenusRepository`). `MenuLanguageMapper` makes one `mapToLanguage` call per node type, with `forEachWithConcurrency` (limit 5) from `@webiny/utils`. Per-copy writes in the task are the spec's write order (5.9) and run one copy after another with the owner re-read, like the existing per-menu build loop (`BuildGroupTask.ts:440-512`); per copy at most one `MenuLanguageMapper` call per pass (spec 5.5: one call per node type per menu).
- `navigation-menus` never references a bridge; bridges self-register; `@webiny/api-headless-cms` and `@webiny/api-website-builder` get no change. Check: `grep -rn "navigation-menus-wb\|navigation-menus-cms" packages/navigation-menus/src` is empty; `git diff --stat 6002cbcffd -- packages/api-headless-cms packages/api-website-builder packages/navigation-menus-cms` is empty.
- Menus are not per-user: no editor access checks on node content (node `validate` stays structural and runs only on editor saves). Sync, re-map, adopt and system publish are system writes: no permission check, validator mode `"system"`, `origin: "system"` on publish, no build trigger, no `validate` calls.
- Storage: only new fields on the private models `navMenuSyncState`, `navMenuGroupRequest`, `navMenuGroupOwner`, `navMenuGroup` and new entries with derived ids. No CMS storage key or format changes (DDB / DDB-ES formats are frozen; none is touched). Storage-form data never leaves a repository; transformers map new fields both ways.
- Sync modes: `manual`, `draft`, `publish`, `publishWhenTranslated` (default for new copies). Publishing modes are `publish` and `publishWhenTranslated` (`isPublishingMode`, Task 4).
- Copies: a copy is a menu whose settings record has `source` (the root's menu id). A copy has a non-empty `language` that differs from every other menu of its group, the root included. Clone of a copy clones its root. Copy title on clone = the root's title.
- Node ids in copies: clone keeps the source node ids (`sourceNodeId === id`); a node a sync adds takes the source id when no copy node (tombstones included) uses it, else `generateNodeId()` (Task 4).
- Pending publish (spec 5.3): the latest revision's `systemStamp` equals `pendingStamp` or `nextStamp`, and the published revision's `systemStamp` does not (or nothing is published). Flags that block `publishWhenTranslated`: `needsTranslation` or `missingTranslation` on any node that is not a tombstone.
- `syncHandledAt[copy]` stores the `syncRequestedAt[copy]` value the task handled (not the handling time), so a request that arrives during a sync stays pending. A forced sync is pending while `syncRequestedAt[copy] > (syncHandledAt[copy] ?? "")`; "sync recommended" while `syncSuggestedAt[copy] > (syncHandledAt[copy] ?? "")`. `adoptHandledAt` likewise stores the handled `adoptRequestedAt`.
- Tests: one file at a time, by path (`yarn test:ddb <path>`; `yarn test:os <path>` once where a task says so, OpenSearch runs locally; record the outcome). Type gate: `yarn check:test:types -p <package> --report cli` (0 errors), then `yarn build -p <package>`; build a changed dependency before the type gate of its importer. After `package.json` changes: `yarn > /dev/null 2>&1`, `node scripts/generateTsConfigsInPackages.js`, `yarn adio 2>&1 | tail -5`, `yarn webiny sync-dependencies 2>&1 | tail -5` (on stale workspace links: `yarn link-workspaces`, then repeat). Before each commit: `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5`; files under `__tests__/build/` are not formatted by `format:fix` (`.oxfmtrc.json` ignores `**/build/`): run `yarn oxfmt <file>` on them. Conventional Commits.
- Test node types: Task 5 adds `testPage` (`languageAware = true`, `mapToLanguage` from a mutable table `testPageTranslations`, data `{ pageId }`, watch id `testPage:<pageId>`) to `packages/navigation-menus/__tests__/helpers/buildNodeTypes.ts`; `testLink` stays non-language-aware.

## Review Focus

1. **A copy editor's save after a sync wrote the copy** is rejected with `NAVIGATION_MENU_STALE` cause `sync`; a client that sends `sourceNodeId`, `excludedFromSync: false` or `needsTranslation: true` cannot change them (Tasks 10, 15).
2. **Interrupted write order heals**: after step 1 only (`nextStamp` written) the next pass syncs again and the earlier pending publish survives; after step 2 (revision written) the next pass publishes; after step 3 the forced sync runs again and writes nothing (Task 15).
3. **Copy-only nodes are never dropped**: their source-linked parent disappears or becomes a list node → they move up with `movedBySync`, in order (Tasks 12, 26).
4. **Tombstones hold**: a source child added under a tombstoned node is not added; a tombstone removed by an editor save comes back; restore brings the node back on the next build (Tasks 10, 12, 17).
5. **Mode switches stop automatic publishing**: an editor unpublish or rollback of a `publish` copy switches it to `draft`, and the next build does not publish the latest revision (Tasks 16, 26).
6. **`publishWhenTranslated` never publishes with flags** and publishes once an editor save clears the last flag (Tasks 14, 26).
7. **OpenSearch lag right after clone or detach**: a root delete right after a clone is still blocked; a clone right after another clone of the same language is rejected (Tasks 7, 8; `yarn test:os`).

---

### Task 1: Stale error says who saved and when (plan 1 follow-up)

**Files:**
- Modify: `packages/navigation-menus/src/api/domain/errors.ts:92-105` (`NavigationMenuStaleError`), `features/StaleMenuGuard/{abstractions.ts,StaleMenuGuard.ts}`, `features/GetMenu/abstractions.ts` + `GetMenuRepository.ts` (output gains `latestSavedBy`), callers `UpdateMenuUseCase`, `PublishMenuUseCase`, `UnpublishMenuUseCase`
- Test: `packages/navigation-menus/__tests__/useCases/updateMenu.test.ts`, `__tests__/graphql/menus.test.ts`

**Interfaces:**
- Produces:

```ts
export interface NavigationMenuStaleErrorData { cause: "sync" | "editor"; savedBy?: string | null; savedOn?: string; }
export interface MenuLastSave { savedBy: string | null; savedOn: string; }   // domain/MenuEditToken.ts
StaleMenuGuard.check(current: MenuEditToken, token: MenuEditToken, lastSave: MenuLastSave): Result<void, NavigationMenuStaleError>
GetMenuRepositoryOutput.latestSavedBy: NavigationMenuIdentity   // of the latest revision, whichever revision was requested
```

  `savedBy` (display name) and `savedOn` are set for cause `editor` only.

- [ ] **Step 1: Write the failing test:** editor B saves after editor A loaded → A's save fails with `data: { cause: "editor", savedBy: "<B's display name>", savedOn: <B's savedOn> }`; a stale publish and unpublish carry the same; cause `sync` has neither field; GraphQL returns the data. Run `yarn test:ddb packages/navigation-menus/__tests__/useCases/updateMenu.test.ts` — FAIL.
- [ ] **Step 2: Implement**; run both files — PASS; type gate `navigation-menus`.
- [ ] **Step 3: Commit** — `feat(navigation-menus): stale menu error names who saved and when`

---

### Task 2: Sync state fields and patch `update`

**Files:**
- Modify: `domain/NavigationMenuSyncState.ts`, `models/NavigationMenuSyncStateModel.ts` (text fields `lastSyncedSourceHash`, `pendingStamp`, `nextStamp`; datetime `adoptHandledAt`), `features/Transformers/NavigationMenuSyncStateTransformer/*`, `features/SyncStates/{abstractions.ts,SyncStateRepository.ts}` (replace `save` with `update`), every `save` caller (`BuildGroupTask.ts:471-481,555`)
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

- [ ] **Step 1: Write the failing test:** `update` creates a missing state; a patch with only `pendingStamp` keeps `systemWatchIds` and `lastSyncedSourceHash`; `null` clears; transformers round-trip every field. Run — FAIL.
- [ ] **Step 2: Implement**; switch both `BuildGroupTask` callers to `update(menuId, { systemWatchIds })`; run the new file, `transformers.test.ts`, `build/buildGroupTask.test.ts`, `build/watchTrigger.test.ts` — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): sync state fields with patch updates`

---

### Task 3: Request and owner sync fields; trigger input

**Files:**
- Modify: `domain/NavigationMenuGroupRequest.ts` (`syncRequestedAt`, `syncSuggestedAt`: maps menu id → ISO time, merged by patches), `domain/NavigationMenuGroupOwner.ts` (`syncHandledAt` merged; `syncErrors: Record<string, NavigationMenuBuildError>` merged, `null` removes), both models (text JSON fields), both transformers, `features/GroupRequests/GroupRequestRepository.ts`, `features/GroupOwners/GroupOwnerRepository.ts`, `features/TriggerGroupBuild/{abstractions.ts,TriggerGroupBuild.ts}` (`holdsPatch` checks the new maps too)
- Test: `__tests__/build/triggerGroupBuild.test.ts`, `__tests__/models/transformers.test.ts`

**Interfaces:**
- Produces: `TriggerGroupBuild.Input` gains `syncRequestedMenuIds?: string[]` and `syncSuggestedMenuIds?: string[]` (only with one group key; stored as `{ [id]: now }`); owner patch gains `syncHandledAt?: Record<string, string>` and `syncErrors?: Record<string, NavigationMenuBuildError | null>`.

- [ ] **Step 1: Write the failing test:** a trigger with `syncRequestedMenuIds: ["c1"]` stores `syncRequestedAt.c1`, keeps an earlier `syncRequestedAt.c2`; the racing-writes retry re-applies a dropped `syncRequestedAt`; owner `update` merges `syncHandledAt` and removes a `syncErrors` entry on `null`. Run `yarn test:ddb packages/navigation-menus/__tests__/build/triggerGroupBuild.test.ts` — FAIL.
- [ ] **Step 2: Implement**; run both files — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): sync request fields on group request and owner records`

---

### Task 4: Tree hashes, flags and stamps (pure)

**Files:**
- Create: `domain/menuTreeHash.ts`, `domain/nodeTextHash.ts`, `domain/translationFlags.ts`, `domain/isPublishPending.ts`, `domain/isPublishingMode.ts`, `domain/generateNodeId.ts`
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
```

- [ ] **Step 1: Write the failing test:** equal trees with different key order hash equal; a title change changes `nodeTextHash`, a non-translatable field change does not; counts skip a tombstone; `isPublishPending` for: stamp = `pendingStamp` and nothing published → true; = `nextStamp` → true; published revision has the same stamp → false; no state → false; `generateNodeId()` matches `NODE_ID_PATTERN`. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): tree hashes and translation flags for language copies`

---

### Task 5: Language mapper

**Files:**
- Create: `features/MenuLanguageMapper/{abstractions.ts,MenuLanguageMapper.ts,feature.ts}`; register
- Modify: `__tests__/helpers/buildNodeTypes.ts` (add `testPage`, `testPageTranslations`, reset in `resetBuildNodeTypeCalls`; register where `testLink` is registered)
- Test: `packages/navigation-menus/__tests__/copies/languageMapper.test.ts`

**Interfaces:**
- Produces:

```ts
/** Node id → data in the language; null = no equivalent. */
export type MappedNodeData = Map<string, Record<string, unknown> | null>;
MenuLanguageMapper.execute(nodes: NavigationMenuNode[], language: string): Promise<MappedNodeData>
```

  Groups `nodes` by type; one `mapToLanguage` call per registered type that has it (`forEachWithConcurrency`, limit 5); types without it and unknown types map to their data unchanged; a node a type does not return maps to `null`; a throwing type rejects the call (callers turn it into a persistence error or a sync error).

- [ ] **Step 1: Write the failing test:** three `testPage` nodes → one `mapToLanguage` call, a missing translation → `null`; `group`, `testLink` and an unknown type → data unchanged, no call; `[]` → no call; a throwing type rejects. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): batched language mapping of menu nodes`

---

### Task 6: Clone tree (pure)

**Files:**
- Create: `domain/cloneMenuTree.ts`, `domain/NodeTypeLookup.ts` (`export type NodeTypeLookup = (type: string) => INavigationNodeType | undefined;`)
- Test: `packages/navigation-menus/__tests__/copies/cloneMenuTree.test.ts`

**Interfaces:**
- Consumes: Task 4, Task 5 `MappedNodeData`.
- Produces:

```ts
export interface CloneMenuTreeInput { sourceTree: NavigationMenuNode[]; mapped: MappedNodeData; getType: NodeTypeLookup; translatableFieldIds: string[]; }
cloneMenuTree(input: CloneMenuTreeInput): NavigationMenuNode[]
```

  Spec 5.9 clone rules: every node keeps its id, gets `sourceNodeId = id` and `sourceTextHash`, and no other sync field; `data` = mapped data, or the source data with `missingTranslation: true` when the mapping is `null`; `needsTranslation: true` when the node has a non-empty title, a non-empty translatable field, a non-empty `overrides`, or no title and a known type that is not `languageAware` (not for `expandPlacement: "inline"`). Hidden nodes are copied as they are.

- [ ] **Step 1: Write the failing test:** a titled `group` → `needsTranslation`; a titleless `testPage` with a mapping → mapped data, no flag; a titleless `testPage` without one → source data, `missingTranslation`; a titleless `testLink` (not language-aware) → `needsTranslation`; the same as an inline list node → no flag; a node with `overrides` → flagged; every node has `sourceNodeId === id`. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): clone a menu tree into a language`

---

### Task 7: Group members, read consistently; root delete

**Files:**
- Create: `features/GroupMembers/{abstractions.ts,GroupMembersRepository.ts,feature.ts}`; register
- Modify: `features/DeleteMenu/DeleteMenuUseCase.ts` (the copies check uses `GroupMembers`)
- Test: `packages/navigation-menus/__tests__/useCases/deleteMenu.test.ts`

**Interfaces:**
- Produces: `GroupMembersRepository.execute(groupId: string): Promise<Result<NavigationMenuSettingsRecord[], NavigationMenuPersistenceError>>` — `listByGroup(groupId)` united with `getMany(Object.keys(request.touchedMenuIds))` of the group request (direct gets are consistent on OpenSearch, roadmap plan 1 note), filtered by `groupId === groupId`, unique by menu id.

- [ ] **Step 1: Write the failing test:** a decorator on `MenuSettingsRecordRepository.listByGroup` that hides a copy created through `createCopy` plus a trigger naming it (simulated index lag) → deleting the root still fails with `NAVIGATION_MENU_HAS_COPIES`; a copy whose record moved to another group (detached) is not counted. Run — FAIL.
- [ ] **Step 2: Implement**; run — PASS; then once `yarn test:os packages/navigation-menus/__tests__/useCases/deleteMenu.test.ts` (record the outcome); type gate.
- [ ] **Step 3: Commit** — `fix(navigation-menus): root delete sees copies the list index has not caught up with`

---

### Task 8: Clone use case

**Files:**
- Create: `features/CreateMenuCopy/{abstractions.ts,CreateMenuCopyUseCase.ts,schema.ts,feature.ts}`; register
- Modify: `domain/errors.ts` (`NavigationMenuLanguageTakenError`, code `NAVIGATION_MENU_LANGUAGE_TAKEN`, data `{ language, menuId }`; `NavigationMenuNotACopyError`, code `NAVIGATION_MENU_NOT_A_COPY`), `graphql/NavigationMenuSchema.ts` (`createMenuCopy`, input `NavigationMenuCopyInput { menuId, language, syncMode }`), `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/copies/createMenuCopy.test.ts`

**Interfaces:**
- Consumes: Tasks 4–7; `NodeFieldRegistry.list()` (translatable ids), `CreateMenuRepository`, `MenuSettingsRecordRepository.create`, `TriggerGroupBuild`, `NavigationMenuAfterCreateEvent`.
- Produces:

```ts
export interface CreateMenuCopyInput { menuId: string; language: string; syncMode?: NavigationMenuSyncMode; }
CreateMenuCopyUseCase.execute(input): Promise<Result<NavigationMenuWriteResult, CreateMenuCopyUseCase.Error>>
```

  GraphQL `createMenuCopy(input: NavigationMenuCopyInput!): NavigationMenuWriteResultResponse!`. Steps: `canCreate` (+ `canPublish` for a publishing mode, Decision 2); schema (`language` trimmed 1–35, `syncMode` enum, default `publishWhenTranslated`); the menu's record → its group → the root (`group.rootMenuId`); the root's published revision, else its latest; `GroupMembers` + `ListLatestMenusRepository` → a language already used in the group, the root's included → `NavigationMenuLanguageTakenError`; `MenuLanguageMapper` + `cloneMenuTree`; create the menu (title of the root, `language`, cloned tree); create the record `{ menuId, groupId, source: rootMenuId, syncMode, editorWatchIds, clonedSourceHash: menuTreeHash(<cloned-from tree>), adoptRequestedAt: now for a publishing mode }`; publish `NavigationMenuAfterCreateEvent`; `TriggerGroupBuild({ groupKeys: [groupId], touchedMenuIds: [menuId] })`. No sync state write (spec 5.9). A mapper failure → `NavigationMenuPersistenceError.from(error)`, nothing written.

- [ ] **Step 1: Write the failing test:** cloning the root into `de` creates a copy in the root's group with mapped `testPage` data, `sourceNodeId` on every node, the record fields above and a triggered group; cloning a copy clones its root (`source` = root id); `de` again → `NAVIGATION_MENU_LANGUAGE_TAKEN` (also when the first `de` copy is hidden from `listByGroup`); the root's own language → taken; empty language → validation error; an unpublished root clones its latest revision; `publish` mode without publish permission → not authorized; menu settings of the root are not copied. Run — FAIL.
- [ ] **Step 2: Implement**; run — PASS; once with `yarn test:os` (record); type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): clone a menu into another language`

---

### Task 9: Clone preflight

**Files:**
- Create: `features/PreviewMenuCopy/{abstractions.ts,PreviewMenuCopyUseCase.ts,feature.ts}`; register
- Modify: `graphql/NavigationMenuSchema.ts` (`previewMenuCopy(menuId: ID!, language: String!): NavigationMenuCopyPreviewResponse!`), `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/copies/previewMenuCopy.test.ts`

**Interfaces:**
- Produces: `PreviewMenuCopyUseCase.execute({ menuId, language }) → Result<MenuCopyPreview, …>` with `MenuCopyPreview { nodes: number; mapped: number; missingTranslation: number; needsTranslation: number; languageTaken: boolean }`: a dry run of Task 8's read, map and clone steps (`mapped` = nodes of `languageAware` types with an equivalent); `canRead`; writes nothing.

- [ ] **Step 1: Write the failing test:** counts for a tree with two mappable `testPage` nodes (one without translation), a group and a `testLink`; `languageTaken` for an existing language; no record or menu is created. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): clone preflight for a language`

---

### Task 10: Sync fields on editor saves (Decision 1)

**Files:**
- Create: `domain/mergeEditorSyncFields.ts`
- Modify: `features/UpdateMenu/UpdateMenuUseCase.ts` (read the record once; merge before validation; trigger for `publishWhenTranslated`), `features/CreateMenu/CreateMenuUseCase.ts` (strip: a new root has no sync fields)
- Test: `packages/navigation-menus/__tests__/copies/mergeEditorSyncFields.test.ts` (pure), `__tests__/useCases/updateMenu.test.ts`

**Interfaces:**
- Consumes: Task 4.
- Produces:

```ts
export interface MergeEditorSyncFieldsInput { tree: NavigationMenuNode[]; previousTree: NavigationMenuNode[]; isCopy: boolean; translatableFieldIds: string[]; }
mergeEditorSyncFields(input: MergeEditorSyncFieldsInput): NavigationMenuNode[]
```

  Rules of Decision 1. A removed source-linked node becomes `{ ...previousNode, excludedFromSync: true, children: [] }` without flags, appended to its previous parent's children when that parent is still in the tree, else to the root level; only the topmost removed source-linked node of a removed subtree gets one. A node counts as moved when its parent id or its index among its siblings changed. `isCopy: false` → every sync field and every tombstone (with its subtree) is removed.
  `UpdateMenuUseCase`: `isCopy = !!record.source`; when the record's mode is `publishWhenTranslated`, `countTranslationFlags` of the previous latest tree was > 0 and of the saved tree is 0 → `TriggerGroupBuild({ groupKeys: [record.groupId], touchedMenuIds: [menuId] })` after the write (a build that finds nothing pending is harmless).

- [ ] **Step 1: Write the failing tests:** pure — client `sourceNodeId` / `sourceTextHash` ignored; `needsTranslation: true` on a node that had none ignored, `false` clears; a title edit clears `needsTranslation` and `sourceTitleBefore`, a data edit clears `missingTranslation`; a move clears `movedBySync` and `changedBySync`; removing a linked node with a linked and a copy-only child gives one tombstone without children; a removed tombstone comes back; a new node loses sync fields; `isCopy: false` strips fields and drops tombstones. Use case — saving a `publishWhenTranslated` copy that clears its last flag triggers its group; a save that leaves a flag does not. Run both — FAIL.
- [ ] **Step 2: Implement**; run both, plus `useCases/createMenu.test.ts` — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): server-owned sync fields on editor saves`

---

### Task 11: System write path

**Files:**
- Create: `features/WriteMenuBySystem/{abstractions.ts,WriteMenuBySystemUseCase.ts,WriteMenuBySystemRepository.ts,feature.ts}`, `features/SystemPublishMenu/{abstractions.ts,SystemPublishMenuUseCase.ts,feature.ts}`; register
- Test: `packages/navigation-menus/__tests__/copies/systemWrites.test.ts`

**Interfaces:**
- Produces:

```ts
export interface WriteMenuBySystemInput { menuId: string; tree?: NavigationMenuNode[]; systemStamp: string; }
WriteMenuBySystemUseCase.execute(input): Promise<Result<NavigationMenu, NavigationMenuValidationError | NavigationMenuNotFoundError | NavigationMenuPersistenceError>>
SystemPublishMenuUseCase.execute(revisionId: string): Promise<Result<NavigationMenu, NavigationMenuNotFoundError | NavigationMenuPersistenceError>>
```

  Internal, no permission check. `WriteMenuBySystem`: a given tree is checked by `MenuTreeValidator` mode `"system"` (issues → validation error, nothing written); the repository is `UpdateMenuRepository`'s write rule (latest unlocked draft in place, else a new revision from the latest) and also writes `systemStamp`; no event, no settings-record write (`editorWatchIds` are editor-owned). `SystemPublishMenu`: `PublishMenuRepository` then `NavigationMenuAfterPublishEvent({ menu, origin: "system", isRollback: false })`, which `OnMenuPublished` ignores.

- [ ] **Step 1: Write the failing test:** writing into an unlocked draft keeps the version and sets the stamp; into a published latest creates version 2 with tree and stamp; a later editor save keeps the stamp (`UpdateMenuRepository` merge); a tree with 25 list nodes and depth 12 is accepted (system mode), a duplicate node id is rejected; an identity without permissions can write and publish; system publish triggers no build (`NoopTaskService.triggered` unchanged). Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): system write and publish path for language copies`

---

### Task 12: Sync tree (pure)

**Files:**
- Create: `domain/syncCopyTree.ts`
- Test: `packages/navigation-menus/__tests__/copies/syncCopyTree.test.ts`

**Interfaces:**
- Consumes: Tasks 4, 6.
- Produces:

```ts
export interface SyncCopyTreeInput {
    sourceTree: NavigationMenuNode[];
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

  Rules (spec 5.6, 5.9), output in source order: a source node under a tombstone (matched by `sourceNodeId`) is skipped with its subtree; a linked copy node takes the source's structure position, `type`, mapped `data` (`null` → source data + `missingTranslation`; non-null clears it), `openIn`, `expandPlacement`, `hidden` and non-translatable extensions, and keeps its `title`, translatable extensions and `overrides` (on a type change only the override keys the new type lists); a source text change (`nodeTextHash` ≠ `sourceTextHash`) sets `needsTranslation`, `sourceTitleBefore` (the previous source title, when known and different) and the new `sourceTextHash`; a new source node arrives with the source's title, extensions and overrides, `needsTranslation`, and the source id or `createNodeId()`; a linked node whose source node is gone is removed; copy-only nodes stay after the sibling they followed (first, when they had none) when their parent survives and can take children, else move up to the nearest surviving ancestor that can, right after the branch they came from, or to the root level, with `movedBySync`; tombstones stay in their parent, or at the root level when it is gone; task-only repair: a node whose type needs a title and has none takes the source title and `needsTranslation`. Every node sync added, moved, re-targeted or re-flagged gets `changedBySync`. `changed` = the result differs from `copyTree` (`deepEqual`).

- [ ] **Step 1: Write the failing test:** a translated title survives a source data change and the node gets `changedBySync`; a source title change flags `needsTranslation` with `sourceTitleBefore`; a new source node arrives flagged; a source node removed; a source reorder is followed; a copy-only node under a removed source parent moves up, in place, with `movedBySync`; a copy-only child of a node that became a list node moves out right after it; a new source child under a tombstone is not added; a titleless copy node of a type that now needs a title gets the source title; mapping `null` keeps source data with `missingTranslation`; a source id already used in the copy gets a new id; syncing the result again with the same input reports `changed: false`. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): sync a language copy's tree from its source`

---

### Task 13: Re-map (pure)

**Files:**
- Create: `domain/remapCopyTree.ts`
- Test: `packages/navigation-menus/__tests__/copies/remapCopyTree.test.ts`

**Interfaces:**
- Produces:

```ts
export interface RemapCopyTreeInput { copyTree: NavigationMenuNode[]; sourceTree: NavigationMenuNode[]; deadNodeIds: string[]; }
/** Source nodes to map: linked to a copy node with `missingTranslation` or a dead target, not tombstoned. */
remapCandidates(input: RemapCopyTreeInput): NavigationMenuNode[]
remapCopyTree(input: RemapCopyTreeInput, mapped: MappedNodeData): CopyTreeChange
```

  Dead target = the copy node id has an issue with code `notLive` in the copy's last build `nodeIssues`. A non-null mapping replaces `data`, clears `missingTranslation`, sets `changedBySync`; `null` leaves the node as it is (a dead target stays dead).

- [ ] **Step 1: Write the failing test:** a `missingTranslation` node with a new mapping is re-targeted and cleared; a dead node without an equivalent stays; a tombstone is never a candidate; a node whose source node is gone is not a candidate; nothing to do → `changed: false`. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): re-map missing and dead copy targets`

---

### Task 14: Sync step in the build task — state, adopt, pending publish

**Files:**
- Create: `features/SyncGroupCopies/{abstractions.ts,SyncGroupCopies.ts,feature.ts}`; register
- Modify: `features/BuildGroupTask/BuildGroupTask.ts` (call the step in `runPass`; build from its `published`; `systemWatchIds` add the watch ids of `writtenTrees[menuId]`)
- Test: `packages/navigation-menus/__tests__/build/copySync.test.ts`

**Interfaces:**
- Consumes: Tasks 2–4, 11; `ListLatestMenusRepository`, `GroupOwnerRepository`.
- Produces:

```ts
export interface SyncGroupCopiesInput {
    groupKey: string; ownerToken: string;
    records: NavigationMenuSettingsRecord[];       // menus of the pass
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
    states: NavigationMenuSyncState[];
    /** Menu id → tree of the revision written in this pass. */
    writtenTrees: Record<string, NavigationMenuNode[]>;
}
SyncGroupCopies.execute(input): Promise<Result<SyncGroupCopiesOutput, NavigationMenuPersistenceError>>
```

  `runPass` order: all reads (group, builds, settings, records, published, latest of unpublished, candidate builds, states) → `SyncGroupCopies` → keys from the returned `published`, slug-conflict check, build, cleanup (keys move below the step). Per copy (records with `source`), in menu id order: a missing state is created with `lastSyncedSourceHash = record.clonedSourceHash`; adopt pending (Global Constraints, publishing mode) → one write with a new stamp (`randomUUID()`) in the write order of spec 5.9 — (1) `nextStamp`, (2) `WriteMenuBySystem` without a tree, (3) `pendingStamp = stamp`, `nextStamp: null`, `adoptHandledAt`, `systemWatchIds` ∪ the written tree's; then publish: `publish` mode with a pending publish, or `publishWhenTranslated` with a pending publish and no flags → `SystemPublishMenu(latest.id)`. The owner record is re-read before steps (1) and (2) and before a publish; not ours → `released`. One copy's failure (a write fails) is recorded in owner `syncErrors[menuId]` and the step goes on; a copy that finishes without error clears its entry. `isCloseToTimeout()` after a copy → `continue` (a rerun is idempotent through the stamps and `adoptHandledAt`). One `ListLatestMenusRepository` call for all copies.

- [ ] **Step 1: Write the failing test** (`runBuildTask`, test node types, copies through `CreateMenuCopyUseCase`): a `publish` clone is published by the first build with source-language text and its build exists; a `publishWhenTranslated` clone with flags is not published; clearing its flags by an editor save triggers, and the build publishes it; a `draft` clone is never published; a `publish` copy whose latest is locked gets a new revision; the system publish adds no group request (`requestId` unchanged); a rerun of the pass writes nothing new; a failing `WriteMenuBySystem` (decorator) records `syncErrors` and the root still builds. Run `yarn test:ddb packages/navigation-menus/__tests__/build/copySync.test.ts` — FAIL.
- [ ] **Step 2: Implement**; run it, `build/buildGroupTask.test.ts`, `build/lifecycleTriggers.test.ts` — PASS; `yarn oxfmt` the build test; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): build task adopts and publishes language copies`

---

### Task 15: Sync step — sync, forced sync, re-map

**Files:**
- Create: `features/MenuRevisionTrees/{abstractions.ts,MenuRevisionTreesRepository.ts,feature.ts}` (all revisions of a menu with their trees, one read; implemented like `DeleteMenuRevisionRepository.listRevisions`)
- Modify: `features/SyncGroupCopies/SyncGroupCopies.ts`
- Test: `packages/navigation-menus/__tests__/build/copySync.test.ts`

**Interfaces:**
- Consumes: Tasks 5, 12, 13; Decision 3.
- Produces (behaviour of the step, per copy; the root is the source and must have a published revision, else nothing below runs and a forced sync stays pending):
  - `forced` = forced sync pending; `sync` = `forced`, or mode ≠ `manual` and `menuTreeHash(source.tree) !== state.lastSyncedSourceHash`; `remap` = `forced` or mode ≠ `manual`.
  - Mapping: one `MenuLanguageMapper` call — all source nodes outside tombstoned subtrees when `sync`, else `remapCandidates` (none → no call). `previousSourceTree` from `MenuRevisionTrees` (one read of the root's revisions per pass, only when some copy syncs).
  - Tree: `syncCopyTree` (when `sync`) then `remapCopyTree` (when `remap`, dead ids from the copy's build `nodeIssues`). Adopt, sync or re-map that changed the tree → one write in the spec order with that tree; in `manual` / `draft` mode steps (1) and the `pendingStamp` part of (3) are skipped. A sync that changed nothing writes only `lastSyncedSourceHash`. Step (4): `owners.update(groupKey, { syncHandledAt: { [copy]: requestedAt } }, ownerToken)` after a forced sync. `WriteMenuBySystem` validation issues or a mapper failure → `syncErrors[menuId]`, no write, the hash is not advanced.
  - Publish as Task 14.

- [ ] **Step 1: Write the failing test:** publishing the root with a renamed node and a new node syncs a `publish` copy (translated titles kept, the renamed node flagged with "was" title, the new node flagged) and publishes it; a `publishWhenTranslated` copy gets the change in its draft and stays as it was live; a `manual` copy is untouched until `syncRequestedAt` is set (trigger input), then synced into its draft, not published, and `syncHandledAt` equals the request time; a forced sync with an unpublished root stays pending; publishing a `testPage` translation (`testPageTranslations`) and rebuilding re-maps a `missingTranslation` node of a `draft` copy; crash healing (decorators on `WriteMenuBySystemRepository` and `SyncStateRepository.update` that fail once): after step (1) the next pass syncs and publishes, after step (2) the next pass publishes without a second revision, after step (3) a forced sync runs again and writes no revision; an editor token loaded before the sync is rejected with cause `sync`. Run — FAIL.
- [ ] **Step 2: Implement**; run `build/copySync.test.ts`, `build/buildGroupTask.test.ts` — PASS; `yarn oxfmt` the build test; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): build task syncs and re-maps language copies`

---

### Task 16: Mode switches

**Files:**
- Create: `features/ChangeMenuSyncMode/{abstractions.ts,ChangeMenuSyncModeUseCase.ts,schema.ts,feature.ts}`; register
- Modify: `domain/MenuEditToken.ts` (`NavigationMenuWriteResult.syncModeChanged?: NavigationMenuSyncMode`), `features/UnpublishMenu/UnpublishMenuUseCase.ts`, `features/PublishMenu/PublishMenuUseCase.ts` (editor origin), `graphql/NavigationMenuSchema.ts` (`changeMenuSyncMode(menuId: ID!, syncMode: String!): NavigationMenuRecordResponse!`; `NavigationMenuWriteResult.syncModeChanged: String`), `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/copies/syncMode.test.ts`

**Interfaces:**
- Produces: `ChangeMenuSyncModeUseCase.execute({ menuId, syncMode }) → Result<NavigationMenuSettingsRecord, …>`: `canEdit` (+ `canPublish` into a publishing mode, Decision 2); not a copy → `NavigationMenuNotACopyError`; same mode → no write; into a publishing mode → `adoptRequestedAt = now` and `TriggerGroupBuild({ groupKeys: [groupId], touchedMenuIds: [menuId] })`; other modes → record only. An editor unpublish of a copy in a publishing mode, and an editor publish of a revision that is not the latest (rollback), set `syncMode: "draft"` in the same request and return `syncModeChanged: "draft"`.

- [ ] **Step 1: Write the failing test:** switching `draft` → `publish` sets `adoptRequestedAt` and triggers, and the next build publishes the latest; switching back to `draft` triggers nothing; a root → not a copy; unpublishing a `publish` copy returns `syncModeChanged: "draft"` and the next build does not republish it; a rollback publish does the same; unpublishing a `draft` copy returns no `syncModeChanged`. Run — FAIL.
- [ ] **Step 2: Implement**; run it and `useCases/publishMenu.test.ts` — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): language copy sync mode switches`

---

### Task 17: Sync now, restore from source, revision delete

**Files:**
- Create: `features/SyncMenuCopy/{abstractions.ts,SyncMenuCopyUseCase.ts,feature.ts}`, `features/RestoreMenuNodes/{abstractions.ts,RestoreMenuNodesUseCase.ts,schema.ts,feature.ts}`, `features/BuildTriggers/OnMenuRevisionDeleted.ts`; register
- Modify: `graphql/NavigationMenuSchema.ts` (`syncMenuCopy(menuId: ID!): NavigationMenuBooleanResponse!`, `restoreMenuNodes(menuId: ID!, nodeIds: [ID!]!, token: NavigationMenuEditTokenInput!): NavigationMenuWriteResultResponse!`), `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/copies/forcedSync.test.ts`

**Interfaces:**
- Produces:
  - `SyncMenuCopyUseCase.execute(menuId)`: `canEdit`; copy only; `TriggerGroupBuild({ groupKeys: [groupId], touchedMenuIds: [menuId], syncRequestedMenuIds: [menuId] })`.
  - `RestoreMenuNodesUseCase.execute({ menuId, nodeIds, token })`: `canEdit`; copy only; stale guard (Task 1); every id must be a tombstone of the latest tree (else validation error at `nodes.<id>`); the tombstones are removed and the tree is written through `UpdateMenuRepository` (not `UpdateMenuUseCase`, whose merge would restore them), `editorWatchIds` updated, then the trigger of `syncMenuCopy`. Returns the write result.
  - `OnMenuRevisionDeleted` (on `NavigationMenuRevisionAfterDeleteEvent`): copy in `manual` mode → trigger with `syncSuggestedMenuIds`; other modes → `syncRequestedMenuIds`; roots → nothing. Errors are logged, like the other `BuildTriggers` handlers.

- [ ] **Step 1: Write the failing test:** "Sync now" on a `draft` copy whose root has not changed still writes the source's changes the copy lacks (a tombstone restored meanwhile); restoring a tombstone brings the node back after the next build; restoring a non-tombstone id fails; deleting a revision of a `publish` copy requests a forced sync; of a `manual` copy sets `syncSuggestedAt` and no forced sync. Run — FAIL.
- [ ] **Step 2: Implement**; run — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): sync now, restore from source and revision delete for copies`

---

### Task 18: Copies overview

**Files:**
- Create: `features/GetMenuCopies/{abstractions.ts,GetMenuCopiesUseCase.ts,feature.ts}`; register
- Modify: `graphql/NavigationMenuSchema.ts` (`getMenuCopies(menuId: ID!): NavigationMenuCopiesResponse!`), `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/copies/getMenuCopies.test.ts`

**Interfaces:**
- Produces:

```ts
export interface MenuCopyStatus {
    menuId: string; title: string; language?: string; status: NavigationMenuStatus; syncMode: NavigationMenuSyncMode;
    sourceHasChanges: boolean;   // root published and its hash ≠ lastSyncedSourceHash
    syncPending: boolean; syncRecommended: boolean; publishPending: boolean;
    flags: TranslationFlagCounts; syncError?: NavigationMenuBuildError;
}
export interface MenuCopies { rootMenuId: string; copies: MenuCopyStatus[]; }
GetMenuCopiesUseCase.execute(menuId: string): Promise<Result<MenuCopies, …>>
```

  `canRead`; works from the root or any copy; reads: `GroupMembers`, latest and published revisions (one call each), sync states, request, owner.

- [ ] **Step 1: Write the failing test:** after a root publish a `manual` copy shows `sourceHasChanges`; after "Sync now" and a build it does not; a revision delete on it shows `syncRecommended`; a `publishWhenTranslated` copy with two flagged nodes shows the counts and `publishPending`. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): language copies overview`

---

### Task 19: What changed since the last sync

**Files:**
- Create: `domain/diffSourceChanges.ts`, `features/GetMenuSourceChanges/{abstractions.ts,GetMenuSourceChangesUseCase.ts,feature.ts}`; register
- Modify: `graphql/NavigationMenuSchema.ts` (`getMenuSourceChanges(menuId: ID!): NavigationMenuSourceChangesResponse!`), `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/copies/sourceChanges.test.ts`

**Interfaces:**
- Produces:

```ts
export type MenuSourceChangeKind = "added" | "moved" | "renamed" | "relinked" | "removed";
export interface MenuSourceChange { kind: MenuSourceChangeKind; sourceNodeId: string; nodeId?: string; title?: string; }
diffSourceChanges(input: DiffSourceChangesInput): MenuSourceChange[]   // input: sourceTree, copyTree, mapped, translatableFieldIds
```

  Source published tree against the copy's latest tree, matched by `sourceNodeId`: `added` = a source node with no linked copy node, outside tombstoned subtrees; `removed` = a linked copy node whose source node is gone; `moved` = the linked parent or the index among linked siblings differs; `renamed` = `nodeTextHash(source) ≠ sourceTextHash`; `relinked` = mapped source data differs from the copy's data (nodes with `missingTranslation` skipped). `title` is the source title. The use case: `canRead`; copy only; no published root → `[]`; one `MenuLanguageMapper` call.

- [ ] **Step 1: Write the failing test:** one change of each kind; a tombstoned subtree reports nothing; an unchanged copy reports `[]`. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): what changed in the source since the last sync`

---

### Task 20: Detach and slug check

**Files:**
- Create: `features/DetachMenuCopy/{abstractions.ts,DetachMenuCopyUseCase.ts,schema.ts,feature.ts}`, `features/CheckMenuSlug/{abstractions.ts,CheckMenuSlugUseCase.ts,feature.ts}`; register
- Modify: `graphql/NavigationMenuSchema.ts` (`detachMenuCopy(menuId: ID!, slug: String!): NavigationMenuGroupResponse!`, `checkMenuSlug(slug: String!, groupId: ID): NavigationMenuSlugCheckResponse!`), `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/copies/detach.test.ts`, `__tests__/useCases/checkMenuSlug.test.ts`

**Interfaces:**
- Produces:
  - `DetachMenuCopyUseCase.execute({ menuId, slug }) → Result<NavigationMenuGroup, …>`: `canEdit`; copy only; `MenuSlugSchema`; slug free as in `CreateMenuUseCase` (`findBySlug` — a group whose id is `menuId` counts as free, so a retry after a half-done detach passes — and `builds.listBySlug`); `groups.create({ groupId: menuId, rootMenuId: menuId, slug })`; then `settingsRecords.update(menuId, { groupId: menuId, source: null, syncMode: null, clonedSourceHash: null, adoptRequestedAt: null })` (the record is the retry anchor, written last); then `TriggerGroupBuild` for the old group (no menus named) and for the new one (`touchedMenuIds: [menuId]`). Tombstones and sync fields go on the next editor save (Task 10).
  - `CheckMenuSlugUseCase.execute({ slug, groupId? }) → Result<MenuSlugCheck, …>` with `MenuSlugCheck { available: boolean; takenBy?: MenuSlugOwner }`, `MenuSlugOwner { groupId: string; rootMenuId: string; title: string }`; `canRead`; invalid slug → validation error; the slug of `groupId` itself is available; a build held by another group counts as taken (`takenBy` from that build's group, title of its root's latest revision).

- [ ] **Step 1: Write the failing test:** detach moves the copy into its own group with the new slug, both groups are triggered, the old group's build removes the copy's build under the old slug and the new group builds it under the new slug; a taken slug fails; a root → not a copy; detaching twice with the same slug (retry) succeeds; `checkMenuSlug` reports a free slug, a taken one with the other menu's title, and the own group's slug as available. Run both — FAIL.
- [ ] **Step 2: Implement**; run — PASS; `yarn test:os` once for `detach.test.ts` (record); type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): detach a language copy and check slugs`

---

### Task 21: One language per group in the build; orphan sync states

**Files:**
- Modify: `features/BuildGroupTask/BuildGroupTask.ts` (key computation), `features/RebuildAllTask/RebuildAllTask.ts:290-318`
- Test: `__tests__/build/buildGroupTask.test.ts`, `__tests__/build/rebuildAll.test.ts`

**Interfaces:**
- Produces: two published menus of one group with the same build key (a clone race) → the root wins, else the earlier `createdOn`, else the lower menu id; the other is not built and gets `buildErrors[menuId] = { message: "Another menu of this group has the same language." }`. Rebuild all: orphan builds that another group has since taken (not `stillOrphaned`) still lose their menu's sync state when that menu has no settings record (one `settingsRecords.getMany` of their menu ids, roadmap plan 3 note).

- [ ] **Step 1: Write the failing test:** two published `de` copies written through `createCopy` → one build, the other menu's error; a deleted root's orphan build taken by a new group → the old menu's sync state is deleted, the new group's build stays. Run both — FAIL.
- [ ] **Step 2: Implement**; run — PASS; `yarn oxfmt` both build tests; type gate.
- [ ] **Step 3: Commit** — `fix(navigation-menus): one language per group in builds; clean up orphan sync states`

---

### Task 22: Duplicate — records

**Files:**
- Modify: `domain/NavigationMenuGroup.ts` + model + transformer (`duplicating` boolean, default false; `duplicateOf` text; `duplicateTaskId` text), `features/MenuGroups/{abstractions.ts,MenuGroupRepository.ts}` (`update(groupId, patch: NavigationMenuGroupPatch)`), `features/CreateMenu/{abstractions.ts,CreateMenuRepository.ts}` (optional `id`, `settings`; `CreateEntryDataFactory` accepts an id matching `/^([a-zA-Z0-9])([a-zA-Z0-9-]+)([a-zA-Z0-9])$/`, `CreateEntryDataFactory.ts:92-102`), `features/ChangeMenuSlug/ChangeMenuSlugUseCase.ts` (a `duplicating` group → `NavigationMenuDuplicatingError`, code `NAVIGATION_MENU_DUPLICATING`; Decision 5), `graphql/NavigationMenuSchema.ts` (`NavigationMenuGroup.duplicating: Boolean!`, `NavigationMenuListItem.duplicating: Boolean!`), `features/ListMenus/*` (item field)
- Create: `domain/duplicateMenuId.ts` (`duplicateMenuId(oldMenuId: string, newGroupId: string): string` — first 24 hex of SHA-256 of `<oldMenuId>\n<newGroupId>`)
- Test: `__tests__/useCases/changeMenuSlug.test.ts`, `__tests__/models/transformers.test.ts`, `__tests__/copies/duplicateRecords.test.ts`

**Interfaces:**
- Produces: `MenuGroupRepository.update(groupId, { duplicating?, duplicateTaskId? })`; `CreateMenuRepository.Input` gains `id?: string`, `settings?: Record<string, unknown>`; `duplicateMenuId`.

- [ ] **Step 1: Write the failing test:** a menu created with a given id gets that entry id and its settings; `duplicateMenuId` is stable and differs per group; a slug change of a duplicating group fails; list items and groups expose `duplicating`. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): records for duplicating a menu group`

---

### Task 23: Duplicate — task

**Files:**
- Create: `features/DuplicateGroupTask/{DuplicateGroupTask.ts,types.ts,feature.ts}` (task id `navigationMenusDuplicateGroup` in `domain/constants.ts`); register
- Test: `packages/navigation-menus/__tests__/copies/duplicateGroupTask.test.ts` (run the handler like `runBuildTask`)

**Interfaces:**
- Consumes: Task 22, `GroupMembers`, `ListLatestMenusRepository`, `MenuSettingsRecordRepository`.
- Produces: input `DuplicateGroupTaskInput { groupId: string; rootTitle: string }` (the new group; the new root's title from Task 24). Reads the new group (`duplicateOf`), the old group's members and their latest revisions, and which derived menus and records already exist (one `ListLatestMenusRepository` and one `getMany` call). Creates the missing ones, root first: menu id = the new group id for the old root, `duplicateMenuId(oldId, newGroupId)` for copies; title (`rootTitle` for the root, the copy's own for copies), language, tree and menu settings as they are, unpublished; record `{ groupId: new, source: <new root id> for copies, syncMode, editorWatchIds }` without `clonedSourceHash` and `adoptRequestedAt`. Then `groups.update(newGroupId, { duplicating: false })`. Returns `continue` near the timeout and on storage failures (rerun continues where it stopped); `maxIterations` 50.

- [ ] **Step 1: Write the failing test:** a root with a `publish` copy (with a tombstone) is duplicated: new root and copy exist unpublished, the copy's record points at the new root with the same mode, the tombstone is kept, `duplicating` is cleared; a run that fails after the root (decorator) and runs again creates only the copy; publishing the new root and building syncs and publishes the new copy. Run — FAIL.
- [ ] **Step 2: Implement.** **Step 3: Run** — PASS; type gate.
- [ ] **Step 4: Commit** — `feat(navigation-menus): background task duplicating a menu group`

---

### Task 24: Duplicate — request, retry, status

**Files:**
- Create: `features/DuplicateMenuGroup/{abstractions.ts,DuplicateMenuGroupUseCase.ts,schema.ts,feature.ts}`, `features/RetryMenuGroupDuplicate/{abstractions.ts,RetryMenuGroupDuplicateUseCase.ts,feature.ts}`, `features/GetMenuGroupDuplicateStatus/{abstractions.ts,GetMenuGroupDuplicateStatusUseCase.ts,feature.ts}`; register
- Modify: `graphql/NavigationMenuSchema.ts` (`duplicateMenuGroup(menuId: ID!, slug: String!, title: String!): NavigationMenuGroupResponse!`, `retryMenuGroupDuplicate(groupId: ID!): NavigationMenuBooleanResponse!`, `getMenuGroupDuplicateStatus(groupId: ID!): NavigationMenuDuplicateStatusResponse!`), `__tests__/graphql/menuQueries.ts`
- Test: `packages/navigation-menus/__tests__/copies/duplicateMenuGroup.test.ts`

**Interfaces:**
- Produces:
  - `DuplicateMenuGroupUseCase.execute({ menuId, slug, title })`: `canCreate`; the menu's group; slug free (as Task 20); new group id = a fresh CMS entry id (`mdbid()` from `@webiny/utils`); `groups.create({ groupId, rootMenuId: groupId, slug, duplicating: true, duplicateOf: oldGroupId })`; task triggered through `TaskService` with `{ groupId, rootTitle: title }` (Task 23's input); `groups.update(groupId, { duplicateTaskId })`.
  - `RetryMenuGroupDuplicateUseCase.execute(groupId)`: `canCreate`; the group must be `duplicating` and its task not active (`BuildTaskStatus`); triggers a new task and stores its id. An active task → no-op `true`.
  - `GetMenuGroupDuplicateStatusUseCase.execute(groupId) → MenuGroupDuplicateStatus { duplicating: boolean; running: boolean; created: number; total: number }` (`created` / `total` = `GroupMembers` of the new / old group); `canRead`.

- [ ] **Step 1: Write the failing test:** duplicate returns a `duplicating` group and starts one task (`NoopTaskService.triggered`); a taken slug fails; status during the run reports `running` and counts; retry with an inactive task starts a new one, with an active task does nothing; a group that is not duplicating → validation error. Run — FAIL.
- [ ] **Step 2: Implement**; run it and `duplicateGroupTask.test.ts` — PASS; type gate.
- [ ] **Step 3: Commit** — `feat(navigation-menus): duplicate a menu group under a new slug`

---

### Task 25: Page lists into the default language (Decision 4)

**Files:**
- Modify: `packages/navigation-menus-wb/src/api/domain/rewritePageListWherePaths.ts` (input gains `defaultCode?: string`), `src/api/nodeTypes/WbPageListNodeType.ts:134-174` (pass the default language's code)
- Test: `packages/navigation-menus-wb/__tests__/wbPageListNodeType.test.ts`

**Interfaces:**
- Produces: target language = `defaultCode` → a leading supported code is removed (`/de/blog/` → `/blog/`, `/de` → `/`, `/blog/` unchanged); otherwise `PagePath.setLanguageCode` as today; the 200-character guard stays.

- [ ] **Step 1: Write the failing test:** with languages `en` (default) and `de`, mapping `{ path_startsWith: "/de/blog/" }` to `en` gives `/blog/`, to `de` from `/blog/` gives `/de/blog/`; nested `OR` too. Run `yarn test:ddb packages/navigation-menus-wb/__tests__/wbPageListNodeType.test.ts` — FAIL.
- [ ] **Step 2: Implement**; run — PASS; build `navigation-menus-wb`, type gate.
- [ ] **Step 3: Commit** — `fix(navigation-menus-wb): page lists copied into the default language drop the language prefix`

---

### Task 26: End-to-end language copies

**Files:**
- Test: `packages/navigation-menus/__tests__/build/languageCopies.test.ts`, `packages/navigation-menus-wb/__tests__/build/languageCopies.test.ts`

- [ ] **Step 1: Write the tests.** Navigation menus (test types): root `en` (slug `main`) with a group holding a `testPage` and a `testLink`, published; clone `de` (`publishWhenTranslated`) and `fr` (`publish`); build → `fr` live with `en` titles, `de` not live; mark `de` translated (editor save) → triggered, built, live; editor deletes a source node in `de` (tombstone), root renames a node, adds a child under the deleted node and removes the parent of a `de` copy-only node, root published → build: `de` keeps translations, flags the renamed node, does not add the tombstoned child, moves the copy-only node up, stays live with its previous build until translated; `fr` publishes the change; unpublish `fr` → mode `draft`, next root publish does not publish `fr`; detach `fr` with slug `menu-fr` → website reads `menu-fr` / `fr` and no longer `main` / `fr`; delete the root → fails until `de` is deleted. Website Builder bridge: root `en` menu with a `wbPage` (root page) and a `wbPageList` (`path_startsWith: "/blog/"`); clone `de` → the `wbPage` node points at the published `de` translation, the list at `/de/blog/`; a page without translation gives `missingTranslation`; publishing its translation and rebuilding re-maps it; a `de` root cloned into `en` (default) lists `/blog/` pages (Task 25).
- [ ] **Step 2: Run** each file — fix what fails within the plan's tasks; PASS; `yarn test:os` once for both (record); `yarn oxfmt` both; type gates.
- [ ] **Step 3: Commit** — `test(navigation-menus): end-to-end language copies`

---

### Task 27: Checks, roadmap, spec

**Files:**
- Modify: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` (plan 6 status; notes for plan 7: the GraphQL operations of Tasks 8, 9, 16–20, 24 and their shapes; `syncModeChanged`; stale error data; `getMenuCopies` drives the copies drawer and "n to translate" — the menu list itself has no translation counts yet; the brief's "Sync activity" tab has no API and goes to the designer; Decisions 1–5 as taken; OpenSearch outcomes; deferred items below)
- Modify: `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` (5.3: new record fields, `syncErrors`, duplicate fields and derived ids, task clears `duplicating`; 5.6/5.9: editor-save ownership, tombstones from deletions, restore mutation, `sourceTitleBefore` source, node ids in copies, one write per copy per pass; 5.7 WB: default-language rule)

- [ ] **Step 1:** `yarn adio 2>&1 | tail -5`, `yarn check-ts-configs 2>&1 | tail -5`, builds of `api-core`, `navigation-menus`, `navigation-menus-wb`, `navigation-menus-cms`, type gates for each; rerun every test file this plan touched, one at a time; the Global Constraints greps are empty.
- [ ] **Step 2:** Update the roadmap and the spec.
- [ ] **Step 3: Commit** — `docs: navigation menus plan 6 outcome`

---

## Roadmap notes for plan 6 and where they are handled

- Sync writes publish with `origin: "system"` and trigger no build (plan 3 note): Task 11. Build task gains the sync steps of spec 5.11 step 3: Tasks 14, 15. Request / owner records gain `syncRequestedAt`, `syncSuggestedAt`, `syncHandledAt` through `update` patches: Task 3. Detach, clone and mode switches call `TriggerGroupBuild`, Detach both groups: Tasks 8, 16, 20.
- Sync state gets a patch `update` before new fields; it holds only `systemWatchIds` until plan 6: Task 2. Orphan sync-state cleanup in "Rebuild all": Task 21. One language per group: Tasks 8 (request) and 21 (build).
- Sync needs its own write path (`UpdateMenuRepository` never writes `systemStamp`; validator mode `"system"` and `NavigationMenuStorageInput.systemStamp` are ready): Task 11. Which sync fields the server keeps on editor saves: Task 10 (Decision 1).
- OpenSearch eventual consistency: root delete — Task 7 (`GroupMembers` adds the request's touched menus, read by id); clone language check — Task 8. **Deferred:** a double-submitted create (or detach / duplicate) with the same slug on OpenSearch. The build-side slug conflict check (`BuildGroupTask.ts:398-419`) already stops the second group from overwriting a build and flags it for the editor; a slug reservation record would need its own rename, detach, duplicate and delete protocol. Revisit if it shows up in practice.
- `mapToLanguage` has no caller yet: Task 5 (`MenuLanguageMapper`), used by clone, preflight, sync, re-map and the diff. The "copy a list into the source language" prefix problem: Task 25 (Decision 4). CMS types return data unchanged (plan 5 note): nothing changes in `navigation-menus-cms`; their titleless nodes are flagged by the generic `languageAware = false` rule (Task 6).
- Picked URL templates are checked again at resolve time (plan 5 note): sync copies `overrides` only into new nodes; templates there are re-checked by the existing resolve rule, no task needed.
- `NavigationMenuStaleError` with `savedBy` / `savedOn` (plan 1 follow-up before plan 7): Task 1.
- Slug lock and slug change while unlocked already exist (plans 1 and 3, `MenuGroupSlugLock`, `ChangeMenuSlugUseCase`); plan 6 adds only the as-you-type check (brief, section 10): Task 20.
- Not plan 6 and left where they are: OpenSearch staleness of list reads (build pipeline, plans 4 and 5 notes); `o-` / `r-` records of deleted groups and "Rebuild all" batch size (plan 3 "Later"); list preview endpoint (plan 7); more sync modes (spec 5.9, "may come later").
