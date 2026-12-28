# Navigation menus plan 18d: target titles, editor

Read `2026-12-22-navigation-menus-18-overview.md` first: its Global Constraints apply. Spec section 4. Admin paths start at `src/admin/`.

### Task 10: Picking a target stores its title

**Files:**
- Modify: `config/NodeDataFormProps.ts`, `domain/menuTree/EditorNode.ts`, `presentation/MenuEditor/components/DataForm.tsx`, `presentation/MenuEditor/NodeForm/{abstractions,NodeFormPresenter}.ts`, `presentation/MenuEditor/MenuEditorPresenter.ts` (`applyTypeChange`, `isDirty`)
- Modify: `packages/navigation-menus-cms/src/admin/ModelSelect.tsx`, `…/admin/nodeTypes/{CmsModelForm,CmsEntryForm}.tsx`, `…/admin/presentation/CmsEntryForm/*`, and other `ModelSelect` users (`CmsEntryListLeadForm.tsx`)
- Modify: `packages/navigation-menus-wb/src/admin/nodeTypes/WbPageForm.tsx`, `…/admin/presentation/WbPageForm/*`
- Test: `NodeFormPresenter.test.ts`, `MenuEditorPresenter.save.test.ts`, the tests next to the three forms; fix the presenters' `select` tests

**Interfaces:**
- Consumes: the API accepts `targetTitle` on nodes (Task 7).
- Produces:

```ts
EditorNode.targetTitle?: string
NodeDataFormProps.onChange: (data: Record<string, unknown>, targetTitle?: string | null) => void
INodeFormPresenter.setData(data: Record<string, unknown>, targetTitle?: string | null): void
ModelSelectProps.onChange(modelId: string, name: string | null): void
CmsEntryFormPresenter.select(value): { data: Partial<CmsEntryData>; title: string | null } | null   // WbPageFormPresenter the same with its data type
```

- [ ] **Step 1: Write the failing tests**
  - `NodeFormPresenter.test.ts`: `"stores the title with the picked data and drops it with other data"`: one `updateNode` call with both; data without a title drops it; equal data keeps it.
  - `NodeFormPresenter.test.ts`: `"a title loaded on open changes no node"`.
  - `MenuEditorPresenter.save.test.ts`: `isDirty` ignores `targetTitle`, and a save sends it (extend an existing save case).
  - The three form tests: extend the existing "picks a target" case with the second `onChange` argument; for `CmsEntryForm` also the model-only change without one.
- [ ] **Step 2: Run** each file with `yarn test:ddb <path>`. Expected: FAIL.
- [ ] **Step 3: Implement.** Document on `NodeDataFormProps.onChange` that a form of a link type passes the picked target's title, and that data without one clears the stored title. `onTargetTitle` keeps its job (the placeholder) and its doc comment.
- [ ] **Step 4: Run** the files and type check all three packages. Expected: PASS.
- [ ] **Step 5: Commit** `feat(navigation-menus): store the picked target's title on the node`

### Task 11: One label for a node, everywhere

**Files:**
- Create: `domain/menuTree/NodeLabels.ts`, `domain/menuTree/NodeLabels.test.ts`
- Modify: `domain/MenuBuildStatus.ts`, `features/GetMenuBuildStatus/getMenuBuildStatusSelection.ts`, `presentation/MenuEditor/BuildStatus/{abstractions,BuildStatusPresenter}.ts`
- Modify: `presentation/MenuEditor/{EditorHost,CopyEditorHost,MenuEditorPresenter,NodeSearch}.ts`, `NodeForm/{abstractions,NodeFormPresenter}.ts` (breadcrumb, loaded titles), `NodeTree/NodeTreePresenter.ts:299` (its own search), `abstractions.ts` (`MenuEditorPresenter.Interface`, which the row components and `NodeTreePresenter` use), `CopyEditor/CopyTombstones.ts`, `MenuSettings/MenuSettingsPresenter.ts:653`, `components/{NodeFormPanel,HandMadeRow}.tsx`, the tree row that renders the title, `domain/menuTree/UnsavedEdits.ts`
- Test: `NodeLabels.test.ts`, `MenuEditorPresenter.tree.test.ts`, `NodeTreePresenter`'s test

**Interfaces:**
- Consumes: `targetTitles` in the build status (Task 9), `EditorNode.targetTitle` (Task 10).
- Produces:

```ts
interface NodeLabelsInput {
    typeLabel: (type: string) => string;
    /** From the menu's build. */
    built: Record<string, { type: string; data: Record<string, unknown>; title: string }>;
    /** The title a form loaded in this session for the node's current type and data; "" without one. */
    loadedTitle: (node: EditorNode) => string;
}
class NodeLabels { static create(input: NodeLabelsInput): NodeLabels; of(node: EditorNode): string }
EditorHost.nodeLabel(node: EditorNode): string   // CopyEditorHost and MenuEditorPresenter.Interface the same; replaces the private nodeTitle
BuildStatusVm.targetTitles                       // the status's titles for every revision shown, unlike nodeIssues; {} without a status
```

Order in `of`: `node.title`; the built title when `type` and `data` equal the node's (`compareStructural`); `loadedTitle(node)`; `node.targetTitle`; `typeLabel(node.type)`. Blank text counts as empty.

Comparing `data`: drop `undefined` keys first (`compareStructural` counts them). Put the comparison in one place; `NodeFormPresenter` uses it too.

Loaded titles: `NodeFormPresenter` keeps `{ type, data, title }` per node instead of `{ type, title }`, and ignores an entry whose `data` is not the node's. `pick()` reports the title before `onChange`, so `setData(data, targetTitle)` stores the entry again with the new data.

- [ ] **Step 1: Write the failing tests**
  - `NodeLabels.test.ts`, one table test: each step of the order wins over the later ones; a built title of another `type` or `data` is ignored; key order and `undefined` keys do not matter.
  - `MenuEditorPresenter.tree.test.ts`: `"a finished build changes the label without unsaved changes"`.
  - `MenuEditorPresenter.tree.test.ts`: `"a retargeted node never shows its old target's title"`: once saved but not built, once through a quiet reload after its form was open.
  - `NodeTreePresenter` test: searching a target's title shows the tree.
  - No test per place that calls `nodeLabel`; Step 4 finds the ones that do not.
- [ ] **Step 2: Run** each file. Expected: FAIL.
- [ ] **Step 3: Implement.** Every listed place calls `nodeLabel`. A row whose own title is empty keeps its muted style. `NodeSearch.ids` takes `label: (node: EditorNode) => string` next to `typeLabel`.
- [ ] **Step 4: Check** `rg "title \|\| .*[tT]ypeLabel|title \? node\.title : " packages/navigation-menus/src/admin`. Expected: no result outside `NodeLabels.ts`.
- [ ] **Step 5: Run** the changed test files and the type check. Expected: PASS.
- [ ] **Step 6: Commit** `feat(navigation-menus): the editor shows target titles`
