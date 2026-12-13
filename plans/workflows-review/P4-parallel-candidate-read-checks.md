# P4 — Check candidates' read access in parallel batches

Rules: `no-backwards-compat`, `one-class-per-file`, `no-free-standing-helpers`,
`reach-abstractions-through-the-namespace`.

Order: after O1. O1 edits `CmsEntryReviewTargetReadAccess.ts` and `WbPageReviewTargetReadAccess.ts`
(it adds `canCurrentIdentityRead`, and by its review correction 1 not through `CandidateReadAccess`),
and this plan replaces the loop in the same two files. O4 (landed) has no effect here. O7 part F
replaces `forEachWithConcurrency`; this plan does not use it.

## 1. Problem

Verified, with one correction.

- Both adapters check users one at a time, awaiting each:
  - `api-headless-cms-workflows/src/features/target/CmsEntryReviewTargetReadAccess.ts:70-83`
  - `api-website-builder-workflows/src/features/target/WbPageReviewTargetReadAccess.ts:64-77`
- Each new user costs a permission load as that user. `RolesTeamsAuthorizer.ts:28` calls
  `GetPermissionsFromIdentity.getPermissions`, which reads:
  - the user: `:22`
  - their roles: `:42`
  - with teams on, the teams and the team roles: `:57`, `:73`
  - for a sub-tenant user without roles there, the same again in the parent tenant (`RolesTeamsAuthorizer.ts:43-53`)

  `RolesRepository.list` is not cached; the caching decorator caches only `get`
  (`RolesRepositoryCachingDecorator.ts`, `list` delegates).

- Pool paths check every member. `RoutingEvaluatorService.listMembers` (`:510-550`) has no limit, and
  the notification read filter checks every recipient (`ReviewRecipientReadFilter.ts:69`). A pool of
  20 means about 40–80 sequential reads in the request that reached the step.

**Correction:** the identity is not built fresh per call. `CandidateReadAccess` keeps one identity per
tenant and user for the request (`api-workflows/src/features/identity/CandidateReadAccess/CandidateReadAccess.ts:24,36-46`),
so the second pass, the notifier after `listPool`, hits api-core's permission cache. The cost is the
first pass.

**Parallel is safe.** `withIdentity` and `withAuthorization` use `AsyncLocalStorage`
(`api-core/src/features/security/IdentityContext/IdentityContext.ts:20,63-66`,
`authorization/AuthorizationContext/AuthorizationContext.ts:26,64-68`), so concurrent checks don't see
each other's identity. Tenant scopes are separate containers (`TenantScopes.ts:59-63`). A per-request
cache that wrongly ignored the identity would already be wrong with the current sequential calls,
so running in parallel adds no new case.

## 2. Approach

Move the loop into `CandidateReadAccess`, once for both apps, and run it in parallel batches of 10
(the size of the notification sends, `NOTIFICATION_SEND_CONCURRENCY`), keeping the user order. With
a `limit`, the batch size is `min(10, limit)`. Routing's first-readable pick (`limit: 1`,
`RoutingEvaluatorService.ts:457-462`) still checks one user at a time and stops at the first readable
one (R111).

Batching the user reads is likely free as well. `AdminUsersRepository.get` goes through a DataLoader
(`api-core/src/features/users/shared/AdminUsersRepository.ts:34-36`, `loaders.ts`), so the user reads
of one batch can merge into one `id_in` query. That is not verified, and nothing depends on it.

Main trade-off: up to 10 permission loads in flight at once per request, instead of one.

Alternative considered: batch-load permissions in api-core (users, roles and teams by `id_in`, then
identities with permissions preloaded). It needs fewer reads, but it touches AACL and tenant
inheritance in security code for one caller. Revisit if pools of hundreds appear.

## 3. Steps

1. `packages/api-workflows/src/features/identity/CandidateReadAccess/abstractions.ts`: replace
   `canUserRead` (`:17`) with
   ```ts
   export interface CandidateReadParams {
       /** Admin users of the current tenant, as the caller listed them (R68). */
       users: CandidateUser[];
       /** The read check; runs once per user, as that user, with authorization on. */
       check: () => Promise<boolean>;
       /** Stop once this many readable users are found, in `users` order. */
       limit?: number;
   }
   filterReadable(params: CandidateReadParams): Promise<string[]>;
   ```
   Add `export type ReadParams = CandidateReadParams;` to the namespace. Update the doc block
   (`:20-24`): "one boolean read check per candidate, in parallel batches".
2. `CandidateReadAccess.ts`:
   - Module constant `READ_CHECK_BATCH_SIZE = 10`.
   - `filterReadable`: `batchSize = Math.min(READ_CHECK_BATCH_SIZE, params.limit ?? READ_CHECK_BATCH_SIZE)`.
     For each slice of `users`, run
     `await Promise.all(slice.map(user => this.checkAs(user, params.check)))` with the comment
     `// oxlint-disable-next-line no-await-in-loop -- one parallel batch of read checks at a time; a limited call stops early.`
     Push the readable ids in slice order. After each batch, stop once `limit` is reached. Return
     `readable.slice(0, params.limit)` when a limit is set.
   - The current `canUserRead` body becomes `private async checkAs(user, check)`. It reads
     `this.identities`, so `no-stateless-private-methods` allows it.
3. `CmsEntryReviewTargetReadAccess.ts:70-83` and `WbPageReviewTargetReadAccess.ts:64-77`: replace the
   loop with
   ```ts
   return this.candidates.filterReadable({
     users: params.users,
     check: () => check(folderRule),
     limit: params.limit
   });
   ```
   Delete the "One user at a time" comments.
4. `grep -rn "canUserRead" packages/api-*/src | grep -v /dist/` prints nothing (the private method
   is `checkAs`).

## 4. Tests

- `packages/api-workflows/__tests__/identity/CandidateReadAccess.test.ts`: change the seven cases
  (`:48-120`) from `canUserRead(user, check)` to `filterReadable({ users: [user], check })`, asserting
  `[user.id]` or `[]`. The behaviour is the same. Add two cases to the same `describe`:
  - 25 users, readable when the index is even, with a check that counts calls in flight: the result
    keeps the input order, and at most 10 are in flight, with more than 1 at some point.
  - `limit: 1`, with the first user readable: exactly one check runs.
- The adapter suites pass unchanged: `api-headless-cms-workflows/__tests__/target/*` and
  `api-website-builder-workflows/__tests__/target/WbPageAccess.test.ts`.
- No new files.

## 5. Risks and out of scope

- **Load per request.** A pool of 200 now makes 20 rounds of up to 10 parallel permission loads.
  That is bounded and fewer round trips, but each round is a burst against the users, roles and
  teams tables.
- **Out of scope:**
  - api-core permission batching (above).
  - The notification fan-out itself (P5).
  - `ListUsersWhoCanReadEntriesUseCase` in api-headless-cms (`:142`), which has its own loop and is not
    a workflows path.

## 6. Verification

```bash
yarn build -p @webiny/api-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-website-builder-workflows --safe-replace 2>&1 | tail -30

WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/identity/CandidateReadAccess.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/routing/RoutingEvaluatorService.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/notifications/NotificationRecipientService.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows/__tests__/target/CmsEntryAdapter.tenants.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-headless-cms-workflows/__tests__/target/CmsEntryFolderPort.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/api-website-builder-workflows/__tests__/target/WbPageAccess.test.ts 2>&1 | tail -50

# The sequential loops are gone (expect no output).
grep -rn "one user at a time" packages/api-headless-cms-workflows/src packages/api-website-builder-workflows/src
```

## Review corrections (apply these; they override the text above)

1. Concurrency is verified safe; replace "That is not verified" with: identity/authorization overrides use AsyncLocalStorage (`IdentityContext.ts:20,63-66`, `AuthorizationContext.ts:26,63-68`); the permission cache is a `WeakMap` per identity (`AuthorizationContext.ts:21`); `CandidateFolderReadRules` memoizes loads as promises set before any await; `GetPermissionsFromIdentity` loads are plain repository reads. Results and order match the sequential version (slice order, then `slice(0, limit)`).
2. Step 1 `check` doc: "May run concurrently with other users' checks; it must not keep per-call mutable state."
3. Verification: add `api-headless-cms-workflows/__tests__/target/CmsEntryCandidateReads.test.ts`, `CmsEntryCandidateTeamGrants.test.ts`, `api-website-builder-workflows/__tests__/target/WbPageCandidateTeamGrants.test.ts`, `WbPageAdapter.test.ts`. Final grep `grep -rni` (the comment at `CmsEntryReviewTargetReadAccess.ts:71` is capitalised).
4. api-workflows CI runs `ddb` and `ddb-os,ddb`, not `sql`; run storage-backed tests accordingly.
