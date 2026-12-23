# Plan 19: Language copies drawer, designer answers round 6

Answers: `docs/.bruno/specs/2026-12-23-navigation-menus-designer-answers-round6.md`. Paths are relative to `packages/navigation-menus/`. Line numbers are as of `a2d3be610b`.

Rules for every task: tests to a minimum (extend the named cases, one test per behaviour, no repeats across layers); admin-ui components and existing Tailwind tokens only; comments never cite plans or answers; read `ai-context/code-style` first.

## Task 1: `feat(navigation-menus): list changed settings of a copy's source`

What the sync copies from the source and the list does not report today: node type, visibility, open-in, placement and custom fields (`src/api/domain/LinkedCopyNodeSynchronizer.ts`). The copy's overrides stay as they are on a sync, so changed overrides of the original are not reported.

`src/api/domain/MenuSourceChanges.ts`:
- `MenuSourceChangeKind` gets `"settings"`. `MenuSourceChange` gets two optional fields, set only for that kind:
  - `settings?: MenuNodeSetting[]`, where `MenuNodeSetting` is `"type" | "expandPlacement" | "openIn" | "hidden"`, in that order (form order);
  - `fieldIds?: string[]`, the changed custom fields, in registry order, then ids the registry does not know.
- For a linked node, after `relinked`, compare source and copy node. Defaults are equal to absent values: `hidden` absent = false, `openIn` absent = `"self"`, `expandPlacement` absent = `"children"`. Compare non-translatable extensions with `MenuValue.equals` over the union of both nodes' keys, minus the translatable ones.
- Translatable text: `sourceTextHash` covers the title and the translatable fields together, so a mismatch alone does not say which changed. New optional input `previousSourceTree` (the source at the copy's last sync):
  - mismatch and the previous source node is known: `renamed` only when the title differs; each translatable field that differs goes to `fieldIds`; when neither differs, `renamed`;
  - mismatch and no previous node: `renamed`, as today.
- Emit one `settings` change when either list is not empty. Order for one node: moved, renamed, relinked, settings.

`src/api/features/GetMenuSourceChanges/GetMenuSourceChangesUseCase.ts`:
- Find `previousSourceTree` as `SyncGroupCopies` does (`:145-165`): the copy's `lastSyncedSourceHash ?? record.clonedSourceHash`, the root's revisions through `ListStoredMenuRevisionsRepository`, `RevisionTreeSearch.byHashes`. Two more reads, only when the user opens the list, and only when the registry has translatable fields.
- A failed read fails the use case. A revision that is not found leaves the tree undefined.
- Output for the API: `fieldLabels` instead of `fieldIds`, the registry's labels (the id for an unknown field).

`src/api/graphql/NavigationMenuSchema.ts:258`: `settings: [String!]`, `fieldLabels: [String!]`.

Tests: extend "reports one change of each kind…" in `__tests__/copies/MenuSourceChanges.test.ts` with a node whose open-in and a custom field changed; one new case for a changed translatable field with and without the previous tree. Extend the use case test in the same file with one custom field label. No GraphQL test beyond adding the fields to `__tests__/graphql/menuQueries.ts` if the existing copies test asserts the whole object.

## Task 2: `feat(navigation-menus): language copy line and change list per design`

Data: `src/admin/domain/MenuSourceChange.ts` and `GetMenuSourceChangesGateway.ts` get the kind `settings` and the fields `settings` and `fieldLabels` (nullable).

`src/admin/presentation/LanguageCopies/CopyLine.ts`:
- One list row per node (`sourceNodeId`), with one Tag per kind in the order Added, Moved, Renamed, Relinked, Settings changed, Removed. Rows keep the order in which their node first appears. `SourceChangeVm` becomes `{ key, title, description: string | null, tags: CopyTagVm[] }`.
- "Settings changed" uses the variant of the other neutral kinds (`neutral-muted`).
- `description`: the setting labels, then the field labels, joined with ", ". More than 3: the first three, then "and <n> more". Labels: "Node type", "Show items" or whatever `PLACEMENT_LABEL` in `NodeFormPresenter.ts` is, "Open in new tab", "Visible". Share the constants with the form instead of repeating the texts.
- "Original has changes" is not shown once the list has loaded without a change. The hash also changes when only a node the copy deleted, or only overrides, changed; the next sync brings nothing over then.

`components/CopyLineItem.tsx`:
- Row 1: the name (truncates, with a Tooltip), then "Sync now", "Open" and ⋯, which do not shrink.
- Row 2: status and other Tags, `flex flex-wrap`, 6 px gap (`gap-xs-plus`). 8 px (`gap-sm`) between rows 1 and 2, 12 px (`gap-sm-extra`) between the others.
- Then progress, Select, the change list, the Alerts, as today.

`components/SourceChangesItem.tsx`: `description` on `List.Item`, all Tags of a row in `actions`.

Tests: in `CopyLine.test.ts` extend the case that covers the change list (grouping, tag order, more than three labels) and add one case for the hidden tag. No layout test.

## Task 3: close out

- `yarn test:ddb` for the touched test files; `yarn test:os` and `yarn test:sql` for `__tests__/copies/MenuSourceChanges.test.ts`.
- One scoped review of both commits.
- `yarn build`, deploy `api` and `admin` to dev, browser check with the menu `check18f Main` and its German copy: tag wrapping, "Settings changed" with a label, rename plus setting on one node.
- Roadmap status.
