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
- Menu builds must never slow down Website Builder page actions or menu saves noticeably, and must never run in parallel for the same menu group.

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

`NavigationMenu` — one entry per menu, with revisions and publishing enabled (no `$publishing:false`):
- `title` (text, required)
- `slug` (text, required, URL-safe pattern like webhooks). Unique per tenant + language. Language copies share the source's slug, so the website switches language by passing a different `language` with the same slug.
- `language` (text, optional) — follows Website Builder, where page language is optional. Empty means "no language" (single-language projects).
- `source` (text, optional) — entry id of the menu this one was cloned from. Always the group root: cloning a copy clones its root instead (no clone-of-clone chains).
- `syncMode` (text, optional) — `auto` | `manual`; only meaningful with `source`
- `lastSyncedSourceRevision` (text, optional) — source revision id the copy was last synced from; drives "source has changes" for `manual` copies
- `tree` (text, `.compress()`) — JSON of the item tree, validated by zod on every write

Menu group: a root menu plus every menu whose `source` is that root, `auto` and `manual` alike. Group id = root entry id.

Deletes:
- Deleting a copy deletes its build record.
- Deleting a root deletes its build record; its copies stay, become standalone (`source`, `syncMode`, `lastSyncedSourceRevision` cleared), keep their builds.
- Unpublishing a root unpublishes nothing else; copies keep their published state and builds.

`NavigationMenuBuild` — one record per published menu, no revisions, no publishing:
- `menuId`, `slug`, `language`
- `resolvedTree` (text, `.compress()`) — the ready-to-render JSON returned to the website
- `targetIds` (text, list) — Website Builder page entry ids the menu points to; used to find menus affected by a page change
- `builtAt`

The menu itself is not extendable.

### 5.3 Menu item (stored shape in `tree`)

```ts
interface MenuItem {
    id: string;                          // unique within the menu
    sourceItemId?: string;               // item id in the source menu (language copies only)
    excludedFromSync?: boolean;          // tombstone: copy deleted this source item; stays in tree, hidden in admin, skipped by build, never re-added by sync
    needsTranslation?: boolean;          // set by sync on items new from source; cleared when an editor edits the item
    title?: string;                      // see title rules below
    target: MenuItemTarget | null;       // null = group label without a link
    extensions: Record<string, unknown>; // custom fields from code extensions
    children: MenuItem[];
}

type MenuItemTarget =
    | { type: "url"; url: string; openIn: "self" | "blank" }
    | { type: "wbPage"; entryId: string; openIn: "self" | "blank" };
```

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
    - `resolve(ids)` → per id `{ title, path, live }`, one batched call through that app's own use cases
    - `mapToLanguage(ids, language)` → per id the id of the equivalent target in `language`, or none; one batched call. Used by clone and sync. Types without a language concept (`url`) return ids unchanged.
    - the domain events that should trigger a rebuild of menus referencing the changed id
  - Admin: label, icon, picker component.
- A target whose type is no longer registered keeps its data and shows as "unknown target" in the admin; the build drops it from the published menu.

### 5.6 Website Builder additions

- New internal use case `ListPublishedPagesByEntryIds` in `api-website-builder`: lists the **published** revision of each page by entry id, built on CMS `GetPublishedEntriesByIds` (`packages/api-headless-cms/src/features/contentEntry/GetPublishedEntriesByIds/`). No permission checks, not exposed through GraphQL. Reason: the build is system work and must see every page the menu references, whatever the triggering editor may read. Trashed pages count as not live.
- New internal use case `ListPageTranslations` in `api-website-builder`: for a batch of page entry ids and a target language, returns the equivalent page entry id. Translation linkage today is `properties.sourcePage` pointing at the root page (`TranslatePage/TranslatePageUseCase.ts`); the only reader, `GetPageLanguagePaths`, takes one root and returns paths, not ids, so it does not fit. Rules:
  - The root page counts as its own language's version.
  - Only published translations count; an unpublished translation is "missing".
  - If several published pages exist for one root + language (not prevented today), the most recently published wins.
  - Must be one query for the whole batch (filter on `sourcePage` "in"); verify the `properties` field supports it, else add what is needed.
- Rebuild-triggering events: page published (covers path changes: the published path only changes on publish), unpublished, deleted, trashed, restored. Exact event classes from `packages/api-website-builder/src/features/pages/*/events.ts`. No separate path-changed event exists or is needed.

### 5.7 Languages: clone + sync

- Each menu has one `language`. A language variant is created by cloning: the clone gets `source = <source menu id>`, a `syncMode`, a copy of the tree with every item's `sourceItemId` set, and each `wbPage` target swapped to the page's translation in the new language (missing translation: item kept and flagged in the admin).
- Sync (source → copy):
  - Copied from source: structure (added, removed, moved items) and targets (pages swapped to the copy's language).
  - Kept from copy: `title` and translatable extension fields.
  - Items only in the copy are kept. Source items the copy deleted are marked `excludedFromSync` and not re-added.
  - New source items arrive with the source's title and a "needs translation" flag in the admin.
- `auto`: runs when the source is published, and the copy is **published automatically** as part of it.
- `manual`: admin shows "source has changes" and a "Sync now" button.
- Sync and the website build run inside the same background task (5.9).

### 5.8 Website API

- Read GraphQL query, e.g. `getNavigationMenu(slug, language?)`, returning the `NavigationMenuBuild.resolvedTree` (one read). Access works like Website Builder's website reads: the SDK sends its API key token, and the key needs `navigationMenus.menu` read permission. Not anonymous.
- SDK method in `@webiny/sdk` / `website-builder-sdk`, e.g. `sdk.navigationMenus.get({ slug, language })`, used by the Next.js, Nuxt and Vue integrations.
- Response shape:

```ts
interface ResolvedMenu {
    slug: string;
    language: string;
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
- Field changes on deploy: stored builds are not rebuilt. The read resolver maps stored `extensions` onto the current fields: unknown keys are dropped, missing keys return `null`. Extension validation runs only on editor writes; the build and sync task never fail on extension values, so a newly required field cannot break auto-sync.
- Build rules: dead targets (page not published / deleted / unknown type) are removed with their subtree; group labels left without live children are removed.

### 5.9 Build pipeline and background-task uniqueness

Builds run in a background task, per **menu group** (a source menu and all its synced copies), because tens of languages with hundreds of items can take a while.

Triggers (all go through the same keyed trigger):
- menu published, unpublished or deleted (unpublish and delete remove the build record of that menu; delete rules in 5.2)
- Website Builder page events registered by `wbPage`, for every build whose `targetIds` contains the page entry id (one query)
- manual "Rebuild" in the admin

Task: for every menu in the group, run sync where needed (auto copies get published), resolve targets through each type's `resolve` (one call per target type per menu), write `NavigationMenuBuild`.

**One build per group: task-id ownership.** No changes to `background-tasks` and no conditional writes are needed. (CMS create with a caller-supplied id is check-then-write and overwrites, `CreateEntryUseCase.ts` `isTakenEntryId`, and no storage package has conditional writes, so an insert-based lock would not be atomic.)

`NavigationMenuGroupState` — private model, no revisions, no publishing, one record per menu group (id derived from the group id):
- `buildTaskId` (text, optional) — the task that owns the current build
- `rerunRequested` (boolean)

Kept separate from `NavigationMenu` because menus are revisioned: lock updates there would create revisions.

Trigger:
- Read the group state. If `buildTaskId` points to a task that is pending or running: set `rerunRequested = true`, stop.
- Otherwise: start a build task, write its id into `buildTaskId`.

Task ownership check:
- At start, and before writing each menu (sync result, auto-publish, build record), the task re-reads `buildTaskId`. If it is not its own id, the task stops immediately without writing.
- Two simultaneous triggers may both start a task, but last write wins on `buildTaskId`, so only one task owns it; the other quits before writing anything.

Finish:
- If `rerunRequested`: clear it and run the build again in the same task (it still owns `buildTaskId`).
- Otherwise: clear `buildTaskId`.

Stop and recovery:
- Admin shows "Building…" while `buildTaskId` is set and its task is pending or running, with a Stop button. Stop aborts the task through the existing background-task abort and clears `buildTaskId`.
- "Rebuild" goes through the normal trigger.
- A `buildTaskId` whose task has failed, been aborted or finished without clearing it is treated as free by the next trigger.

Result: rapid saves coalesce into one or two builds, never writing in parallel, and the final build always reflects the latest published state. Editors are never blocked.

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
- Feature flag: a new flag means editing `@webiny/project` (`packages/project/src/components/FeatureFlag.tsx`).

## 7. Open

- Sync vs. the copy's drafts: which revision sync writes to, and what auto-publish does when the copy has an unpublished draft.
