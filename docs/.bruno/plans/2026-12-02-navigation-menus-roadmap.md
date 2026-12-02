# Navigation Menus — plan roadmap

Spec: `docs/.bruno/specs/2026-12-02-navigation-menus-design.md`
UI brief, answers, notes: `docs/.bruno/specs/2026-12-02-navigation-menus-ui-design-*.md`

The spec is split into seven plans. Each plan ends with working, tested software. Later plans build on the interfaces of earlier ones; a plan is written in detail only when the plan before it is done or its interfaces are fixed.

| # | Plan | Delivers | Spec sections | Depends on |
|---|------|----------|---------------|------------|
| 1 | Foundation: package, menus, nodes | `@webiny/navigation-menus` package (feature flag, permissions, events), `NavigationMenu` + `NavigationMenuGroup` + `NavigationMenuSettings` models, menu CRUD / publish / unpublish / delete with revisions, node tree shape and validation, node type registry with `group` and `external`, node fields code API, stale-form guard, manage GraphQL | 5.1–5.6 (core parts) | — |
| 2 | Settings and URLs | `NavigationSettings` singleton, settings field registry, cascade (node → menu → language → global), `baseUrl`, `trailingSlash`, URL rule, URL template engine with placeholders, date modifier, validation, warnings, preview | 5.8 | 1 |
| 3 | Build pipeline and website API | Group request / owner records, trigger, build task (resolve, expand, URL rule, hidden / live / URL-less rules), `NavigationMenuBuild`, Stop, staleness, per-menu build errors, "Rebuild all" dispatcher with cleanup sweep, fingerprint, read GraphQL, SDK method | 5.10, 5.11 | 1, 2 |
| 4 | Website Builder node types | Node type abstraction in `api-core` exercised by a second package; `wbPage`, `wbPageList`; `ListPublishedPagesByEntryIds`, `ListPublishedPages`, `ListPageTranslations`; page events → watch ids | 5.5, 5.7 (WB) | 3 |
| 5 | CMS node types | `cmsEntry`, `cmsModel`, `cmsEntryList`; `describe` / `validate` for queries; CMS settings fields (URL templates per model); entry and model events → watch ids; fingerprint contribution | 5.5, 5.7 (CMS) | 2, 3 |
| 6 | Language copies and lifecycle | Clone with preflight, sync, re-map, sync modes, stamps and pending publish, forced sync, tombstones and restore, mark as translated, "what changed" diff, Detach, "Duplicate as new menu", slug lock, blocked root delete | 5.3 (sync state), 5.9 | 3, 4 |
| 7 | Admin UI | Menu list, menu editor (tree, node form, list node form), settings and menu settings, language copies, flags, build status, dialogs | 5.12, UI brief | 1–6 APIs; final designs |

Order of work: 1 → 2 → 3 → (4 and 5 in either order) → 6 → 7. Plan 7 waits for the designer's second pass; its API needs feed back into plans 1–6 as small additions.

Plan files: `docs/.bruno/plans/2026-12-02-navigation-menus-<n>-<name>.md`.
