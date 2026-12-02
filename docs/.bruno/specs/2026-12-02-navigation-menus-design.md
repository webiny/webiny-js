# Navigation Menus — Design

Date: 2026-12-02
Status: draft, pending approval
Source brief: "Tree Structure Builder Feature DRAFT" (Notion export, product brief for a "Webiny Navigation Menu Builder").

## 1. Intent

Website owners need hierarchical navigation menus (mega-menus several levels deep, footer menus, mobile menus) that link to Website Builder pages and external URLs, carry project-specific metadata per item, and can be fetched by the website as ready-to-render JSON.

Today customers (e.g. Siemens) fake this with CMS folder structures or nested object fields in a CMS model. That approach is clumsy, cannot link Website Builder pages, and has no notion of "this menu is live".

## 2. Goals, non-goals, anti-goals

Goals:
- Editors build menus in the admin with a drag-and-drop tree, nest freely, and publish when ready (brief stories #2, #3).
- Developers add custom per-item fields through a small, self-explanatory code API (story #4).
- Developers fetch a published menu through GraphQL and the SDK (story #5).
- Multiple menus per tenant (header, footer, mobile, ...).
- Multi-language menus via cloned menus that can stay in sync with their source.
- Dead links never reach the website: unpublished or deleted pages drop out of the published menu automatically.

Non-goals (this iteration):
- CMS entries as link targets. Only Website Builder pages and URLs.
- Preview of menu changes on the website (story #1, "Won't Have").
- Extending the menu itself with custom fields. Only menu items are extendable.
- Admin-defined (UI-defined) custom fields. Custom fields are defined in code only.

Anti-goals:
- Users must not see or need to know that menus are stored as CMS entries. No CMS concepts leak into the public API, types, exports or docs.
- Menu builds must never slow down Website Builder page actions or menu saves noticeably. Builds for the same menu group should not run in parallel (best effort, see 5.9).

## 3. Constraints

- Storage-agnostic. The package must work on every storage combination Webiny supports (DDB, DDB+OS, SQL/Postgres). All data access goes through CMS and Website Builder use cases, never through storage directly.
- Package organised like `packages/webhooks`: single package `@webiny/navigation-menus` with `src/api`, `src/admin`, shared code, a project-level extension component mounting `api/Extension.js` and `admin/Extension.js`.
- Follows repo DI conventions (one abstraction/implementation per file, no `Impl` suffix on exports, minimal barrel exports, Result pattern).
- `navigation-menus` must not hard-depend on Website Builder. Website Builder plugs its link target in.
- Admin UI uses admin-ui components only, desktop only, inside the admin layout. Visual design comes from the designer.

## 4. Approaches considered

1. **CMS field type ("tree field")** — a generic tree field usable in any model. Rejected: menus need cross-app links (Website Builder pages), their own permissions, publishing semantics per menu and a dedicated editing experience. A field puts all of that on the model author and still does not solve page linking.
2. **One CMS record per menu item** (`Menu` + `MenuItem` models with `parentId`). Rejected: a menu read becomes a list of hundreds of records, multi-language copies multiply it, drag-and-drop becomes many writes, and publishing a menu as one unit is hard.
3. **Singleton record holding all menus.** Rejected: every save rewrites every menu, all menus share one record's size budget, concurrent edits to different menus collide.
4. **Standalone app, one record per menu, tree as compressed JSON, published menu pre-built in a background task (chosen).** One read per menu on the website, revisions and publishing per menu from the CMS, size budget per menu, custom fields validated by our own layer.

Also considered for link resolution: resolving page links on every website read (always fresh, but several use-case calls per menu view) vs. resolving at build time and rebuilding on page events (chosen: one read per menu view; writes carry the cost).

## 5. Decided design

### 5.1 Package

- Name: `@webiny/navigation-menus`, directory `packages/navigation-menus`.
- Admin label: "Navigation" (final wording up to design).
- Gated by a project feature flag the same way `webhooks` uses `FeatureFlag.CanUseWebhooks` (flag name: builder's call, e.g. `CanUseNavigationMenus`).
- Own permissions schema via `createPermissionSchema` (prefix `navigationMenus`; entity `menu` with read, write, delete, publish).
- Own domain events (`NavigationMenuAfterCreate`, `...AfterUpdate`, `...AfterDelete`, `...AfterPublish`, `...AfterUnpublish`, `...AfterBuild`).
- Own GraphQL schema (manage + read).

### 5.2 Storage (private CMS models, `$hidden`)

Revisioned content is kept apart from system state: published revisions are locked, and stay locked after unpublish (`packages/api-headless-cms/src/features/contentEntry/UpdateEntry/UpdateEntryUseCase.ts`, `CreateUnpublishEntryDataFactory.ts`), so anything the system updates outside an editor's save lives in non-revisioned records.

`NavigationMenu` — one entry per menu, revisions and publishing enabled (no `$publishing:false`). Editor content only:
- `title` (text, required)
- `slug` (text, required, URL-safe pattern like webhooks). Unique per tenant + language. Language copies share the source's slug, so the website switches language by passing a different `language` with the same slug.
- `language` (text, optional) — follows Website Builder, where page language is optional. Empty means "no language" (single-language projects).
- `tree` (text, `.compress()`) — JSON of the item tree, validated by zod on every write
- `systemStamp` (text, optional, hidden from editors) — random value written by the build task whenever it writes this revision (sync, re-map, adopt; 5.7). Editor saves leave it unchanged (CMS update merges input over the original values and skips undefined fields, `UpdateEntryDataFactory.ts`; the save input must omit it); a new revision copies it from its origin (`CreateEntryRevisionFromDataFactory.ts`). It also guards editor saves: every editor save, create-revision and publish of a menu sends the `systemStamp` it loaded, and `navigation-menus` rejects the action when the menu's **latest** revision's stamp differs (not the stamp of the revision acted on: a stale tab on an old locked revision must not create a revision that buries a sync) ("this menu was updated by sync, reload"). That stops a stale editor form from silently reverting a sync. The check is check-then-write (best effort). Revision versions cannot serve this purpose: they are reused after a revision delete and publish accepts any revision.

Per-menu system state is split by writer, because CMS update is a whole-entry read-merge-write: two writers on one record can silently drop each other's fields.

`NavigationMenuSettings` — one record per menu (id derived from the menu entry id), no revisions, no publishing. Written by requests only (editor actions):
- `menuId`, `groupId`
- `source` (text, optional) — entry id of the root this menu was cloned from. Cloning a copy clones its root instead (no clone-of-clone chains).
- `syncMode` (text, optional) — `manual` | `draft` | `publish` | `publishWhenTranslated` (default for new copies); only meaningful with `source`
- `editorWatchIds` (text, list) — watch ids (5.5) of the latest revision as last saved by an editor
- `clonedSourceHash` (text, optional) — content hash (tree + slug) of the root revision this copy was cloned from; set once at clone
- `adoptRequestedAt` (datetime, optional) — set at clone and when `syncMode` switches to a publishing mode: asks the task to adopt the copy's current latest revision as a system write

`NavigationMenuSyncState` — one record per menu, no revisions, no publishing. Written by the build task only (created on first sight, deleted by the task when its menu no longer exists). No `groupId`: the group always comes from `NavigationMenuSettings`:
- `menuId`
- `lastSyncedSourceHash` (text, optional) — content hash (tree + slug) of the source's published revision the copy was last synced from, updated even when the sync changed nothing; initialised from `clonedSourceHash`. Sync is needed when the source's published hash differs. Drives "source has changes" for `manual` copies. A hash, not a revision id, because a never-published root keeps editing and then publishes the same revision id.
- `pendingStamp` (text, optional) — the `systemStamp` of the task's last completed write into this copy in a publishing mode
- `nextStamp` (text, optional) — the stamp of a write in progress (write order, 5.7)
- `adoptHandledAt` (datetime, optional) — last `adoptRequestedAt` the task handled

Publish is **pending** for a copy when all hold: the latest revision's `systemStamp` equals `pendingStamp` or `nextStamp`, the published revision's `systemStamp` does not (or nothing is published). Any publish of that revision settles it without a write. An editor's draft created after deleting the system-written revision carries the published revision's stamp, so it is never mistaken for a system write. An editor's unpublish or rollback of a copy in a publishing mode switches the copy to `draft` mode (5.7), so it stays as the editor left it.
- `systemWatchIds` (text, list) — watch ids of the published revision and of every revision the task wrote

Page events find affected menus by querying `editorWatchIds` and `systemWatchIds` (two queries), then map each `menuId` to its group through `NavigationMenuSettings`.

Menu group: a root menu plus every menu whose `source` is that root, whatever its `syncMode`. Group id = root entry id.

`NavigationMenuBuild` — one record per published menu, no revisions, no publishing. Written only by the build task (5.9):
- `menuId`, `groupId`, `slug`, `language`
- `resolvedTree` (text, `.compress()`) — the ready-to-render JSON returned to the website
- `builtAt`

Deletes and unpublish (requests update state records and trigger; the task removes builds, so the website serves the old build for the few seconds until the task runs):
- Deleting a copy: its settings record is deleted; the task deletes its sync state and its build.
- Deleting a menu's **published revision** is blocked by `navigation-menus` (CMS allows it on non-singleton models, `DeleteEntryRevisionUseCase.ts`). Unpublish first, which follows the unpublish rules.
- Deleting a root: its settings record is deleted (the task deletes its sync state and build); its copies' settings records become standalone (`source`, `syncMode` cleared, `groupId` = own id). No revisions involved. The delete triggers the old group (removes the root's build) and each ex-copy's new group (rebuilds it under its new `groupId`). Copies keep their published state. Sync fields left in ex-copy trees (`sourceItemId`, tombstones, translation flags) are ignored for menus without `source` and stripped on the next editor save; cloning strips tombstones too.
- Unpublishing a root unpublishes nothing else; copies keep their published state and builds.

The menu itself is not extendable.

### 5.3 Menu item (stored shape in `tree`)

```ts
interface MenuItem {
    id: string;                          // unique within the menu
    sourceItemId?: string;               // item id in the source menu (language copies only)
    excludedFromSync?: boolean;          // tombstone: copy deleted this source item; stays in tree, hidden in admin, skipped by build, never re-added by sync
    needsTranslation?: boolean;          // set by clone and sync on items whose text needs translating (see 5.7); cleared when an editor edits the item
    missingTranslation?: boolean;        // set by clone/sync/re-map when the target has no published version in the copy's language; target keeps the source-language page; cleared by re-map
    title?: string;                      // see title rules below
    target: MenuItemTarget | null;       // null = group label without a link
    extensions: Record<string, unknown>; // custom fields from code extensions
    children: MenuItem[];
}

type MenuItemTarget =
    | { type: "url"; url: string; openIn: "self" | "blank" }
    | { type: "wbPage"; entryId: string; rootEntryId: string; openIn: "self" | "blank" };
```

`rootEntryId` is the page's translation root (`properties.sourcePage`, or the page's own entry id when it is the root). Set when the page is picked and by clone, sync and re-map.

Target type ids and payloads are registered (5.5); the union above is what ships.

Title rules:
- `url` items and group labels (`target: null`): `title` required.
- `wbPage` items: `title` optional. Build uses `title ?? publishedPage.title`. Page renames flow into menus automatically.

Structural validation (zod, ours): unique ids, valid target per registered type, `title` rules, `extensions` validated against registered fields (5.4). A max-depth limit is the builder's call (suggest a generous constant, e.g. 10).

### 5.4 Custom item fields (code API)

Developers extend menu items only. No per-target-type fields in this iteration. An optional `layout(...)` for the item form is allowed (cheap through `formModel`). API shape:

```ts
class MenuItemFields implements NavigationMenuItemExtension.Interface {
    execute(fields: NavigationMenuItemExtension.Fields) {
        fields.add("icon", field =>
            field
                .type("text")
                .label("Icon")
                .renderer("my-custom-renderer")
                .validation(validation => validation.required().maxLength(50))
        );
    }
}

export default NavigationMenuItemExtension.createImplementation({
    implementation: MenuItemFields,
    dependencies: []
});
```

- The builder is our own constrained wrapper. Under the hood it reuses CMS field definitions, CMS validators and the `app-admin` `formModel` renderers as much as possible. Nothing in the public API mentions CMS.
- Exact method names, the allowed field types and validators are the builder's call within these rules: a small fixed set (text, long text, number, boolean, select with options, date are reasonable); no nested objects, lists or references; a sensible default renderer per type; `.renderer()` to plug in a custom admin component.
- Fields can be marked translatable (for language sync, 5.7). Default: text-like fields translatable, others not. Method name is the builder's call.
- Values are stored under `item.extensions[fieldId]`.
- The same definitions drive: item validation on write, the item form in the admin, and the generated GraphQL type for `extensions` (5.8).
- The API extension and the admin side must agree on the field list; how definitions reach the admin (shared code, or served by the API) is the builder's call.
- Extensions are added through `webiny/api/navigation-menus` (exact export path is the builder's call, following the `webiny/api/tenant-manager` precedent).

### 5.5 Link target types (registered)

- `navigation-menus` defines the target type abstraction and ships the `url` type.
- Website Builder registers `wbPage` from its own packages, following the webhooks precedent: the API abstraction lives in `api-core` (like `WebhookProvider`, `packages/api-core/src/features/webhooks/Webhook/abstractions/WebhookProvider.ts`) and Website Builder implements it, so neither app depends on the other. The admin side has no precedent: the admin registry (label, icon, picker) in `app-admin` is new design. Exact placement is the builder's call within that rule.
- A target type provides:
  - API:
    - `type` id and zod schema for its payload
    - `resolve(targets)` → per target `{ title, path, live }`, one batched call through that app's own use cases
    - `mapToLanguage(targets, language)` → per target the equivalent target payload in `language`, or none; one batched call. Used by clone, sync and re-map. Types without a language concept (`url`) return targets unchanged.
    - `watchIds(target)` → ids to watch for this target (`wbPage`: `entryId` and `rootEntryId`)
    - `events` and `idsForEvent(event)` → the domain events that affect menus, and for each event the ids it touches (`wbPage`: the page's entry id and its root id). The handler queries `NavigationMenuSettings.editorWatchIds` and `NavigationMenuSyncState.systemWatchIds` for any of them.
  - Admin: label, icon, picker component.
- A target whose type is no longer registered keeps its data and shows as "unknown target" in the admin; the build drops it from the published menu.

### 5.6 Website Builder additions

- New internal use case `ListPublishedPagesByEntryIds` in `api-website-builder`: lists the **published** revision of each page by entry id, built on CMS `GetPublishedEntriesByIds` (`packages/api-headless-cms/src/features/contentEntry/GetPublishedEntriesByIds/`). No permission checks, not exposed through GraphQL; `GetPublishedEntriesByIds` applies access control itself, so the use case wraps the call in `withoutAuthorization` (needed when called from a request, already true inside a task). Reason: the build is system work and must see every page the menu references, whatever the triggering editor may read. Trashed pages count as not live.
- New internal use case `ListPageTranslations` in `api-website-builder`: for a batch of root page ids and a target language, returns the equivalent published page entry id. Translation linkage today is `properties.sourcePage` pointing at the root page (`TranslatePage/TranslatePageUseCase.ts`). Existing readers (`GetPageLanguagePaths`, the pages GraphQL resolver, the AI translate decorator) work on one page and return paths or single values, so none fits a batched id lookup. Rules:
  - The root page counts as its own language's version.
  - Only published translations count; an unpublished translation is "missing".
  - If several published pages exist for one root + language (not prevented today), the most recently published wins.
  - Must be one query for the whole batch (filter on `sourcePage` "in"); verify the `properties` field supports it, else add what is needed.
- Menu-affecting events: page published (covers path changes: the published path only changes on publish), unpublished, deleted, trashed, restored, and page revision deleted (deleting a page's published revision while others remain takes the page offline and fires only `PageRevisionAfterDeleteEvent`; `PageAfterDeleteEvent` fires only for the last revision, `DeletePageRevision/DeletePageRevisionUseCase.ts`). Exact event classes from `packages/api-website-builder/src/features/pages/*/events.ts`. No separate path-changed event exists or is needed.

### 5.7 Languages: clone + sync

- Each menu has at most one `language`, fixed at creation. A language variant is created by cloning the root:
  - The clone copies the root's published revision (latest revision if the root was never published), sets every item's `sourceItemId`, maps each target through `mapToLanguage`, and sets `needsTranslation` on every item with its own text: items with a `title`, and translatable extension fields with a value. `wbPage` items without a title take the translated page's title and are not flagged. So under the default `publishWhenTranslated`, a clone does not go live until translated; under `publish`, it goes live at once with source-language text (intended). No equivalent: the item keeps the source-language target and gets `missingTranslation`.
  - The request creates the menu and its settings record (`source` = root, `syncMode`, `clonedSourceHash`, `adoptRequestedAt`) and triggers a build. It does not touch sync state.
  - The task creates the copy's sync state on first sight (`lastSyncedSourceHash` = `clonedSourceHash`) and handles the adopt request: in a publishing mode it writes a `systemStamp` (same write rule and order as sync, below) and records it as `pendingStamp`, so the copy publishes per its mode without a manual first publish.
- An editor unpublishing a copy in `publish` or `publishWhenTranslated` mode, or publishing a revision that is not its latest (rollback), switches the copy to `draft` mode in the same request. The admin says so. The copy stays down (or rolled back) until someone switches the mode back.
- Switching a copy's `syncMode` to `publish` or `publishWhenTranslated` sets `adoptRequestedAt` and triggers a build; the task adopts the latest revision as above (if it differs from the published one). If that revision is locked (typical after an unpublish or rollback), adopting creates a new revision from it, so switching back to a publishing mode republishes the copy right away; that is intended.
- `slug` on a copy always equals the root's slug: set on clone, not editable on copies, and copied by every sync regardless of mode (it is the language-switch contract), into the copy's draft. Until a copy is published, its published slug can lag. Slug uniqueness (tenant + language) is checked against both the latest and the published revisions. A root's slug is validated against every language in its group at root save, and a root save that would collide in any copy's language is rejected, so sync never writes a duplicate.
- Sync (source → copy):
  - Copied from source: structure (added, removed, moved items) and targets (mapped to the copy's language).
  - Kept from copy: `title` and translatable extension fields.
  - Items only in the copy are kept. Source items the copy deleted are marked `excludedFromSync` and not re-added.
  - New source items arrive with the source's title and `needsTranslation`.
- Re-map: every build, for each copy not in `manual` mode, items with `missingTranslation` or a dead target are mapped again through `mapToLanguage` on their root. Found: target replaced, `missingTranslation` cleared. Not found: an item already flagged stays as is; an item whose translated page died is left pointing at the dead page (not switched to the source-language page) and is dropped by the build; it does not block `publishWhenTranslated`. This also picks up a replaced translation (old translation deleted, new one published). For `manual` copies, re-map runs as part of "Sync now" only.
- Sync, re-map and adopt always write into the copy's latest revision if it is an unlocked draft, otherwise into a new revision created from it (published and unpublished revisions are locked). Sync and re-map write only when something changed. Every such write sets a new `systemStamp`.
- Write order, so an interrupted run always heals: (1) generate the new stamp and, in a publishing mode, write it as `nextStamp` to sync state (`pendingStamp` untouched); (2) write the revision with that stamp; (3) set `pendingStamp` = `nextStamp`, clear `nextStamp`, write `lastSyncedSourceHash` / `adoptHandledAt` / `syncHandledAt`. A crash after (1): the revision still carries the old stamp, which still equals `pendingStamp`, so an earlier pending publish survives, and the unchanged hash makes the next run sync again. A crash after (2): the revision carries `nextStamp`, so the publish is pending and the next run completes it.
- Sync modes (per copy). Automatic sync runs when the source is published, never on source save:
  - `manual`: nothing automatic. Admin shows "source has changes" and a "Sync now" button; "Sync now" syncs into the draft and does not publish.
  - `draft`: sync and re-map into the draft; the copy is never published automatically.
  - `publish`: when a publish is pending (5.2), the task publishes the copy's draft. The whole draft is published, including unpublished edits a copy editor made (`publish` means the copy has no publish timing of its own; editors who need that use `draft` or `manual`). Never-published copies are published too.
  - `publishWhenTranslated` (default for new copies): like `publish`, but only when the draft has no `needsTranslation` and no `missingTranslation` items. Otherwise the publish stays pending and the copy waits. An editor save that clears the last flag triggers a build (5.9), which publishes it, including whatever else that editor changed in the draft.
- Because the pending publish is persisted, an interrupted run (Stop, crash, timeout) leaves the publish pending, and the next build of the group completes it.
- More modes (structure-only, mirror without translation) may come later.
- Sync, re-map and the website build run inside the same background task (5.9).

### 5.8 Website API

- Read GraphQL query, e.g. `getNavigationMenu(slug, language?)`, returning the `NavigationMenuBuild.resolvedTree` (one read). Access works like Website Builder's website reads: the SDK sends its API key token, and the key needs `navigationMenus.menu` read permission. Not anonymous. Without `language` it returns the menu with that slug and no language; there is no fallback to a language copy.
- SDK method in `@webiny/sdk` / `website-builder-sdk`, e.g. `sdk.navigationMenus.get({ slug, language })`, used by the Next.js, Nuxt and Vue integrations.
- Response shape:

```ts
interface ResolvedMenu {
    slug: string;
    language?: string;
    items: ResolvedMenuItem[];
}

interface ResolvedMenuItem {
    id: string;
    title: string;
    url: string | null;                 // null for group labels
    target: { type: string; openIn?: "self" | "blank" } | null;
    extensions?: NavigationMenuItemExtensions; // generated from registered fields; absent when none are registered
    children: ResolvedMenuItem[];
}
```

- `extensions` is typed in GraphQL: a type generated from the registered item fields. With no fields registered the `extensions` field is omitted (GraphQL forbids empty object types).
- Field changes on deploy: stored builds are not rebuilt. The read resolver maps stored `extensions` onto the current fields: unknown keys are dropped, missing keys return `null`. Extension validation runs only on editor writes; the build and sync task never fail on extension values, so a newly required field cannot break sync.
- Build rules: dead targets (page not published / deleted / unknown type) are removed with their subtree; group labels left without live children are removed.

### 5.9 Build pipeline and one build per group

Builds run in a background task, per **menu group** (a root menu and all its copies), because tens of languages with hundreds of items can take a while.

**Guarantee level: best effort.** No storage package has conditional writes; CMS create on a private model has no existence check unless `failIfExists` is passed, and even that is check-then-write (`packages/api-headless-cms/src/features/contentEntry/CreateEntry/CreateEntryUseCase.ts`, `isTakenEntryId`); CMS update is read-merge-write of the whole entry. So "one build per group" and "the final build reflects the latest state" are best effort: the design makes overlap and missed rebuilds rare and self-healing, not impossible. An overlapping build is harmless (it reads the same state and writes the same result). Manual "Rebuild" is the fallback.

Triggers (all go through the trigger below):
- menu published, unpublished or deleted (not task-originated publishes, see below)
- target-type events (5.5), for every menu whose `editorWatchIds` or `systemWatchIds` contains any id from `idsForEvent` (two queries)
- manual "Rebuild" and "Sync now" in the admin
- editor save of a `publishWhenTranslated` copy with a pending publish and no translation flags left
- clone of a copy, switching a copy to a publishing mode, root delete (5.2, 5.7)
- editor unpublish or rollback publish of a copy (switches it to `draft` mode first, 5.7)
- for every trigger the handler names the group(s) to build; for target-type events, the groups of all matching menus

Requests never write build records; only the task does.

Group coordination uses two records per group (ids derived from the group id), split by writer so whole-record writes from triggers and from the task never overwrite each other's fields:

`NavigationMenuGroupRequest` — written by triggers only:
- `requestId` (text) — fresh random value on every trigger
- `syncRequestedAt` (JSON map copy id → timestamp) — latest "Sync now" request per copy; never cleared by the task

`NavigationMenuGroupOwner` — written by a trigger only when taking ownership, otherwise by the owning task and by Stop:
- `ownerToken` (text, optional) — random token of the run that owns the group
- `buildTaskId` (text, optional) — background task id of that run; for status display and Stop only
- `heartbeatAt` (datetime, optional)
- `syncHandledAt` (JSON map copy id → timestamp) — request timestamp the task last handled per copy. A "Sync now" is pending while `syncRequestedAt[copy]` is newer than `syncHandledAt[copy]`.

Owner is **alive** when `ownerToken` is set, `heartbeatAt` is newer than the staleness timeout, and either `buildTaskId` is still empty (task being triggered) or it resolves to a pending or running task (through `GetTaskUseCase`, exported at `webiny/api/tasks`; `navigation-menus` depends on `@webiny/background-tasks`, as `webhooks` does). A missing task (`TaskNotFoundError`; not exported from `webiny/api/tasks` today, only from `packages/background-tasks/src/api/index.ts`, so an export is needed), or a failed, aborted or finished one, counts as dead.

Trigger (in the request):
1. Write a fresh `requestId` (and, for "Sync now", set `syncRequestedAt[copy] = now`).
2. Read the owner record. If alive, stop.
3. Otherwise take ownership: write a new `ownerToken` with `heartbeatAt = now` and empty `buildTaskId`; trigger the task with the token as input (the task id is only known after triggering, `packages/background-tasks/src/api/features/TaskService/BackgroundTaskService.ts`); re-read the owner record and write `buildTaskId` only if `ownerToken` is still this token. If triggering fails, clear the token.

Task:
1. Read the owner record. If `ownerToken` is not its token, stop without writing. Write `heartbeatAt = now`. Remember the current `requestId`.
2. For every menu in the group:
   - create missing sync state records; handle pending adopt requests (`adoptRequestedAt` newer than `adoptHandledAt`).
   - sync where needed: copies in `draft`, `publish`, `publishWhenTranslated` whose source's published hash differs from `lastSyncedSourceHash`; `manual` copies with a pending "Sync now" (sync includes re-map). Update `lastSyncedSourceHash` even when nothing changed; record handled "Sync now" timestamps in `syncHandledAt`.
   - re-map copies (5.7).
   - publish copies per their mode when a publish is pending (`publishWhenTranslated` only without flags).
   - resolve targets (one `resolve` call per target type per menu) and write the `NavigationMenuBuild` from the published revision.
   - update `systemWatchIds`.
   - Before each write: re-read the owner record, stop without writing if `ownerToken` is not its token. After each menu: write `heartbeatAt = now`.
3. Delete builds whose menu is no longer published or no longer exists, matched by `menuId` for the group's menus and by `groupId` (so builds left under an old group id after a root delete are found too).
4. Finish, ownership-checked: re-read the owner record; if not owner, stop without writing. If `requestId` changed since the run started, go back to step 2 with the new value. Otherwise clear `ownerToken` and `buildTaskId`.
5. After clearing, re-read the request record once more: if `requestId` changed and nobody owns the group, run the trigger itself (self-retrigger). The remaining window is accepted (best effort).

Self-trigger loop: publishes made by the task must not trigger a build. The publish handler skips menus published by the build task (marked through the publish call's context; exact mechanism is the builder's call). The running task already includes them.

Stop and recovery:
- Admin shows "Building…" while the group has a live owner, with a Stop button.
- Stop clears `ownerToken` and `buildTaskId`, then calls the existing background-task abort for `buildTaskId` if set. Abort only flips the task status (`BackgroundTaskService.ts` `abort`); the running task stops on its next ownership re-read. A task that returns `done` after being aborted has its status overwritten to success (`packages/background-tasks/src/api/response/DatabaseResponse.ts`), so the owner record, not the task list, is the source of truth.
- A Stop that races a trigger between "write token" and "write `buildTaskId`" can leave a token behind; the `buildTaskId` write is guarded by the token re-read, and any leftover token goes dead through heartbeat staleness.
- Staleness timeout: builder's call (a few minutes); the task writes `heartbeatAt` well within it.

Result: rapid saves coalesce into one or two builds, overlap is rare and harmless, editors are never blocked, pending publishes and missing translations are persisted and completed by the next build, and missed rebuilds self-heal on the next trigger or through "Rebuild".

### 5.10 Admin

- Own section in the admin navigation, inside the admin layout.
- Menu list (title, slug, language, status, build state).
- Menu editor: drag-and-drop tree on one side, item form on the other (built-in fields + target picker + extension fields), revisions, Save / Publish, "Building…" indicator, "Rebuild", language variants (clone, sync mode, "Sync now", needs-translation and broken-target flags).
- Visual design: from the designer. Brief mockup (tree left, form right) is a starting point only.

## 6. Left to the builder

- Exact names: feature flag, GraphQL types and operations, SDK method, event names, export paths, field builder method names.
- Placement of the target type abstraction within base packages, following the webhooks / `WebhookProvider` precedent.
- How item field definitions reach the admin.
- Max tree depth constant, zod schema details.
- Admin component structure, within the designer's output.
- How CMS validators and `formModel` are run against field definitions not attached to a real model (technical risk; spike early).
- Feature flag: a new flag means editing `@webiny/project` (`packages/project/src/components/FeatureFlag.tsx`). `CanUseWebhooks` is on unless disabled; same default for menus unless decided otherwise.

## 7. Open

Nothing open. Resolved: sync writes into the copy's draft; publishing behaviour is per copy through `syncMode` (5.7).

