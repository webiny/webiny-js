# Navigation Menus 2 — Settings and URLs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tenant-wide and per-language navigation settings, menu-level settings and per-node overrides that cascade into one effective value per leaf key, plus the URL rule, trailing-slash rule and URL template engine the build (plan 3) and the CMS node types (plan 5) use.

**Architecture:** Settings fields are a new multi-implementation abstraction in `api-core` (`NavigationSettingsField`), next to `NavigationNodeType`. The core registers `baseUrl` and `trailingSlash`; apps register theirs (CMS in plan 5). A node type lists which settings it lets a node override (`overridableSettings`). Settings are stored as **flat maps of leaf keys** (`{ "baseUrl": "…", "cms.models.article.entryUrlTemplate": "…" }`): one key per leaf makes the cascade a per-key lookup and validation a per-key check. Global and language levels live in a new private singleton model `NavigationSettings`; menu settings already live on the menu revision. The URL template engine is pure functions in `api-core`; the URL rule is a pure function in `navigation-menus`. Nothing is built for the website here: plan 3 calls these pieces.

**Deviation from the spec, decided here:** spec 5.5 says a node type has an optional `settings` list. Here the settings field is its own abstraction and a node type only names the keys it makes overridable. Reason: the three CMS node types share the same settings; with one list per type they would register the same key three times.

**Tech Stack:** TypeScript (ESM, `.js` import suffixes), `@webiny/feature/api` (`createFeature`, `createAbstraction`, `Result`, `BaseError`), `@webiny/api-headless-cms` private models and entry repositories, `@webiny/api-graphql` schema factories, zod 4, vitest.

**Spec:** `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` section 5.8 (and the settings parts of 5.1, 5.3, 5.5, 5.6). Roadmap: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md`. Format and conventions: plan 1, `docs/.bruno/plans/2026-12-02-navigation-menus-1-foundation.md`.

## Global Constraints

- All plan 1 Global Constraints still apply (file layout like `packages/webhooks`, one abstraction / implementation / feature per file, no inline object types, `Result` inline checks, no helper wrappers around use case calls, minimal barrels, CMS repository layer with `CmsWhereMapper` / `CmsSortMapper`, derived record ids, private `$hidden` models with `lifecycleEvents: false`, public API never mentions CMS, no storage calls in loops).
- Settings maps are flat: `Record<string, unknown>`, keys are leaf keys joined by `.`. The first segment matches `[A-Za-z][A-Za-z0-9_]*`, every later segment `[A-Za-z0-9_-]+` (so model ids fit). A field key may use `*` as a whole later segment, which matches exactly one segment (`cms.models.*.entryUrlTemplate` matches `cms.models.article.entryUrlTemplate`). Key max length 200.
- In any settings map an input value of `null` means "remove this key" and is dropped before validation and storage. Stored maps never contain `null`.
- Cascade order, most specific first: `node` (node overrides) → `menu` (menu revision `settings`) → `language` (`NavigationSettings.languages[menu.language]`) → `global` (`NavigationSettings.global`). A menu without a language has no language level.
- Only what the editor changed is validated. A key whose value equals the previously stored value (or the previous node's override) is preserved without any check, even when no field defines it anymore or its value no longer passes the schema. This keeps the spec rule "a deploy never makes saves fail". Exception: a node that is new or whose type or data changed (`changedNodeIds`) has all its listed overrides checked again (Task 8).
- The cascade ignores values that fail their field's schema and keys that match no field: they count as unset. A stale stored value can never break the build.
- Core fields: `baseUrl` (absolute `http:` / `https:` URL, no `?` or `#`, max 2048, passes `isSafeMenuUrl`); `trailingSlash` (`"leave" | "add" | "remove"`, default `"leave"` when unset). Neither is overridable per node.
- Permissions: new entity `settings` on prefix `navigationMenus` (`id: "settings"`, `permission: "navigationMenus.settings"`, `scopes: ["full"]`, actions `[{ name: "rwd" }]`); reading global settings needs `canRead("settings")`, saving needs `canEdit("settings")`. Effective settings of a menu need only menu read.
- New model id `navSettings`, name "Navigation Settings", `.singleEntry()`, tags `["$publishing:false", "$hidden:true"]`, fields `global` and `languages` (text, `.compress()`, JSON). Its entry id comes from the singleton precedent in `packages/webhooks/src/api/features/GetWebhookSettings/GetWebhookSettingsRepository.ts` (`createCacheKey(model.modelId)`), which never collides with menu ids.
- Reading settings never writes. A tenant without a `navSettings` entry reads as `{ global: {}, languages: {} }`.
- `NavigationSettings` stale-form guard (user decision 2026-12-03): every read returns `hash`, a SHA-256 hex of the stable JSON (`fast-json-stable-stringify`) of the whole stored `{ global, languages }`. Every update sends the `hash` it loaded; the request recomputes the hash of what is stored now and rejects the update with `NavigationSettingsStaleError` (code `NAVIGATION_SETTINGS_STALE`, "settings were changed by someone else, reload") when they differ. A tenant without an entry hashes `{ global: {}, languages: {} }`. Best effort (check-then-write), like the menu guard. The update returns the new hash, so the client keeps saving without a refetch.
- Language codes in settings: `z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,34}$/)`.
- Every lookup by a user-supplied key uses own-property checks (`Object.hasOwn`), never the prototype: `languages[code]`, `previous[key]`, level values, `node.overrides`, template values. `constructor` and `toString` are valid settings and template keys.
- A menu with a language but no `languages[code]` entry has no language level. A known node type without `overridableSettings`, or a node without listed overrides, has no node level.
- Path values (page paths, rendered templates) start with `/`. The build rejects any other non-absolute value through `isSafeMenuUrl` before `buildMenuUrl` (plan 3); `buildMenuUrl` itself still joins `about` defensively.
- Field `schema`s are synchronous zod schemas (no async refinements): the cascade uses `safeParse`. Storage keeps the value as sent (after `null` removal); the cascade and `validate` inputs use the parsed value. An `overrides` object left empty after `null` removal is deleted from the node.
- Settings field `validate` is batched: the core calls each field's `validate` at most once per save, with every changed key of that field from every map of the save.
- URL templates: max length 500; placeholder `{key}` or `{key:date}` or `{key:date:FORMAT}`; key `[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)*`; FORMAT is one or more of the tokens `YYYY`, `MM`, `DD`, `HH`, optionally separated by `-`, `_` or `.` (`YYYYMM` is valid); a date value is a valid `Date` object or a strict ISO 8601 string (`YYYY-MM-DD`, optionally `THH:mm[:ss[.sss]]` with an optional `Z` or `±HH:mm`; a date-time without a zone is read as UTC); `{key:date}` means `YYYY-MM-DD`; dates are UTC; rendered values are `encodeURIComponent`-encoded; no whitespace, control characters or unmatched `{` / `}` anywhere.
- Tests: one file at a time, by path. Storage tests `yarn test:ddb packages/navigation-menus/__tests__/<file>`; pure tests `yarn test packages/<pkg>/__tests__/<file>`. Never the whole package suite inside a task.
- Before each commit: build changed dependency packages first (`yarn build -p @webiny/api-core 2>&1 | tail -5` when `api-core` changed), then `yarn build -p @webiny/navigation-menus 2>&1 | tail -5`; then `yarn format:fix > /dev/null 2>&1; yarn lint:fix 2>&1 | tail -5`. Commit style: Conventional Commits. Review diffs exclude `yarn.lock` and `packages/dependency-versions/references.json`.

## Review Focus

1. **Stale values after a deploy**: a menu whose stored `settings` holds a key no field defines, or a value that no longer passes the schema, saves unchanged with a different title, and the cascade treats that key as unset (Tasks 3, 4, 8).
2. **Relative values that are not paths**: `#top`, `?page=2` and `mailto:a@b.c` are used as entered by the URL rule and never get `baseUrl` or a trailing slash (Task 5).
3. **Trailing slash edge cases**: `remove` on the root path, `add` on `/files/report.pdf`, and a path with `?q=1#x` only change the path part (Task 5).
4. **Templates with broken braces or dates**: `/a/{slug`, `/a/}`, `{x:date:YYYYY}` and a non-date value under `:date` give a named error or reason, never a thrown exception or a URL with a literal `{` (Task 6).
5. **Language level removal**: saving `languages: { de: null }` removes only `de`; other languages and `global` are untouched, and a menu in `de` then inherits from `global` (Tasks 7, 4).

---

### Task 1: Shared test helpers

Carried from plan 1: the helpers `publishLatest`, `getLatestEntry`, `tokenOf` and `groupNode` are copied in several test files.

**Files:**
- Create: `packages/navigation-menus/__tests__/helpers/menus.ts`
- Modify: `packages/navigation-menus/__tests__/useCases/updateMenu.test.ts`, `getListMenus.test.ts`, `deleteMenu.test.ts`, `publishMenu.test.ts` (delete the local copies, import from the helper)

**Interfaces:**
- Produces: `groupNode(id: string, children?: NavigationMenuNode[]): NavigationMenuNode`, `tokenOf(container: Container, menuId: string): Promise<MenuEditToken>`, `getLatestEntry(container: Container, menuId: string)`, `publishLatest(container: Container, menuId: string): Promise<void>`. Bodies move unchanged from `updateMenu.test.ts:47-58` and `68-90`; where copies differ, keep the `updateMenu.test.ts` version.

- [ ] **Step 1: Move the helpers** into `__tests__/helpers/menus.ts` and import them in the four test files.
- [ ] **Step 2: Run** each of the four files with `yarn test:ddb <path>` — Expected: all pass, same counts as before.
- [ ] **Step 3: Commit** — `test(navigation-menus): share menu test helpers`

---

### Task 2: Settings field contract in `api-core`

**Files:**
- Create: `packages/api-core/src/features/navigationMenus/SettingsField/abstractions.ts`, `.../SettingsField/types.ts`
- Modify: `packages/api-core/src/features/navigationMenus/NodeType/types.ts` (add `overridableSettings`, change `NavigationNodeTypeContext.settings`), `packages/api-core/src/features/navigationMenus/index.ts`
- Test: `packages/api-core/__tests__/navigationMenus/settingsKeys.test.ts`
- Create: `packages/api-core/src/features/navigationMenus/SettingsField/settingsKeys.ts`
- Modify: `packages/navigation-menus/__tests__/nodeTypes/registry.test.ts` (lines 81, 91, 97 pass `{ settings: () => ({}) }`; make them return a `NavigationResolvedSettings` stub so tests type-check)

**Interfaces:**
- Produces (all exported from `@webiny/api-core/features/navigationMenus/index.js`):

```ts
export type NavigationSettingsLevel = "node" | "menu" | "language" | "global";

export interface NavigationSettingsFieldValidateInput {
    key: string;          // the concrete leaf key, e.g. "cms.models.article.entryUrlTemplate"
    value: unknown;       // already passed `schema`
    level: NavigationSettingsLevel;
    language?: string;    // language level only
    node?: NavigationMenuNode;   // node level only: the node whose override this is
}

export interface NavigationSettingsFieldIssue {
    index: number;        // index into the inputs array
    severity: "error" | "warning";
    code: string;         // stable id the admin can act on, e.g. "lastPublishedOn", "titleField", "noUniquePlaceholder"
    message: string;
}

export interface INavigationSettingsField {
    readonly key: string;                 // may contain "*" segments
    readonly label: string;
    readonly group: string;               // settings page section, labelled by the contributing app, e.g. "Website", "CMS URL patterns"
    readonly description?: string;        // help text under the field
    readonly schema: ZodType;             // synchronous
    /** Called at most once per save, with every changed key of this field. */
    validate?(inputs: NavigationSettingsFieldValidateInput[]): Promise<NavigationSettingsFieldIssue[]>;
}
export const NavigationSettingsField = createAbstraction<INavigationSettingsField>("NavigationMenus/SettingsField");

export interface NavigationOverridableSetting {
    overrideKey: string;  // key in node.overrides, e.g. "entryUrlTemplate"
    settingKey: string;   // concrete leaf key it stands for at node level, e.g. "cms.entryUrlTemplate"
}
// INavigationNodeType gains: readonly overridableSettings?: NavigationOverridableSetting[];

export interface NavigationSettingsLevelValues {
    level: NavigationSettingsLevel;
    values: Record<string, unknown>;      // only keys with a field and a value that passed its schema
}
export interface NavigationResolvedSettings {
    levels: NavigationSettingsLevelValues[];   // most specific first
    value(key: string): unknown;               // first level that has the key, else undefined
    source(key: string): NavigationSettingsLevel | undefined;
}
// NavigationNodeTypeContext.settings(nodeId) now returns NavigationResolvedSettings.

export function isValidSettingsKey(key: string): boolean;          // concrete key, no "*"
export function isValidSettingsFieldKey(key: string): boolean;     // field key, "*" allowed as a segment
export function matchesSettingsFieldKey(fieldKey: string, key: string): boolean;
```

- [ ] **Step 1: Write the failing test** `settingsKeys.test.ts`:

```ts
expect(isValidSettingsKey("baseUrl")).toBe(true);
expect(isValidSettingsKey("cms.models.article-2.entryUrlTemplate")).toBe(true);
expect(isValidSettingsKey("2cms.x")).toBe(false);
expect(isValidSettingsKey("cms.*.x")).toBe(false);
expect(isValidSettingsFieldKey("cms.models.*.entryUrlTemplate")).toBe(true);
expect(isValidSettingsFieldKey("cms.*x.y")).toBe(false);
expect(isValidSettingsKey("a..b")).toBe(false);
expect(isValidSettingsKey("x".repeat(201))).toBe(false);
expect(matchesSettingsFieldKey("cms.models.*.entryUrlTemplate", "cms.models.article-2.entryUrlTemplate")).toBe(true);
expect(matchesSettingsFieldKey("cms.models.*.entryUrlTemplate", "cms.models.a.b.entryUrlTemplate")).toBe(false);
expect(matchesSettingsFieldKey("baseUrl", "baseUrl")).toBe(true);
```

  Both key functions follow the key rule in Global Constraints.

- [ ] **Step 2: Run** `yarn test packages/api-core/__tests__/navigationMenus/settingsKeys.test.ts` — Expected: FAIL, module not found.
- [ ] **Step 3: Implement** the types, the abstraction and `settingsKeys.ts`; export them all from `index.ts`. `ExternalNodeType` and `GroupNodeType` need no change (they do not read `context`).
- [ ] **Step 4: Run** the test — Expected: PASS. Run `yarn build -p @webiny/api-core 2>&1 | tail -5` and `yarn build -p @webiny/navigation-menus 2>&1 | tail -5` — Expected: no type errors.
- [ ] **Step 5: Commit** — `feat(api-core): navigation settings field contract`

---

### Task 3: Settings field registry, core fields, settings validator

**Files:**
- Create: `packages/navigation-menus/src/api/features/SettingsFieldRegistry/{abstractions.ts,SettingsFieldRegistry.ts,feature.ts}`
- Create: `packages/navigation-menus/src/api/settingsFields/BaseUrlSettingsField.ts`, `TrailingSlashSettingsField.ts`
- Create: `packages/navigation-menus/src/api/features/SettingsValidator/{abstractions.ts,SettingsValidator.ts,feature.ts}`
- Create: `packages/navigation-menus/src/api/domain/settings.ts` (types below)
- Modify: `packages/navigation-menus/src/api/NavigationMenusFeature.ts` (register registry feature, both fields, validator feature)
- Create: `packages/navigation-menus/__tests__/helpers/settings.ts` (test settings fields and test node types shared by Tasks 3, 4, 8 and 10: field `test.template` with `schema: z.string().startsWith("/")` and a counting `validate` that warns on `"/same"` with code `"sameTemplate"`; every test field has `group: "Test"`; field pattern `cms.models.*.entryUrlTemplate`; field `cms.entryUrlTemplate`; both `cms.*` test fields use `schema: z.string()`; node type `testOverride` with `dataSchema: z.object({ ref: z.string().optional() }).strict()` and `overridableSettings: [{ overrideKey: "template", settingKey: "test.template" }, { overrideKey: "entryUrlTemplate", settingKey: "cms.entryUrlTemplate" }]`)
- Test: `packages/navigation-menus/__tests__/settings/registry.test.ts`, `__tests__/settings/validator.test.ts`

**Interfaces:**
- Consumes: Task 2 contract.
- Produces:

```ts
// domain/settings.ts
export type NavigationSettingsValues = Record<string, unknown>;
export type TrailingSlashMode = "leave" | "add" | "remove";
export interface NavigationSettingsWarning {
    level: NavigationSettingsLevel;
    language?: string;
    nodeId?: string;
    key: string;
    code: string;
    message: string;
}

// SettingsFieldRegistry (singleton)
interface ISettingsFieldRegistry {
    find(key: string): INavigationSettingsField | undefined;  // exact field key first, then "*" patterns
    list(): INavigationSettingsField[];
}

// SettingsValidator (transient). One call per save, all maps of the save at once.
export interface SettingsValidatorMap {
    ref: string;                                // caller's id for this map, echoed in the output
    level: NavigationSettingsLevel;
    language?: string;
    node?: NavigationMenuNode;                  // node level only
    values: NavigationSettingsValues;           // null-valued keys already dropped by the caller
    previous: NavigationSettingsValues;         // as stored before the write ({} when none)
}
export interface SettingsKeyIssue {
    ref: string;
    key: string;
    code: "invalidSettingKey" | "unknownSetting" | "invalidSetting";
    message: string;
}
export interface SettingsKeyWarning {
    ref: string;
    key: string;
    code: string;
    message: string;
}
export interface SettingsValidatorOutput {
    issues: SettingsKeyIssue[];
    warnings: SettingsKeyWarning[];
}
interface ISettingsValidator {
    execute(maps: SettingsValidatorMap[]): Promise<SettingsValidatorOutput>;
}
export function dropNullSettings(values: Record<string, unknown>): NavigationSettingsValues;  // domain/settings.ts
```

  Rules of `SettingsValidator`, for each key of each map whose value is not `deepEqual` (`~/api/domain/tree.js`) to `previous[key]`: invalid key → `invalidSettingKey`; no field → `unknownSetting`; schema fails → `invalidSetting` with the zod message. Keys that pass are grouped by field; each field's `validate` (if any) is called once with its group, all fields with `Promise.all`; errors → `invalidSetting`, warnings → `warnings`. Unchanged keys are not checked. Callers turn `ref` + `key` into issue paths and `NavigationSettingsWarning`s.

  Registry: duplicate field key throws `Duplicate navigation settings field "<key>".`; an invalid field key throws `Invalid navigation settings field key "<key>".`. Exact keys win over patterns; between patterns, the first registered wins.

- [ ] **Step 1: Write the failing tests.** `registry.test.ts`: `find("baseUrl")` and `find("trailingSlash")` return the core fields; with a test field `cms.models.*.entryUrlTemplate` registered through `useHandler({ register })`, `find("cms.models.article.entryUrlTemplate")?.key` is the pattern; registering `baseUrl` twice makes resolving the registry throw the duplicate message (wrap `handle()` and `container.resolve(SettingsFieldRegistry)` in one call, like `__tests__/nodeTypes/registry.test.ts:107-113`).
  `validator.test.ts` (resolve `SettingsValidator` from `container`; one map `ref: "m"`, level `menu` unless stated):
  - `{ baseUrl: "https://www.siemens.com/de" }` and `{ baseUrl: " https://a.com " }` → no issues.
  - `{ baseUrl: "javascript:alert(1)" }`, `{ baseUrl: "https://x.com/?a=1" }`, `{ baseUrl: "/de" }`, `{ baseUrl: "https://" }`, `{ baseUrl: "https:a.com" }` → one `invalidSetting` each with `key: "baseUrl"`.
  - `{ trailingSlash: "always" }` → `invalidSetting`.
  - `{ nope: 1 }` with `previous: {}` → `unknownSetting`; with `previous: { nope: 1 }` → no issues.
  - `dropNullSettings({ trailingSlash: "add", baseUrl: null })` equals `{ trailingSlash: "add" }`.
  - a test field with a counting `validate` that warns on every input; two maps (`global` and `language` `de`) each setting `test.template` to `"/same"` → `validate` called once with 2 inputs; `warnings` has 2 items with refs of both maps and the field's warning `code`.
- [ ] **Step 2: Run** both files with `yarn test:ddb` — Expected: FAIL.
- [ ] **Step 3: Implement** registry, the two fields (`BaseUrlSettingsField`: `key = "baseUrl"`, label "Base URL", group "Website", description "Menus can override it; single nodes can't.", schema trims, then requires `isSafeMenuUrl`, a literal start of `http://` or `https://` (so `https:a.com` fails), `new URL()` to parse with a non-empty host, no `?` or `#`, max 2048; `TrailingSlashSettingsField`: `key = "trailingSlash"`, label "Trailing slash", group "Website", description "Add or remove the slash at the end of URLs built from paths; links entered in full are left alone."), the validator and `domain/settings.ts`; register in `NavigationMenusFeature`.
- [ ] **Step 4: Run** both files — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): settings field registry and validator`

---

### Task 4: Cascade

**Files:**
- Create: `packages/navigation-menus/src/api/features/SettingsCascade/{abstractions.ts,SettingsCascade.ts,feature.ts}`, `packages/navigation-menus/src/api/domain/NavigationSettings.ts`
- Modify: `NavigationMenusFeature.ts`
- Test: `packages/navigation-menus/__tests__/settings/cascade.test.ts`

**Interfaces:**
- Consumes: `SettingsFieldRegistry`, `NodeTypeRegistry`.
- Creates `src/api/domain/NavigationSettings.ts`: `interface NavigationSettings { global: NavigationSettingsValues; languages: Record<string, NavigationSettingsValues> }` (Task 7 uses it).
- Produces:

```ts
export interface MenuSettingsCascadeInput {
    settings: NavigationSettings;          // global + languages
    menuSettings: NavigationSettingsValues;
    language?: string;
}
interface ISettingsCascade {
    forMenu(input: MenuSettingsCascadeInput): NavigationResolvedSettings;  // levels menu, language, global
    /** Reuses the menu's parsed levels and adds the node level first; plan 3 calls it per node. */
    forNode(menu: NavigationResolvedSettings, node: NavigationMenuNode): NavigationResolvedSettings;
}
```

  Node level values: for each `overridableSettings` entry of the node's type with `overrideKey` present in `node.overrides`, `values[settingKey] = node.overrides[overrideKey]`. Unknown node type → no node level. Every level keeps only keys with a field whose `schema` accepts the value (`safeParse`); the parsed value is stored.

- [ ] **Step 1: Write the failing test** `cascade.test.ts`:
  - global `{ baseUrl: "https://a.com", trailingSlash: "add" }`, languages `{ de: { baseUrl: "https://a.de" } }`, menu `{}`, language `de` → `value("baseUrl")` is `"https://a.de"` with `source` `"language"`; `value("trailingSlash")` is `"add"` from `"global"`.
  - same, menu `{ baseUrl: "https://menu.com" }` → `"https://menu.com"`, `"menu"`.
  - menu `{}`, language `undefined` → `"https://a.com"`, and `levels.map(l => l.level)` equals `["menu", "global"]`.
  - menu `{ trailingSlash: "always", ghost: 1 }` → `value("trailingSlash")` is `"add"` from `"global"`, `value("ghost")` is `undefined`.
  - per-leaf: a test field `cms.models.*.entryUrlTemplate`; global `{ "cms.models.a.entryUrlTemplate": "/a/{x}" }`, language `de` `{ "cms.models.b.entryUrlTemplate": "/b/{x}" }` → both keys resolve, from `"global"` and `"language"`.
  - node: a test node type with `overridableSettings: [{ overrideKey: "entryUrlTemplate", settingKey: "cms.entryUrlTemplate" }]` and a matching test field; node `overrides: { entryUrlTemplate: "/n/{x}", other: 1 }` → `forNode(forMenu(...), node).value("cms.entryUrlTemplate")` is `"/n/{x}"` from `"node"`; `levels[0].values` has exactly that one key.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/settings/cascade.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `SettingsCascade` (singleton; pure, no storage).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): settings cascade`

---

### Task 5: URL rule and trailing slash

**Files:**
- Create: `packages/navigation-menus/src/api/domain/urls.ts`
- Test: `packages/navigation-menus/__tests__/domain/urls.test.ts`

**Interfaces:**
- Produces:

```ts
export interface MenuUrlOptions {
    baseUrl?: string;
    trailingSlash?: TrailingSlashMode;   // undefined = "leave"
}
export function isAbsoluteMenuValue(value: string): boolean;  // used as entered
export function buildMenuUrl(value: string, options: MenuUrlOptions): string | undefined;  // undefined: empty value
```

  Rules (decided here, the spec leaves `#` / `?` open): the value is trimmed; an empty value gives `undefined` (no URL). It is used as entered, with no base URL and no trailing-slash change, when it starts with `http:`, `https:`, `mailto:` or `tel:` (any case), `//`, `#` or `?`. Otherwise it is a path: split it at the first `?` or `#` into path and suffix; strip leading `/` from the path and trailing `/` from `baseUrl`; the result is `baseUrl + "/" + path` (no `baseUrl`: `"/" + path`), then the trailing-slash mode is applied to the path part only, then the suffix is appended. A path whose last non-empty segment (of the value's path, never of `baseUrl`) contains `.` is a file name: no trailing-slash change (accepted: `/releases/6.4` and `/blog/node.js` count as file names too; a template that wants the slash writes it). `remove` never removes the slash of a bare relative root `/`. `buildMenuUrl` does not check safety: the build calls `isSafeMenuUrl` on the value before and on the result after (plan 3).

- [ ] **Step 1: Write the failing test** `urls.test.ts` with these exact cases:

| value | baseUrl | trailingSlash | expected |
|---|---|---|---|
| `/about` | `https://www.siemens.com/de` | — | `https://www.siemens.com/de/about` |
| `about` | `https://a.com/` | — | `https://a.com/about` |
| `//about` | `https://a.com` | — | `//about` |
| `/about` | — | — | `/about` |
| ` /about ` | — | `add` | `/about/` |
| `/about/` | `https://a.com` | `remove` | `https://a.com/about` |
| `/` | `https://a.com` | `remove` | `https://a.com` |
| `/` | — | `remove` | `/` |
| `/files/report.pdf` | — | `add` | `/files/report.pdf` |
| `/a?q=1#x` | — | `add` | `/a/?q=1#x` |
| `#top` | `https://a.com` | `add` | `#top` |
| `?page=2` | `https://a.com` | `add` | `?page=2` |
| `MAILTO:a@b.c` | `https://a.com` | `add` | `MAILTO:a@b.c` |
| `https://x.com/a` | `https://a.com` | `add` | `https://x.com/a` |
| `tel:+385123` | `https://a.com` | `add` | `tel:+385123` |
| `/v1.2/docs` | — | `add` | `/v1.2/docs/` |
| `/a/?q=1` | — | `remove` | `/a?q=1` |
| `  ` | `https://a.com` | `add` | `undefined` |

- [ ] **Step 2: Run** `yarn test packages/navigation-menus/__tests__/domain/urls.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `urls.ts`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): URL rule and trailing slash`

---

### Task 6: URL template engine in `api-core`

**Files:**
- Create: `packages/api-core/src/features/navigationMenus/urlTemplate/{types.ts,parseUrlTemplate.ts,validateUrlTemplate.ts,renderUrlTemplate.ts,formatTemplateDate.ts}`
- Modify: `packages/api-core/src/features/navigationMenus/index.ts`
- Test: `packages/api-core/__tests__/navigationMenus/urlTemplate.test.ts`

**Interfaces:**
- Produces (exported from `@webiny/api-core/features/navigationMenus/index.js`):

```ts
export interface UrlTemplateKey {
    name: string;
    kind: "text" | "date";
    warning?: UrlTemplateWarning;  // shown when the template uses this key
    uniquePerEntry?: boolean;
}
export interface UrlTemplateWarning {
    code: string;              // stable id, e.g. "lastPublishedOn", "titleField", "noUniquePlaceholder"
    message: string;
}
export interface UrlTemplatePlaceholder {
    key: string;
    format?: string;           // set when ":date" is used; "YYYY-MM-DD" for bare ":date"
}
export interface UrlTemplateValidationOptions {
    keys?: UrlTemplateKey[];       // when given: ":date" on a text key and a date key without ":date" are errors; key warnings computed
    allowUnknownKeys?: boolean;    // with keys: unknown keys pass (default templates, where the model is not known)
    requireUniqueKey?: boolean;    // with keys: warn when no used key is uniquePerEntry (entry templates only)
}
export interface UrlTemplateValidation {
    errors: string[];
    warnings: UrlTemplateWarning[];
    placeholders: UrlTemplatePlaceholder[];
}
export type UrlTemplateValue = string | number | Date | null | undefined;
export type UrlTemplateRenderReason = "invalidTemplate" | "missingValue" | "invalidDate";
export interface UrlTemplateRender {
    url?: string;
    reason?: UrlTemplateRenderReason;
    key?: string;
}
export function validateUrlTemplate(template: string, options?: UrlTemplateValidationOptions): UrlTemplateValidation;
export function renderUrlTemplate(template: string, values: Record<string, UrlTemplateValue>): UrlTemplateRender;
```

  `parseUrlTemplate` and `formatTemplateDate` stay internal (not exported from `index.ts`). Warnings when `keys` is given: each used key's `warning` once; with `requireUniqueKey`, `{ code: "noUniquePlaceholder", message: "Every entry gets the same URL: use a placeholder that is unique per entry." }` when no used key has `uniquePerEntry` and no used key is unknown (an unknown key allowed by `allowUnknownKeys` may be unique; plan 5 checks it per model). Rendering: a value of `null`, `undefined` or `""` (after `String()` and trim) → `{ reason: "missingValue", key }`; a `:date` value that is not a valid `Date` (an Invalid Date object included) or a strict ISO 8601 string (Global Constraints) → `{ reason: "invalidDate", key }`; text values are `encodeURIComponent(String(value))`.

- [ ] **Step 1: Write the failing test** `urlTemplate.test.ts`:
  - `validateUrlTemplate("/news/{entry.firstPublishedOn:date:YYYY}/{entry.firstPublishedOn:date:MM}/{entry.values.slug}").errors` is `[]`, and `placeholders` has 3 items, the first with `format: "YYYY"`.
  - errors (one each, `length` 1): `"/a/{slug"`, `"/a/}"`, `"/a/{}"`, `"/a/{x:date:YYYYY}"`, `"/a/{x:upper}"`, `"/a b/{x}"`, `"x".repeat(501)`.
  - `"/a/{x:date:YYYYMM}"` → no errors.
  - with `keys: [{ name: "modelId", kind: "text" }]`: `"/m/{modelId:date}"` → 1 error; `"/m/{language}"` → 1 error (unknown key); with `allowUnknownKeys: true` → no errors; `"/m/{modelId}"` → no warnings (no `requireUniqueKey`).
  - with `keys: [{ name: "d", kind: "date" }]`: `"/n/{d}"` → 1 error (date key needs `:date`).
  - with `keys: [{ name: "entry.lastPublishedOn", kind: "date", warning: { code: "lastPublishedOn", message: "The URL changes on every republish." } }, { name: "entry.id", kind: "text", uniquePerEntry: true }]` and `requireUniqueKey: true`: `"/n/{entry.lastPublishedOn:date}"` → `warnings.map(w => w.code)` equals `["lastPublishedOn", "noUniquePlaceholder"]`; `"/n/{entry.id}"` → no warnings.
  - render `"/news/{d:date:YYYY}/{d:date:MM}/{slug}"` with `{ d: "2026-01-05T23:30:00.000Z", slug: "a b/c" }` → `{ url: "/news/2026/01/a%20b%2Fc" }`.
  - render `"/n/{d:date}"` with `{ d: new Date("2026-03-04T05:06:07Z") }` → `{ url: "/n/2026-03-04" }`; `"{d:date:YYYY.MM.DD_HH}"` → `{ url: "2026.03.04_05" }`.
  - render `"/n/{slug}"` with `{ slug: " " }` → `{ reason: "missingValue", key: "slug" }`; with `{}` → same; `"/n/{constructor}"` with `{}` → `{ reason: "missingValue", key: "constructor" }`.
  - render `"/n/{d:date:HH}"` with `{ d: "2026-01-05T23:30:00" }` → `{ url: "/n/23" }` (no zone = UTC).
  - with `keys: [{ name: "entry.id", kind: "text", uniquePerEntry: true }]`, `allowUnknownKeys: true`, `requireUniqueKey: true`: `"/blog/{entry.values.slug}"` → no warnings.
  - render `"/n/{d:date}"` with `{ d: "soon" }`, `{ d: "March 4, 2026" }` and `{ d: new Date("x") }` → `{ reason: "invalidDate", key: "d" }` each.
  - render `"/n/{slug"` with anything → `{ reason: "invalidTemplate" }`.
- [ ] **Step 2: Run** `yarn test packages/api-core/__tests__/navigationMenus/urlTemplate.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** the engine (a small hand-written scanner over the string; no `eval`, no regex with nested quantifiers).
- [ ] **Step 4: Run** — Expected: PASS. Build `api-core`.
- [ ] **Step 5: Commit** — `feat(api-core): URL template engine for navigation menus`

---

### Task 7: `NavigationSettings` storage, get and update

**Files:**
- Create: `packages/navigation-menus/src/api/models/NavigationSettingsModel.ts`
- Modify: `packages/navigation-menus/package.json` (add `fast-json-stable-stringify`, the version `packages/website-builder-sdk/package.json` uses), `src/api/domain/errors.ts` (`NavigationSettingsStaleError`)
- Create: `src/api/features/Transformers/NavigationSettingsTransformer/{abstractions.ts,NavigationSettingsTransformer.ts}` (register in `Transformers/feature.ts`)
- Create: `src/api/features/GetNavigationSettings/{abstractions.ts,GetNavigationSettingsRepository.ts,GetNavigationSettingsUseCase.ts,feature.ts}`
- Create: `src/api/features/UpdateNavigationSettings/{abstractions.ts,schema.ts,UpdateNavigationSettingsRepository.ts,UpdateNavigationSettingsUseCase.ts,events.ts,feature.ts}`
- Modify: `src/api/domain/NavigationSettings.ts` (add `hashNavigationSettings`)
- Modify: `src/api/domain/constants.ts` (`NAVIGATION_SETTINGS_MODEL_ID = "navSettings"`), `src/api/permissions.ts` (entity `settings`), `src/api/NavigationMenusFeature.ts` (the `useHandler` default already grants `{ name: "*" }`)
- Test: `packages/navigation-menus/__tests__/useCases/navigationSettings.test.ts`

**Interfaces:**
- Consumes: `SettingsValidator` (Task 3).
- Produces:

```ts
// NavigationSettings comes from Task 4 (domain/NavigationSettings.ts).
export interface NavigationSettingsState {
    settings: NavigationSettings;
    hash: string;                       // hashNavigationSettings(settings)
}
export function hashNavigationSettings(settings: NavigationSettings): string;   // domain/NavigationSettings.ts
export class NavigationSettingsStaleError extends BaseError   // domain/errors.ts, code "NAVIGATION_SETTINGS_STALE"
export interface UpdateNavigationSettingsInput {
    hash: string;                                                  // the hash the client loaded
    global?: NavigationSettingsValues | null;                      // replaces the whole global map; null clears it
    languages?: Record<string, NavigationSettingsValues | null>;  // per language: replaces its map; null removes the language
}
export interface UpdateNavigationSettingsResult {
    settings: NavigationSettings;
    hash: string;                       // hash after the write
    warnings: NavigationSettingsWarning[];
}
GetNavigationSettingsUseCase.execute(): Promise<Result<NavigationSettingsState, NavigationMenuNotAuthorizedError | NavigationMenuPersistenceError>>
GetNavigationSettingsRepository.execute(): Promise<Result<NavigationSettings, NavigationMenuPersistenceError>>   // no permission check; used by the cascade callers
UpdateNavigationSettingsUseCase.execute(input): Promise<Result<UpdateNavigationSettingsResult, NavigationMenuNotAuthorizedError | NavigationMenuValidationError | NavigationSettingsStaleError | NavigationMenuPersistenceError>>
NavigationSettingsAfterUpdateEventHandler  // payload: NavigationSettingsAfterUpdatePayload { settings: NavigationSettings }
```

  Input schema: language code pattern from Global Constraints; at most 100 languages in one input; maps pass through `dropNullSettings`. Update flow: permission `canEdit("settings")` → parse → read current via the repository → `hashNavigationSettings(current) !== input.hash` fails with `NavigationSettingsStaleError` → run `SettingsValidator` once with every given map (`ref` `global` or `languages.<code>`; `level: "global"` or `"language"` with `language`; `previous` = the stored map) → any issue fails with `NavigationMenuValidationError` (paths `global.<key>` and `languages.<code>.<key>`) → merge (languages not named stay) → write (create the singleton entry when missing, else update) → publish the event → return. Get: `canRead("settings")`, no write when missing.

- [ ] **Step 1: Write the failing test** `navigationSettings.test.ts`:
  - fresh tenant: get → `settings` `{ global: {}, languages: {} }` and `hash` equal to `hashNavigationSettings({ global: {}, languages: {} })`; after it, a direct read of the model shows no entry (the read did not write).
  - `hashNavigationSettings` gives the same hash for `{ global: { a: 1, b: 2 }, languages: {} }` and `{ languages: {}, global: { b: 2, a: 1 } }`, and a different one when any value changes.
  - stale: two clients load the same `hash`; client A updates `languages.de`, then client B updates `languages.fr` with the old hash → `NavigationSettingsStaleError`; stored settings keep A's change only. B reloads, updates with the new hash → succeeds and both languages are stored.
  - each update returns the `hash` the next get returns.
  - (every update below sends the hash from the previous get or update) update `{ global: { baseUrl: "https://a.com" }, languages: { de: { baseUrl: "https://a.de" }, fr: { trailingSlash: "add" } } }` → get returns the same.
  - then update `{ languages: { de: null } }` → `languages` is `{ fr: { trailingSlash: "add" } }` and `global` unchanged.
  - then update `{ global: null }` → `global` is `{}`.
  - invalid: `{ global: { baseUrl: "ftp://a" } }` → `NavigationMenuValidationError` with issue path `global.baseUrl`; nothing stored changed.
  - event: a handler registered through `useHandler({ register })` receives `settings` equal to the returned settings.
  - permissions: identity with only `navigationMenus.menu` → get and update fail with `NavigationMenuNotAuthorizedError`; with `navigationMenus.settings` `rwd: "r"` → get works, update fails.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/useCases/navigationSettings.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** model, transformer (JSON parse of `global` / `languages`; unparseable or non-object → `{}`), repositories (follow `packages/webhooks/src/api/features/{Get,Update}WebhookSettings/*Repository.ts`, but get never creates, and only an error with code `ENTRY_NOT_FOUND_CODE` means "no entry" (as `UpdateMenu/UpdateMenuRepository.ts:45-48` does); any other read error → `NavigationMenuPersistenceError`, never empty settings), use cases, event, permission entity.
- [ ] **Step 4: Run** — Expected: PASS. Also rerun `__tests__/useCases/permissions.test.ts` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): navigation settings storage and use cases`

---

### Task 8: Validate menu settings and node overrides on editor saves

**Files:**
- Create: `src/api/features/MenuSettingsValidator/{abstractions.ts,MenuSettingsValidator.ts,feature.ts}`
- Modify: `__tests__/useCases/updateMenu.test.ts` (lines 152-154 save `settings: { a: 1 }`, now `unknownSetting`: use `{ trailingSlash: "add" }`)
- Modify: `src/api/features/UpdateMenu/UpdateMenuUseCase.ts` and `src/api/features/CreateMenu/CreateMenuUseCase.ts` (call the new validator), `src/api/domain/MenuEditToken.ts` (`NavigationMenuWriteResult` gains `warnings?: NavigationSettingsWarning[]`), `src/api/NavigationMenusFeature.ts`
- Test: `packages/navigation-menus/__tests__/useCases/menuSettings.test.ts`

**Interfaces:**
- Consumes: `SettingsValidator`, `NodeTypeRegistry`, `flattenNodes` (`~/api/domain/tree.js`).
- Produces:

```ts
export interface MenuSettingsValidatorInput {
    settings?: NavigationSettingsValues | null;   // undefined = not sent
    previousSettings: NavigationSettingsValues;
    tree?: NavigationMenuNode[];                  // undefined = not sent; only shape-valid trees reach here
    previousTree: NavigationMenuNode[];
}
export interface MenuSettingsValidatorOutput {
    settings?: NavigationSettingsValues | null;   // cleaned (null keys dropped); null passes through as "clear"
    tree?: NavigationMenuNode[];                  // overrides cleaned of null keys
    issues: NavigationMenuValidationIssue[];
    warnings: NavigationSettingsWarning[];
}
```

  One `SettingsValidator` call per save with all maps. Map refs: `menu` and `node:<nodeId>`. Menu settings: map `ref: "menu"`, `level: "menu"`, issue path `settings.<key>`. Node overrides: for every node of a **registered** type with a non-empty `overrides` (after `dropNullSettings`), compare each override key with the previous same-id node's value (`deepEqual`; no previous node → changed). Changed keys the type's `overridableSettings` does not list → issue `notOverridable` here, path `nodes.<id>.overrides.<overrideKey>`; unchanged unlisted keys are kept unchecked. Listed keys go into one map per node: `ref: node:<nodeId>`, `level: "node"`, `node`, values and previous mapped from `overrideKey` to `settingKey`. For a node in `changedNodeIds(previousTree, tree)` (`~/api/domain/tree.js`: new node, or its type or data changed) the map's `previous` is `{}`, so all its listed overrides are checked again (plan 5 needs this: an override template is checked against the node's model; accepted trade-off: a stale override can fail a save that edits that node). Issues and warnings from that map are mapped back from `settingKey` to `overrideKey`: path `nodes.<id>.overrides.<overrideKey>`, and the node `NavigationSettingsWarning` has `nodeId` and `key` = the override key. Nodes of unknown types keep their overrides untouched. `UpdateMenuUseCase` (previous = the loaded menu) and `CreateMenuUseCase` (previous settings `{}`, previous tree `[]`) run this after `MenuTreeValidator` passes and before the write; issues fail with `NavigationMenuValidationError`; the cleaned `settings` / `tree` are written; warnings go into the result. Publish and system writes do not run it.

- [ ] **Step 1: Write the failing test** `menuSettings.test.ts` (the `testOverride` node type and `test.template` field from `__tests__/helpers/settings.ts`):
  - update with `settings: { baseUrl: "https://a.com", trailingSlash: null }` → stored menu `settings` equals `{ baseUrl: "https://a.com" }`.
  - `settings: { baseUrl: "nope" }` → validation error, path `settings.baseUrl`.
  - node override `{ template: "x" }` → error, path `nodes.<id>.overrides.template`; `{ template: "/same" }` → saved, result `warnings` has one item with `nodeId`, `level: "node"` and `code: "sameTemplate"`.
  - node of type `external` with `overrides: { baseUrl: "https://a.com" }` → error `notOverridable`.
  - stale: write a menu whose stored `settings` is `{ ghost: 1 }` and whose node has `overrides: { template: 5 }` through the repository directly (bypassing validation, as an old deploy would), then update with a new `title`, `settings: { ghost: 1 }` and the identical tree → succeeds, both values are kept; then update with `settings: { ghost: 2 }` → `unknownSetting`.
  - same stale node, update with its `data` changed → `invalidSetting` on `nodes.<id>.overrides.template` (changed node: overrides re-checked).
  - node of an unregistered type with `overrides: { anything: true }` → saved unchanged.
  - create a menu whose tree has a node with `overrides: { template: "x" }` → validation error at create, path `nodes.<id>.overrides.template`.
  - test node with `overrides: { foo: 1 }` → `notOverridable`, path `nodes.<id>.overrides.foo`.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/useCases/menuSettings.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** the validator and wire it into `UpdateMenuUseCase` and `CreateMenuUseCase`.
- [ ] **Step 4: Run** it, then `__tests__/useCases/updateMenu.test.ts`, `__tests__/useCases/createMenu.test.ts` and `__tests__/tree/validator.test.ts`, one at a time — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): validate menu settings and node overrides`

---

### Task 9: Effective menu settings

**Files:**
- Create: `src/api/features/GetMenuEffectiveSettings/{abstractions.ts,GetMenuEffectiveSettingsUseCase.ts,feature.ts}`
- Modify: `src/api/NavigationMenusFeature.ts`
- Test: `packages/navigation-menus/__tests__/useCases/effectiveSettings.test.ts`

**Interfaces:**
- Consumes: `GetMenuUseCase` (menu read permission), `GetNavigationSettingsRepository` (no settings permission needed), `SettingsCascade.forMenu`.
- Produces:

```ts
export interface GetMenuEffectiveSettingsInput { menuId: string; revision?: "latest" | "published" | string; }
export interface EffectiveSettingValue { key: string; value: unknown; source: NavigationSettingsLevel; }
export interface MenuEffectiveSettings {
    values: EffectiveSettingValue[];               // winner per key, sorted by key
    levels: NavigationSettingsLevelValues[];       // every level's valid values, most specific first
}
GetMenuEffectiveSettingsUseCase.execute(input): Promise<Result<MenuEffectiveSettings, GetMenuUseCase.Error | NavigationMenuPersistenceError>>
```

  `revision` is passed to `GetMenuUseCase` unchanged (`GetMenu/abstractions.ts:12-16` already accepts `"latest" | "published" | <revision id>`). `values`: for every key present on any level of `forMenu`, one entry with `value(key)` and `source(key)`. `levels`: `forMenu(...).levels`, so the admin can show inherited values under a menu's own value and plan 5 can apply its per-level template rule.

- [ ] **Step 1: Write the failing test** `effectiveSettings.test.ts`: global `{ baseUrl: "https://a.com", trailingSlash: "add" }`, `de` `{ baseUrl: "https://a.de" }`, a `de` menu with settings `{ trailingSlash: "remove" }` → `values` equals `[{ key: "baseUrl", value: "https://a.de", source: "language" }, { key: "trailingSlash", value: "remove", source: "menu" }]` and `levels.map(l => l.level)` equals `["menu", "language", "global"]`; an identity with menu read but no settings permission gets the same result; an identity without menu read gets `NavigationMenuNotAuthorizedError`.
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/useCases/effectiveSettings.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): effective menu settings`

---

### Task 10: GraphQL

**Files:**
- Create: `src/api/graphql/NavigationSettingsSchema.ts` (register next to `NavigationMenuSchema` in `NavigationMenusFeature.ts`)
- Modify: `src/api/graphql/NavigationMenuSchema.ts` (`NavigationMenuWriteResult.warnings`), `src/api/graphql/NavigationNodeTypesSchema.ts` (`NavigationNodeTypeInfo.overridableSettings`)
- Modify: `__tests__/graphql/menuQueries.ts`, `__tests__/helpers/useGraphQLHandler.ts` (add `register?: (container: Container) => void`, called right before `Extension.register(container)`, like `useHandler`)
- Test: `packages/navigation-menus/__tests__/graphql/settings.test.ts`

**Interfaces:**
- Consumes: use cases of Tasks 7–9, `SettingsFieldRegistry`.
- Produces, following `NavigationMenuSchema` conventions (`Response` / `ErrorResponse`, `NavigationMenuError`, resolvers through use cases):

```graphql
type NavigationSettings { global: JSON! languages: JSON! }
type NavigationSettingsState { settings: NavigationSettings! hash: String! }
type NavigationSettingsWarning { level: String! language: String nodeId: ID key: String! code: String! message: String! }
type NavigationSettingsUpdateResult { settings: NavigationSettings! hash: String! warnings: [NavigationSettingsWarning!]! }
type NavigationSettingsField { key: String! label: String! group: String! description: String }
type NavigationEffectiveSetting { key: String! value: JSON source: String! }
type NavigationSettingsLevelValues { level: String! values: JSON! }
type NavigationMenuEffectiveSettings { values: [NavigationEffectiveSetting!]! levels: [NavigationSettingsLevelValues!]! }
type NavigationOverridableSetting { overrideKey: String! settingKey: String! }
input NavigationSettingsUpdateInput { hash: String! global: JSON languages: JSON }
# NavigationMenuWriteResult gains: warnings: [NavigationSettingsWarning!]
# NavigationNodeTypeInfo gains: overridableSettings: [NavigationOverridableSetting!]!
extend type NavigationMenusQuery {
    getSettings: NavigationSettingsStateResponse!
    listSettingsFields: NavigationSettingsFieldListResponse!
    getMenuEffectiveSettings(menuId: ID!, revision: String): NavigationMenuEffectiveSettingsResponse!
}
extend type NavigationMenusMutation {
    updateSettings(input: NavigationSettingsUpdateInput!): NavigationSettingsUpdateResultResponse!
}
```

  `listSettingsFields` needs menu read or settings read (an editor's menu settings form needs the field list). The `listNodeTypes` resolver maps fields by hand (`NavigationNodeTypesSchema.ts:57-62`): add `overridableSettings: type.overridableSettings ?? []`.

- [ ] **Step 1: Write the failing test** `settings.test.ts` (through `useGraphQLHandler`): `getSettings` then `updateSettings` with its `hash` then `getSettings` round trip; `updateSettings` with a stale hash returns `error.code` `NAVIGATION_SETTINGS_STALE`; `listSettingsFields` contains `baseUrl` and `trailingSlash`, both with `group: "Website"` and a `description`; `getMenuEffectiveSettings` for a menu returns the `source` values of Task 9; `updateSettings` with an invalid `baseUrl` returns `error.code` `NAVIGATION_MENU_VALIDATION_ERROR`; `updateMenu` with a warned override returns `warnings` (register the `testOverride` node type and `test.template` field from `__tests__/helpers/settings.ts` through the new `register` param).
- [ ] **Step 2: Run** `yarn test:ddb packages/navigation-menus/__tests__/graphql/settings.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** it and `__tests__/graphql/menus.test.ts` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(navigation-menus): settings GraphQL`

---

### Task 11: Exports, package checks, roadmap

**Files:**
- Modify: `packages/navigation-menus/src/exports/api/navigation-menus.ts`, `__tests__/exports.test.ts`
- Modify: `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` (status line for plan 2; rows 2 and 5: "placeholders" and "preview" move from row 2 to row 5; notes for plans 3, 5 and 7 below)
- Modify: `docs/.bruno/specs/2026-12-02-navigation-menus-design.md`: 5.5 `settings` bullet (settings fields are their own abstraction, a node type lists `overridableSettings`); 5.3 `NavigationSettings` (flat leaf-key maps, partial at every level, validated per changed key by the registered fields, `hash` stale guard); 5.8 (URL rule: `#` / `?` values used as entered, path values start with `/`; placeholder list and preview endpoint are delivered with the CMS node types)

**Interfaces:**
- Produces in `webiny/api/navigation-menus` (through the package barrel): `NavigationSettingsField`, `NavigationSettingsAfterUpdateEventHandler`, `validateUrlTemplate`, `renderUrlTemplate`, and the types `INavigationSettingsField`, `NavigationSettingsFieldIssue`, `NavigationSettingsFieldValidateInput`, `NavigationSettingsLevel`, `NavigationOverridableSetting`, `NavigationResolvedSettings`, `NavigationSettingsLevelValues`, `UrlTemplateKey`, `UrlTemplateWarning`, `UrlTemplatePlaceholder`, `UrlTemplateValidation`, `UrlTemplateValidationOptions`, `UrlTemplateRender`, `UrlTemplateRenderReason`, `UrlTemplateValue`, `NavigationSettings`, `NavigationSettingsAfterUpdatePayload`. Not exported: registries, validators, cascade, `buildMenuUrl` (internal to the build).

- [ ] **Step 1: Extend** `exports.test.ts` with the new runtime exports; run it with `yarn test:ddb` — Expected: FAIL, then add the exports — Expected: PASS.
- [ ] **Step 2: Run** `yarn adio 2>&1 | tail -5`, `yarn check-ts-configs 2>&1 | tail -5`, builds of `@webiny/api-core` and `@webiny/navigation-menus` — Expected: no errors.
- [ ] **Step 3: Update the roadmap and the spec** (spec sections 5.3, 5.5, 5.8 as listed in Files): plan 2 status, and these notes:
  - Plan 3: the build reads `NavigationSettings` once per build through `GetNavigationSettingsRepository`, calls `SettingsCascade.forMenu` once per menu and `forNode(menuResolved, node)` per node. A resolved value must pass `isSafeMenuUrl` **before** `buildMenuUrl` (otherwise `javascript:x` becomes the harmless-looking path `/javascript:x` instead of "URL could not be built") and the result must pass it again; `buildMenuUrl` returning `undefined` means no URL. Use `value("baseUrl")` and `value("trailingSlash")`. Subscribe to `NavigationSettingsAfterUpdate` for "rebuild all".
  - Plan 5: CMS registers `NavigationSettingsField`s `cms.entryUrlTemplate`, `cms.modelUrlTemplate`, `cms.models.*.entryUrlTemplate`, `cms.models.*.modelUrlTemplate` (schema: string + `validateUrlTemplate(...).errors` empty; `validate`: keys against the model for per-model keys, warnings from `UrlTemplateKey.warning` / `uniquePerEntry`), and `overridableSettings` on its node types. The template walk per level uses `NavigationResolvedSettings.levels`. Template field schemas require a literal start of `/`, `http://` or `https://`. Default templates validate with `allowUnknownKeys: true`; entry templates with `requireUniqueKey: true`; model templates with keys `modelId` and `language` only. The placeholder list and the preview endpoint (template + real entry) belong to plan 5: they need a model and an entry. The preview also returns the template's warnings, because a save only returns warnings for keys it changed.
  - Plan 7: a settings field has no admin input type in the API (`key`, `label`, `group`, `description`); the admin registry decides the input per key. Settings page sections come from `group`; warning fix actions key off `code`.
- [ ] **Step 4: Commit** — `feat(navigation-menus): export settings and URL template API`
