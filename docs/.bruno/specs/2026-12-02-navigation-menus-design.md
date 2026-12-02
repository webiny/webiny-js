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

`NavigationMenu` — one entry per menu, with revisions and publishing enabled (no `$publishing:false`):
- `title` (text, required)
- `slug` (text, required, URL-safe pattern like webhooks). Unique per tenant + language. Language copies share the source's slug, so the website switches language by passing a different `language` with the same slug.
- `language` (text, optional) — follows Website Builder, where page language is optional. Empty means "no language" (single-language projects).
- `source` (text, optional) — entry id of the menu this one was cloned from. Always the group root: cloning a copy clones its root instead (no clone-of-clone chains).
- `syncMode` (text, optional) — `manual` | `draft` | `publish` | `publishWhenTranslated` (default for new copies); only meaningful with `source`
- `lastSyncedSourceRevision` (text, optional) — source revision id the copy was last synced from; drives "source has changes" for `manual` copies
- `tree` (text, `.compress()`) — JSON of the item tree, validated by zod on every write

Menu group: a root menu plus every menu whose `source` is that root, whatever its `syncMode`. Group id = root entry id.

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

- New internal use case `ListPublishedPagesByEntryIds` in `api-website-builder`: lists the **published** revision of each page by entry id, built on CMS `GetPublishedEntriesByIds` (`packages/api-headless-cms/src/features/contentEntry/GetPublishedEntriesByIds/`). No permission checks, not exposed through GraphQL; `GetPublishedEntriesByIds` applies access control itself, so the use case wraps the call in `withoutAuthorization` (needed when called from a request, already true inside a task). Reason: the build is system work and must see every page the menu references, whatever the triggering editor may read. Trashed pages count as not live.
- New internal use case `ListPageTranslations` in `api-website-builder`: for a batch of page entry ids and a target language, returns the equivalent page entry id. Translation linkage today is `properties.sourcePage` pointing at the root page (`TranslatePage/TranslatePageUseCase.ts`); the only reader, `GetPageLanguagePaths`, takes one root and returns paths, not ids, so it does not fit. Rules:
  - The root page counts as its own language's version.
  - Only published translations count; an unpublished translation is "missing".
  - If several published pages exist for one root + language (not prevented today), the most recently published wins.
  - Must be one query for the whole batch (filter on `sourcePage` "in"); verify the `properties` field supports it, else add what is needed.
- Rebuild-triggering events: page published (covers path changes: the published path only changes on publish), unpublished, deleted, trashed, restored. Exact event classes from `packages/api-website-builder/src/features/pages/*/events.ts`. No separate path-changed event exists or is needed.

### 5.7 Languages: clone + sync

- Each menu has at most one `language`. A language variant is created by cloning: the clone gets `source = <source menu id>`, a `syncMode`, a copy of the tree with every item's `sourceItemId` set, and each `wbPage` target swapped to the page's translation in the new language (missing translation: item keeps the source-language page, is flagged in the admin and is left out of the published copy until a translation is published; see 5.9).
- Sync (source → copy):
  - Copied from source: structure (added, removed, moved items) and targets (pages swapped to the copy's language).
  - Kept from copy: `title` and translatable extension fields.
  - Items only in the copy are kept. Source items the copy deleted are marked `excludedFromSync` and not re-added.
  - New source items arrive with the source's title and a "needs translation" flag in the admin.
- Sync always writes into the copy's latest revision (its draft; a new draft revision if the latest is published), never into a published revision.
- Sync modes (per copy). All automatic modes run when the source is published, never on source save:
  - `manual`: nothing automatic. Admin shows "source has changes" and a "Sync now" button; "Sync now" syncs into the draft and does not publish.
  - `draft`: sync into the draft; the copy is never published automatically.
  - `publish`: sync, then publish the copy together with the source. The whole draft is published, including unpublished edits a copy editor made (`publish` means the copy has no publish timing of its own; editors who need that use `draft` or `manual`). Never-published copies are published too.
  - `publishWhenTranslated` (default for new copies): like `publish`, but only when the copy has no items flagged `needsTranslation` (and no missing-translation items). Otherwise behaves like `draft`; the copy is published by the first build after the last flag is cleared (saving the copy with its last flag cleared triggers a build, 5.9).
- More modes (structure-only, mirror without translation) may come later.
- Sync and the website build run inside the same background task (5.9).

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

**Guarantee level: best effort.** No storage package has conditional writes, and CMS create on a private model has no existence check at all unless `failIfExists` is passed (`packages/api-headless-cms/src/features/contentEntry/CreateEntry/CreateEntryUseCase.ts`, `isTakenEntryId`). So "one build per group" and "the final build reflects the latest published state" are best effort: the design makes overlap and missed rebuilds rare and self-healing, not impossible. An overlapping build is harmless (it reads the same published state and writes the same result). Manual "Rebuild" is the fallback.

Triggers (all go through the trigger below):
- menu published, unpublished or deleted
- Website Builder page events registered by `wbPage`, for every build whose `targetIds` contains the page entry id or its root page id (one query; see "targetIds" below)
- manual "Rebuild" and "Sync now" in the admin
- save of a `publishWhenTranslated` copy whose draft is synced but unpublished and now has no translation flags left

Requests never write build records themselves; they only trigger. Only the task writes builds.

`NavigationMenuGroupState` — private model, no revisions, no publishing, one record per menu group (id derived from the group id). Kept separate from `NavigationMenu` because menus are revisioned and lock updates there would create revisions.
- `ownerToken` (text, optional) — random token of the run that owns the group
- `buildTaskId` (text, optional) — background task id of that run; for status display and Stop only
- `requestId` (text) — fresh random value written by every trigger
- `heartbeatAt` (datetime, optional) — updated by the owning task after each menu
- `syncRequested` (text, list) — copy ids whose manual "Sync now" is pending

Trigger (in the request):
1. Write a fresh `requestId` (and, for "Sync now", add the copy id to `syncRequested`).
2. If `ownerToken` is set and its run is alive, stop. Alive = `buildTaskId` resolves to a pending or running task (through `GetTaskUseCase`, exported at `webiny/api/tasks`; `navigation-menus` depends on `@webiny/background-tasks`, as `webhooks` does) **and** `heartbeatAt` is newer than the staleness timeout. A missing task (`TaskNotFoundError`), or a failed, aborted or finished one, counts as dead.
3. Otherwise: generate a new `ownerToken`, write it (clear `buildTaskId`), then trigger the task with the token as input, then write `buildTaskId`. The token is written before the task can start, so the task's start check always sees its own token (the task id is not known until after triggering, `packages/background-tasks/src/api/features/TaskService/BackgroundTaskService.ts`).

Task:
1. Read state. If `ownerToken` is not its token, stop without writing. Remember the `requestId` it starts from.
2. For every menu in the group: run sync where needed (copies in `draft`, `publish`, `publishWhenTranslated` mode when their source was published since `lastSyncedSourceRevision`; `manual` copies listed in `syncRequested`), publish copies per their mode only when sync actually changed them or a `publishWhenTranslated` copy just became fully translated, resolve targets (one `resolve` call per target type per menu), write the `NavigationMenuBuild`. Delete builds of menus in the group that are no longer published or no longer exist (reconciles unpublish and delete). Before each write: re-read state, stop without writing if `ownerToken` is not its token; after each menu: update `heartbeatAt`.
3. Finish, ownership-checked: re-read state. If not owner, stop without writing. If `requestId` changed since the run started, start over from step 1's "remember" with the new value. Otherwise clear `ownerToken`, `buildTaskId` and the handled `syncRequested` entries.
4. After clearing, re-read once more: if `requestId` changed in between and nobody owns the group, run the trigger itself (self-retrigger). This closes most of the "trigger landed during finish" window; the remainder is accepted (best effort).

Self-trigger loop: publishes made by the task (copies) must not trigger a build. The publish handler skips menus published by the build task (marked through the publish call's context; exact mechanism is the builder's call). The running task already includes them.

Stop and recovery:
- Admin shows "Building…" while the group has a live owner, with a Stop button.
- Stop clears `ownerToken` and `buildTaskId`, then calls the existing background-task abort for `buildTaskId`. Abort only flips the task status (`packages/background-tasks/src/api/features/TaskService/BackgroundTaskService.ts` `abort`); the running task actually stops on its next ownership re-read. Note: a task that returns `done` after being aborted has its status overwritten to success (`packages/background-tasks/src/api/response/DatabaseResponse.ts`), so the task list may not show it as aborted; the group state is the source of truth.
- A run stuck in `running` with no heartbeat past the staleness timeout is treated as dead by the next trigger. Timeout value is the builder's call (a few minutes).

`targetIds` on a build:
- Holds every target page entry id the menu points to, live or dead at build time, so republishing a page re-adds it.
- For copies, also the root page id (`sourcePage`) of every item whose translation was missing. Publishing a translation fires a page event whose page has that `sourcePage`; the page-event handler matches on both the page's own entry id and its `sourcePage`, so the copy rebuilds and re-maps the item.

Missing translations in copies: the copy's item keeps the source item's target (the source-language page) with a "missing translation" flag. The build drops such items from the copy's published menu until a translation is published; the rebuild above then maps it.

Result: rapid saves coalesce into one or two builds, overlap is rare and harmless, editors are never blocked, and missed rebuilds self-heal on the next trigger or through "Rebuild".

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

Nothing open. Resolved: sync writes into the copy's draft; publishing behaviour is per copy through `syncMode` (5.7).

