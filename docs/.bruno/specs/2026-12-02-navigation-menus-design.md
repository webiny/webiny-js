# Navigation Menus — Design

Date: 2026-12-02 (rewritten after the "node types" pivot)
Status: draft, pending approval
Source brief: "Tree Structure Builder Feature DRAFT" (Notion export, product brief for a "Webiny Navigation Menu Builder").

## 1. Intent

Website owners need hierarchical navigation menus (mega-menus several levels deep, footer menus, mobile menus) that link to Website Builder pages, CMS entries and models, external URLs and whatever other apps provide, carry project-specific metadata per node, and can be fetched by the website as ready-to-render JSON.

Today customers (e.g. Siemens) fake this with CMS folder structures or nested object fields in a CMS model. That approach is clumsy, cannot link Website Builder pages, and has no notion of "this menu is live".

Benchmark: the Siemens mega-menu (top bar → category column → panel with "Featured" / "Explore catalog" sections → subheadings → links with descriptions, per-country language copies) must be reproducible. Rendering stays the website's job; the menu delivers structure and data.

## 2. Goals, non-goals, anti-goals

Goals:
- Editors build menus in the admin with a drag-and-drop tree, nest freely, and publish when ready (brief stories #2, #3).
- The navigation core knows only two node types (group, external link). Every other kind of node is an extension registered by an app: Website Builder adds pages, CMS adds entries and models, any other app can add its own.
- Node types can generate nodes from a query (one level), so editors do not pick records one by one: a CMS entry list node lists entries by `where` / `sort` / `limit`, a page list node lists Website Builder pages by rule. Generated nodes appear as children of the list node or in line at its level.
- Developers add custom per-node fields through a small, self-explanatory code API (story #4).
- URLs are built from settings (base URL, URL templates) with a global → language → menu → node cascade.
- Developers fetch a published menu through GraphQL and the SDK (story #5).
- Multiple menus per tenant; multi-language menus via cloned menus that can stay in sync with their source.
- Dead links never reach the website: unpublished or deleted targets drop out of the published menu automatically.

Non-goals (this iteration):
- Preview of menu changes on the website (story #1, "Won't Have").
- Extending the menu itself with custom fields. Only nodes are extendable (menus get settings, 5.8, not fields).
- Admin-defined (UI-defined) custom node fields. Defined in code only.
- Nested generation (generated children that generate further children).

Anti-goals:
- Users must not see or need to know that menus are stored as CMS entries. No CMS storage concepts leak into the public API, types, exports or docs. (CMS *content* as a node type is fine.)
- Menu builds must never slow down page, entry or menu actions noticeably. Builds for the same menu group should not run in parallel (best effort, see 5.11).

## 3. Constraints

- Storage-agnostic. The package must work on every storage combination Webiny supports (DDB, DDB+OS, SQL/Postgres). All data access goes through CMS, Website Builder and other apps' use cases, never through storage directly.
- Package organised like `packages/webhooks`: single package `@webiny/navigation-menus` with `src/api`, `src/admin`, shared code, a project-level extension component mounting `api/Extension.js` and `admin/Extension.js`.
- Follows repo DI conventions (one abstraction/implementation per file, no `Impl` suffix on exports, minimal barrel exports, Result pattern).
- `navigation-menus` does not depend on Website Builder or on any app that provides node types. Apps plug their node types in.
- Admin UI uses admin-ui components only, desktop only, inside the admin layout. Visual design comes from the designer.

## 4. Approaches considered

1. **CMS field type ("tree field")** — a generic tree field usable in any model. Rejected: menus need cross-app links, their own permissions, publishing per menu and a dedicated editing experience.
2. **One CMS record per menu node** (`Menu` + `MenuNode` models with `parentId`). Rejected: a menu read becomes hundreds of records, language copies multiply it, drag-and-drop becomes many writes, publishing a menu as one unit is hard.
3. **Singleton record holding all menus.** Rejected: every save rewrites every menu, one shared size budget, concurrent edits collide.
4. **Standalone app, one record per menu, tree as compressed JSON, node types as extensions, published menu pre-built in a background task (chosen).** One read per menu on the website, revisions and publishing per menu, size budget per menu, every link kind added by the app that owns it.

Also considered for link resolution: resolving on every website read vs. resolving at build time and rebuilding on events (chosen: one read per menu view; writes carry the cost).

Also considered for URLs: per-node editor patterns vs. code-defined routes vs. settings with templates (chosen: settings with templates, cascading global → language → menu → node).

## 5. Decided design

### 5.1 Package

- Name: `@webiny/navigation-menus`, directory `packages/navigation-menus`.
- Admin label: "Navigation" (final wording up to design).
- Gated by the project feature flag `navigationMenus` (`FeatureFlag.CanUseNavigationMenus`). On by default like `webhooks`; a project turns it off with `navigationMenus: false`. No opt-in phase: the branch is not merged until the whole feature (plans 1–7) is complete.
- Own permissions schema via `createPermissionSchema` (prefix `navigationMenus`; entities `menu` with read, write, delete, publish, and `settings` with read, write).
- Own domain events (`NavigationMenuAfterCreate`, `...AfterUpdate`, `...AfterDelete`, `...AfterPublish`, `...AfterUnpublish`, `...AfterBuild`, `NavigationSettingsAfterUpdate`).
- Own GraphQL schema (manage + read).

### 5.2 Terms

- **Menu**: one navigation tree with an optional language. Its slug belongs to its menu group.
- **Node**: one element of the tree. Every node has a **node type**.
- **Node type**: what a node is and how it resolves (group, external, wbPage, wbPageList, cmsEntry, cmsModel, cmsEntryList, ...). Registered by apps (5.5).
- **Node fields**: project-defined metadata on every node (icon, description, section, ...). Registered by projects in code (5.4).
- **Generated node**: a child produced at build time by a node type's `expand` (5.5). Exists only in the build output.
- **Settings**: base URL, URL templates and other node-type settings, cascading global → language → menu → node (5.8).
- **Menu group**: a root menu and its language copies (5.9).

### 5.3 Storage (private CMS models, `$hidden`)

Revisioned content is kept apart from system state: published revisions are locked, and stay locked after unpublish (`packages/api-headless-cms/src/features/contentEntry/UpdateEntry/UpdateEntryUseCase.ts`, `CreateUnpublishEntryDataFactory.ts`), so anything the system updates outside an editor's save lives in non-revisioned records. Records never share an entry id: on DynamoDB all models share one partition per entry id, so the group, settings and other per-menu records use derived ids (`g-<groupId>`, `s-<menuId>`, …) and carry `menuId` / `groupId` as fields. Per-menu system state is also split by writer, because CMS update is a whole-entry read-merge-write: two writers on one record can silently drop each other's fields.

`NavigationMenu` — one entry per menu, revisions and publishing enabled. Editor content only:
- `title` (text, required)
- `language` (text, optional, fixed at creation). Empty means "no language".
- `tree` (text, `.compress()`) — JSON of the node tree (5.6), validated by zod on every write
- `settings` (text, `.compress()`, optional) — partial menu-level settings (5.8), validated by zod
- `systemStamp` (text, optional, hidden from editors) — random value written by the build task whenever it writes this revision (sync, re-map, adopt; 5.9). Editor saves leave it unchanged (CMS update merges input over the original values and skips undefined fields, `UpdateEntryDataFactory.ts`; the save input must omit it); a new revision copies it from its origin (`CreateEntryRevisionFromDataFactory.ts`). Stale-form guard: every editor save, create-revision and publish sends the `systemStamp` it loaded, and `navigation-menus` rejects the action when the menu's **latest** revision's stamp differs ("this menu was updated by sync, reload"). The stale error (`NAVIGATION_MENU_STALE`) carries a `cause` in its data: `sync` (the stamp differs, so a system write came in), `editor` (another editor saved: `savedOn` differs) and `publish` (the latest or published revision id differs), plus `savedBy` and `savedOn` of the latest revision when known. Revisions written by the task carry the task identity's `savedBy`, so the admin must not show it as an editor. Best effort (check-then-write). Every write that an editor can follow with another one (create, update, publish, unpublish) returns the menu together with a fresh token built from the state after the write, so the client never has to refetch to keep saving (a refetch could silently adopt another editor's change). Revision versions cannot serve this purpose: they are reused after a revision delete and publish accepts any revision. The same guard covers a second editor: the action also sends the `savedOn` of the latest revision it loaded and is rejected when that changed ("updated by another editor, reload"). The token an editor action sends also carries the latest and published revision ids, because publish and unpublish do not change `savedOn`.

`NavigationMenuGroup` — one record per menu group (id = group id = the root's entry id; a detached copy's group id is its own entry id), no revisions. Written by editor requests only (create root, change slug while unlocked, Detach creates one, root delete removes it):
- `groupId`, `rootMenuId` — a group always has its root (a root cannot be deleted while it has copies, see deletes below)
- `duplicating` (boolean, default false), `duplicateOf` (text, optional) and `duplicateTaskId` (text, optional) — set by "Duplicate as new menu" while its background task runs; the task clears `duplicating` when it is done
- `slug` (text, required, URL-safe pattern like webhooks) — the slug the website asks for; shared by the root and all its copies. **Unique per tenant** across all groups (checked on group create, slug change, Detach and Duplicate, against group records and against existing builds, so a slug whose old build has not been removed yet is refused; best effort). Within a group each language appears at most once (checked on clone). Together this makes every (slug, language) pair unique.
- Slug conflict safety net: before writing a group's first build the task checks for a build with the same slug in another group. If one exists, it does not build, flags the group "slug conflict" and leaves the slug unlocked so the editor can change it.
- Not revisioned on purpose (confirmed): the slug is the menu identifier website code uses to fetch the menu (`main`, `footer`), not content. Not to be confused with `{entry.values.slug}` in URL templates.
- **Locked once the group has ever been built.** The lock is not a field here: it is `everBuilt` on `NavigationMenuGroupOwner` (5.11), set by the task when it writes the group's first build. That covers first publishes made by the task itself (a clone in a publishing mode), which no editor publish request would see. While unlocked, a slug change is allowed and triggers the group (so a build racing the rename picks up the new slug). After that it can never change, so website code never breaks from a rename.
- "Duplicate as new menu" is the way to get a different identifier after the lock (the admin reads the lock as `NavigationMenuGroup.slugLocked`, a field resolver over `everBuilt`; a failed read counts as locked): it copies the whole group (root and every copy, their latest revisions, menu settings, sync modes, node links and tombstones) into a new group with a new slug, everything unpublished. It runs as a background task (many menus to create): the request creates the new group record marked `duplicating` and, like every other part of the new group, the new root (the request creates the root; the task creates the copies and clears `duplicating`). Menu ids are derived from the old id and the new group id (`duplicateMenuId`: a hash, so a rerun finds what it already created and continues where it stopped); the admin shows "Duplicating…" with Retry. Duplicated copies get no adopt request and an empty `lastSyncedSourceHash`, so nothing is published by the system until the new root is published and changes; the old group is untouched and can be deleted once website code has switched.

`NavigationMenuSettings` — one record per menu (id derived from the menu entry id), no revisions. Written by requests only:
- `menuId`, `groupId`
- `source` (text, optional) — root this menu was cloned from. Cloning a copy clones its root (no clone-of-clone chains).
- `syncMode` (text, optional) — `manual` | `draft` | `publish` | `publishWhenTranslated` (default for new copies); only meaningful with `source`
- `editorWatchIds` (text, list) — watch ids (5.5) of the latest revision as last saved by an editor
- `clonedSourceHash` (text, optional) — content hash of the tree of the root revision cloned from; set once
- `adoptRequestedAt` (datetime, optional) — set at clone and on a switch to a publishing mode

`NavigationMenuSyncState` — one record per menu, no revisions. Written by the build task only (created on first sight, deleted when its menu no longer exists). No `groupId`: the group always comes from `NavigationMenuSettings`. It also holds `systemSavedOn`, the `savedOn` of the last revision a sync pass wrote (see 5.10, menu list). It holds:
- `menuId`
- `lastSyncedSourceHash` (text, optional) — content hash of the tree of the source's published revision last synced from; updated even when sync changed nothing; initialised from `clonedSourceHash`
- `pendingStamp` (text, optional) — `systemStamp` of the task's last completed write into this copy in a publishing mode
- `nextStamp` (text, optional) — stamp of a write in progress (5.9 write order)
- `adoptHandledAt` (datetime, optional)
- `systemWrites` (text, optional) — JSON map of revision id → `savedOn` of the system's last write into that revision, the 50 newest entries. Written in the same update as `systemSavedOn`. The admin's Revisions drawer reads it as `bySync`: a revision is a sync write when its `savedOn` equals its entry; an editor save changes `savedOn`, so the revision reads as the editor's again. Known limits: a rolled-back sync revision and a revision beyond the 50 newest writes read as an editor's. For states without the field, only the latest revision counts, when its `savedOn` equals `systemSavedOn`.
- `systemWatchIds` (text, list) — watch ids of the published revision and of the generated nodes in the last build (5.5), plus, for a language copy, the watch ids of its latest revision (a system-written draft stays watched until it is published); a sync write of a copy that has no build yet replaces the ids with the written tree's

Sync failures are recorded on the owner record in `syncErrors` (copy id → message and time, next to `buildErrors`), cleared by the next successful sync of that copy. Trigger calls that fail after a request has already written its records are logged, not returned as errors: the writes stand and the next trigger repairs the build.

Publish is **pending** for a copy when the latest revision's `systemStamp` equals `pendingStamp` or `nextStamp`, and the published revision's `systemStamp` does not (or nothing is published). Any publish of that revision settles it without a write.

`NavigationMenuBuild` — one record per (slug, language) pair, no revisions. Written only by the build task. Its id is derived from the pair (`b-` plus the first 32 hex characters of the SHA-256 of `slug`, a newline and the language), so the website read and the slug-conflict check are one get:
- `menuId`, `groupId`, `slug`, `language` — `slug` copied from `NavigationMenuGroup` at build time
- `fingerprint` — per-part hashes (one per node type, the node fields, the settings schema, each node-type contribution such as a CMS model) of the registered node types, node fields, settings schema, and whatever node types add to it (CMS adds a hash of the models its nodes use), as used by this build (deploy detection, 5.11)
- `resolvedTree` (text, `.compress()`) — the ready-to-render JSON returned to the website
- `nodeIssues` (text, `.compress()`) — JSON map node id → list of issues found by the build (`urlNotBuilt`, `notLive`, `unknownType`, `queryInvalid`, `generatedUrlNotBuilt`); the admin reads it
- `builtAt`

`NavigationSettings` — singleton private model (`.singleEntry()`, `$publishing:false`), one per tenant, like webhook settings:
- `global` (text, `.compress()`) — flat map of leaf keys to values (5.8)
- `languages` (text, `.compress()`) — map language code → flat map of leaf keys, partial
- maps are partial at every level and validated per changed key by the registered settings fields; a key the editor did not change is kept as stored
- every read returns a `hash` of the stored settings; an update must send the `hash` it loaded and is rejected as stale when the stored settings changed since

Affected menus for an event are found by querying `editorWatchIds` and `systemWatchIds` (two queries), then mapping each `menuId` to its group through `NavigationMenuSettings`.

Deletes and unpublish (requests update request-written records and trigger; the task removes builds, so the website serves the old build for the few seconds until the task runs):
- Deleting a copy: its settings record is deleted; the task deletes its sync state and build.
- Deleting a menu's **published revision** is blocked by `navigation-menus` (CMS allows it on non-singleton models, `DeleteEntryRevisionUseCase.ts`). Unpublish first.
- Menu delete is permanent (no bin in this iteration).
- Deleting a root is **blocked while it has copies**: delete or detach the copies first. So a group always has a root, and a copy always has its source. Deleting a root without copies deletes its settings record and the `NavigationMenuGroup` record.
- "Detach" (any copy; refused with `NavigationMenus/Menu/Duplicating` while the group is being duplicated, as is creating a copy): the editor enters a new unique slug; the request creates a new `NavigationMenuGroup` (group id = the copy's own id, the copy is its root), sets the copy's settings `groupId` to it, clears `source` and `syncMode`, and triggers both groups. The old group's task simply no longer lists the menu (it lists menus by settings `groupId`); the new group's task rewrites the build under the new group id and slug. Tombstoned nodes (`excludedFromSync`) keep being skipped by every build whatever the menu's state; in a detached tree they are removed with their subtree on the next editor save, and the other sync fields are stripped then.
- Deleting any menu records its id in `deletedMenuIds`; the task deletes that menu's sync state and build. This is how the task finds menus whose settings record is gone.
- Unpublishing a root unpublishes nothing else.

### 5.4 Node fields (code API, projects)

Projects extend every node with metadata fields. API shape:

```ts
class MenuNodeFields implements NavigationMenuNodeExtension.Interface {
    execute(fields: NavigationMenuNodeExtension.Fields) {
        fields.add("description", field =>
            field
                .type("longText")
                .label("Description")
                .renderer("my-custom-renderer")
                .validation(validation => validation.maxLength(200))
        );
    }
}

export default NavigationMenuNodeExtension.createImplementation({
    implementation: MenuNodeFields,
    dependencies: []
});
```

- Our own constrained wrapper producing our own field definitions, validated by our own rules (plan 1 decision: this removes the risk of running CMS validators outside a real model). Each definition maps one-to-one onto a CMS field type, so the admin can render the node form with the `app-admin` `formModel` renderers. Nothing in the public API mentions CMS.
- Allowed types and validators: builder's call within a small fixed set (text, long text, number, boolean, select with options, date); no nested objects, lists or references; default renderer per type; `.renderer()` for a custom admin component. Optional `layout(...)` for the node form.
- Fields can be marked translatable (5.9). Default: text-like fields translatable.
- Values are stored under `node.extensions[fieldId]`. Same fields for every node type (no per-type fields in this iteration). Generated nodes have empty `extensions`.
- The same definitions drive validation on write, the node form, and the generated GraphQL type for `extensions` (5.10).
- Export path following the `webiny/api/tenant-manager` precedent (builder's call).

### 5.5 Node types (extensions, apps)

The core ships `group` and `external`. Apps register more through a node type abstraction. The API abstraction lives in `@webiny/navigation-menus` (`api/contracts`), implemented in bridge packages (`@webiny/navigation-menus-wb`, `@webiny/navigation-menus-cms`), which depend on it. `navigation-menus` never depends on a bridge. (It first lived in `api-core` after the `WebhookProvider` precedent; menus have dedicated bridge packages and the branch does not change existing packages unless necessary, so it moved.) Each bridge registers itself behind the feature flag. The admin registry (label, icon, node form) in `app-admin` is new design (no precedent).

A node type provides — API:
- `type` id and zod schema for its `data` payload
- `group` *(optional)* — the label the admin's type picker groups the type under (`Basic` for core types, `Website Builder`, `Headless CMS`); `listNodeTypes` returns it
- `titleRequired(node)` — whether the editor must type a title for this node; may depend on the node (a `wbPageList` needs one only in `children` placement) (else the resolved title is the fallback)
- `overridableSettings` *(optional)* — the keys of settings fields (5.8) that a node of this type may override. The fields themselves are their own abstraction (`NavigationSettingsField`), so node types that share settings do not register the same key twice
- `resolve(nodes, context)` → per node `{ title, url, live }`, one batched call through the app's own use cases. `url` is a path or an absolute URL (5.8 URL rule). `context` carries the effective settings per node and the menu language.
- `expand(nodes, context)` *(optional)* → per node a list of generated nodes `{ key, type, title, url, watchIds }` (one level; generated nodes never expand). The result may also carry an optional `totalCount` (the number of matches before the limit, from the list meta; `NavigationNodeExpansion.totalCount` in the contracts), used by the list preview. `type` is declared by the node type (CMS: `cmsEntry`, pages: `wbPage`). Generated nodes inherit the list node's `openIn`. Each node's own limit applies (5.7). Every list node is its own query, so a menu may hold at most a code-level maximum of list nodes (e.g. 20) and the build runs them with bounded concurrency. Like max depth, the maximum is an editor guardrail: it is not enforced on task writes (a sync may push a copy over it), and the build runs whatever is there. The query (`where`, `sort`, `limit`) is the node type's own business: it lives in the node's `data`, in the owning app's native format; the core never interprets it.
- `describe(input)` *(optional)* → JSON description for the admin of what a query may contain, computed on the backend because it depends on runtime data (CMS, for a model: filterable fields, operators per field, sortable fields, maximum limit). The node type's admin form builds its filter UI from it. It is exposed as the `describeNodeType(type, input)` query, which checks only menu read permission: a node type whose `describe` depends on other data (CMS: a model) must check access to it itself.
- `validate(nodes)` *(optional)* → async server-side validation on save, beyond the static `data` schema (CMS: `where` and `sort` against the model's fields, operators and value types). Errors reject the save. `validate` runs only on nodes whose `data` changed in that editor save; never on untouched nodes and never on task writes (sync, re-map, adopt). So a model or code change can never make saves or syncs fail; a query that became invalid is caught at build time (next point).
- A query that can no longer run at build time (e.g. a filtered field was removed from the model) yields no generated nodes; the list node is flagged "query no longer valid" and the rest of the menu builds. The flag carries a reason code and the field: `fieldRemoved`, `fieldTypeChanged` or `operatorNotAllowed`. A removed model is not this state: the node is not live ("broken").
- `languageAware` — whether `mapToLanguage` can find a different target per language. For types that are not (CMS), a titleless node in a copy is flagged `needsTranslation`, because its fallback title stays in the source language.
- `mapToLanguage(nodes, language)` → `{ nodeId, data | null }[]`: per node the equivalent `data` in `language`, or `null` for none. Types without a language concept return data unchanged.
- `linkless` *(optional)* — the type never has a URL (core `group`). Such a node never gets `urlNotBuilt` and is removed when it has no children
- `fingerprint` *(optional)* — a hash of runtime data the type depends on (CMS: the models its nodes use), stored with every build (5.11, Deploys)
- `watchIds(node)` → ids to watch, namespaced by type (`wbPage:<entryId>`, `cms:entry:<entryId>`, `cms:model:<modelId>`)
- `events` and `idsForEvent(event)` → which domain events affect menus, and the watch ids each event touches

Admin side: label, icon, node form for `data` (picker etc.), and the forms for its settings fields. The admin registry (label, icon, description, node form, settings input) lives in `@webiny/navigation-menus` (`NavigationMenusConfig`, built with `createConfigurableComponent`); nothing navigation-menus-related goes into `app-admin`. The bridge packages register their types from their own admin extension and depend on `@webiny/navigation-menus` for both their admin registration and the API contracts.

Core types:
- `group` — no link, only children. `data: {}`. Title required.
- `external` — `data: { url }`. Title required. The URL is used as entered (5.8 URL rule), within the safe-URL rule below.

Safe URLs (security): a menu URL ends up in an `href` on the website, so a stored `javascript:` URL would be stored XSS. Every URL a node carries or resolves to must, after trimming, contain no control characters and be one of: an absolute `http:`, `https:`, `mailto:` or `tel:` URL; a protocol-relative `//host/...` URL; or a relative reference starting with `/`, `#` or `?`. Anything else (any other scheme, such as `javascript:`, `data:`, `vbscript:`; a bare `word:` prefix) is rejected: `external` rejects it on save through its `dataSchema`, and the build applies the same check to every resolved and generated URL (a failing URL counts as "URL could not be built"). One shared function implements the rule.

A node whose type is no longer registered keeps its data, shows as "unknown node type" in the admin, and is dropped from the build with its subtree.

Placement: a node that expands has `expandPlacement`. `children` (default): generated nodes become the node's children. `inline`: generated nodes take the node's place at its own level, in order, and the node itself is not emitted (so it needs no title or URL). Either way the node has no manual children.

Live vs. URL: a node that is **not live** (target gone) is dropped with its subtree. A node that is live but has **no URL** (template unset or empty value) is kept as a label (`url: null`) if it has live children, otherwise dropped; it is flagged "URL could not be built" either way.

Exempt from flags: a node with `expandPlacement: "inline"` is never emitted, so it gets neither `needsTranslation` for a missing title nor "URL could not be built"; a `wbPageList` in `children` placement is a label by design and is not flagged for having no URL.

### 5.6 Node (stored shape in `tree`)

```ts
interface MenuNode {
    id: string;                          // unique within the menu
    type: string;                        // "group" | "external" | "wbPage" | "wbPageList" | "cmsEntry" | "cmsModel" | "cmsEntryList" | ...
    hidden?: boolean;                    // "Visible" switch off: the build leaves out the node and its subtree; default visible
    title?: string;                      // required for types with titleRequired; else optional with fallback
    openIn?: "self" | "blank";           // for nodes with a URL
    data: Record<string, unknown>;       // validated by the node type's schema
    overrides?: Record<string, unknown>; // per-node values for the type's overridable settings (5.8)
    extensions: Record<string, unknown>; // node fields (5.4)
    expandPlacement?: "children" | "inline"; // for nodes that expand; default "children"
    children: MenuNode[];                // must be empty when the type generates nodes for this node
    sourceNodeId?: string;               // node id in the source menu (language copies)
    changedBySync?: boolean;             // copies: set by sync on nodes it added, moved, re-targeted or re-flagged; cleared on editor edit or "Mark as reviewed"
    sourceTitleBefore?: string;          // copies: the source title before its last change, kept while needsTranslation is set (shows "was …")
    sourceTextHash?: string;             // copies: hash of the source node's title + translatable fields at the last clone/sync
    movedBySync?: boolean;               // copy-only node moved up by sync (5.9); cleared on editor edit or "Mark as reviewed"
    excludedFromSync?: boolean;          // tombstone: copy deleted this source node; hidden, skipped by build, never re-added
    needsTranslation?: boolean;          // set by clone and sync (5.9); cleared when an editor edits the node or marks it translated
    missingTranslation?: boolean;        // set when mapToLanguage finds no equivalent; cleared by re-map
}
```

Structural validation (zod, ours): unique ids, valid `data` for known types, title rules, `overrides` for overridable settings of the node's type, `extensions` against node fields, no manual children under a node that expands. Max depth: builder's call (suggest 10; the Siemens benchmark needs 5).
- Unknown parts are preserved, not validated and not stripped: nodes of unregistered types, override keys for settings that no longer exist, extension keys for removed fields. A deploy that removes a type, setting or field never makes saves fail; the stale parts are ignored by the build and shown in the admin.
- The same validation applies to editor and task writes, with three task-only repairs so a sync can never produce a tree that fails forever: a node that needs a title and has none (e.g. the source switched a list from `inline` to `children`) takes the source's title and gets `needsTranslation`; copy-only children under a node that now expands are moved out to the parent level right after that node (flagged "moved by sync"); max depth is an editor guardrail and is not enforced on task writes.
- Total size: a tree may hold at most 2000 nodes (`MAX_TOTAL_NODES`), in every mode including task writes; a sync result above it is recorded in `syncErrors`.
- Editor saves of a copy: the server owns the sync fields. `sourceNodeId`, `sourceTextHash`, `sourceTitleBefore` (kept only while `needsTranslation` stays) and `excludedFromSync` come from the previous latest tree; the client can only clear `needsTranslation`, `changedBySync` and `movedBySync` (with an explicit `false`; omitted keeps them), and `missingTranslation` is server-owned. Editing title, translatable fields or overrides clears `needsTranslation`; editing type or data clears `missingTranslation`; any edit or move clears `changedBySync` / `movedBySync`. A source-linked node the editor removes becomes a tombstone (`excludedFromSync`, no children, no flags), only the topmost removed source-linked node of a removed subtree; tombstones go to the end of the root level, in previous order first. A tombstone is checked for shape only (id pattern, no children), and a node whose previous version is a tombstone is taken whole from the previous tree. A structural pass (shape, structural depth, duplicate ids, size cap) runs on the raw client tree before this merge. A root or detached menu loses every sync field and tombstone on its next save. Editor limits (max depth, list size) only reject a save that makes the tree worse than before.

### 5.7 App node types

**Website Builder — `wbPage`** (registered from `@webiny/navigation-menus-wb`):
- `data: { entryId, rootEntryId }`. `rootEntryId` is the translation root (`properties.sourcePage`, or the page's own id when it is the root); set when the page is picked and by clone, sync, re-map.
- Title optional; fallback is the published page's title.
- `resolve`: new internal use case `ListPublishedPagesByEntryIds` (built on CMS `GetPublishedEntriesByIds`, wrapped in `withoutAuthorization` because that use case applies access control, `GetPublishedEntriesByIdsUseCase.ts`). URL is the page path. Trashed pages are not live.
- `mapToLanguage`: new internal use case `ListPageTranslations` — batch of root ids + language → published page id. Linkage is `properties.sourcePage` (`TranslatePage/TranslatePageUseCase.ts`); existing readers return single paths, not batched ids. Root counts as its own language's version; only published translations count; several published for one root + language → most recently published wins; one query for the batch (the `sourcePage` "in" filter works through the CMS mappers, verified on DynamoDB and SQL).
- Watch ids: `wbPage:<entryId>`, `wbPage:<rootEntryId>`.
- Events: page published (covers path changes), unpublished, deleted, trashed, restored, page moved (`PageAfterMoveEvent`, `MovePage/MovePageUseCase.ts`; a move changes folder-based lists and fires no publish event), page revision deleted (`PageRevisionAfterDeleteEvent`; `PageAfterDeleteEvent` fires only for the last revision, `DeletePageRevision/DeletePageRevisionUseCase.ts`).
- No settings contributed (pages already have paths; `baseUrl` applies).

**Website Builder — `wbPageList`** (pages by rule instead of one by one):
- `data: { where?, sort?, limit }`, in the pages' own list format, validated by the node type's data schema (strict: unknown keys are rejected). Leave `where` out for no filter; `{}` is rejected.
  - `where` keys: `path`, `path_startsWith`, `title`, `title_contains`, `folderId`, plus `AND` / `OR` arrays of such objects (nesting depth at most 3). Values are non-empty strings up to 200 characters. `path_startsWith` is a case-insensitive prefix: `"/blog/"` matches `/blog/a` and not `/blogger`.
  - `sort`: at most one of `publishedOn_ASC` or `publishedOn_DESC` (the page's first publish date, stable across republishes); default `publishedOn_DESC`. Searchable-JSON keys cannot be sorted, so title and path sort are not offered.
  - `limit`: 1 to 100, default 10.
  - `describe` returns `{ fields: [{ id, label, valueType, operators, sortable }], maxLimit: 100 }`: `path` (text; `eq`, `startsWith`), `title` (text; `eq`, `contains`), `folderId` (text; `eq`) and `publishedOn` (date; sortable).
  - Group: `Website Builder`.
- `expand`: lists **published** pages matching the query, in the menu's language, through a new internal use case (`ListPublishedPages` with where / sort / limit, without authorization; `ListPages` lists latest revisions and applies permissions). Generated nodes are `wbPage` nodes: title is the page title, URL the page path.
- Query constraints `ListPublishedPages` handles: `path` and `language` live inside `properties`, a searchable-JSON field, and OpenSearch rejects more than one key per `properties` condition (`packages/api-headless-cms-utils-os/src/features/CmsEntryOpenSearchValueSearch/fields/SearchableJsonSearch.ts`), so conditions are normalised into separate `AND` entries (precedent: `features/layouts/GetLayoutUsage/CountLayoutPagesRepository.ts`). `startsWith` on a searchable-JSON key: the prefix rule is known on DynamoDB and SQL, OpenSearch was not run. The strict data schema is the validation. Folder is an exact match (`location.folderId`); subfolders are not included in this iteration.
- A menu without a language applies no language filter.
- `wbPageList` has no `validate`: the strict data schema rejects system keys at every depth (the read runs without authorization), so only the `properties` keys `describe` lists and an exact `folderId` are allowed.
- The list node itself has no target: with `expandPlacement: "children"` it is a label (title required, `url: null`); with `"inline"` it is not emitted at all.
- Watch ids: `wbPages:any` — every page event maps to it too, so any page change rebuilds menus that contain a page list.
- `mapToLanguage`: the query runs in the copy's language, and `path` and `path_startsWith` values get the copy's language code in their path (through `PagePath.setLanguageCode`, in nested `AND` / `OR` too). With no languages configured, or a language that is not enabled, the data is unchanged. When the target language is the default language of the configured languages, a leading supported language code is removed instead (`/de/blog/` becomes `/blog/`, `/de` becomes `/`), because pages of the default language carry no prefix. Limitation: a project whose original pages are not in the default language needs a manual edit.

**CMS — `cmsEntry`** (registered from `@webiny/navigation-menus-cms`):
- `data: { modelId, entryId }`. Title optional; fallback is the entry's title field (`model.titleFieldId`).
- `resolve`: published entries by ids, batched per model, without authorization (same reasoning as pages). URL from the entry URL template (below). The by-ids read drops an entry that belongs to another model than `data.modelId` (entry ids share a DynamoDB partition without the model id), so such a node is not live. A model that is missing or not eligible (below) makes the node not live, never an error.
- `validate`: Menus are not per-user. Saving a node checks only that its model is eligible and (for lists) that the query is valid; it does not check the editor's CMS access. Per-user menus are custom work: a project registers its own node type (as the Website Builder and CMS bridges do) and loads content with per-user permissions there. Admin read endpoints (`describe`, placeholders, preview) use the editor's normal CMS permissions. (User decision, 2026-12-04.) A node whose model is not eligible gets an issue at `data.modelId`. The entry is not checked on save: a missing or unpublished entry drops out of the built menu by itself. Data that fails the node's schema is reported by the validator.
- Watch ids: `cms:entry:<entryId>`, `cms:modelDef:<modelId>`.

**CMS — `cmsModel`** (a link to a model's landing page):
- `data: { modelId }`. Title optional; fallback is the model name.
- `resolve`: URL from the model URL template.
- `describe()` (no model id) lists the eligible models for the pickers, with the editor's normal CMS permissions. `validate` as for `cmsEntry`: the model must be eligible.
- Watch ids: `cms:modelDef:<modelId>`.

**CMS — `cmsEntryList`** (entries by query instead of one by one):
- `data: { modelId, where?, sort?, limit }`, validated by a strict data schema (unknown keys are rejected). `where` and `sort` use the CMS's own list format (the one its API uses, e.g. `{ category: "energy", price_gte: 10 }`, nested AND / OR included, which also covers the admin's "all / any of these conditions"), mapped by the existing `CmsWhereMapper` / `CmsSortMapper` (`features/whereMapper`, `features/sortMapper`).
  - `where` keys: `<fieldId>` (equality) or `<fieldId>_<operator>` for a field `describe` lists, `folderId` (the exact folder, no subfolders; it replaces the `location.folderId` key of the CMS format), plus `AND` / `OR` (non-empty arrays of non-empty objects, nesting depth at most 3). Leave `where` out for no filter; `{}` is rejected. Values: a string up to 200 characters, a finite number, a boolean, `null`, or an array of 1 to 50 of those.
  - Operators per value type: text `eq`, `not`, `in`, `not_in`, `contains`, `not_contains`, `startsWith`, `not_startsWith`; long text `contains`, `not_contains`; choice (predefined values) `eq`, `not`, `in`, `not_in`; number `eq`, `not`, `in`, `not_in`, `lt`, `lte`, `gt`, `gte`, `between`, `not_between`; boolean `eq`, `not`; date `eq`, `not`, `lt`, `lte`, `gt`, `gte`; `folderId` `eq`. `null` is allowed only for equality and `_not`; arrays only for `_in`, `_not_in`, `_between`, `_not_between` (the `between` operators take exactly two numbers). Date `eq` and `not` need a full ISO datetime; `lt`, `lte`, `gt`, `gte` accept date-only strings. Reference fields, multi-value fields and other types are not filterable in this iteration.
  - `sort`: at most one `<key>_ASC` or `<key>_DESC` of a sortable field (`createdOn`, `firstPublishedOn`, `lastPublishedOn`, and the sortable model fields); default `["firstPublishedOn_DESC"]`. `limit`: 1 to 100, default 10.
- `expand`: lists the model's published entries matching `where`, sorted, capped at `limit` (editor-set, default 10, code-level maximum 100; the same default and maximum apply to `wbPageList`). Each generated node is a `cmsEntry` node: title from the title field, URL from the entry URL template. A generated node whose URL cannot be built is left out and counted on the list node's flag ("URL not built · n"). Task writes skip `validate`, so `expand` checks the stored query against the model again before it reads, and reads nothing when the check fails.
- The list node itself has no target: with `expandPlacement: "children"` it is a label (title required, `url: null`); with `"inline"` it is not emitted at all.
- `describe({ modelId })` returns `{ fields: [{ id, label, valueType, operators, sortable, options? }], maxLimit: 100 }`, the shape of `wbPageList`. `valueType` is `text`, `number`, `boolean`, `date` or `choice` (with `options: [{ label, value }]`). `folderId` (text, `eq`, not sortable) and `createdOn`, `firstPublishedOn`, `lastPublishedOn` (date, no operators, sortable) are always listed; a model field with one of those ids is not. Model fields named `location`, `published`, `latest` or `wbyDeleted` are not listed and not filterable, because CMS storage reinterprets those keys. `describe` checks the caller's access to the model.
- `validate`: the query against the model, with the eligible-model check (no editor access check). Both `describe` and `validate` are new code: the mappers only move field keys under `values` and validate nothing. A `where` or `sort` key that is not `AND`, `OR`, `folderId` or a listed field (system keys included, at any depth) is `fieldRemoved`; an operator the field's type does not allow is `operatorNotAllowed`; any wrong value shape is `fieldTypeChanged`. This matters because the published filter is applied at the top level only and the read runs without authorization. A list publishes every published entry of an eligible model that matches its query, whatever folders or own-only limits the editor has. Menus are not per-user. Saving a node checks only that its model is eligible and (for lists) that the query is valid; it does not check the editor's CMS access. Per-user menus are custom work: a project registers its own node type (as the Website Builder and CMS bridges do) and loads content with per-user permissions there. Admin read endpoints (`describe`, placeholders, preview) use the editor's normal CMS permissions. (User decision, 2026-12-04.)
- Watch ids: `cms:modelDef:<modelId>` and `cms:model:<modelId>` (any entry change in the model rebuilds menus that list it).

**CMS — shared:**
- Entry events (each maps to `cms:entry:<entryId>` and `cms:model:<modelId>`):
  - `EntryAfterPublishEvent`, `EntryAfterUnpublishEvent`, `EntryAfterRepublishEvent` (republish rewrites `lastPublishedOn` and values, `CreateRepublishEntryDataFactory.ts`)
  - `EntryAfterDeleteEvent` (covers both permanent delete and move to bin, `permanent: false`, `DeleteEntry/MoveEntryToBinUseCase.ts`; there is no separate trash event)
  - `EntryAfterDeleteMultipleEvent` (bulk delete publishes no per-entry event, `DeleteMultipleEntries/DeleteMultipleEntriesUseCase.ts`; maps every id in the payload)
  - `EntryAfterRestoreFromBinEvent`
  - `EntryRevisionAfterDeleteEvent` (only when the deleted revision was published, from `entry.status` in the payload)
  - `EntryAfterMoveEvent` (folder move) maps to `cms:model:<modelId>` only.
- Model events (map to `cms:modelDef:<modelId>`): `ModelAfterUpdateEvent` (rename, field removal, title-field change), `ModelAfterDeleteEvent`, `ModelAfterCreateEvent` and `ModelAfterCreateFromEvent` (a model created after menus reference its id makes those nodes live). A model update that makes a model not eligible still triggers a rebuild. Events of models that are not eligible trigger nothing. A model's fingerprint (field ids, types, title field and the other inputs of the build) is part of each menu's build fingerprint, so a model change rebuilds menus when the code or model changes between builds.
- These events fire for every model, private ones included, unless a model is built with `lifecycleEvents: false` (`features/modelBuilder/models/PrivateModelBuilder.ts`). The CMS node type ignores events of private models, and every `navigation-menus` model is built with `lifecycleEvents: false` (like webhooks), so the task's own writes never run watch queries.
- Eligible models, for pickers, `validate` and every build read: not private, not singleton (tag `singleEntry`, even when it publishes), and publishing enabled (no `$publishing:false` tag). A node or list that points at any other model is never read and is not live.
- Reads (`GetPublishedEntriesByIds`, `ListPublishedEntriesUseCase` for `expand`, `features/contentEntry/ListEntries/ListPublishedEntriesUseCase.ts`) run in `withoutAuthorization`. Menus are not per-user. Saving a node checks only that its model is eligible and (for lists) that the query is valid; it does not check the editor's CMS access. Per-user menus are custom work: a project registers its own node type (as the Website Builder and CMS bridges do) and loads content with per-user permissions there. Admin read endpoints (`describe`, placeholders, preview) use the editor's normal CMS permissions. (User decision, 2026-12-04.)
- Public output holds only the entry title and the values of the template keys listed in 5.8.
- `mapToLanguage`: returns data unchanged. CMS entries have no language and no link between language versions in this codebase (no language or locale concept in `packages/api-headless-cms/src`), so a copy keeps pointing at the same entry or model; `{language}` in URL templates still gives per-language URLs. If CMS gains languages later, only this method changes.
- Settings contributed (5.8): `cms.entryUrlTemplate` and `cms.modelUrlTemplate` (defaults), and `cms.models.<modelId>.entryUrlTemplate` / `.modelUrlTemplate` (per model). Each is its own leaf key in the cascade. Node override keys: `entryUrlTemplate`, `modelUrlTemplate`.
- Template lookup for a node: walk the levels node → menu → language → global; at each level take the per-model template if set, else the default; the first level that has either wins. So a German language-level default beats a global per-model template; a language that wants a per-model route sets it per model.
- No built-in default templates: until a template exists, CMS nodes have no URL (5.5 live vs. URL) and the admin prompts to configure one.

### 5.8 Settings and URLs

**Settings fields**: the core contributes `baseUrl` and `trailingSlash`. Node types contribute their own (5.5), namespaced by app (`cms.*`). Each field: zod schema, admin form input, overridable-per-node flag.

**Cascade** — every setting is a leaf key (a map such as `cms.models` cascades per leaf, never as a whole). For each leaf key, the most specific level that has a value wins:

```
node override  →  menu settings  →  language settings  →  global settings
(node.overrides)  (menu.settings)   (settings.languages[menu.language])  (settings.global)
```

- Global and language levels live in `NavigationSettings`; language sets are partial.
- Menu settings are partial, part of the menu revision, published with it. Clone does **not** copy them (a copy starts empty and inherits its language and global settings, so a root's `baseUrl` or language-specific template never leaks into another language); sync does not touch them.
- Node overrides only for settings the node's type marks overridable.
- The admin shows where each effective value comes from ("inherited from: language de").
- Saving `NavigationSettings` triggers a rebuild of every menu group (coalesced, 5.11).

**`baseUrl` unset**: `url` equals `path` (relative) and the admin shows a warning. A fresh tenant without a `NavigationSettings` entry behaves as all-empty.

**URL rule** (all node types): a resolved value with a scheme (`https:`, `http:`, `mailto:`, `tel:`), a leading `//`, or starting with `#` or `?` is used as entered. Any other value is a path and must start with `/`; it is joined onto the effective `baseUrl` with exactly one `/`. `baseUrl` may include a path prefix (`https://www.siemens.com/de`), so `siemens.de` and `siemens.com/de` are both just settings.

**Trailing slash** (`trailingSlash`: `leave` (default) | `add` | `remove`): applied last to every URL built from a path (page paths, template results), at the global, language and menu levels of the cascade; not overridable per node. Never applied to absolute values used as entered (external links), to the part after `?` or `#`, or to paths ending in a file name (`/files/report.pdf`). There is no per-model switch: with `leave`, the URL template itself decides (`/blog/{entry.values.slug}/`).

**URL templates** (shared engine in the core, used by node types such as CMS):
- Literal text plus `{key}` placeholders, one key per placeholder (no fallbacks).
- A picked template is checked again against the save-time schema at resolve time, for all three CMS node types: a stored template that skipped validation gives no URL.
- Keys for CMS: `modelId`, `language`, `entry.id`, `entry.entryId`, `entry.values.<field>` (root-level, single-value text fields), and date keys `entry.createdOn`, `entry.firstPublishedOn`, `entry.lastPublishedOn` plus root-level single-value datetime fields that are not `time`. Model templates use `modelId` and `language` only. `{language}` is the menu language; a menu without one gives no URL.
- Every CMS template is a trimmed string of 1 to 500 characters that starts with `/` (but not `//` or `/\`) or with `http://` / `https://`, because `validateUrlTemplate` alone accepts `//host/{x}` and `javascript:{x}` as literal text. A picked template is checked again at resolve time, so a stored template that skipped validation gives no URL; a value that renders to an unsafe URL gives no URL.
- Date format modifier: `{key:date:FORMAT}`, `{key:date}` = `YYYY-MM-DD`. Tokens: a small fixed set (`YYYY`, `MM`, `DD`, `HH`). UTC. `:date` on a non-date key is rejected. 
- Model templates may only use `modelId` and `language`.
- Validation on save: syntax and modifiers always; keys against the model's fields where the model is known (per-model templates, node overrides). Default templates are checked per model at build.
- Warnings: template validation also returns warnings, decided by the backend and only displayed by the admin. Codes: `lastPublishedOn` ("The URL changes on every republish."), `titleField` ("The URL changes when the entry is renamed."), `noUniquePlaceholder` (no placeholder unique per entry, so every entry gets the same URL; unique are `entry.id`, `entry.entryId` and text fields with a `unique` validator). Warnings do not block saving.
- Endpoints for the admin, delivered with the CMS node types: list a model's placeholders; render a preview URL for a template and a real entry (a chosen one, or the latest published one), returning the URL or the reason it cannot be built, plus the template's warnings. Both take `context: { modelId, entryId?, language? }` and run with the caller's identity: a caller without access to the model gets `Cms/Model/NotAuthorized`, and without access to the entry `Cms/Entry/NotAuthorized`, never placeholders or a URL. A model that is missing or not eligible gives a not-found error. Without `modelId` an entry default template lists the generic keys and its preview returns `missingValue` for `modelId`. Reasons: `invalidTemplate` (with the errors), `missingValue` (with the placeholder), `noLanguage` (the template uses `{language}` and the context has none), `invalidDate` (a date value that cannot be formatted), `invalidValue` (a value that is not a usable string), `noEntry` (no published entry to render) and `unsafeUrl`. Placeholders through references (`category.slug`) are not supported in this iteration.
- Build: values URL-encoded. An empty value, or a field that no longer exists, gives the node no URL and flags it in the admin ("URL could not be built"); the node then follows the live-vs-URL rule (5.5): kept as a label if it has live children, otherwise dropped.
- Example: `/news/{entry.firstPublishedOn:date:YYYY}/{entry.firstPublishedOn:date:MM}/{entry.values.slug}`.

### 5.9 Languages: clone + sync

- Each menu has at most one `language`, fixed at creation. A copy is created by cloning the root:
  - Copies the root's published revision (latest if never published; not its menu settings, 5.8), sets every node's `sourceNodeId`, maps every node's `data` through its type's `mapToLanguage`, and sets `needsTranslation` on every node with its own text (a `title`, or translatable node fields with a value). Nodes without a title of a `languageAware` type use the translated target's title and are not flagged; titleless nodes of other types (CMS) are flagged. Nodes with `overrides` are flagged too (an override may hold a language-specific URL). Generated children always use their entries' titles and are accepted as untranslated. No equivalent: data keeps the source-language target, `missingTranslation` set.
  - The request creates the menu and its settings record (`source`, `syncMode`, `clonedSourceHash`, `adoptRequestedAt`) and triggers a build. It does not touch sync state.
  - The task creates sync state (`lastSyncedSourceHash` = `clonedSourceHash`) and adopts: in a publishing mode it writes a `systemStamp` (same write rule and order as sync) and records it, so the copy publishes per its mode without a manual first publish. Under the default `publishWhenTranslated` a fresh clone stays offline until translated; under `publish` it goes live at once with source-language text (intended).
- An editor unpublishing a copy in a publishing mode, or publishing a revision that is not its latest (rollback), switches the copy to `draft` mode in the same request. The admin says so.
- Switching to `publish` / `publishWhenTranslated` sets `adoptRequestedAt` and triggers a build; the task adopts the latest revision. If it is locked (after unpublish or rollback), adopting creates a new revision, so switching back republishes at once (intended).
- The slug lives on `NavigationMenuGroup` (5.3), not on menus: root and copies always share it, and it is locked once the group has been built.
- Clone rejects a language that already exists in the group.
- Sync (source → copy):
  - Structure, node `data` (mapped to the copy's language), `openIn`, `expandPlacement` and non-translatable node fields are copied from the source.
  - `title`, translatable node fields and `overrides` are kept from the copy. Exception: an untranslated title follows the original. When the copy node still has `needsTranslation` and its title equals the source title before the change, it takes the new source title (flags as below). A translated node, a title that differs, or an unknown old source title (the revision it synced from is gone) keeps the copy's title. A cleared source title is followed too: the copy node loses its title and stays flagged `needsTranslation`.
  - Source text changes: each copy node stores `sourceTextHash`. When the source node's title or translatable fields change, the copy keeps its translation but gets `needsTranslation` again, so `publishWhenTranslated` waits for a re-translation. The source title before the change is kept in `sourceTitleBefore` so the admin can show "was …"; nodes sync touched get `changedBySync` (the "Changed by sync" filter).
  - Copy-only nodes are kept. If their parent disappears from the source, or becomes an expanding node, they move up to the nearest surviving ancestor (or the root level) and are flagged "moved by sync". Never dropped.
  - Nodes the copy deleted are tombstoned (`excludedFromSync`, 5.6) and not re-added; the tombstone covers the whole subtree, so new source children under it are not added either. The admin lists a copy's tombstones with "Restore from source", the `restoreMenuNodes` mutation, which removes the tombstone (an editor save through the stale guard, checked for tree shape, not merged) and requests a forced sync (below), so the node comes back in the copy's draft on the next build (and goes live per the copy's mode).
  - New source nodes arrive with the source's title and `needsTranslation`.
  - Source trees are read without their tombstones. A copy node that is a child of a tombstoned source node ("ungroup") is kept and treated as copy-only unless it is linked to a live source node. If two copy nodes link to the same source node, the first keeps the link and the other stays copy-only. `sourceTitleBefore` comes from the source revision whose tree hash equals `lastSyncedSourceHash` (read once per pass); if that revision is gone there is no "was" text. A copy node keeps the id of its source node (`sourceNodeId` equals `id` at creation; ids only have to be unique within a menu). Sync, re-map and adopt write at most once per copy per pass, and a system write is checked against the revision the pass read: an editor save made after the read is never overwritten.
- Changing a node's type: allowed in the editor. The node keeps its id, title, `openIn`, node fields and, where the new type allows them, its children; `data` and `overrides` are reset unless the new type can take them over (the API's `convertFrom` could carry `modelId` over between `cmsModel` and `cmsEntryList`, but nothing calls it yet: the admin resets `data` on every type change, so `modelId` is not kept on that change). The admin says what will be lost before the change. Not available for unknown types.
- `hidden` is copied from the source by sync, like structure.
- Admin read endpoints for copies (computed on demand, nothing stored):
  - "what changed in the original since the last sync": added, moved, renamed, re-linked and removed nodes, from the source's published tree against the copy, matched by origin id;
  - clone preflight for a root and a language: how many nodes have an equivalent target in that language and how many will be flagged `missingTranslation` (a dry run of `mapToLanguage`).
- "Mark as translated" (per node and in bulk) clears `needsTranslation` without other changes, for nodes whose fallback title or override is already right. It is an editor save.
- Cloning and previewing a copy need read access to the root. `publishWhenTranslated` re-reads the copy's latest revision by id right before publishing, so a draft with flags is never published.
- Re-map: every build, for each copy not in `manual` mode, nodes with `missingTranslation` or a dead target are mapped again through `mapToLanguage` from their root data. Found: data replaced, flag cleared. Not found: a flagged node stays as is; a node whose translated target died stays dead (dropped by the build, does not block `publishWhenTranslated`). For `manual` copies, re-map runs as part of "Sync now".
- Sync, re-map and adopt write into the latest revision if it is an unlocked draft, otherwise into a new revision from it. Sync and re-map write only when something changed. Every write sets a new `systemStamp`.
- Write order (interrupted runs heal): (1) new stamp → `nextStamp` in sync state (publishing modes; `pendingStamp` untouched); (2) revision with that stamp; (3) in sync state: `pendingStamp` = `nextStamp`, clear `nextStamp`, write `lastSyncedSourceHash` / `adoptHandledAt`; (4) in the owner record: `syncHandledAt`. Crash after (1): earlier pending publish survives, unchanged hash makes the next run sync again. Crash after (2): publish pending, next run completes it. Crash after (3): the "Sync now" stays pending and runs again; the sync finds nothing to change (idempotent).
- Sync modes (per copy). Automatic sync runs when the source is published, never on source save:
  - `manual`: "source has changes" + "Sync now" (syncs into the draft, no publish).
- Forced sync: "Sync now" is available in every mode and syncs regardless of `lastSyncedSourceHash`; afterwards the copy's mode applies (publishing modes set a pending publish when the sync wrote something). It is also requested automatically by "Restore from source" and when an editor deletes a revision of a non-`manual` copy (a system-written draft may have been deleted); for a `manual` copy the admin shows "sync recommended" instead (`syncSuggestedAt` on the request record). A forced sync stays pending while the source has no published revision. Without it, a copy that lost a synced draft would stay behind until the source changed again.
  - `draft`: sync and re-map into the draft; never published automatically.
  - `publish`: pending publishes are published by the task, the whole draft including a copy editor's unpublished edits. Never-published copies too.
  - `publishWhenTranslated` (default): like `publish`, only when no `needsTranslation` / `missingTranslation` nodes remain. An editor save that clears the last flag triggers a build that publishes the whole draft.
- More modes (structure-only, mirror) may come later.

### 5.10 Website API

- Read GraphQL query, e.g. `getNavigationMenu(slug, language?)`, returning `NavigationMenuBuild.resolvedTree` (one read). GraphQL cannot select a tree of unknown depth, so the query returns a flat node list with `parentId`, and the SDK nests it. `extensionFields` carries the node-field values. Access like Website Builder's website reads: SDK API key with `navigationMenus.menu` read permission. Without `language` it returns the menu with that slug and no language; no fallback.
- Who may read: a caller that is not anonymous (the SDK always sends an API key) and has the `navigationMenus` menu read permission. The permission stays so a project can keep its menus private (user, 2026-12-09).
- SDK methods in `@webiny/sdk` / `website-builder-sdk`: `sdk.navigationMenus.getNavigationMenu({ slug, language })` returns the flat node list with `parentId`; `getNavigationMenuTree({ slug, language })` returns the nested tree built client-side.
- Response:

```ts
interface ResolvedMenu {
    slug: string;
    language?: string;
    nodes: ResolvedNode[];
}

interface ResolvedNode {
    id: string;                          // generated nodes: "<listNodeId>:<key>"
    type: string;
    title: string;
    url: string | null;                  // absolute when baseUrl is set, else equals path; null for groups and URL-less labels
    path: string | null;                 // the part after baseUrl; null for groups and absolute links
    openIn?: "self" | "blank";
    generated: boolean;
    extensions?: NavigationMenuNodeExtensions; // generated from node fields; absent when none registered
    children: ResolvedNode[];
}
```

- `extensions` is typed in GraphQL (generated type; omitted when no node fields are registered). Field changes on deploy: the read resolver maps stored values onto current fields (unknown dropped, missing `null`); the build never fails on extension values.
- Build rules: hidden nodes, not-live nodes and unknown types are removed with their subtree; URL-less nodes follow 5.5 (label if live children, else removed); groups left without live children are removed.
- Sync state `systemSavedOn`: build-task writes carry the triggering user's `savedBy`, and editor saves keep the stored `systemStamp`, so neither tells who wrote last. The sync state therefore records `systemSavedOn` (the `savedOn` of the last system-written revision); the admin treats a menu as last modified by sync when it equals the latest revision's `savedOn`. A crash between the stamped write and the sync state update is healed by the next pass. Known limits: a draft-mode crash after step (2) of the write order is not healed, and an editor save between a crash and the heal is recorded as a system write.

### 5.11 Build pipeline and one build per group

Builds run in a background task per **menu group**, because tens of languages with hundreds of nodes, plus expansions, can take a while.

**Guarantee level: best effort.** No storage package has conditional writes; private-model create has no existence check unless `failIfExists` is passed, and even that is check-then-write (`CreateEntryUseCase.ts`, `isTakenEntryId`); CMS update is read-merge-write. "One build per group" and "the final build reflects the latest state" are best effort: overlap and missed rebuilds are rare and self-healing. An overlapping build is harmless. Manual "Rebuild" is the fallback.

Triggers (all go through the trigger below; each names the group(s) to build):
- menu published, unpublished or deleted (not task-originated publishes)
- node type events (5.5), for every menu whose `editorWatchIds` or `systemWatchIds` contains a touched id
- `NavigationSettings` saved: a "rebuild all" dispatcher task, coordinated like a group under the reserved key `all-menus` (same request/owner records; `__all__` is not a valid entry id), runs in phases `groups`, `sweep` and `delete`: it pages through all `NavigationMenuGroup` records and runs the group trigger for each, then pages through `NavigationMenuBuild` records and finds builds whose group record no longer exists, then deletes them (cleans up after a root delete whose task never ran). A rerun restarts from the first page; a crash mid-way is retried by the next settings save or by "Rebuild all" in the settings screen (best effort, like everything else here). No storage calls in a loop inside the request.
- manual "Rebuild" and "Sync now" (forced sync), revision delete on a copy, "Restore from source"
- Detach (both groups); slug change while unlocked
- editor save of a `publishWhenTranslated` copy with a pending publish and no flags left
- clone, switch to a publishing mode, root delete, editor unpublish or rollback of a copy (5.3, 5.9)

Requests never write build records; only the task does.

Group coordination, split by writer:

`NavigationMenuGroupRequest` — written by triggers only:
- `requestId` (text) — fresh random value on every trigger
- `deletedMenuIds` (JSON map menu id → deletedAt) — menus deleted in this group; the task removes their sync state and builds and records them in `deletionsHandledAt` on the owner record
- `touchedMenuIds` (JSON map menu id → time) — menus a trigger named, so the task builds them even when a list query lags
- `syncRequestedAt` (JSON map copy id → timestamp)
- `syncSuggestedAt` (JSON map copy id → timestamp) — `manual` copies where a sync is recommended (a revision was deleted); cleared from view once `syncHandledAt` is newer

`NavigationMenuGroupOwner` — written by a trigger only when taking ownership, otherwise by the owning task and by Stop:
- `ownerToken`, `buildTaskId`, `heartbeatAt`
- `slugConflict` (boolean) — set when the slug check finds the slug built by another group; build status shows it, and the editor resolves it by changing the slug
- `everBuilt` (boolean) — set when the task writes the group's first build; locks the group slug (5.3)
- `handledRequestId` (text) — the `requestId` the task last handled
- `syncHandledAt` (JSON map copy id → the `syncRequestedAt` value handled, not the handling time). A "Sync now" is pending while requested is newer than handled.
- `syncErrors` (JSON map copy id → `{ message, at }`) — why the last sync of a copy failed (stale causes below apply to editor actions, not here)
- `deletionsHandledAt` (JSON map menu id → deletedAt handled)

Owner and request records change through `update(groupKey, patch)`: only the given fields change. Owner `update` takes an optional `expectedOwnerToken` and applies the patch only when the stored token equals it. Both stay whole-entry read-merge-write in storage, so two racing writers can lose one patch; the next trigger or pass repairs it.

Owner is **alive** when `ownerToken` is set, `heartbeatAt` is within the staleness timeout, and `buildTaskId` is empty (being triggered) or resolves to a pending or running task. `BuildTaskStatus` wraps `GetTaskUseCase`: a missing task is inactive, a pending or running one is active, and a read error counts as active (never start a second task on a read error). A failed, aborted or finished task is dead. `isOwnerAlive` is the single rule used by the trigger and by build status.

Trigger (request):
1. Write a fresh `requestId` (and `syncRequestedAt[copy] = now` for "Sync now").
2. Read the owner record. If alive, stop.
3. Take ownership: write `ownerToken` + `heartbeatAt = now` + empty `buildTaskId`; trigger the task with the token as input (task id known only after triggering, `BackgroundTaskService.ts`); re-read and write `buildTaskId` only if the token is still ours. If triggering fails, clear the token.

Task:
1. Read the owner record; not our token → stop without writing. Write `heartbeatAt`. Remember `requestId`. The task returns `continue` with its progress when the runtime is close to its timeout, and on a storage failure (the runner retries, bounded by `maxIterations` 50); after the owner was released, the `released` flag makes the next iteration skip the steps and only re-run the post-release check.
2. Load effective settings once (global, languages); per menu add menu settings; per node add overrides.
3. For every menu in the group:
   - create missing sync state; handle pending adopt requests
   - sync where needed (`draft`/`publish`/`publishWhenTranslated` copies whose source's published hash differs; any copy with a pending forced sync, including re-map); update `lastSyncedSourceHash`; record `syncHandledAt`
   - re-map copies (5.9)
   - publish copies per mode when a publish is pending
   - from the published revision: `resolve` (one call per node type per menu), `expand` (one call per node type per menu), apply the URL rule, write `NavigationMenuBuild`
   - update `systemWatchIds` (including generated nodes' watch ids)
   - `slugConflict` is checked every pass, before the build record is written (the deletion cleanup still runs during a conflict)
   - before each write: re-read the owner record, stop if not owner; after each menu: `heartbeatAt`
   - a menu whose build fails (a node type throws, a write fails) keeps its previous `NavigationMenuBuild`; the failure is recorded per menu on the owner record (`buildErrors`: menu id → message, cleared on the next successful build of that menu) and the task continues with the next menu. The admin shows build status per language.
4. Delete builds whose build key no longer matches a published menu of this group, and the sync state and build of every pending entry in `deletedMenuIds`. Cleanup is by build key, so a renamed slug or a detached copy leaves no stale build.
5. Finish, ownership-checked: if `requestId` changed, go back to step 2. Otherwise clear `ownerToken`, `buildTaskId`.
6. Re-read the request record: if `requestId` changed and nobody owns the group, self-retrigger. Remaining window accepted.

Deploys: removing a node type, changing node fields, or changing a code-defined CMS model emits no event. Every build stores a `fingerprint` (registered node types, node fields, settings schema, plus node-type contributions such as CMS's hash of the models it uses). The admin compares it part by part with the running code's fingerprint and shows which parts changed, by name (node types added or removed, node fields, settings, CMS models), with "code changed since the last build — Rebuild all". No automatic rebuild on deploy in this iteration.

Code-change status endpoint (`getCodeChanges`, needs read access to settings): it computes the current fingerprint once and compares it with up to `MAX_CODE_CHANGE_SCAN` (500) stored builds, returning the number of built and outdated menus, the union of changed parts by name, and `truncated` when more builds exist. Limit: node types are compared over the stored keys plus the types the menu's published tree uses, but node-type contributions (such as CMS model hashes) are compared over the stored keys only, so a contribution that was absent at build time is not reported until that menu rebuilds.

Self-trigger loop: task-originated publishes do not trigger (marked through the publish call's context; mechanism: builder's call).

Stop and recovery:
- Admin shows "Building…" while the group has a live owner, with Stop. Stop clears `ownerToken`/`buildTaskId`, then aborts `buildTaskId` if set. Abort only flips the status (`BackgroundTaskService.ts`); the task stops on its next ownership re-read. A task returning `done` after abort is recorded as success (`DatabaseResponse.ts`), so the owner record is the source of truth.
- A Stop racing a trigger can leave a token; the `buildTaskId` write is guarded, and a leftover token goes dead through staleness.
- Staleness timeout: builder's call (a few minutes).

Load note: `cms:model:<id>` watches mean any entry change in an expanded model rebuilds the menus using it. Coalescing absorbs bursts; a busy model costs one build per burst.

### 5.12 Admin

- Own section in the admin navigation, inside the admin layout.
- Menu list (title, slug, language, status, build state; menus grouped by menu group). It is fed by one `listMenuSummaries` query (read access to menus): every menu of the tenant up to `MAX_MENU_SUMMARIES` (1000) with its status, build, translation, duplicate and attention data, in a fixed number of batched reads. Search, filters, sort and grouping run in the admin over the loaded set; a set cut off by the cap is flagged `truncated`.
- Menu editor: drag-and-drop tree, node form (type-specific data form, title with inherited fallback, open-in, overrides, node fields), menu settings, revisions, Save / Publish, build status, Rebuild / Stop, language copies (clone, sync mode, "Sync now", flags). Language copies are managed in one drawer, opened from the menu list's row menu (originals) and from the editor toolbar (any member of the group): the original and its copies with status, sync mode, translation progress, "Sync now", "What changed since the last sync" and sync errors, plus "Create language copy". The list also has "Duplicate as new menu", Detach, Retry of a stopped duplicate and, in the blocked delete dialog, Detach and Delete per copy.
- Older revisions open read-only in the editor. There is no branch-from-revision operation: roll back to an older revision (publish it), then edit the latest.
- List preview endpoint (`previewListNodes`): for a list node's current (unsaved) `data` it runs `validate` and the query and returns the first generated nodes with their URL or the reason a URL could not be built, plus the total number of matches (a count next to the limit: "12 of 17 matching"; the count is the optional `totalCount` of the node type's `expand` result). It needs edit access to menus, the same as saving, because `expand` reads without authorization; a read-only user sees no generated nodes. At most 20 nodes per call.
- Admin extension point: `NavigationMenusConfig` in `@webiny/navigation-menus` registers node types and settings fields for the admin (5.5).
- Generated nodes shown as a read-only preview under (or, for in-line placement, at the level of) their list node. Previews load on request: opening a menu runs no list query; a tree preview loads when its node is expanded (one batched `previewListNodes` call per expand, save or quiet reload), and the node form's preview widget loads on "Load preview" (or when the node is expanded in the tree) and then re-runs after edits until another node is selected. Plans: `docs/.bruno/plans/2026-12-07-navigation-menus-preview-rows-on-expand.md`, `docs/.bruno/plans/2026-12-07-navigation-menus-preview-on-request.md`. Query form per node type: a condition builder for flat conditions plus a raw mode for complex ones, both checked by `validate`.
- Settings screen (`/navigation/settings`, in the main menu group "Navigation" next to "Menus"): global and per-language settings, with app-contributed sections (e.g. CMS URL templates per model), showing inherited values (the source level, and the chain in "Why this value?"). One save sends only the changed maps. The code-changed banner and "Rebuild all menus" (5.11) live on this screen only. A warning shows while the site-wide `baseUrl` is not set (5.8).
- Menu settings: a drawer in the editor with the menu title and the menu-level settings. Title and settings are part of the revision and save with the tree; publish keeps unsaved draft edits. The identifier of an original is editable until the first build (an input with an availability check and "Change identifier"; it saves at once through `changeMenuSlug`, outside Save, so unsaved edits stay; it is also how a slug conflict is resolved); after the first build it is shown read-only with a link to "Duplicate as new menu". A copy shows the original's identifier read-only. Warnings returned by `updateMenu` show under their row. The form and tree previews show URLs under the saved menu settings; unsaved settings show after Save.
- Node URL overrides: a section in the node form for a node type that lists `overridableSettings`, showing the value inherited from the menu, language and site-wide levels; a field registration can rank several keys per level (`cascadeKeys`), so a language default template beats a site-wide per-model one.
- Visual design: from the designer (brief: `docs/.bruno/specs/2026-12-02-navigation-menus-ui-design-brief.md`).

## 6. Left to the builder

- Exact names: feature flag, GraphQL types and operations, SDK method, event names, export paths, field builder method names.
- Placement of the node type abstraction within base packages, following the `WebhookProvider` precedent.
- How node field definitions and node type settings reach the admin.
- Max depth constant, expand limit maximum, zod schema details, staleness timeout.
- Admin component structure, within the designer's output.
- How CMS validators and `formModel` run against field definitions not attached to a real model (technical risk; spike early).
- Feature flag: a new flag means editing `@webiny/project` (`packages/project/src/components/FeatureFlag.tsx`); on by default like `CanUseWebhooks` unless decided otherwise.

## 7. Open

Nothing open.
