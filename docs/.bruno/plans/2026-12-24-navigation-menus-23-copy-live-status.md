# Navigation menus 23: status of live copies

Found in the browser check after the rebase of 2026-12-23. `NM` = `packages/navigation-menus/src`. Read `ai-context/code-style` first; tests to a minimum; comments never cite plans.

## Problem

`getMenuCopies` returns only the status of the latest revision. The admin treats it as the status of the menu, which is wrong when an older revision is live (a draft on top of the live revision, or after a rollback):

- Language copies drawer (`CopyLine.statusTag`, for the root and the copies): shows "Draft" or "Unpublished" for a menu that is live. The list and the editor header show "Changes pending" for the same menu.
- Unpublish dialog of the original (`RevisionWrites.hasPublishedLanguageCopies`): does not count a live copy with a newer draft, so the dialog leaves out what it says about published copies.
- Build details of the other languages (`NotBuiltMembers`): a live menu that is not built yet and has a newer draft reads "Only published menus are built", after a rollback "This menu is unpublished".

## Task 1: `fix(navigation-menus): language copies show a live menu with a newer draft`

API:

- `GetMenuCopiesUseCase` adds `changesPending: boolean` to the root and to every copy, with the rule of `ListMenuSummariesUseCase`: a published revision exists and the latest status is not `published`. `publishedById` is already loaded, so no new read.
- `MenuCopyStatus`, `MenuCopiesRoot` and the GraphQL types `NavigationMenuCopyStatus` and `NavigationMenuCopyRoot` (`Boolean!`) get the field.

Admin:

- `MenuCopyItem`, `MenuCopyRoot` and `GET_MENU_COPIES_SELECTION` get the field.
- `CopyLine.statusTag` takes the item (`status`, `changesPending`) and returns `STATUS_TAGS.changesPending` first, as `MenuStatusState` does.
- `RevisionWrites.hasPublishedLanguageCopies` counts a copy that is published or has changes pending; `NotBuiltMembers` sets `hasPublished` by the same rule.
- The tag "Live with N untranslated titles" stays on published copies only: its counts are those of the latest revision, not of the live one.

Tests, extending existing ones:

- `__tests__/copies/getMenuCopies.test.ts`: the root test gets a draft on top of the live revision and expects `changesPending` for it; the copy without a live revision has `false`.
- `CopyLine.test.ts`: the status test gets the "Changes pending" case.
- `MenuEditorPresenter.revisions.test.ts`: the existing unpublish case with a published copy also covers a live copy that has a newer draft.
- `MenuEditorPresenter.copies.test.ts`: the existing not built case gets an original with a newer draft and still expects "Waiting for the first build".
- Fixtures get `changesPending: false`; `__tests__/graphql/menuQueries.ts` selects the field and `__tests__/graphql/copies.test.ts` expects it.

## Close out

Touched test files on ddb, types, commit checks, scoped review, build, deploy `api` and `admin` to dev, browser check of the drawer on a rolled back menu.

## Status (done)

- `44f4339627`. The four new test cases failed before the fix; the touched test files pass on ddb; types, lint, build fine.
- The full ddb runs of the three packages passed on the rebased branch before this fix.
- `api` and `admin` deployed to dev. Checked in the browser on a rolled back menu: drawer "Changes pending", after unpublish "Unpublished".
- Scoped review: no bugs. After a publish or unpublish the editor keeps the old copies data of its own menu only; nothing reads it there (the edit token is used), and the drawer reads again on every open.
