# Navigation menus plan 18c: target titles, API

Read `2026-12-22-navigation-menus-18-overview.md` first: its Global Constraints apply. Spec section 4.

### Task 7: `targetTitle` on a node, never a change by itself

**Files:**
- Modify: `src/api/contracts/NodeType/types.ts` (`NavigationMenuNode`), `src/api/features/MenuTreeValidator/MenuTreeValidator.ts` (`nodeShapeSchema`)
- Modify: `src/api/domain/{MenuTree,MenuTreeHash,EditorSyncFieldsMerger,LinkedCopyNodeSynchronizer,CopyTreeSynchronizer,CopyTreeRemapper}.ts`
- Test: `__tests__/domain/{MenuTree,copyDomain}.test.ts`, `__tests__/copies/{EditorSyncFieldsMerger,CopyTreeSynchronizer,CopyTreeRemapper}.test.ts`, `__tests__/tree/validator.test.ts`, `__tests__/useCases/updateMenu.test.ts`

**Interfaces:**
- Produces: `NavigationMenuNode.targetTitle?: string` (`/** The target's title when it was picked. Display only. */`); `MenuTree.withoutTargetTitles(tree: NavigationMenuNode[]): NavigationMenuNode[]`, a copy without the key at any depth.

- [ ] **Step 1: Write the failing tests**
  - validator accepts a string `targetTitle`, rejects a number.
  - `updateMenu`: a tree saved with `targetTitle: "About us"` comes back with it from `GetMenuUseCase`.
  - `MenuTreeHash.from(tree)` is equal for two trees that differ only in `targetTitle`, also on a nested node.
  - `MenuTree.toSourceTree` keeps `targetTitle`.
  - `EditorSyncFieldsMerger.merge`: a save where only `targetTitle` differs keeps `changedBySync` and `movedBySync`.
  - `CopyTreeSynchronizer.sync` and `CopyTreeRemapper.remap`: a tree that differs only in `targetTitle` gives `changed: false` and sets no `changedBySync`.
- [ ] **Step 2: Run** each file with `yarn test:ddb`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** The hash and both `changed` comparisons go through `MenuTree.withoutTargetTitles`; the two per-node comparisons (`contentWithoutSync`, `contentOf`) leave the key out.
- [ ] **Step 4: Run** the files on `ddb`, `os`, `sql`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(navigation-menus): nodes can keep their target's title`

### Task 8: Language copies take the right target title

**Files:**
- Modify: `src/api/contracts/NodeType/types.ts` (`NavigationNodeLanguageMapping`), `src/api/domain/MappedNodeData.ts`, `src/api/features/MenuLanguageMapper/MenuLanguageMapper.ts`
- Create: `src/api/domain/CopyTargetTitle.ts`
- Modify: `src/api/domain/{MenuTreeCloner,LinkedCopyNodeSynchronizer,CopyTreeRemapper}.ts` and every other reader of `MappedNodeData`
- Modify: `packages/navigation-menus-wb/src/api/nodeTypes/WbPageNodeType.ts:78-108`
- Test: `__tests__/copies/{MenuTreeCloner,CopyTreeSynchronizer,CopyTreeRemapper,MenuSourceChanges,languageMapper}.test.ts` (their `MappedNodeData` fixtures change shape), `packages/navigation-menus-wb/__tests__/wbPageNodeType.test.ts`

**Interfaces:**
- Consumes: `NavigationMenuNode.targetTitle` (Task 7).
- Produces:

```ts
export interface NavigationNodeLanguageMapping { nodeId: string; data: Record<string, unknown> | null; /** The mapped target's title. */ title?: string }
export interface MappedNode { data: Record<string, unknown>; title?: string }
/** Source node id → the node in the language; null = no equivalent. */
export type MappedNodeData = Map<string, MappedNode | null>;
class CopyTargetTitle { /** The copy node's `targetTitle`; undefined = none. */ static of(sourceNode: NavigationMenuNode, mapped: MappedNode | null | undefined): string | undefined }
```

Rule in `CopyTargetTitle.of`: `mapped` null or absent, or `mapped.data` equal to the source's data (`MenuValue.equals`) → the source's `targetTitle`; otherwise `mapped.title`.

- [ ] **Step 1: Write the failing tests.** For clone, linked sync and re-map, source `{ data: { entryId: "en" }, targetTitle: "About us" }`:
  - mapped to other data with title `"Über uns"` → copy has `"Über uns"`
  - mapped to other data without a title → copy has no `targetTitle` key
  - mapped to equal data → `"About us"`
  - mapped to `null` → `"About us"` and `missingTranslation: true` (the re-map leaves such a node as it is)
  - `WbPageNodeType.mapToLanguage` returns the translated page's `title`; `CmsEntryNodeType` and `CmsModelNodeType` stay unchanged.
- [ ] **Step 2: Run** each file. Expected: FAIL.
- [ ] **Step 3: Implement.** A node type without `mapToLanguage` maps to `{ data: node.data }`.
- [ ] **Step 4: Run** the files plus `__tests__/copies/createMenuCopy.test.ts`, `__tests__/build/copySync.test.ts` and `packages/navigation-menus-wb/__tests__/build/languageCopies.test.ts` on `ddb`, `os`, `sql`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(navigation-menus): language copies carry target titles`

### Task 9: Builds store target titles; the build status returns them

**Files:**
- Modify: `src/api/domain/{resolvedMenu,NodeTypeGroups,NavigationMenuBuild,MenuBuildStatus}.ts`
- Modify: `src/api/features/MenuBuilder/{abstractions,MenuBuilder}.ts`, `src/api/features/BuildGroupTask/BuildGroupTask.ts` (`builds.save`)
- Modify: `src/api/models/NavigationMenuBuildModel.ts`, `NavigationMenuBuildTransformer.ts`, `src/api/features/GetMenuBuildStatusBySystem/GetMenuBuildStatusBySystemUseCase.ts`, `src/api/graphql/NavigationBuildSchema.ts`
- Test: `__tests__/build/menuBuilder.test.ts`, `__tests__/records/buildRecords.test.ts` (its fixture gets `targetTitles`), `__tests__/useCases/buildStatus.test.ts`, `__tests__/graphql/{build,websiteMenu}.test.ts`

**Interfaces:**
- Produces:

```ts
export interface NavigationTargetTitle { type: string; data: Record<string, unknown>; title: string }
/** Node id → the title of the target the node had when it was built. */
export type NavigationTargetTitles = Record<string, NavigationTargetTitle>;
MenuBuilderOutput.targetTitles: NavigationTargetTitles
NavigationMenuBuild.targetTitles: string            // stored JSON, "{}" when absent; parsed only by the build status
MenuBuildStatus.targetTitles: NavigationTargetTitles // {} without a build
NodeTypeGroups.addForTitle(nodeType, node): void     // resolved with the others, never expanded
```

GraphQL: `NavigationMenuBuildStatus.targetTitles: JSON!`.

- [ ] **Step 1: Write the failing tests**
  - `menuBuilder`: `"keeps the target's title of a node with its own title"`, `"keeps the title of a live node without a URL"` (still absent from `nodes`), `"has no title for a target that is not live"`.
  - `menuBuilder`: `"resolves hidden nodes for their title only"`: a hidden page node with a visible child, and a hidden list node → both page titles in `targetTitles`; no hidden node in `nodes`, `nodeIssues` or `generatedWatchIds`; `resolve` called once per type; `expand` not called for the hidden list.
  - `buildStatus`: returns `targetTitles` of the requested menu's build, `{}` without one, and makes no more repository calls than before; corrupt stored titles give a failed `Result`, not a throw.
  - `websiteMenu`: the response has no target titles.
- [ ] **Step 2: Run** each file. Expected: FAIL.
- [ ] **Step 3: Implement.** `MenuBuilder` walks hidden subtrees with `addForTitle`, skipping `excludedFromSync` and unknown types without issues. `targetTitles` gets one entry per resolution with a non-empty `title`. The build status parses with `MenuStoredJson.parse(stored, "targetTitles", {})`, which throws on invalid JSON: catch it and return the failed `Result`.
- [ ] **Step 4: Run** the files plus `buildGroupTask.test.ts` on `ddb`, `os`, `sql`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(navigation-menus): builds keep their targets' titles`
