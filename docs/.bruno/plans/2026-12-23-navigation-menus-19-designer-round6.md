# Plan 19: Language copies drawer, designer answers round 6

Answers: `docs/.bruno/specs/2026-12-23-navigation-menus-designer-answers-round6.md`. Paths are relative to `packages/navigation-menus/`. Line numbers are as of `a2d3be610b`.

Rules for every task: tests to a minimum (extend the named cases, one test per behaviour, no repeats across layers); admin-ui components and existing Tailwind tokens only; comments never cite plans or answers; read `ai-context/code-style` first.

## Task 1: `feat(navigation-menus): list changed settings of a copy's source`

What the sync copies from the source and the list does not report today: node type, visibility, open-in, placement and custom fields (`src/api/domain/LinkedCopyNodeSynchronizer.ts:39-56`). The copy's overrides stay as they are on a sync, so changed overrides of the original are not reported.

`src/api/domain/MenuSourceChanges.ts`:
- `MenuSourceChangeKind` gets `"settings"`. `MenuSourceChange` gets two optional fields, set only for that kind:
  - `settings?: MenuNodeSetting[]`, where `MenuNodeSetting` is `"type" | "expandPlacement" | "openIn" | "hidden"`, in that order (form order);
  - `fieldIds?: string[]`, the changed custom fields, in registry order, then ids the registry does not know.
- New inputs: `previousSourceTree?` (the source at the copy's last sync) and `fieldIds` (every registry field id, for the order).
- For a linked node, after `relinked`, compare the source node with `previousSourceNode ?? copyNode`. An editor can change these settings in the copy itself, and such an edit is not a change of the original; the copy node is only the fallback when the previous revision is gone or was edited in place (a copy made from a root draft), which is a normal case.
  - Defaults are equal to absent values: `hidden` absent = false, `openIn` absent = `"self"`, `expandPlacement` absent = `"children"`.
  - Skip `expandPlacement` when the type changed: a type change clears it.
  - Compare non-translatable extensions with `MenuValue.equals` over the union of both nodes' keys, minus the translatable ones.
- Translatable text: `sourceTextHash` covers the title and the translatable fields together, so a mismatch alone does not say which changed.
  - Mismatch and the previous source node is known: `renamed` only when the title differs (`title ?? ""`, as `NodeTextHash`); each translatable field that differs goes to `fieldIds`; when neither differs, `renamed`.
  - Mismatch and no previous node: `renamed`, as today.
- `relinked` for a node with `missingTranslation` (skipped today at `:77-81`): report it when the source data differs from the previous source node's data, or from `copyNode.data` without one. A sync writes that data, so an empty list would be wrong.
- Emit one `settings` change when either list is not empty. Order for one node: moved, renamed, relinked, settings. A type change normally gives relinked and settings; that is right.

`src/api/features/GetMenuSourceChanges/`:
- The use case always finds `previousSourceTree`, as `SyncGroupCopies` does (`:145-165`): `SyncStateRepository.getMany([menuId])`, the hash `lastSyncedSourceHash ?? record.clonedSourceHash`, `ListStoredMenuRevisionsRepository.execute(rootMenuId)`, `StoredMenuReader.toMenus`, `RevisionTreeSearch.byHashes`. Two more reads, only when the user opens the list. No new abstraction for this wiring.
- A failed read fails the use case. A revision that is not found leaves the tree undefined.
- The output gets its own interface in `abstractions.ts` instead of the domain type: `fieldLabels` (the registry's labels, the id for an unknown field) instead of `fieldIds`.

`src/api/graphql/NavigationMenuSchema.ts:258`: `settings: [String!]`, `fieldLabels: [String!]`.

Tests:
- `__tests__/copies/MenuSourceChanges.test.ts`, domain: extend "reports one change of each kind…" with a node whose open-in and a non-translatable field changed; extend "skips relinked for nodes with missingTranslation…" with a retargeted one; one new case with a previous tree: a changed translatable field is a setting and not a rename, and a node hidden in the copy only is not listed.
- The use case test in the same file: change a **translatable** field, expect its label. Publish the root before the copy is created, otherwise the update overwrites the draft and only the fallback runs.
- `__tests__/graphql/copies.test.ts:297-307` asserts the whole object: add `settings: null, fieldLabels: null` and the fields in `menuQueries.ts`.

## Task 2: `feat(navigation-menus): language copy line and change list per design`

Data: `src/admin/domain/MenuSourceChange.ts` and `GetMenuSourceChangesGateway.ts` get the kind `settings` and the fields `settings` and `fieldLabels` (nullable).

`src/admin/domain/nodeSettingLabels.ts` (new): "Node type", "Show items", "Open in new tab", "Visible". Used by the list and by the form, which has them inline today (`TypeSelect.tsx:10`, `NodeFormPresenter.ts:53`, `CommonFields.tsx:25,35`). The list always says "Show items": the answer has no node type to pick "Show pages" or "Show entries".

`src/admin/presentation/LanguageCopies/CopyLine.ts`:
- One list row per node, grouped by `sourceNodeId` plus `nodeId` (two copy nodes can link to one removed source node), with one Tag per kind in the order Added, Moved, Renamed, Relinked, Settings changed, Removed. Rows keep the order in which their node first appears. `SourceChangeVm` becomes `{ key, title, description: string | null, tags: CopyTagVm[] }`.
- "Settings changed" uses the variant of the other neutral kinds (`neutral-muted`).
- `description`: the setting labels, then the field labels, joined with ", ". More than 3: the first three, then "and <n> more".
- "Original has changes" is not shown while the loaded list is empty (`state.items` loaded, length 0, no error), inside the existing manual-mode condition. The hash also changes when only a node the copy deleted, or only overrides, changed; the next sync brings nothing over then. `changes()` keeps depending on `copy.sourceHasChanges`, so the accordion stays. A re-read clears the loaded list and shows the tag again; that is accepted.

`components/CopyLineItem.tsx`:
- Row 1: the name, then "Sync now", "Open" and ⋯ in a group with `shrink-0`. `Tooltip` wraps its trigger in an `inline-block` span without a class prop, so for truncation put it in `<div className="grid grid-cols-1 min-w-0">` with a `Text as="div"` and `truncate`; check this in the browser with a long name.
- Row 2: status and other Tags, `flex flex-wrap gap-xs-plus` (6 px). Rows 1 and 2 share a wrapper with `gap-sm` (8 px); the outer `gap-sm-extra` (12 px) stays.
- Then progress, Select, the change list, the Alerts, as today.

`components/SourceChangesItem.tsx`: `description` on `List.Item`, all Tags of a row in `actions`.

Tests: in `CopyLine.test.ts` extend the case that covers the change list (grouping, tag order, more than three labels) and add one case for the hidden tag. No layout test. `LanguageCopiesPresenter.test.ts:668,750` asserts whole rows and needs the new shape; `MenuSourceChange` literals in the gateway and presenter tests need the new fields.

## Task 3: close out

- `yarn check:test:types -p navigation-menus --report cli`; `yarn test:ddb` for the touched test files; `yarn test:os` and `yarn test:sql` for `__tests__/copies/MenuSourceChanges.test.ts`.
- One scoped review of both commits.
- `yarn build`, deploy `api` and `admin` to dev, browser check with the menu `check18f Main` and its German copy: tag wrapping, "Settings changed" with a label, rename plus setting on one node.
- Roadmap status.
