# Navigation menus: contracts move out of api-core

**Goal:** `packages/api-core` holds no navigation menus code. The menu contracts move into `@webiny/navigation-menus`; the bridges (`navigation-menus-cms`, `navigation-menus-wb`) depend on it as a regular dependency.

**Why:** the spec put the contracts in `api-core` after the webhooks precedent (`WebhookProvider`), where existing app packages provide webhooks without depending on the webhooks package. Menus have dedicated bridge packages instead, and spec line 192 already makes them depend on `@webiny/navigation-menus` for admin registration. The rule "the branch does not change existing packages unless necessary" decides it.

## Global constraints

- Pure move: no behaviour change, no renames of exported symbols, file contents unchanged apart from import paths.
- `git mv` the files so history follows them.
- No re-export shim left in `api-core`; `packages/api-core/src/features/navigationMenus/` and `packages/api-core/__tests__/navigationMenus/` are gone.
- `navigation-menus` never depends on a bridge (no cycle).
- Bridge names stay `navigation-menus-cms` and `navigation-menus-wb`.
- Tests run one file at a time, by path.
- Never push, never amend, never switch branches. Commit when done.

## Task 1: move the contracts

**Files:**
- Move `packages/api-core/src/features/navigationMenus/**` to `packages/navigation-menus/src/api/contracts/**` (same inner layout: `NodeType/`, `WatchTrigger/`, `SettingsField/`, `urlTemplate/`, `isSafeMenuUrl.ts`, `index.ts`).
- Move `packages/api-core/__tests__/navigationMenus/*.test.ts` to `packages/navigation-menus/__tests__/contracts/`.
- `packages/api-core/__tests__/featureFlags/FeatureFlagsWithLicenseDecorator.test.ts` stays (it tests the `navigationMenus` feature flag, not the contracts).

**Imports:**
- Inside `navigation-menus` (`src`, `__tests__`): `@webiny/api-core/features/navigationMenus/...` becomes `~/api/contracts/...` (keep the same inner path, e.g. `.../NodeType/abstractions.js` to `~/api/contracts/NodeType/abstractions.js`). `src/exports/api/navigation-menus.ts` re-exports from `~/api/contracts/index.js`.
- Inside the bridges (`src`, `__tests__`): `@webiny/api-core/features/navigationMenus/<path>` becomes `@webiny/navigation-menus/api/contracts/<path>`.
- Inside the moved files: relative imports stay; any `~/` import that pointed into api-core must point to the same api-core module via `@webiny/api-core/...`.

**Package wiring:**
- Bridges: `@webiny/navigation-menus` moves from `devDependencies` to `dependencies`.
- `navigation-menus`: add any dependency the moved files need that it lacks (check with `yarn adio`).
- Run `node scripts/generateTsConfigsInPackages.js`, `yarn adio`, `yarn webiny sync-dependencies`.

**Verify:**
- `grep -rn "api-core/features/navigationMenus" packages` finds nothing outside `dist`/`node_modules`/tsbuildinfo.
- `yarn build -p @webiny/api-core`, `-p @webiny/navigation-menus`, `-p @webiny/navigation-menus-cms`, `-p @webiny/navigation-menus-wb` succeed.
- Run each moved test file by path, then one bridge test file per bridge that imports a contract (e.g. the CMS node type test and the WB page list node type test), one at a time.
- `yarn format:fix`, `yarn lint:fix`.

**Commit:** `refactor(navigation-menus): menu contracts move out of api-core`

## Task 2: docs

- Spec `docs/.bruno/specs/2026-12-02-navigation-menus-design.md` lines 173 and 192 (and any other `api-core` contract mention): the contracts live in `@webiny/navigation-menus` (`api/contracts`); bridges depend on it; reason as above.
- Roadmap `docs/.bruno/plans/2026-12-02-navigation-menus-roadmap.md`: one line under the current status noting the move and this plan.
- Older plans (1, 2, 4, 5) stay as historical records.

**Commit:** `docs: navigation menus contracts live in navigation-menus`
