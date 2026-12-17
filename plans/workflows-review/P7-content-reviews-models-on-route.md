# P7 — Load the CMS content types when Content Reviews opens, not at admin boot

Rules: `presenter-owns-component-state`, `no-backwards-compat`, `check-the-layer-below-before-caching`.

Order: no dependency on S*, O* or other P plans. Suggested right after O8; it can go earlier.
P6 is related (it removes the dashboard's model list), but either can land first.

## 1. Problem

The boot cost holds. The in-flight part is scoped down.

- `CmsContentReviews` mounts `CmsContentReviewsMount` for every user with model read
  (`app-headless-cms-workflows/src/Components/ContentReviews/CmsContentReviews.tsx:10-17`).
  The mount calls `presenter.init()` from the app root in a `useEffect`
  (`CmsContentReviewsMount.tsx:23-28`).
- `init` runs `ListModelsUseCase` as soon as someone is signed in, and starts a sign-in `reaction`
  for the case where the mount came first
  (`presentation/contentReviews/CmsContentReviewsPresenter.ts:63-80`, `:107-114`). So every admin
  boot sends one `listContentModels`, whether or not anything is bound to a workflow.
- When that call fails, a toast says "Could not load the content models" at boot (`:138-141`),
  on a page the user never opened.
- Nothing else in CMS lists models at boot. The `ListModelsUseCase` users are the role
  permission renderer, the content models view and the ref field
  (`grep -rn ListModels packages/app-headless-cms/src`).
- Only `ReviewContentReviewsPage` reads the result (`contentTypes.vm`,
  `app-workflows/src/review/mounting/components/ReviewContentReviewsPage.tsx:33-49`).

**In-flight sharing in `ListModelsRepository`: dropped.** The repository is in app-headless-cms,
a singleton over the shared `ModelsCache`
(`app-headless-cms/src/features/model/listModels/feature.ts:10-12`,
`ListModelsRepository.ts:16-31`). The only concurrent callers found are the two dashboard widget
sources, which P6 deletes. With those gone, and this call moved to the route, no two callers race
on a cold cache. A shared in-flight promise would add a second thing to reason about for no
measured gain.

## 2. Approach

The page asks for the content types when it mounts. `IReviewContentTypesSource` gains `init()`.
`ReviewContentReviewsPage` calls it in a `useEffect`, and the mount only registers the route and
menu.

The CMS presenter is no longer mounted before sign-in, so its sign-in `reaction`, `stopWatching`
and `dispose` are deleted. Its per-user `loadedFor` / `pending` stay: they make a second visit
free, handle StrictMode's double effect, and reload after a user change. The WB source has
nothing to load, so its `init` resolves at once.

Alternative: load lazily from the `vm` getter. Rejected: a getter that starts I/O breaks the
presenter rule and is hard to test.

## 3. Steps

1. `app-workflows/src/review/presentation/reviewList/IReviewContentTypesSource.ts`: add
   `init(): Promise<void>;` to `IReviewContentTypesSource`, with the comment
   `// Loads what the page needs; called by the page on mount, safe to call again.`
2. `ReviewContentReviewsPage.tsx`: add
   `useEffect(() => { void contentTypes.init(); }, [contentTypes]);`.
3. `app-headless-cms-workflows/src/Components/ContentReviews/CmsContentReviewsMount.tsx`:
   - Delete the `useEffect` and the `useEffect` import.
   - Update the file comment: the page loads the content types when it opens.
4. `presentation/contentReviews/abstractions.ts`: delete `dispose()` from
   `ICmsContentReviewsPresenter`.
5. `CmsContentReviewsPresenter.ts`:
   - Delete `stopWatching`, the `reaction` import and `dispose()`. `init()` becomes
     `return this.loadFor(this.signedInUserId());`.
   - Update `PrivateMembers` and the `init` comment ("called by the Content Reviews page").
6. `app-website-builder-workflows/src/Components/ContentReviews/WbContentReviews.tsx`: give
   `CONTENT_TYPES` `init: () => Promise.resolve()`, and update its comment.

## 4. Tests

- `app-headless-cms-workflows/src/presentation/contentReviews/CmsContentReviewsPresenter.test.ts`:
  - Delete `:139` (StrictMode init/dispose/init, now covered by `:130`), `:173` (loads on sign-in)
    and `:191` (retries on identity change). All three test the deleted reaction.
  - Keep the others.
- `app-headless-cms-workflows/src/Components/ContentReviews/CmsContentReviews.test.tsx`:
  - In `:165`, assert that mounting alone does not call the model list.
  - In `:165`, `:194` and `:213`, render the registered route element before asserting
    loading or ready.
- `app-workflows/src/review/mounting/components/ReviewContentReviewsRoute.test.tsx`: give its
  `contentTypes` fixtures an `init` spy, and add one assertion that rendering the page calls it
  once.

## 5. Risks and out of scope

- The first open of Content Reviews shows the existing `OverlayLoader` while the models load,
  where before they were usually loaded already. The models cache is shared, so a CMS screen
  opened earlier has filled it.
- A model-list failure now shows its toast when the user opens Content Reviews, where it belongs.
- Out of scope: the dashboard (P6), and in-flight sharing in `ListModelsRepository` (dropped, §1).

## 6. Verification

```bash
yarn build -p @webiny/app-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-website-builder-workflows --safe-replace 2>&1 | tail -30
yarn test packages/app-headless-cms-workflows/src/presentation/contentReviews/CmsContentReviewsPresenter.test.ts 2>&1 | tail -50
yarn test packages/app-headless-cms-workflows/src/Components/ContentReviews/CmsContentReviews.test.tsx 2>&1 | tail -50
yarn test packages/app-workflows/src/review/mounting/components/ReviewContentReviewsRoute.test.tsx 2>&1 | tail -50
grep -n "useEffect\|presenter.init" packages/app-headless-cms-workflows/src/Components/ContentReviews/CmsContentReviewsMount.tsx   # expect no output
```

## Review corrections (apply these; they override the text above)

1. §4: `app-workflows/src/review/mounting/components/ReviewMountingComponents.test.tsx:134`: give the `contentTypes` fixture an `init`.
2. Order: no dependency; land any time.
