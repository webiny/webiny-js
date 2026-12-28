# Navigation menus: cheap rebuild on change, target titles in the editor, flat node storage

Date: 2026-12-22 (replaces the 2026-12-21 draft)
Packages: `@webiny/navigation-menus`, `@webiny/navigation-menus-cms`, `@webiny/navigation-menus-wb`

## Why

Three problems, found while building a demo menu and reading the code:

1. In the editor tree, a link node with an empty title shows its type name ("Website page", "CMS entry",
   "CMS model") instead of its target's title. Two page nodes in one group both read "Website page".
   The label is `node.title || typeLabel(node.type)`
   (`admin/presentation/MenuEditor/MenuEditorPresenter.ts:1810`).
2. When a page, entry or model is published or changed, finding the menus that use it runs list queries
   with filters (`editorWatchIds_in`, `systemWatchIds_in`). On DynamoDB-only storage a CMS list loads the
   whole model and filters in memory, so every such event reads every menu's record. A script that
   publishes 1000 entries runs that 1000 times. Several other navigation lookups have the same shape.
3. Menu nodes are stored as a nested tree. A flat list with `parentId` is easier to traverse and to find
   a node in.

Speed is the main concern throughout: nothing here may add a query per node, per menu save or per page
view, and learning which menus an event affects must not get slower with the number of menus.

## Goals

- An event on a page, entry or model costs one read by key to learn which menus use it; usually the
  answer is "none" and the handler stops.
- A burst of changes rebuilds each affected menu a few times, not once per change.
- The editor tree shows `title`, else the target's title, else the type name, with no extra query.
- Titles in the editor follow target changes within one build.
- Menu revisions and build records store nodes as a flat list.
- The navigation lookups listed in section 3 read by key instead of listing with an id filter.

## Non-goals

- Merging navigation models. The eight models stay split, so background writes never share a record
  with editor writes. One model is added (the watch record).
- Reacting to draft saves of pages or entries. Builds resolve published content only, so the events
  stay the publish-type ones handled today (plus model create, update and delete).
- A redirect node type.
- Data migration. Navigation menus are unreleased; stored formats change freely and existing dev menus
  are recreated.

## Anti-goals

- The system writing menu revisions to refresh titles (it would raise stale-save conflicts for editors
  and can disturb copy sync: see `StaleMenuGuard.ts:13-21`, `CopyPublish.ts:21`,
  `SyncCopyInBuild.ts:204-206`).
- Any fetch per node, or a title resolve on menu save or menu load.
- A filtered list query on the event path.

## Design

### 1. Watch records: which menu groups use this target

- One new model: a small record per watch id, naming the **group keys** to rebuild for that id. The watch
  ids are the ones node types produce today (`wbPage:<entryId>`, `wbPages:any`, `cms:entry:<id>`,
  `cms:model:<id>`, `cms:modelDef:<id>`). The storage id is derived from the watch id, the way
  `BuildRecordId` derives its id, so the record is read by key.
- **On an event:** `NavigationMenuWatchTrigger` does one get-by-ids for the event's watch ids and passes
  the group keys it finds to `TriggerGroupBuild`. Nothing found: it stops. A failed read is logged, as
  today.
- **Only the build task writes watch records.** Menu saves do not. This is enough because every change
  that matters live already starts a build (publish, unpublish, delete,
  revision delete of a copy, restore, copy create, sync-mode change, detach, duplicate), and a node that exists only in an unpublished draft has
  nothing live to rebuild. Copy sync does not need draft nodes either: it only re-targets copy nodes
  linked to a node of a **published** source (`SyncGroupCopies.ts`, `CopyTreeRemapper.ts`).
- **What a group watches:** the watch ids of
  - every published menu of the group,
  - the latest revision of every language copy of the group,
  - the generated ids of the group's builds (`MenuBuilder` output `generatedWatchIds`). A pass can span
    several task iterations and skips menus it already built, so the build record stores its
    `generatedWatchIds`, and the pass reads them back from the builds.
- **What it watches now is stored too:** a record in the same model, keyed by the group instead of a watch
  id, lists the watch ids whose records may name the group (`watchedIds`). It is not on the owner record:
  `TriggerGroupBuild` and `StopMenuBuild` also save that one in full, and it is rewritten after every
  built menu.
- **Order inside a pass.** The rule behind it: `watchedIds` lists an id before its record names the group,
  and until the record is seen not to name it, so an interrupted pass leaves nothing behind.
  1. Before anything is resolved: store `watchedIds` = old ids plus the ids of the published trees and the
     copies' latest trees, then add the group to those records. After copy sync, the same for copies it
     wrote. A target that changes while the pass runs then finds the group and stores a new request,
     which starts another pass.
  2. Build the menus.
  3. The same two steps for the generated ids.
  4. Remove the group from the records of ids it no longer watches.
  5. Read the affected records again and repair a lost add.
  6. Store the reduced `watchedIds`, keeping every id whose record still names the group.
- **When not to remove.** Steps 4 and 6 run only when every published menu of the group was built in this
  pass; step 5 always runs. After a failed menu build the old build stays live and still needs its watch
  ids, so the pass only adds. It reads this after the build loop from the owner's `buildErrors` (kept
  across task iterations), counting only the entries of the menus this pass builds (the
  `BuildKeyWinners` winners): an old error of a menu that is no longer published must not block removal.
  A slug-conflict pass builds nothing, so it only adds as well.
- **Group gone:** the pass removes the group from every record its `watchedIds` lists, checks, then empties
  `watchedIds`.
- **Ownership:** the task checks that it still owns the group before each of these write steps, as it does
  before saving a build (`BuildGroupTask.ts:534-540`).
- **Shared records and races.** Several groups share a record (mostly the "any page" and "any entry of a
  model" ones) and every write is a full save, so two tasks can overwrite each other.
  - One batch read of the whole set decides which records need a change; usually none do.
  - Each record that needs one is read again right before its own write, so the window is one read and one
    write, not the whole batch.
  - Step 5 repairs an add lost in that window. A write that is overwritten even after step 5 stays lost.
    This is accepted: it takes two groups changing the same record within milliseconds. A lost add lasts
    until the group's next build. A lost removal only causes builds that change nothing, or, for a
    deleted group, a task that finds no group and ends.
  - A record left with no groups is kept, so a delete can never race an add.
- **Consistency.** Get-by-ids reads DynamoDB directly on both `ddb` and `ddb-es` storage
  (`DdbEsGetLatestEntriesByIds.ts`), and the database on SQL (`SqlGetLatestEntriesByIds.ts`), so
  OpenSearch lag does not apply. DynamoDB reads are not strongly consistent anywhere in the CMS storage;
  this design does not change that. By-id reads are cached per request and cleared by any write of the
  same process, so a fresh read must follow a write of that process.
- **If a build cannot be started** after a publish (the trigger only logs that), the menu's new ids are not
  watched until its next build. Recovery is "Rebuild" or "Rebuild all", as for the missed build itself.
  Today a later change of a target could start it by chance. Accepted.
- **Removed:** `editorWatchIds` (settings record) and `systemWatchIds` (sync state) with every place that
  computes or stores them (`CreateMenu`, `UpdateMenu`, `RestoreMenuNodes`, `DeleteMenuRevision`,
  `DuplicateMenuGroup`, `DuplicateGroupTask`, `CreateMenuCopy`, `SyncCopyInBuild`, `BuildGroupTask`),
  and both `listByWatchIds` methods. Those trees'
  ids are covered by the build these start. `CreateMenu`, a plain `UpdateMenu` and deleting a
  revision of a menu that is not a copy start none: they change only a draft, which needs no watching.

### 2. Bursts of changes

No change to `TriggerGroupBuild`. It already keeps one build task per group: an event that finds a live
owner only stores a new `requestId`, and the task runs another pass when the id changed. A burst costs
one key read per event, plus one small request write per matched group, and a few passes per group.

Skipping the request write while one is pending was considered and rejected: it needs a stored "picked
up" marker on the owner, and a stale read of that marker would silently lose a change. Saving one small
write is not worth that.

### 3. By-id lookups

Replace filtered lists with key reads where the filter is the record's own id:

- `MenuSettingsRecordRepository.listByMenuIds` (`:138`, `menuId_in`): `getMany` next to it already reads
  by key through `SettingsRecordId`.
- `MenuGroupRepository.listByGroupIds` (`:105`, `groupId_in`): `getMany` next to it already reads by key.
- `ListMenusRepository.ts:68` (`entryId_in` with `published: true`): get published entries by ids.
- `BuildTaskStatus.listActive` (`:24`, `id_in`): `@webiny/background-tasks` has no get-many, so read each
  task with `GetTaskUseCase` under `forEachWithConcurrency`. Used by the menu list only
  (`ListMenuSummariesUseCase`), where the ids are the duplicate tasks of listed
  groups that are being duplicated, so there are few. The event path already uses
  `isActive`, a read by id. (Author's call.)

Staying as lists, out of scope:

- `navigation-menus-wb` `GetNavigationPagesByEntryIdsRepository.ts:22` and
  `SearchNavigationPagesRepository.ts:83` (`entryId_in`). They go through `ListPagesUseCase`, which
  applies own-record and folder access. Website Builder has no by-ids
  use case, a plain CMS get-by-ids would skip the Website Builder read permission and own-records rule,
  and `api-website-builder` is not ours to change. Both serve the admin page
  picker, at human rate, not the event path. (Author's call.)
- `ListPageTranslationsRepository.ts:42` (`sourcePage_in`): a filter on another field, no by-key path.
  It runs in copy sync, not on the event path.
- `MenuSettingsRecordRepository.listByGroup` and `MenuBuildRepository.listByGroup` (a filter on `groupId`).
  Every build pass runs both, and every build status load runs the first; on DynamoDB-only storage each
  reads its whole model. They run once per pass in the background task, not once per event. Replacing
  them needs the member menu ids on a record read by key, which every create, copy, detach and delete
  would have to maintain. A possible follow-up, not part of this work. (Author's call.)

### 4. Target titles in the editor

- The resolved tree of a build cannot be used directly: it leaves out nodes that are not live or have no
  URL, and its title is the node's own title when there is one (`MenuBuilder.ts`, `buildNode`,
  `toResolved`). So the build also stores **target titles** on the build record:
  `targetTitles: Record<nodeId, { type, data, title }>`, one entry per node whose `resolve()` returned a
  title. `data` is the node's target data the title was read for. No extra fetch, no extra write.
- `MenuBuilder` skips hidden nodes and everything under them before it resolves (`MenuBuilder.ts:47-49`),
  but the editor shows them. They join the same per-type `resolve()` call for their title only: no
  output, no issues, no list expansion.
- `getMenuBuildStatus` already loads the menu's build record (`GetMenuBuildStatusBySystemUseCase`,
  `ownBuild`) and already returns `nodeIssues` from it. It also returns `targetTitles`. No new query.
- The editor uses a built title only when the node's current `type` and `data` equal the entry's. A node
  retargeted in the draft, saved or not, therefore never shows its old target's title. The comparison
  ignores key order and `undefined` keys, as `MenuValue.equals` does.
- Node label, first one that is not empty: `title`, built target title (when it matches), the title the
  open form loaded in this session, `targetTitle`, the type name. One shared function gives it, used by
  the tree and by every other place that falls back to the type name today: search (`NodeSearch.ts`),
  unsaved edits (`UnsavedEdits.ts`), removed copy nodes (`CopyTombstones.ts`), the form's breadcrumb
  (`NodeFormPresenter.ts`) and heading (`NodeFormPanel.tsx:36`), the row checkbox label
  (`HandMadeRow.tsx:56`) and the list of nodes that override a setting (`MenuSettingsPresenter.ts:653`).
- `targetTitle` is a new optional node field, display only, for nodes no build has a title for: added or
  retargeted since the last build, menus never published, targets that are not live.
  - It is written together with the target: the node form's `onChange` gets an optional second argument
    with the target's title, and the editor sets `data` and `targetTitle` in one update.
  - The three link forms pass it when a target is picked. The entry and page forms already know the title
    then (`pick()` in `CmsEntryFormPresenter.ts` and `WbPageFormPresenter`). `CmsModelForm` today gets only
    the model id, and the name later through `onNameChange`, so `ModelSelect.onChange` also passes the
    picked model's name. `CmsEntryForm` uses `ModelSelect` too: changing only the model there passes no
    title, because no entry is picked yet.
  - A `data` or type change without a title drops `targetTitle`. A node form of an extension that does not
    pass one keeps working and shows the type name until the build.
  - `onTargetTitle`, which forms also call when an existing node is opened, stays display only. Opening a
    node never marks the menu as changed.
  - The server stores what it receives and resolves nothing. `MenuTreeValidator` accepts the field.
- The editor already reloads the build status when a build ends (`navigationMenus.build` message), which
  brings the new titles. The message goes only to the user who started the build, that is, who published
  the changed target. Another user's open editor shows the new title after the next status load (reopen,
  save, publish).
- Language copies: create, sync and re-map take `targetTitle` with the target.
  - Data unchanged (CMS entry and model nodes, `CmsEntryNodeType.ts:150-154`,
    `CmsModelNodeType.ts:120-124`; a missing translation): keep the source node's `targetTitle`.
  - Data changed (a WB page node pointed at the translated page): use the title from the mapping result,
    else drop it. The mapping result gets an optional `title` (`contracts/NodeType/types.ts:72-75`, an
    additive change to the public contract); `WbPageNodeType.mapToLanguage` already loads that page.
    (Author's call.)
- `targetTitle` never counts as a change: `MenuTreeHash` leaves it out, and so do the comparisons that
  set `changedBySync` and `CopyTreeChange.changed`, and the "edited" check in `EditorSyncFieldsMerger`
  (`contentWithoutSync`), which clears the sync flags. `MenuTree.toSourceTree` keeps it, because copies are
  made from that tree. `BuildFingerprint` and `NodeTextHash` do not read it.
- Accepted gap: a node no build has a title for keeps the title from when its target was picked until
  the menu is published and built.

### 5. Flat node storage

- A revision stores its nodes as one flat array (`nodes`, replacing `tree`, still compressed JSON). Each
  stored node has every field it has today except `children`, plus `parentId` (`null` at the top level).
- Order is depth-first tree order; siblings keep their array order.
- Two shapes:
  - **Stored menu** (`nodes`): what repositories return and accept, as it is in the database.
    `NavigationMenuTransformer` does no tree work.
  - **`NavigationMenu`** (`tree`): unchanged, and still the public type. It is what use cases return and
    what the menu events carry, so extensions and `webiny/api/navigation-menus` see no change.
- One shared domain helper converts between them. Use cases, tasks and domain services call it where their
  logic needs a tree, for their output and for events; write use cases flatten the tree they receive.
  Every caller of a menu repository changes this way, among them the build task, copy sync,
  `MenuRevisionTreesRepository` (it returns stored revisions; the hash search moves to its caller),
  publish, restore, duplicate, detach, previews and menu summaries. `MenuBuilder` and `BuildFingerprint`
  keep taking a `NavigationMenu`.
- `MenuTreeHash` keeps hashing the nested tree, so the stored shape does not affect it.
- Stored nodes with an unknown or circular `parentId` are corrupt data: building the tree fails with
  `NavigationMenuPersistenceError`, as invalid JSON does today.
- The build record's resolved nodes are stored flat the same way; `GetWebsiteMenu` builds the tree for
  its output, in memory, and does not parse `targetTitles`. The website API and the SDK do not change.
  (Author's call, following "no nested arrays in the database".)
- GraphQL `NavigationMenu.tree` stays nested, as the user sees it. A flat list may be added as a separate
  property. The admin keeps working on the tree.

## Approaches considered for titles

1. Resolve on editor open, store nothing. Never stale, but needs large queries on every open. Rejected.
2. Store the title on the node and refresh it by listeners that write menus. Rejected: every write is a
   full save, which conflicts with open editors and can disturb copy sync, and a burst writes many menus.
3. A title record per target, written on each change. Rejected: one write per changed target in a burst.
4. Read titles from the build record, with a node field as fallback. Chosen: the copy and its refresh
   path already exist; no added queries or writes. The titles are stored next to the resolved nodes,
   with the target they belong to.

## Constraints

- Code style: `ai-context/code-style` and the Webiny MCP skills; DI abstractions, Result pattern, one
  class per file, no storage calls in loops.
- Tests run on DynamoDB, OpenSearch and SQL (`yarn test:ddb|test:os|test:sql <path>`).
- Copy sync, tombstones, sync fields and existing build behaviour stay as they are.

## Left to the builder

- The watch record's exact field names.
- Names and homes of the flatten and unflatten helpers.
- Whether to add the optional flat GraphQL property.
- The order of work; the watch records and lookups are independent of flat storage and of titles.
