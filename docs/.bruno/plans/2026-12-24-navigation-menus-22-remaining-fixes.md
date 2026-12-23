# Navigation menus 22: remaining fixes

Follows plans 20 and 21. `NM` = `packages/navigation-menus/src`. Rules for every task: read `ai-context/code-style` first; tests to a minimum; comments never cite plans; behaviour stays the same unless the item says otherwise.

## Task 1: `fix(navigation-menus): publish and unpublish do not lose or leak a write that landed meanwhile`

`PublishMenuUseCase` and `UnpublishMenuUseCase` check the token, then write. A sync or another editor can write the latest draft in between:

- Publish of the latest draft: `PublishMenuRepository` reads the revision again, so the other write goes live, unseen by the editor and without publish validation.
- Rollback on DynamoDB and DynamoDB + OpenSearch, and unpublish while a newer draft exists on DynamoDB: the storage operation also rewrites the latest draft, from the latest-revision read cached at the start of the request. The other write is lost. On both storages, publishing or unpublishing the latest revision also resets the latest record when a new revision was created meanwhile. SQL reads the row again.

Changes:

- New internal repository feature `NM/api/features/GetWriteBase`, registered in `NavigationMenusFeature`: `GetWriteBaseRepository.execute(base: MenuWriteBase)` returns the entry of the base revision, read fresh. It holds the code now in `UpdateMenuRepository` for `input.base`; the menu id for the error comes from `base.revisionId`. `UpdateMenuRepository` uses it.
- `PublishMenuUseCase` (publish and rollback) and `UnpublishMenuUseCase` call it once with `current.latestRevisionId` and `current.savedOn`, after validation and before the sync mode switch, so a conflict leaves nothing half done. `PublishMenuRepository`, `UnpublishMenuRepository` and `SystemPublishMenuUseCase` stay as they are. In the publishing modes the build publishes the latest draft of a copy, an editor's edits included, so a conflict there would only delay the same result.
- `StaleMenuGuard.fromChanged(error, token): NavigationMenuStaleError` replaces the inline block of update and restore and is used by publish and unpublish: no `latest` gives `editor`; another `systemStamp` than the token's gives `sync`; else `editor` with who saved and when. `NavigationMenuChangedError` leaves the error unions of update and restore.
- Tests, both with `validatorHook` and a second container, both failing before the change:
  - `__tests__/useCases/publishMenu.test.ts`: publish of the latest draft fails with `NavigationMenus/Menu/Stale`, cause `sync`; nothing is published.
  - `__tests__/copies/syncMode.test.ts`: rollback of a `publish` copy with a newer draft fails the same way; the mode is still `publish`, the published revision is unchanged, the draft holds the synced tree.
  - Unpublish has no validator to hook, so it gets no overlap test.

## Task 2: `refactor(navigation-menus): admin repositories share one read cache`

`ListSettingPlaceholders`, `DescribeNodeType`, `ListNodeFields`, `ListNodeTypes` and `ListFolderOptions` each keep a cache map, a map of pending calls and a `load` method. `NM/api/domain/SharedReads.ts` already does this: one call per key, concurrent callers share it, a failure is not kept.

- Move `SharedReads` to `NM/shared` and use it in the five repositories: `Result.ok(await this.reads.once(key, () => this.gateway.execute(...)))` in a `try`, `DomainError.from(error)` in the `catch`. Keys and container lifetimes stay. `ListNodeTypes` and `ListNodeFields` have no key today and use one constant. `ListFolderOptions` keeps `FolderPaths.toOptions` inside the shared read. Two tests import `SharedReads` and need the new path.
- The comment on the class says "one build"; make it true for both uses.
- No new test: three repositories have tests for sharing, the other two are covered through their use case tests. The read now starts one microtask later, so run the MenuEditor, NavigationSettings and UrlTemplateInput tests too.

## Task 3: `chore(navigation-menus): comments follow the code style`

`ai-context/code-style/comments.md` forbids `/** */`. The three packages hold about 2,170 in `src` and 130 in tests; plan 20 counted only the API.

- Per comment: delete it when it says what the code or name already says. Keep a "why" the code cannot express (order, race, storage limit, workaround), shortened, as `//` or `/* ... */`, ending with a period.
- Deliberate exception: keep `/** */` on the declaration that carries a name exported by `NM/exports`, because `scripts/generateSkills` reads its description. Docs on its members and on the `I...` interface behind it follow the normal rule.
- Comments only. No rename, no code change, no file moved.
- Proof, run before the formatter: parse both versions of every touched file with `ts` from `ts-morph` and compare the leaf tokens, without JSDoc nodes, comment-only JSX expressions and whitespace-only JSX text with a line break. The set of lint directives and `/* GraphQL */` tags must be the same before and after. `yarn generate-skills --output <temp dir>` gives the same files before and after.
- Split over at most four subagents that share no file: the menu editor; the rest of the admin; the API with `shared`, `testing`, `exports` and the root files; the two bridge packages with `navigation-menus/__tests__`. Tests under `src` go with their folder.

## Not in this plan

- Splitting `MenuEditorPresenter` (2,132 lines): a refactoring with no behaviour gain that touches the most tested class; needs its own plan and the user's word.
- Text classes for the build and translation cells; repeated page and language reads per syncing copy: small, no defect.

## Order and close out

1, 2, 3, one after another. Per task: touched test files on ddb (Task 1 also sql and os), types, commit checks, scoped review. At the end: ddb for the three packages, full build, deploy `api` and `admin` to dev, browser check of publish, rollback, unpublish, the add node dialog and the settings drawer.

## Status (done)

- Task 1 `267b2181fc`, Task 2 `f334e3a937`, Task 3 `a3145c3575`. Task 1 was reviewed by a subagent; Tasks 2 and 3 by the main session, Task 3 with the token proof (681 files, 0 differences).
- Closing tests green: ddb for the three packages; sql and OpenSearch for the files of Task 1; types; build.
- `api` and `admin` deployed to dev. Checked in the browser: add node, save, publish twice, rollback with a newer draft, unpublish, settings drawer with URLs, page list form, delete.
- Plan 20 counted about 585 `/** */` comments, in the API only. `/** */` stays on exported names, for `scripts/generateSkills`.
