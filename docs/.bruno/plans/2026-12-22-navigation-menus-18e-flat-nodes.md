# Navigation menus plan 18e: flat node storage

Read `2026-12-22-navigation-menus-18-overview.md` first: its Global Constraints apply. Spec section 5. No behaviour change: existing assertions on trees stay as they are.

### Task 12: Flat list and tree, one helper

**Files:**
- Create: `src/api/domain/FlatNodes.ts`, `src/api/domain/StoredNavigationMenu.ts`, `src/api/domain/StoredMenuReader.ts`
- Test: `__tests__/domain/flatNodes.test.ts`

**Interfaces:**
- Produces:

```ts
interface TreeNode<T> { id: string; children: T[] }
type FlatNode<T> = Omit<T, "children"> & { parentId: string | null };
/** Depth-first; siblings keep their order. */
class FlatNodes {
    static flatten<T extends TreeNode<T>>(tree: T[]): FlatNode<T>[];
    /** Throws on a duplicate id, an unknown parent or a circular parent. TypeScript cannot follow the generic here: one commented cast is allowed in this method. */
    static toTree<T extends TreeNode<T>>(nodes: FlatNode<T>[]): T[];
}
type StoredNavigationMenuNode = FlatNode<NavigationMenuNode>;
interface StoredNavigationMenu extends Omit<NavigationMenu, "tree"> { nodes: StoredNavigationMenuNode[] }
class StoredMenuReader {
    static toMenu(stored: StoredNavigationMenu): Result<NavigationMenu, NavigationMenuPersistenceError>;
    static toMenus(stored: StoredNavigationMenu[]): Result<NavigationMenu[], NavigationMenuPersistenceError>;
}
```

- [ ] **Step 1: Write the failing tests**

```ts
const tree = [node("a", [node("b", [node("c")]), node("d")]), node("e")];
expect(FlatNodes.flatten(tree).map(n => [n.id, n.parentId])).toEqual([["a", null], ["b", "a"], ["c", "b"], ["d", "a"], ["e", null]]);
expect(FlatNodes.flatten(tree).every(n => !("children" in n))).toBe(true);
expect(FlatNodes.toTree(FlatNodes.flatten(tree))).toEqual(tree);
```

  Also: a child listed before its parent still lands under it; an empty list; every optional node field survives; no `parentId` key in the tree; `toMenu` returns a failed `Result` with `NavigationMenuPersistenceError` for an unknown parent, two nodes that are each other's parent, and a duplicate id.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/domain/flatNodes.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement**, linear in the number of nodes: index by id, attach to parents, then count the nodes reachable from the top; fewer than stored means a circle.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(navigation-menus): flat node list helper`

### Task 13: Revisions are stored flat

**Files:**
- Modify: `src/api/models/NavigationMenuModel.ts` (`tree` → `nodes`, still compressed text), `src/api/domain/NavigationMenu.ts` (`NavigationMenuValues.nodes`, `NavigationMenuStorageInput.nodes?: StoredNavigationMenuNode[]`)
- Modify: `src/api/features/Transformers/NavigationMenuTransformer/{abstractions,NavigationMenuTransformer}.ts`
- Modify: the writers `CreateMenuRepository`, `UpdateMenuRepository` and the use cases that call them
- Modify (they call `CreateMenuRepository` or `UpdateMenuRepository` with `tree`; not type-checked, the tree would be dropped silently): `__tests__/helpers/menus.ts` (`createCopy`), `__tests__/copies/{duplicateRecords,duplicateGroupTask,detach,forcedSync}.test.ts`, `__tests__/build/copySync.test.ts`, `__tests__/useCases/{menuSettings,codeChanges.measure,listMenuSummaries.measure}.test.ts`; `__tests__/useCases/publishMenu.test.ts` (`writeTree` calls `toUpdateValues({ tree })`; pass `nodes: FlatNodes.flatten(tree)`); find the rest with `rg "(Create|Update)MenuRepository|toUpdateValues|toCreateValues|toStorage" packages/navigation-menus*/__tests__`
- Test: `__tests__/models/transformers.test.ts`, `__tests__/useCases/{createMenu,updateMenu}.test.ts`

**Interfaces:**
- Consumes: Task 12.
- Produces: `NavigationMenuTransformer.toStoredMenu(entry): StoredNavigationMenu`. `fromStorage(entry): NavigationMenu` stays until Task 15 and builds its tree from `toStoredMenu`; it throws `NavigationMenuPersistenceError` on corrupt nodes. Write use cases pass `nodes: FlatNodes.flatten(tree)`.

- [ ] **Step 1: Write the failing tests:** the stored entry's `values.nodes` parses to a list with `parentId` and without `children`; the entry has no `tree` value; `toStoredMenu` returns `nodes` as stored; a menu read back has the same tree.
- [ ] **Step 2: Run** the files. Expected: FAIL.
- [ ] **Step 3: Implement.** In `publishMenu.test.ts`, `"rejects a structurally invalid tree for the editor origin"` stores two nodes with one id, which can no longer be read as a tree. Store one node with a malformed id (`"bad id"`, code `invalidId`) instead and keep expecting `ValidationError`. Real menus never hold duplicate ids: `MenuTreeValidator` rejects them in every mode.
- [ ] **Step 4: Run** all files listed above, `__tests__/copies/systemWrites.test.ts` and `__tests__/graphql/menus.test.ts` on `ddb`, `os`, `sql`. Expected: PASS.
- [ ] **Step 5: Commit** `refactor(navigation-menus): store menu nodes as a flat list`

### Task 14: Single-menu repositories return what is stored

**Files:**
- Modify: `GetMenuRepository`, `CreateMenuRepository`, `UpdateMenuRepository`, `PublishMenuRepository`, `UnpublishMenuRepository`, `DeleteMenuRevisionRepository`, `ListMenuRevisionsRepository` with their abstractions, and their callers (`rg "<Name>Repository" packages/navigation-menus/src/api`)
- Test: the existing tests of those use cases; `__tests__/useCases/permissions.test.ts`

**Interfaces:**
- Consumes: `StoredMenuReader`, `toStoredMenu`.
- Produces: these repositories return `StoredNavigationMenu`. Use cases, tasks and events still give `NavigationMenu`.

- [ ] **Step 1: Write the failing test** in `updateMenu.test.ts`: `"events carry the tree"`: `menu` and `original` of the after-update event and `menu` of the after-publish event have their trees and no `nodes` key.
- [ ] **Step 2: Change the return types** to `StoredNavigationMenu` and run the type check. Expected: errors at every caller that reads `tree` or passes the menu on; that list is the work.
- [ ] **Step 3: Implement.** Each caller converts once with `StoredMenuReader.toMenu` and returns its failure. A caller that needs no tree does not convert. The test helper `createCopy` keeps returning a `NavigationMenu`.
- [ ] **Step 4: Run** every test file of the changed use cases on `ddb`, `os`, `sql`. Expected: PASS.
- [ ] **Step 5: Commit** `refactor(navigation-menus): menu repositories return stored nodes`

### Task 15: List repositories return what is stored

**Files:**
- Modify: `ListMenusRepository`, `ListLatestMenusRepository`, `ListPublishedMenusRepository`, `MenuRevisionTreesRepository` with their abstractions, and their callers (build task, `SyncGroupCopies`, `SyncCopyInBuild`, copies, duplicate, detach, summaries, code changes, build status)
- Create: `src/api/domain/RevisionTreeSearch.ts`
- Modify: `NavigationMenuTransformer` (remove `fromStorage`)
- Test: the existing tests of those features; `__tests__/copies/revisionTreeSearch.test.ts` (new); `__tests__/models/transformers.test.ts` (calls `fromStorage`); `__tests__/build/copySync.test.ts:197` (its `MenuRevisionTreesRepository` decorator implements `listRevisions`); `packages/navigation-menus-wb/__tests__/build/languageCopies.test.ts:105` (reads `.tree` from `ListLatestMenusRepository`)

**Interfaces:**
- Consumes: Task 14.
- Produces: `MenuRevisionTreesRepository.listRevisions(menuId: string): Promise<Result<StoredNavigationMenu[], NavigationMenuPersistenceError>>`, newest first, replacing `findByTreeHashes`; `RevisionTreeSearch.byHashes(revisions: NavigationMenu[], hashes: string[]): Map<string, NavigationMenuNode[]>` with today's rule (source tree, newest revision wins).

- [ ] **Step 1: Write the failing test** for `RevisionTreeSearch.byHashes`: two revisions with the same hash → the newest one's tree; an unknown hash is absent; no hashes → an empty map.
- [ ] **Step 2: Run** it. Expected: FAIL.
- [ ] **Step 3: Change the return types**, use the type errors as the list of callers, and convert once per caller with `StoredMenuReader.toMenus`. `SyncGroupCopies` still reads the revisions only when a hash is wanted.
- [ ] **Step 4: Remove `fromStorage`** and run the type check, then `rg "resolve\(NavigationMenuTransformer\)" -A4 packages/navigation-menus*/__tests__` for test users.
- [ ] **Step 5: Run** the test files under `__tests__/{build,copies,useCases,graphql,models}` and the `build` tests of the cms and wb packages one at a time on `ddb`, then the changed ones on `os` and `sql`. Expected: PASS.
- [ ] **Step 6: Commit** `refactor(navigation-menus): list repositories return stored nodes`

### Task 16: Build records are stored flat

**Files:**
- Modify: `src/api/domain/NavigationMenuBuild.ts`, `src/api/models/NavigationMenuBuildModel.ts`, `NavigationMenuBuildTransformer.ts`, `BuildGroupTask.ts` (`builds.save`), `src/api/features/GetWebsiteMenu/GetWebsiteMenuUseCase.ts`
- Modify (fixtures or reads with `resolvedTree`): `__tests__/records/buildRecords.test.ts`, `__tests__/graphql/build.test.ts`, `__tests__/build/{rebuildAll,lifecycleTriggers,copySync}.test.ts`, `__tests__/copies/detach.test.ts`, `__tests__/useCases/{checkMenuSlug,codeChanges,codeChanges.measure,listMenuSummaries.measure}.test.ts`; find the rest with `rg resolvedTree packages/navigation-menus*/`
- Test: `__tests__/graphql/websiteMenu.test.ts`, `__tests__/models/transformers.test.ts`, `__tests__/build/buildGroupTask.test.ts`

**Interfaces:**
- Consumes: `FlatNodes` (Task 12).
- Produces: `NavigationMenuBuild.resolvedNodes: FlatNode<ResolvedNavigationNode>[]`, replacing `resolvedTree`.

- [ ] **Step 1: Write the failing tests:** the stored build's nodes are a flat list with `parentId`; `getWebsiteMenu` returns the same nested nodes as before, list nodes' generated children included; corrupt stored nodes give the use case's persistence error; the transformer reads a record without the field as `[]` (a bare parse would fail every build and make "Rebuild all" useless).
- [ ] **Step 2: Run** the files. Expected: FAIL.
- [ ] **Step 3: Implement**, reading with `MenuStoredJson.parse(entry.values.resolvedNodes, "resolvedNodes", [])`. In tests that read `build.resolvedTree`, compare `FlatNodes.toTree(build.resolvedNodes)` with the same expected tree.
- [ ] **Step 4: Run** all files listed above on `ddb`, `os`, `sql`, and the build tests of the cms and wb packages on `ddb`. Expected: PASS.
- [ ] **Step 5: Commit** `refactor(navigation-menus): store built menus as a flat list`
