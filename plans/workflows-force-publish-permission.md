# Workflows: force publish as a permission

> Replaces the tenant "Force publish" settings list (`publishingOverrides`) with a scoped flag on the
> `workflows` security permission. Decided with Bruno on 2026-12-10.

## Why

Today a tenant setting lists who may publish without an approved review: one row per user, each
naming an app and its targets (`{ userId, app, targets }`). The publish rule consults it only for
admin users, so:

- **API keys cannot publish past a workflow.** An import or sync key can create content as
  published (that path is deliberately unguarded, `RequireApprovedReviewOnPublish.ts:11-12`), but it
  cannot publish an existing revision that a workflow is gating.
- **It does not follow roles.** Every person is listed by hand, outside the role and team model that
  grants every other right in Webiny.
- **It is a second place to look.** Who may bypass review lives in Workflows settings, not where
  permissions are managed.

Nobody uses the list in production, so it can go without a migration.

## Decisions

| #   | Question          | Decision                                                                                                                                              |
| --- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Who qualifies     | System full access (`*`) and Workflows full access (`workflows.*`) imply it. Anyone else needs it ticked on a custom `workflows` permission           |
| 2   | Scope             | Per target (`cms.<modelId>`, `wb.page`), with "all targets" as the default                                                                            |
| 3   | Behaviour         | Admin users keep today's force publish through the Publish confirmation dialog. API keys publish directly, with no extra step                         |
| 4   | The settings list | Deleted: settings model field, validator, GraphQL, `listMyPublishingOverrides`, the settings page and dialogs. No migration                           |
| 5   | Audit             | Same as now: every bypass is marked with the existing force-publish marker, and an active review is overridden by the existing after-publish handlers |

## The permission

The flag lives on the custom `workflows` permission, next to `editor` and `reassign`:

```ts
interface IWorkflowsSecurityPermission {
  editor?: boolean;
  reassign?: boolean;
  // Present when "Force publish" is ticked: the apps and targets it covers.
  forcePublish?: WorkflowsForcePublishScope[];
}

interface WorkflowsForcePublishScope {
  app: string; // "cms", "wb"
  targets: string[]; // model ids, "page", or ["*"] for every target of the app
}
```

- It keeps today's `{ app, targets }` shape without `userId`, so `matchesPublishingOverride` and the
  apps' targets pickers carry over unchanged (renamed to fit the permission).
- Ticking the box writes one scope per registered app with `targets: ["*"]`. The admin can then
  narrow each app to chosen targets with the same picker the settings page uses today.
- Several roles add up: an identity may force publish a namespace when any of its `workflows`
  permissions has a scope that matches it.
- `isFullAccess()` already matches `workflows.*` and `*`, so full access needs no stored scopes.

The API gains `WorkflowsPermissions.canForcePublish(namespace)`, and the app gains the same check in
`getWorkflowsPermissionSet`. Both follow the `editor` / `reassign` pattern: full access first, then
the flag on any `workflows` entry.

## Who may force publish, and when

There is one publish rule, `ApprovedReviewPublishRule`, used by both CMS entries and Website Builder
pages. It keeps every existing guard and only changes who qualifies:

- **Immediate publish only:** `allowForcePublish` from the before-publish hooks, inside an open
  force-publish scope. Never a scheduled publish, a scheduled run or a workflow step runner.
- **Authorization enabled (new guard):** `identityContext.isAuthorizationEnabled()` must be true.
  Background tasks run `withoutAuthorization` (`TaskManager.ts:120`) with the creator's identity
  restored, and with authorization off `getPermission` returns `*` (`IdentityContext.ts:93-95`), so
  every identity would look like full access. Without this guard every bulk publish task
  (`PublishEntriesBulkAction`) would force publish. Today the per-user list hides this, because it
  matches stored user ids rather than permissions.
- **Identity:** an admin user (`identity.isAdmin()`) or an API key (`identity.type === "api-key"`;
  `Identity` has no `isApiKey()`). Anonymous and other identity types never qualify.
- **Permission:** `WorkflowsPermissions.canForcePublish(namespace)` instead of
  `PublishingOverridePolicy.canForcePublish({ namespace, userId })`.

When it passes, the rule marks the publish exactly as today, and the existing
`OverrideReviewOnForced*` handlers override any active review.

For an API key this means: the publish mutation goes through with no review, because the
before-publish hooks already pass `allowForcePublish` for every immediate publish. The key needs no
force flag of its own. Verified: CMS `publish<Model>` / `republish<Model>` resolve the decorated
`PublishEntryUseCase` / `RepublishEntryUseCase`, and Website Builder `publishPage` resolves
`PublishPageUseCase`, so all open the force-publish scope. Nothing downstream needs an admin: the
`OverrideReviewOnForced*` handlers take the actor from `CurrentReviewViewer`, which accepts any
non-anonymous identity, and `ReviewTargetUpdateGuard` guards updates, not publishing.

**The confirmation dialog is a UI step only.** The server lets a qualifying identity force publish on
every immediate publish path: `publish<Model>`, the generic `publishEntryRevision`, singleton
publish and the AI publish tools. That is the case today for listed admins; after the change it
covers every full-access admin. "List rows never force publish" is likewise a UI rule
(`BulkPublishGate.tsx`); bulk publish tasks are blocked on the server by the authorization guard.

## Admin app

- **Review bar and Publish:** `TargetReviewPresenter` takes `canForcePublish` from a new pure
  `canForcePublish(identity, namespace)` helper instead of the `listMyPublishingOverrides` query.
  `getWorkflowsPermissionSet` stays a flat set; the force publish check needs the namespace. Everything downstream
  (`isForcePublish`, the Publish confirmation notice, the Website Builder force publish button) stays
  as it is.
- **Role and API key editor:** `WorkflowsRolePermissions` adds a "Force publish" checkbox under
  Custom access. Ticked, it shows one targets picker per registered app, reusing each app's
  `TargetsRenderer` (CMS: all models or chosen models; Website Builder: pages). Roles and API keys
  share the same permissions renderer, and the CMS picker's services are registered in the same
  root. The permission domain helpers change with it: `WorkflowsAccess` (new scopes slot),
  `readWorkflowsAccess`, `changeWorkflowsAccessLevel` and `writeWorkflowsAccess`, whose `OWNED_KEYS`
  must include `forcePublish` so an unticked box removes the stored scopes instead of copying them
  over. The `ForcePublishApp` abstraction (`settings/apps/abstractions.ts`) stays, since the pickers
  are still registered through it.
- **Removed:**
  - The Workflows "Force publish" settings page and its mounting (`ForcePublishSettings.tsx`,
    `ForcePublishRoute`), `forcePublishPage/`, `forcePublishDialog/`, `removeForcePublishDialog/`.
  - From `review/publishingOverrides/`: only the repository, gateway, DTO, the local
    `matchesPublishingOverride` and the reset-on-settings-save decorator. The confirmation pieces
    there (`ForcePublishNotice`, `ForcePublishConfirmConfig`, `ForcePublishConfirmParams`,
    `constants`, `forcePublishCopy`) are used by the CMS and Website Builder apps and stay.
  - `publishingOverrides` from the settings client: `settingsFields.ts` (otherwise the settings query
    fails validation and the Exclusions page breaks), `dto.ts`, `mapWorkflowSettings.ts`,
    `toWorkflowSettingsDto.ts`, `settings/domain/types.ts`.
  - Test fakes and fixtures: `FakePublishingOverridesRepository`, `forcePublishFixtures`, the
    overrides parts of `fakeUpdateWorkflowSettingsUseCase`.

## Removed from the API

- `publishingOverrides` on the settings model, entry mapper, repository, validator and save use case.
- `PublishingOverridePolicy` (`features/settings/`) and `GetMyPublishingOverridesUseCase`
  (`features/config/`), and their registration in `WorkflowsFeature.ts`.
- GraphQL: `WorkflowsPublishingOverride`, its input, the settings field and input field, and the
  `listMyPublishingOverrides` query.
- The rule's `settingsPersistence` error, which only existed for the settings read, including the
  `IScheduleActionErrors.settingsPersistence` augmentation in the rule's `abstractions.ts` and the
  rule's DI dependency on the policy. Doc comments that say "on the force publish list" are updated.
- e2e: `e2e/tests/workflows/forcePublish.e2e.ts` and `savePublishingOverrides` in
  `e2e/tests/workflows/support/workflow.ts` move to granting the permission on a role.

Stored settings entries that still carry the old field are ignored once the model field is gone.

## Not changing

- Scheduling still requires an approved review, for everyone.
- Exclusions (the other settings list) stay as they are; the publish rule never reads them.
- Review states, the overridden state and the after-publish handlers.
- List rows still never force publish.
