# Searchable JSON Filter on All Storages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Filters on searchable-JSON fields behave the same on DynamoDB, DynamoDB + OpenSearch, SQL and PG, parsed by one value object with a fixed operator list, safe against prototype pollution and injection, and covered by one set of read tests that runs on every storage.

**Architecture:** A new value object `SearchableJsonCondition` in `packages/api-headless-cms/src/domain/contentEntry/` turns a searchable-JSON `where` value into validated leaves `{ path, operator, negate, value }`. The DynamoDB / SQL / PG filter handler in `packages/api-headless-cms-storage` and the OpenSearch `SearchableJsonFilter` in `packages/api-headless-cms-utils-os` both use it. PG keeps compiling leaves to bound SQL parameters.

**Tech Stack:** TypeScript, vitest, `@webiny/api-headless-cms` test presets (`WEBINY_STORAGE`: `ddb`, `ddb-os,ddb`, `sql`, `pg,sql`).

**Spec:** user decisions 2026-12-09 (below); the existing OpenSearch fix on this branch (commits `ff6bd69b31`, `e7d9250955`, `cc982d1d1e`, `cfcefa2552`) is the starting point.

## User decisions (2026-12-09)

1. **Fixed operator list.** A key's operator suffix is read only from a built-in list, never from the operator registry: a custom operator must not change how an existing searchable-JSON key reads. Positive operators: `eq` (default), `in`, `contains`, `startsWith`, `gt`, `gte`, `lt`, `lte`, `between`.
2. **Longest suffix wins; `_eq` is the escape.** `price_in_eq: 5` is key `price_in`, operator `eq`. A key with no listed suffix (`first_name`, `title_is`, `nick_foo`) is an equality on the whole key.
3. **Negation for every operator, on every storage.** `_not` alone is "not equal"; `_not_<op>` negates any positive operator (`age_not_gte`, `nickname_not_startsWith`). OpenSearch wraps the positive query in `must_not`.
4. **Inner form only.** The operator goes on the key: `info: { title_contains: "x" }`. A field-level operator on a searchable-JSON field (`info_contains`, `info_not`, ...) throws: "Put the operator on the key, for example `info: { title_contains: ... }`." (GraphQL takes `info` as a JSON scalar: the keys are unknown, so only the inner form can carry operators.)
5. **`info: {}`** is no condition on every storage (all entries match).
6. **`null`.** `key: null` matches entries where the key is missing or null; `key_not: null` matches entries where it has a value.
7. **Security.** No prototype pollution or injection through searchable-JSON keys or values.

## Facts the plan relies on (checked in code)

- DynamoDB, SQL and PG share one parser: `packages/api-headless-cms-storage/src/handlers/searchableJsonFilterCreateHandler.ts` (registered at `features/fieldFilterCreate/DefaultFieldFilterCreateRegistry.ts:22`). It flattens with `dotFlatten` and splits keys at the first `_` (`filtering/where.ts:1-24`): underscore keys and unknown suffixes are dropped with `console.error`, so every entry matches; the outer form ignores its operator.
- DynamoDB and SQL evaluate filters in memory (`filtering/filter.ts:37`, SQL via `api-headless-cms-sql` `queryHelpers.ts:209`); PG compiles to SQL in `packages/api-headless-cms-pg/src/features/search/compileFilter.ts` with bound parameters (`(sj->?) #>> string_to_array(?, '.')`, `:104`), negation as `IS NOT TRUE` (`:326`), `null` as `IS NULL` (`:109`).
- OpenSearch: `packages/api-headless-cms-utils-os/src/features/CmsEntryOpenSearchFilter/fields/SearchableJsonFilter.ts:69-104` (longest registered suffix; unregistered `_not_<op>` throws); outer form in `CmsEntryOpenSearchValueSearch/fields/SearchableJsonSearch.ts:25`. Its unit test: `packages/api-headless-cms-ddb-es/__tests__/filtering/searchableJson.test.ts`.
- The unused copy `packages/api-headless-cms-storage/src/filtering/plugins/searchableJsonFilterCreate.ts` is imported only by its own barrel.
- `packages/api-headless-cms/__tests__/contentAPI/fields/searchableJson.read.test.ts` runs in CI on all four storages (`packages/api-headless-cms/ci.config.json`); locally: ddb `yarn test <path>`, OpenSearch `yarn test:os <path>`, sql `yarn test:sql <path>`, pg `WEBINY_STORAGE=pg,sql npx vitest --config testing/vitest.config.ts --run <path>` (local PG failed at entry create in the analysis — check the local Postgres before blaming the code).
- DynamoDB and DynamoDB + OpenSearch storage key formats are released and must not change (memory rule); this plan touches only filter parsing and evaluation, never stored data or keys.

## Global Constraints

- Follow `ai-context/code-style/` (read the folder first): `value-objects-for-derived-values.md` (`SearchableJsonCondition.from(...)`), `no-free-standing-helpers.md`, `no-console-in-backend.md`, `error-codes-are-app-entity-error.md`, `one-class-per-file.md`, `one-public-function-per-file.md`, `no-backwards-compat.md`.
- Errors are thrown as the CMS's existing filter validation error type with codes in the App/Entity/Error form (find the error the where validation already uses; do not invent a new family without reason).
- Security limits (exact): a key path has at most 10 segments; a segment is 1–100 characters from `[A-Za-z0-9_-]` (the `.` is the path separator); one searchable-JSON field takes at most 50 conditions; `in` / `not_in` take at most 100 values; `between` / `not_between` take exactly 2. Values are string, number, boolean or null (arrays only for `in` and `between`). The segments `__proto__`, `constructor` and `prototype` are rejected.
- Parsing never assigns caller keys onto plain objects: use `Map` or `Object.create(null)` and `Object.hasOwn`.
- Any JSON text parsed in changed or new code (tests excepted) goes through `parseJson` from `@webiny/utils` (`secure-json-parse` with `protoAction: "error"`, `constructorAction: "error"`), never `JSON.parse`. API request bodies are already parsed safely by `parseJsonBody` (`packages/api-kernel-core/src/features/http/parseJsonBody.ts`); `SearchableJsonCondition` still rejects `__proto__` / `constructor` / `prototype` segments itself, because GraphQL literals and direct use-case callers don't pass through that parser.
- `contains` / `startsWith`: OpenSearch escapes wildcard and query-string special characters; PG keeps LIKE patterns as bound parameters with `%` / `_` / `\` escaped; DynamoDB / SQL in-memory evaluation does not build a `RegExp` from caller input without escaping.
- No changes to stored data, keys, indexes or mappings.
- Tests run one file at a time.
- Before each commit: `yarn format:fix`, `yarn lint:fix`, `yarn adio`, `node scripts/generateTsConfigsInPackages.js`, build the touched packages.

## Review Focus

1. A key that ends with a custom registered operator name (register an operator `is` in the test): `title_is` stays an equality on the key `title_is` (Task 1, Task 4).
2. Keys `__proto__`, `constructor`, `prototype` at any depth, and `{"a.__proto__.b": 1}`: rejected, `Object.prototype` untouched (Task 1 test asserts `({} as any).polluted === undefined`).
3. A key segment with a quote, a space, `*`, `"`, `'`, `;` or `\`: rejected before it reaches OpenSearch field names or PG (Task 1).
4. `contains` with `%`, `_`, `*`, `?`, `.*`, `\`: matched literally on every storage (Task 4).
5. 51 conditions, an 11-segment path, a 101-value `in`: rejected with the limit in the message (Task 1).

---

### Task 1: `SearchableJsonCondition` value object

**Files:**
- Create: `packages/api-headless-cms/src/domain/contentEntry/SearchableJsonCondition.ts` (and the leaf type in its own file if code style asks for it)
- Test: `packages/api-headless-cms/__tests__/domain/SearchableJsonCondition.test.ts` (or the package's existing unit test location for domain objects)

**Interfaces:**
- Produces: `SearchableJsonCondition.from(fieldId: string, value: unknown): SearchableJsonCondition` (throws the validation error); `condition.leaves: SearchableJsonLeaf[]` with `SearchableJsonLeaf { path: string[]; operator: SearchableJsonOperator; negate: boolean; value: SearchableJsonValue }`; `SearchableJsonOperator = "eq" | "in" | "contains" | "startsWith" | "gt" | "gte" | "lt" | "lte" | "between"`; `condition.isEmpty: boolean`. Nested objects and dotted keys both produce `path` segments.

- [ ] **Step 1: Failing tests** for decisions 1–3, 5, 6 and every security limit: `title_is` is eq on `title_is` (no registry involved); `price_in_eq` is eq on `price_in`; `age_not_gte` is gte negated; `nickname_not` is eq negated; `first_name` is eq; `{ address: { street_startsWith: "1" } }` and `{ "address.street_startsWith": "1" }` give the same leaf; `{}` is empty; `null` value kept; the five Review Focus 2/3/5 cases throw; `Object.prototype` is untouched after parsing `JSON.parse('{"__proto__": {"polluted": 1}}')`.
- [ ] **Step 2: Run** the test file. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** the value object (fixed operator list as a module constant; longest suffix match; `_not` handling; validation before any path is used).
- [ ] **Step 4: Run** the test file. Expected: PASS.
- [ ] **Step 5: Commit** — `feat(api-headless-cms): one searchable JSON condition parser`

### Task 2: DynamoDB, SQL and PG use the value object

**Files:**
- Modify: `packages/api-headless-cms-storage/src/handlers/searchableJsonFilterCreateHandler.ts`
- Delete: `packages/api-headless-cms-storage/src/filtering/plugins/searchableJsonFilterCreate.ts` and its barrel export
- Modify (only if needed for `null` / negation semantics): `packages/api-headless-cms-pg/src/features/search/compileFilter.ts`, the in-memory filter in `packages/api-headless-cms-storage/src/filtering/`
- Test: the handler's existing tests in `packages/api-headless-cms-storage/__tests__/` (find them) plus new cases

**Interfaces:**
- Consumes: `SearchableJsonCondition` (Task 1).
- The handler builds one filter per leaf with the leaf's operator, `negate` and path; a field-level operator (`params.operation` other than `eq`, or `params.negate`) throws decision 4's message; an empty condition adds no filter; errors are thrown, never logged.

- [ ] **Step 1: Failing tests** in the handler test file: underscore key, unknown suffix, outer form error, `_not_gte`, empty object, `null`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement**; for `contains` / `startsWith` in memory, check how the existing value filters match and escape if they build a `RegExp`.
- [ ] **Step 4: Run** the handler tests, then `searchableJson.read.test.ts` on ddb and sql. Expected: PASS.
- [ ] **Step 5: Commit** — `fix(api-headless-cms-storage): searchable JSON filters read keys with the shared parser`

### Task 3: OpenSearch uses the value object

**Files:**
- Modify: `packages/api-headless-cms-utils-os/src/features/CmsEntryOpenSearchFilter/fields/SearchableJsonFilter.ts`, `.../CmsEntryOpenSearchValueSearch/fields/SearchableJsonSearch.ts` (outer form → error)
- Test: `packages/api-headless-cms-ddb-es/__tests__/filtering/searchableJson.test.ts`

**Interfaces:**
- Consumes: `SearchableJsonCondition` (Task 1).
- Each leaf maps to the positive operator's query on the validated field path; `negate` wraps it in `must_not` (every operator); `null` maps to "missing or null" (`must_not exists` / `exists`); `contains` / `startsWith` escape OpenSearch special characters.

- [ ] **Step 1: Failing tests** for `age_not_gte`, `title_is` with a registered custom operator `is`, outer form error, `{}`, `null` / `_not: null`, special characters in `contains`.
- [ ] **Step 2: Run** `yarn test:os <file>`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** — `fix(api-headless-cms-utils-os): searchable JSON filters read keys with the shared parser`

### Task 4: One read test on every storage

**Files:**
- Modify: `packages/api-headless-cms/__tests__/contentAPI/fields/searchableJson.read.test.ts` (and its fixture: add `info.first_name`, a key ending in a built-in suffix such as `price_in`, a value with `%_*?\` characters)

- [ ] **Step 1: Add cases:** `first_name` → 1 match, `Jane` → 0; `nickname_foo` → 0; multi-leaf `{ nickname_contains: "ohn", age_gte: 31 }` → 0 and with 30 → 1; dotted `{ "address.street_startsWith": "123" }` → 1; `age_not_in: [30]` → 0; `nickname_not_startsWith: "John"` → 0; `age_not_gte: 31` → 1; `price_in_eq` → equality on `price_in`; `info: {}` → all; `{ missing: null }` → all entries without `missing`; `missing_not: null` → none; `contains` with special characters matches literally; outer form `info_contains` → error; a custom operator `is` registered in the test container → `title_is` still equality; `__proto__` key → error.
- [ ] **Step 2: Run** on ddb, ddb-os, sql and pg (commands in Facts), one at a time. Expected: PASS on all four (a local PG setup failure is reported, not hidden).
- [ ] **Step 3: Commit** — `test(api-headless-cms): searchable JSON filters behave the same on every storage`

### Task 5: Security review

- [ ] **Step 1:** A fresh reviewer on the most capable model reviews the branch diff of Tasks 1–4 for prototype pollution, injection (OpenSearch field names and query strings, PG SQL, in-memory `RegExp`), resource limits (depth, key count, list size, ReDoS) and error messages leaking data. Findings Critical/Important are fixed with a failing test first.
- [ ] **Step 2:** Record the outcome in `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md` under the existing-packages notes (which packages change and why). Commit — `docs: searchable JSON filter on all storages`
