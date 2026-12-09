# Deployed environment seed for the menu list

`seedMenuListStates.ts` creates navigation menus on a deployed environment so the menu list
(plans 7a to 7e) can be checked in the browser and reviewed by the designer. CI has no
deployed environment: the API is verified by the tests in `__tests__`, not by this script. The
file is not a `*.test.ts`, so the test runner never picks it up, and it is not shipped (the
package builds `src` only).

**It must never hold a URL, an API key or any other credential.** Both come from the environment.

## Prerequisites

- A deployed API and Admin with the `navigationMenus` feature flag.
- An API key with navigation menus full access and the languages used below (`en`, `de`, `fr`).

## Run

```bash
WEBINY_API_URL=<graphql url> WEBINY_API_KEY=<key> \
  yarn tsx packages/navigation-menus/__tests__/deployed/seedMenuListStates.ts [--prefix <p>]
```

The script exits with a message when either variable is missing. Every title and slug starts with
the prefix (default `seed-<timestamp>`, lowercase letters, digits and dashes for `--prefix`), so
runs do not collide. It prints the menu ids it creates.

## States

Find each one in the list by the prefix (search box).

| Title                               | State                                                           |
| ----------------------------------- | --------------------------------------------------------------- |
| `<prefix> Root with copies`         | A root with two language copies (`de`, `fr`); expand / collapse |
| `<prefix> Changes pending (edited)` | Published, with a newer draft (`changesPending`)                |
| `<prefix> Languageless`             | A menu without a language                                       |
| `<prefix> Plain draft`              | A draft that was never published                                |
| `<prefix> Entry list` (optional)    | See below                                                       |
| `<prefix> Editor tree`              | Published `en` menu for the menu editor, with a `de` copy       |
| `<prefix> List nodes`               | Published `en-gb` menu with list and single-target nodes        |
| `<prefix> Invalid list`             | Published `en-gb` menu whose entry list is `queryInvalid`       |
| `<prefix> List extra (edited)`      | Dated entry list over 6 rows, `de-de` copy, a second revision   |
| `<prefix> Settings`                 | Menu-level `baseUrl` and a `cmsEntry` node with a URL override  |

### Needs attention (`queryInvalid`), optional

The API rejects an invalid entry list query on save (the tree validator calls the node type's
`validate`), so a script cannot create one directly. Pass an existing navigation-enabled CMS
model and one of its text fields (the list filters on it with a text value):

```bash
... seedMenuListStates.ts --list-model <modelId> --list-field <fieldId>
```

Give both flags or neither: one alone stops the script with a message.

The script publishes a menu with an entry list filtered by that field. Remove the field from the
model in the Admin; the menu rebuilds and the row turns "Needs attention".

### Menu editor states

`<prefix> Editor tree` (published, `en`, copy in `de`) reaches these editor states:

- Groups four levels deep: "Products & services" > "Automation" > "Featured" > "PLC Series 1500"
  (external link `/products/plc-1500`); expand and collapse, drag between levels, the depth limit.
- External links (`/`, `/about`, `/careers`, `/contact`).
- A hidden node ("Hidden link") for the hidden tag.
- A collapsed group with three children ("Company") for the collapsed child count.
- A published menu with a language copy: the language switcher shows `de`, and the copy's nodes
  carry `sourceNodeId`, so moving a synced node asks for confirmation.
- An unknown node type: "Store locator" (`legacyWidget`, not registered) with 3 children. The
  validator skips unregistered types, so it saves untouched.
- Publish, build status and revisions: the menu is published and builds after the seed.

Editor states that depend on what you do in the editor (unsaved changes, validation errors,
read-only revisions) are reached by using the editor.

### List nodes (plan 7c)

Needs the website builder and Headless CMS packages of the menus on the environment, plus the
language `en-gb`. A step without its data on the environment is skipped with a printed reason.
Real ids are resolved at run time (`describeNodeType("cmsModel")`, the CMS manage listing,
`websiteBuilder.listPages`). The CMS manage URL is `WEBINY_API_URL` with `/graphql` replaced by
`/cms/manage`.

- `<prefix> List nodes`: a `wbPageList` (children placement, `path_startsWith` condition, title),
  a `cmsEntryList` (inline, limit 5) of the first eligible model (`code-article` when present),
  a `cmsEntry`, a `cmsModel` and a `wbPage`.
- `<prefix> Invalid list`: the script creates the throwaway model `seed7cThrowaway` (fields
  `title`, `slug`, `region`) with two published entries, publishes a menu whose `cmsEntryList`
  filters on `region`, waits for its build, removes `region` from the model and triggers
  `rebuildMenu`. It prints the final `nodeIssues` (`queryInvalid`, `fieldRemoved`). The model
  stays on the environment; a second run skips this step because the model exists.
- `<prefix> List extra (edited)`: the script creates the model `seed7cDated` (fields `title`,
  `slug`, `releasedOn` as a date) with eight published entries released on 2026-01-10 to
  2026-01-16 and 2026-01-20, and the folders "Seed parent" / "Seed child" with the first entry in
  the child. It publishes a menu with a `cmsEntryList` over the model (children placement, limit
  10), waits for its build, creates the `de-de` copy and saves a new draft on the original. Checks:
  "Show all (n)" in the preview and the tree, the copy note on the copy's list node, the first
  revision's list form read-only, "Released on" "on or before" 2026-01-15, and the folder option
  "Seed parent / Seed child". The model and folders stay; a second run skips creating them.

### Settings (plan 7d)

Run with `--prefix seed7d`. Needs a role with navigation settings edit access in the API key and,
for the CMS parts, a navigation-enabled CMS model with an entry (resolved as in List nodes:
`code-article` when present). Without a model or entry the CMS parts are skipped with a printed
reason. The step reads `getSettings` and sends its `hash` with `updateSettings`.

- Site-wide: `baseUrl` `https://seed7d.example.com` and the per-model
  `cms.models.<modelId>.entryUrlTemplate` `/seed7d/{entry.entryId}`.
- German (`de`): `trailingSlash` `add` and the default `cms.entryUrlTemplate`
  `/seed7d-de/{modelId}/{entry.entryId}`, so the per-model row on the German scope reads
  "From German".
- `<prefix> Settings` (`en-gb`, published): menu-level `baseUrl`
  `https://menu.seed7d.example.com` and a `cmsEntry` node "Entry with override" whose
  `entryUrlTemplate` override is `/seed7d-node/{entry.entryId}`.

`updateSettings` replaces a whole level, so the script merges: it keeps every stored key and adds
only the seed keys that are missing, never overwriting a value. A second run with another prefix
changes no settings ("skipped settings") and creates another menu. Menu slugs must be new, so
reusing a prefix stops at the first duplicate slug, as for every other state.

## Not seedable, covered by tests

- A failed language: `buildErrors[menuId]` is written only when a build throws or its save
  fails, or for same-language losers (`BuildGroupTask.ts`, Task 4 test).
- A duplicating group: `duplicateMenuGroup` finishes on a deployed environment before a script
  can observe it, and stopping it is not in the public API (Task 4 test).
- A slug conflict: `createMenu` rejects a taken slug; the conflict is set only when another group
  holds the build key (`BuildGroupTask.ts`, Task 4 test).

Editor states that cannot be seeded:

- A failed build: the build error is written only when a build throws, as above.
- A stale save by another editor: manual, two tabs. Open `<prefix> Editor tree` in two browser
  tabs, change a title and save in the first tab, then change a title and save in the second tab.
  The second save shows "Your changes weren't saved" with the edit list and "Reload menu".

## Clean up

Delete the seeded menus by prefix in the list: delete the copies first, then the roots.
