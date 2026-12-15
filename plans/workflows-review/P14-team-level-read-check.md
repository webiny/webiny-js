# P14 — Team-level read check before per-user checks

Rules: `no-backwards-compat`, `one-class-per-file`, `no-free-standing-helpers`,
`reach-abstractions-through-the-namespace`.

Order: after P4 (landed: `CandidateReadAccess.filterReadable`, batches of 10). Touches the same files as P4 plus
api-core security. Owner idea (2026-12-15): permissions are additive, so a team that grants read on the target
grants it to every member.

## 1. Problem

`listMembers` (`RoutingEvaluatorService.ts:511-550`), rule targets (`:211-217`) and
`ReviewRecipientReadFilter.ts:69-73` check every user as that user. Each first check loads the user, roles, teams
and team roles (`GetPermissionsFromIdentity.ts:22,42,57,73`), plus the parent tenant for users without roles
(`RolesTeamsAuthorizer.ts:38-58`). A pool of 20 from one team that grants read costs about 80 reads to learn the same
answer 20 times.

## 2. Verdict (verified)

**Role permissions are additive; folder-level permissions are not.**

- Roles: a user's permissions are their own roles plus their teams' roles in one list
  (`GetPermissionsFromIdentity.ts:34-79`); transformers and the AACL filter work per permission
  (`transformPermissions.ts:29-33`, `filterOutCustomWbyAppsPermissions.ts:5-29`). CMS allows when any role entry
  allows (`AccessControl.ts:546-694`); WB passes when any matching permission allows
  (`createPermissions.ts:67-72,102-107`). Parent-tenant fallback only happens when roles and team roles resolve to
  nothing in the current tenant (`GetPermissionsFromIdentity.ts:83-87`).
- Own-scoped roles (`own: true`) compare `createdBy.id` with the identity id (`AccessControl.ts:589-591,668-672,413-414`),
  so a synthetic team identity never passes them: own-only team grants exclude themselves.
- FLP: `no-access` wins for that user (`DefaultPermissionsMerger.ts:52-65`, `CanAccessFolderContent.ts:23-26`). A team
  grant becomes an `admin:<u>` entry tagged `inheritedFrom: team:<slug>` (`GetDefaultPermissionsWithTeams.ts:18-31`);
  a user's own `no-access`, or a `no-access` on another of the user's teams, beats it. This is checked in memory on
  the folder record already loaded per call.

The team's "yes" stands for member `u` only when:

1. the teams flag (`advancedAccessControlLayer.teams`) is on (`GetPermissionsFromIdentity.ts:50`,
   `FolderLevelPermissions.ts:59-61`);
2. `u.teams` contains the team;
3. the team was checked as a synthetic identity of type `"admin"` (else FLP is skipped,
   `FolderLevelPermissions.ts:50-52`) with an id outside the user id space;
4. the folder record has no `no-access` for `admin:<u>` (direct or `parent:`) and none for `team:<slug>` of `u`'s
   other teams;
5. the call has no `limit` (routing's `limit: 1` pick already stops early);
6. no assume-role preview is active on the request (`AssumedPermissions.ts:46-57`);
7. no `ModelAccessGuard` handles the CMS model (tenant guard depends on the identity; precedent
   `ListUsersWhoCanReadEntriesUseCase.ts:111-119`).

## 3. Approach

Check each team shared by two or more unchecked users once, as a `TeamIdentity` (api-core, type `admin`,
id `team:<teamId>`, answered by `GetPermissionsFromIdentity` with the team's roles only). The same `check` closure
runs (`CmsEntryAccess.canRead`, `WbPageAccess.canRead`), so CMS, WB and FLP logic are not copied. A user is readable
without their own load when one of their teams passed and the folder rule finds no `no-access` for them or their other
teams. Everyone else goes through the P4 per-user batches.

Today a synthetic identity gets `[]` (`RolesTeamsAuthorizer` fails the user read, `AuthorizationContext.ts:86`). The
permission cache is a `WeakMap` keyed by the identity object (`AuthorizationContext.ts:21,34-56`), so a synthetic
identity cannot pollute user entries.

Main trade-off: an api-core security change (a team identity in `GetPermissionsFromIdentity`), and one extra load per
team that does not grant (then its members fall back).

## 4. Steps

1. api-core `features/security/IdentityContext/TeamIdentity.ts`: `class TeamIdentity extends AuthenticatedIdentity`
   with `teamId`; `id: "team:" + teamId`, `type: "admin"`, `context: { canAccessTenant: true }`. Export from the
   IdentityContext index.
2. `GetPermissionsFromIdentity.ts:21`: first, `if (identity instanceof TeamIdentity)`: teams flag off, team not found
   or no roles → `[]` (an array stops the parent-tenant fallback at `RolesTeamsAuthorizer.ts:30`); else
   `getPermissionsFromRoles(rolesRepository.list({ id_in: team.roles }))`. Transformers and AACL apply as for users.
3. `workflows/.../identity/FolderReadRule.ts`: add `deniesIndividually(user: { id; teams? }): Promise<boolean>` — true
   when the stored record has `admin:<id>` `no-access`, or `team:<slug>` `no-access` for any of the user's teams, or
   there is no FLP to read (cannot tell: fall back).
4. `CandidateFolderReadRules.ts`: implement step 3 in memory over the loaded record and team slugs (`:27-43`); at
   `:77` use `identity instanceof TeamIdentity ? [identity.teamId] : …`.
5. `CandidateReadAccess/abstractions.ts`: `CandidateUser.teams?: string[]`;
   `CandidateReadParams.teamCheck?: { deniesIndividually(user): Promise<boolean> } | false` (`undefined` = no folder
   rule, `false` = adapter opts out).
6. `CandidateReadAccess.ts` `filterReadable`: when `limit === undefined`, `teamCheck !== false`, teams flag on and no
   assumed permissions: count users per team; for teams with ≥ 2 users run `check` as a cached `TeamIdentity`
   (key `${tenant}:team:${teamId}`) in batches of `READ_CHECK_BATCH_SIZE`; mark users with a passing team and
   `!deniesIndividually(user)` readable; per-user batches for the rest; return ids in `users` order.
7. `CmsEntryReviewTargetReadAccess.ts` / `WbPageReviewTargetReadAccess.ts`: pass `teamCheck: folderRule ?? undefined`;
   CMS passes `false` when a `ModelAccessGuard` handles the model.

## 5. Tests

- api-core `GetPermissionsFromIdentity` with `TeamIdentity`: team roles only; `[]` for unknown team, no roles, teams
  off; no user read, no parent-tenant read.
- `packages/workflows/__tests__/api/identity/CandidateReadAccess.test.ts`: 20 users in one passing team → one team
  check, zero per-user checks; failing team → 1 + 20; a user with `deniesIndividually` → per user; `limit: 1` → no team
  check; user in two teams, one passing → readable; order kept.
- `CmsEntryCandidateTeamGrants.test.ts` / `WbPageCandidateTeamGrants.test.ts`: member with `admin:<id>` `no-access` →
  excluded; other team's `no-access` → excluded; own-only team role → team fails, members fall back; author member
  still readable per user. `TestAuthorizer` answers unknown identities with `[]` (`TestAuthorizer.ts:58-59`): grant
  the team via `permissionsByIdentity["team:<id>"]` there; role loading is covered by the api-core test.

## 6. Risks and out of scope

- A project `Authorizer` registered before `RolesTeamsAuthorizer` would see `TeamIdentity` (none in core;
  `SecurityFeature.ts:39`). Fails closed if it returns `[]`.
- Not verified: Authorizer resolve order; whether `RawAssumePermissions` can be injected in the workflows container;
  that no other identity-id cache is on the path.
- Stays per user: members of non-granting or single-user teams, FLP `no-access` cases, own-only access, `checkUser`,
  routing `limit: 1`, guarded CMS models, preview requests. Requester removal and exclusions are unchanged.
- Out of scope: `ListUsersWhoCanReadEntriesUseCase`.

## 7. Verification

Builds of api-core, workflows, workflows-cms, workflows-wb; the test files above by path on `ddb` and `sql`.

## Review corrections (apply these; they override the text above)

0. **Condition 8 (blocking).** The shortcut assumes members' permissions come from `RolesTeamsAuthorizer` →
   `GetPermissionsFromIdentity`, narrowed only by `AssumedPermissions`. A project `Authorizer` or `PermissionsProcessor`
   registered with `registerInstance` or in a parent container resolves first (`@webiny/di` order: parent, instances,
   registrations, factories, `node_modules/@webiny/di/dist/index.js:216-235`; `RolesTeamsAuthorizer` uses `register`,
   `GroupsTeamsAuthorizer/feature.ts:9`). State this assumption on the `Authorizer` and `PermissionsProcessor`
   abstractions, and give workflows a switch to turn the shortcut off (an abstraction with a default "on"
   implementation that a project can override). Core alone is safe: only `ApiKeyAuthorizer` (null for non-API-key
   identities) and `RolesTeamsAuthorizer` exist.
1. **Separate map.** Cache team identities in their own `teamIdentities` map, not in `identities` (a user id may be
   `team:<id>`; ids are any non-empty string).
2. **Unforgeable id.** `TeamIdentity.id` is `team:<teamId>:<randomUUID()>`, created once per `CandidateReadAccessImpl`.
   `CandidateFolderReadRules` uses `identity.teamId`, never the id. Tests grant teams through a new
   `TestPermissionsHolder.byTeam` map in `api-core-testing/src/mocks/TestAuthorizer.ts` (matched with
   `instanceof TeamIdentity`), not `byIdentity["team:<id>"]`.
3. **Preview check.** Inject `[RawAssumePermissions, { optional: true }]` (exported from
   `@webiny/api-core/features/requestContext/index.js`); missing means no preview.
4. **No FLP is not a denial.** `deniesIndividually` returns **false** when there is no `getFlp` or FLP is off (the
   access checks return before the folder rule then: `CmsEntryAccess.ts:46-48`, `WbPageAccess.ts:41-43,64-66`).
5. **Step 2 API.** Load the team with `teamsRepository.get({ id })` (as `AssumedPermissions.ts:70`), then
   `rolesRepository.list({ where: { id_in } })` (`GetPermissionsFromIdentity.ts:42-46`); unwrap both `Result`s; `[]` on
   failure or no roles. No nested call arguments.
6. **Condition 7 reason.** Tenant and language guards are additive/always-allow for reads; keep the opt-out because
   `ModelAccessGuard` is an open extension point. CMS adapter injects `[ModelAccessGuard, { multiple: true }]` and
   tests `canHandle(model)` in `readSubject` (`CmsEntryReviewTargetReadAccess.ts:102-129`).
7. **Types.** Add `deniesIndividually(user: CandidateFolderReadRules.User)` to `FolderReadRule`
   (`identity/FolderReadRule.ts:6-9`); `CandidateReadParams` gets `folderRule?: FolderReadRule` and `teamCheck: boolean`
   (no three-state union). `ReviewTargetReadUser` already has `teams?`.
8. **Teams are available without reads** (`RoutingEvaluatorService.ts:604-619`, `NotificationRecipientService.ts:88-93`);
   same stored `user.teams` as permissions. DDB lists via an eventually consistent GSI: a user removed from a team a
   moment ago may still pass, as FLP team grants already do (`CandidateFolderReadRules.ts:77`). Accepted.
9. **Disabled users:** no disabled flag exists; deleted users are not listed. No change.
10. **§6 "Not verified" is resolved** by 0 and by: no identity-id cache on the `CmsEntryAccess`/`WbPageAccess` path.
11. **Extra tests:** api-core — `TeamIdentity` under a preview; sub-tenant team without roles → `[]`, no parent read.
    workflows — preview active, teams flag off, guarded CMS model → no team check; no-op FLP → shortcut used; a user
    whose id equals a team key is still checked as a user.
12. **Reads are not batched:** each team check does two reads, in parallel batches of 10 (as P4). Say so.

Style: team counting is a private method of `CandidateReadAccessImpl`; keep the `instanceof` ternary on one line.
