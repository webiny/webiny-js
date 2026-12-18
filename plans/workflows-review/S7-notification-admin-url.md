# S7: Notification links read the admin CloudFront domain instead of `PublicUrls`

**Verdict: fix (confirmed, and worse than reported).** `PublicUrls.getAdminUrl()` is the right
source. On AWS the current service builds a broken URL even without a custom domain.

## 1. Problem

`WorkflowsAdminUrlService` reads `manifest.admin.cloudfront.domain` and prepends `https://`:
`packages/api-workflows/src/features/notifications/WorkflowsAdminUrlService/WorkflowsAdminUrlService.ts:8-14`.
Its comment says the value is "a bare host". The deployment says otherwise:

- The admin Pulumi app writes `cloudfront.domain` **with** the scheme already on it:
  `domainName.apply(v => \`https://${v}\`)`, at
  `packages/project-aws/src/pulumi/apps/admin/createAdminPulumiApp.ts:72-74`. The service
  therefore returns `https://https://dXXXX.cloudfront.net`, and every e-mail link is broken. Its
  test only passes because it seeds a bare host
  (`packages/api-workflows/__tests__/notifications/WorkflowsAdminUrlService.test.ts:43`), a shape
  the deployment never writes.
- The same manifest entry has `url`, written for exactly this purpose: "Read by the API through
  `PublicUrls.getAdminUrl()`". That value is `https://<first alias or CloudFront domain>`
  (`createAdminPulumiApp.ts:68-69`, `packages/project-aws/src/pulumi/utils/getDistributionUrl.ts:10-16`).
  It honours custom domains. `cloudfront.domain` never does.
- Standalone hosting has no `admin.cloudfront` entry, so the service returns `null` and e-mails go
  out without links. `PublicUrls` there reads `WEBINY_ADMIN_URL`:
  `packages/api-composition-standalone/src/publicUrls/ConfigPublicUrls.ts:5-14`.
- `PublicUrls` is registered for every AWS handler (`registerWebinyApiChild.ts:26-28`) and for
  standalone (`createWebinyApiHandler.ts:129`). `ApiCoreFeature.ts:74` registers `NullPublicUrls`
  as the default. The AWS implementation also re-reads the manifest when the admin URL is still
  unknown (`ManifestPublicUrls.ts:9-40`). The workflows service has no such re-read.
- Other features already build admin links this way: `oauth` `StartAuthorizationUseCase.ts:110`,
  `mcp-server` `RequestFileUploadUseCase.ts:31`, `NextjsConfig.ts:19`.

The reviewer who said "the URL from the manifest is fine" was looking at the wrong key: `url`
is fine, `cloudfront.domain` is not.

## 2. Approach

Delete `WorkflowsAdminUrlService` (abstraction, implementation, feature, index and test), and
inject `PublicUrls` into `ReviewTargetLinkService`. `PublicUrl` never has a trailing slash
(`packages/api-core/src/features/publicUrls/PublicUrl.ts:1-8`), so the concatenation stays the
same.

Alternative considered: fix the service to read `admin.url`. Rejected, because it duplicates
`ManifestPublicUrls` and still fails on standalone hosting.

## 3. Steps

1. `packages/api-workflows/src/features/notifications/ReviewTargetLinkService/ReviewTargetLinkService.ts`:
   - Replace the import at line 4 with `import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";`.
   - Change the constructor parameter at line 10 to `private publicUrls: PublicUrls.Interface`.
   - Replace lines 23-26 with:
     ```ts
     const adminUrl = await this.publicUrls.getAdminUrl();
     if (!adminUrl.isKnown()) {
       return null;
     }
     ```
   - At line 41, build the URL as `const base = adminUrl.toString();` and then
     `const url = \`${base}${path}${separator}tenantId=...\``. This keeps the concatenation and
     never re-serialises the encoded path.
   - Change the dependency at line 68 from `WorkflowsAdminUrlService` to `PublicUrls`.
2. Delete `packages/api-workflows/src/features/notifications/WorkflowsAdminUrlService/` (all four
   files: `abstractions.ts`, `WorkflowsAdminUrlService.ts`, `feature.ts`, `index.ts`).
3. `packages/api-workflows/src/features/notifications/feature.ts`: remove the import (line 3) and
   the register call (line 34).
4. `ReviewTargetLinkService/abstractions.ts:14-15` says "no admin host" in general terms. It stays
   correct, so no change is needed.

## 4. Tests

- Delete `packages/api-workflows/__tests__/notifications/WorkflowsAdminUrlService.test.ts`.
- Replace `packages/api-workflows/__tests__/__helpers/FakeWorkflowsAdminUrl.ts` with
  `__helpers/FakePublicUrls.ts`. Keep the same public fields (`url`, `mode`, `calls`) so the test
  bodies don't change:
  ```ts
  export class FakePublicUrls implements PublicUrls.Interface {
    public url: string | null = "https://admin.example.com";
    public mode: "ok" | "throw" = "ok";
    public calls = 0;
    public async getApiUrl(): Promise<PublicUrl> {
      return PublicUrl.unknown();
    }
    public async getAdminUrl(): Promise<PublicUrl> {
      /* count, throw in "throw" mode, else PublicUrl.from(this.url) */
    }
  }
  ```
  Then change only the import and the registration
  (`container.registerInstance(PublicUrls, fake)`) in:
  `ReviewNotificationsBackgroundTask.test.ts:33,67,156`, `ReviewNotifierService.test.ts:21,42,183,195`
  and `ReviewNotifications.test.ts:28,70,147`.
- `ReviewTargetLinkService.test.ts`: the local `FakeAdminUrl` (lines 27-37) implements
  `PublicUrls.Interface` and returns `PublicUrl.from(admin.url)`. Register it at line 104 against
  `PublicUrls`. The existing "is null, without a log, when there is no admin host" case (line 237)
  now covers the unknown URL.
- `ReviewNotificationsFeature.test.ts:93`: delete the `WorkflowsAdminUrlService` assertion, and
  drop "admin URL" from the test name at line 85.

No new test cases are needed. The link-building cases already cover the new source.

## 5. Risks and out of scope

- Risk: a deployment that has not redeployed the admin app since `url` was added to the manifest
  (commit `efff7f3e29`) gets `PublicUrl.unknown()`, and so e-mails without links until it
  redeploys. That is the same behaviour as every other `PublicUrls` consumer.
- Assumption (not verified): the background-task handler that sends notification e-mails is
  composed through `registerWebinyApiChild` like the other AWS handlers, so it gets
  `ManifestPublicUrls`.
- Out of scope: the planning docs under `docs/.bruno/plans/2026-10-15-workflows-phase-7/` that
  describe the old service. They are history; leave them. Also out of scope: public docs in
  docs.webiny.com, if they describe R195's CloudFront rule.

## 6. Verification

```bash
yarn build -p @webiny/api-workflows --safe-replace 2>&1 | tail -30
yarn test packages/api-workflows/__tests__/notifications/ReviewTargetLinkService.test.ts 2>&1 | tail -30
WEBINY_STORAGE=sql yarn test packages/api-workflows/__tests__/notifications 2>&1 | tail -50
grep -rn "WorkflowsAdminUrl" packages/ --include=*.ts | grep -v "/dist/\|node_modules"
# Expect no output.
```

Run them one at a time.

## Review corrections (apply these; they override the text above)

1. `ReviewNotificationsFeature.test.ts:25` imports `WorkflowsAdminUrlService`: delete that import too (besides `:85` and `:93`).
2. `ReviewTargetLinkService.test.ts`: replace the import at `:8` with two lines, `import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";` and `import { PublicUrl } from "@webiny/api-core/features/publicUrls/index.js";`; reword the doc comment at `:27` to "The admin URL the fake `PublicUrls` answers; `null` for no URL."; the fake also needs `getApiUrl(): Promise<PublicUrl> { return PublicUrl.unknown(); }`.
3. `FakePublicUrls.ts`: the same two import lines; rewrite the doc comment from `FakeWorkflowsAdminUrl.ts:3-7` ending with "Register with `container.registerInstance(PublicUrls, fake)`."; `new FakeWorkflowsAdminUrl()` becomes `new FakePublicUrls()` at `ReviewNotificationsBackgroundTask.test.ts:156`, `ReviewNotifications.test.ts:147`, `ReviewNotifierService.test.ts:183`.
4. Ordering: O4 also edits `ReviewTargetLinkService.ts` (`findLast`); either order works, match on text, not line numbers.
5. §5 assumption is verified: background tasks run in the same Lambda (`createWebinyApiHandler.ts:37-46`), whose child runs `registerWebinyApiChild`, which registers `ManifestPublicUrlsFeature` (`registerWebinyApiChild.ts:26-28`).
