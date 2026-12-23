# Navigation menus 22: remaining fixes

Follows plans 20 and 21. `NM` = `packages/navigation-menus/src`. Rules for every task: read `ai-context/code-style` first; tests to a minimum; comments never cite plans; behaviour stays the same unless the item says otherwise.

## Task 1: `fix(navigation-menus): publish only what the editor saw`

`PublishMenuUseCase` checks the token, validates the tree it read, then `PublishMenuRepository` reads the revision again and publishes it. A sync or another editor that writes the draft in between goes live: unseen by the editor and without publish validation.

- New internal repository feature `NM/api/features/GetWriteBase`: `GetWriteBaseRepository.execute(base: MenuWriteBase)` returns the entry of the base revision, read fresh. It holds the code that is now in `UpdateMenuRepository` for `input.base`: one `GetEntriesByIdsRepository` call for the base revision and the next version, `NavigationMenuChangedError` with `latest` when they show another write. `UpdateMenuRepository` and `PublishMenuRepository` use it.
- `PublishMenuRepository` input gets an optional `base`. With it the entry comes from `GetWriteBaseRepository`, without it from the by-id read as today.
- `PublishMenuUseCase` passes `base` (`current.latestRevisionId`, `current.savedOn`) unless it is a rollback: an older revision cannot be edited, so there is nothing to miss.
- `SystemPublishMenuUseCase` passes none. In the publishing modes the build publishes the latest draft of a copy, an editor's edits included, so a conflict there would only delay the same result.
- The block that turns `NavigationMenuChangedError` into `NavigationMenuStaleError` would exist three times. Move it to `StaleMenuGuard.fromChanged(error, token): NavigationMenuStaleError`: no `latest` gives `editor`; another `systemStamp` than the token's gives `sync`; else `editor` with who saved and when. Use it in update, restore and publish.
- Test: one in `__tests__/useCases/publishMenu.test.ts` with `validatorHook` and a second container: the publish fails with `NavigationMenus/Menu/Stale`, cause `sync`, and nothing is published. It must fail before the change.

## Task 2: `refactor(navigation-menus): admin repositories share one read cache`

`ListSettingPlaceholders`, `DescribeNodeType`, `ListNodeFields`, `ListNodeTypes` and `ListFolderOptions` each keep a cache map, a map of pending calls and a `load` method. `NM/api/domain/SharedReads.ts` already does this: one call per key, concurrent callers share it, a failure is not kept.

- Move `SharedReads` to `NM/shared` and use it in the five repositories: `Result.ok(await this.reads.once(key, () => this.gateway.execute(...)))` in a `try`, `DomainError.from(error)` in the `catch`. Keys and container lifetimes stay.
- The comment on the class says "one build"; make it true for both uses.
- No new test: the existing repository tests cover caching, sharing and failures. Name any of the five that has none.

## Task 3: `chore(navigation-menus): comments follow the code style`

`ai-context/code-style/comments.md` forbids `/** */`. The three packages hold about 2,170 in `src` and 130 in tests; plan 20 counted only the API.

- Per comment: delete it when it says what the code or name already says. Keep a "why" the code cannot express (order, race, storage limit, workaround), shortened, as `//` or `/* ... */`, ending with a period.
- Keep `/** */` on declarations that `NM/exports` re-exports: `scripts/generateSkills` reads their descriptions.
- Comments only. No rename, no code change, no file moved.
- Proof: a script strips all comments with the TypeScript scanner and compares every touched file before and after; the token streams must be equal. Lint directives (`oxlint-disable`, `@ts-expect-error`, `@vitest-environment`) must be the same set before and after.
- Split by folder over at most four subagents that share no file: menu editor; the rest of the admin; the API with `shared` and `testing`; the two bridge packages with all tests.

## Not in this plan

- Splitting `MenuEditorPresenter` (2,132 lines): a refactoring with no behaviour gain that touches the most tested class; needs its own plan and the user's word.
- Text classes for the build and translation cells; repeated page and language reads per syncing copy: small, no defect.

## Order and close out

1, 2, 3, one after another. Per task: touched test files on ddb (Task 1 also sql and os), types, commit checks, scoped review. At the end: ddb for the three packages, full build, deploy `api` and `admin` to dev, browser check of publish, rollback, the add node dialog and the settings drawer.
