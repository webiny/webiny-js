# O4 — Target adapter selection: scope down to `findLast`

Rules: `no-free-standing-helpers` (same short code in several classes is fine), `one-class-per-file`,
`no-backwards-compat`.

Verdict: **scope down.** The adapters stay as they are. The eight hand-written selectors become
`Array.prototype.findLast`.

Order: independent; land it before O1. O1's new `ReviewActionGuard` picks a
`ReviewTargetReadAccess` adapter with the same `findLast` call, so landing O4 first gives O1 one
convention to copy. O4 does not depend on O5.

## 1. Problem

The engine reaches six per-namespace ports, registered `multiple` by each app:

- `review/ReviewTargetLoader`
- `review/ReviewTargetSync`
- `review/ReviewTargetEditor`
- `notifications/ReviewTargetLink`
- `review/ReviewTargetReadAccess`
- `review/ReviewTargetFolderChain`

All six are in `packages/api-workflows/src/features/`. Two pickers sit in front of two of them:
`ReviewTargetEditorService` and `ReviewTargetLinkService`. Every caller writes its own "last
registered match wins" selection:

| Site (api-workflows/src/features/)                                           | Code                                                          |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `review/RequestReview/RequestReviewUseCase.ts:57`                            | `[...this.targetLoaders].reverse().find(i => i.canLoad(…))`   |
| `review/ReviewSaver/ReviewSaver.ts:113`                                      | `[...this.targetSyncs].reverse().find(i => i.canSync(…))`     |
| `review/ReviewTargetEditorService/ReviewTargetEditorService.ts:12` and `:20` | `[...this.editors].reverse().find(i => i.canEdit(…))` (twice) |
| `notifications/ReviewTargetLinkService/ReviewTargetLinkService.ts:19`        | `[...this.links].reverse().find(i => i.canLink(…))`           |
| `routing/RoutingEvaluatorService/RoutingEvaluatorService.ts:248-250`         | `[...this.folderChains].reverse().find(i => i.canHandle(…))`  |
| `routing/RoutingEvaluatorService/RoutingEvaluatorService.ts:622`             | `[...this.readAccesses].reverse().find(i => i.canHandle(…))`  |
| `notifications/ReviewRecipientReadFilter/ReviewRecipientReadFilter.ts:30-32` | `[...this.readAccesses].reverse().find(i => i.canHandle(…))`  |

The duplication is real, but it is one expression, eight times.

**Merging the ports into one `ReviewTarget` adapter per app would make things worse.** Each CMS
adapter has its own dependencies (read from each `createImplementation`):

| Adapter                           | Dependencies                                                                                                                           |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `CmsEntryReviewTargetLoader`      | `CmsEntryTargetReader`                                                                                                                 |
| `CmsEntryReviewTargetSync`        | `IdentityContext`, `GetModelUseCase`, `UpdateEntrySystemUseCase`                                                                       |
| `CmsEntryReviewTargetEditor`      | `CmsEntryTargetReader`, `UpdateEntryUseCase`, `Logger`                                                                                 |
| `CmsEntryReviewTargetFolderChain` | `GetFolderRepository`, `GetAncestorsUseCase`                                                                                           |
| `CmsEntryReviewTargetLink`        | none                                                                                                                                   |
| `CmsEntryReviewTargetReadAccess`  | `CmsEntryTargetReader`, `CmsEntryAccess`, `CandidateReadAccess`, `GetModelUseCase`, `CmsModelGroupService`, `CandidateFolderReadRules` |

A merged class would have 12 dependencies and about 500 lines. The CMS files total 504 lines; the
WB ones total 419 (`wc -l .../target/*ReviewTarget*.ts`). Every consumer that needs one capability
would build all 12: `ReviewSaver` needs only sync, the notifier needs only link and read access.
The editor's `UpdateEntryUseCase` fires the CMS hooks that reach `ReviewSaver`. Putting it in the
same class as sync risks a DI cycle. That last point is an assumption: I did not build it to check.

Renaming the four `canLoad`/`canSync`/`canEdit`/`canLink` methods to one `canHandle` touches 41
files, most of them tests (`grep -rl` over the three API packages and ai-powerups), and only
changes names.

## 2. Approach

Replace each `[...x].reverse().find(predicate)` with `x.findLast(predicate)`. `findLast` is the
standard "last match" (ES2023). The build targets `esnext` with `lib: ["esnext", …]`
(`tsconfig.build.json:4,11`), and Node is `>=24` (`package.json:190`).

No new class, no new file, and no method renames. The two pickers stay: `ReviewTargetEditorService`
turns "no editor" into a `ReviewTargetEditorError` for the AI tools and ai-powerups.
`ReviewTargetLinkService` builds the URL.

Alternatives considered:

- One `ReviewTarget` adapter per app: rejected, see section 1.
- A `ReviewTargetAdapters.pick(adapters, model)` selector class: one more file, wrapping a one-line
  standard call.
- Unify the method names to `canHandle`: 41 files for naming only. It can be done later on its own
  if wanted.

## 3. Steps

All in `packages/api-workflows/src/features/`. One commit; the build stays green.

1. `review/RequestReview/RequestReviewUseCase.ts:57`:
   `const loader = this.targetLoaders.findLast(item => item.canLoad(input.model));`
2. `review/ReviewSaver/ReviewSaver.ts:113`:
   `const targetSync = this.targetSyncs.findLast(item => item.canSync(saved.model));`
3. `review/ReviewTargetEditorService/ReviewTargetEditorService.ts:12,20`: the same change, with
   `this.editors.findLast(...)`. Shorten the comment at lines 10-11 to "Several editors may match;
   the last registered wins."
4. `notifications/ReviewTargetLinkService/ReviewTargetLinkService.ts:19`: `this.links.findLast(...)`.
5. `routing/RoutingEvaluatorService/RoutingEvaluatorService.ts:248-250`:
   `const folderChain = this.folderChains.findLast(item => item.canHandle(params.model));`
6. `routing/RoutingEvaluatorService/RoutingEvaluatorService.ts:621-622`:
   `const readAccess = this.readAccesses.findLast(item => item.canHandle(params.model)) ?? null;`
7. `notifications/ReviewRecipientReadFilter/ReviewRecipientReadFilter.ts:30-32`:
   `const readAccess = this.readAccesses.findLast(item => item.canHandle(review.model));`

`findLast` returns `undefined` when nothing matches, as `find` did. The `!x` checks and `?? null`
stay as they are.

## 4. Tests

No test changes. The existing suites already prove that the last registered adapter wins and that
no match is handled:

- `api-workflows/__tests__/review/ReviewTargetEditorService.test.ts` registers two editors (lines 27
  and 49).
- `__tests__/notifications/ReviewTargetLinkService.test.ts`
- `__tests__/routing/RoutingEvaluatorService.test.ts`
- `__tests__/review/RequestReview.test.ts`
- `__tests__/review/ReviewSaver.test.ts`
- `__tests__/notifications/NotificationRecipientService.test.ts`

## 5. Risks and out of scope

- **Risk:** none in behaviour. `findLast` also doesn't copy the array.
- **Out of scope:**
  - The CMS namespace loops in `api-headless-cms-workflows/src/features/hooks/BlockUpdateWhileInReview.ts:27`
    and `BlockFolderChangeWhileInReview.ts:26`. They pick the last non-null `resolve()` value, not
    an adapter, so `findLast` doesn't apply directly. O6 owns those hooks.
  - Merging or renaming the ports (rejected above).

## 6. Verification

```bash
yarn build -p @webiny/api-workflows --safe-replace 2>&1 | tail -30

WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/review/ReviewTargetEditorService.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/notifications/ReviewTargetLinkService.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/routing/RoutingEvaluatorService.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/review/RequestReview.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/review/ReviewSaver.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/notifications/NotificationRecipientService.test.ts 2>&1 | tail -50

# No hand-written reverse-find is left (expect no output).
grep -rnE "\]\s*\.reverse\(\)" packages/api-workflows/src | grep -v /dist/
grep -rn -A1 "\.reverse()$" packages/api-workflows/src | grep "\.find("
```
