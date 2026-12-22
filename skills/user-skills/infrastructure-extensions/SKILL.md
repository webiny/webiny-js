---
name: webiny-infrastructure-extensions
description: >
  Modifying AWS infrastructure using Pulumi handlers and declarative Infra components.
  Use this skill when the developer wants to customize AWS infrastructure, add Pulumi handlers,
  configure OpenSearch, VPC, resource tags, regions, custom domains, blue-green deployments,
  the default storage and extra tenant storages (Infra.TenantStorage), environment-conditional
  config, or manage production vs development infrastructure modes.
  Covers CorePulumi.Interface, all <Infra.*> declarative components, and <Infra.Env.Is>.
---

# Infrastructure Extensions

## TL;DR

Infrastructure extensions modify your AWS infrastructure using Pulumi handlers and declarative `<Infra.*>` components in `webiny.config.tsx`. Pulumi handlers implement `CorePulumi.Interface` and are registered via `<Infra.Core.Pulumi>`. Declarative components configure OpenSearch, VPC, tags, regions, custom domains, blue-green deployments, and environment-specific settings.

## Pulumi Handler Pattern

Write custom Pulumi code that runs during infrastructure deployment:

```typescript
// extensions/MyCorePulumiHandler.ts
import { Ui } from "webiny/infra";
import { CorePulumi } from "webiny/infra/core";

class MyCorePulumiHandlerImpl implements CorePulumi.Interface {
  constructor(private ui: Ui.Interface) {}

  execute(app: any) {
    this.ui.info("Executing MyCorePulumiHandler with environment:", app.env);

    // Access and modify Pulumi resources here
    // app.resources gives you access to all provisioned resources
  }
}

export default CorePulumi.createImplementation({
  implementation: MyCorePulumiHandlerImpl,
  dependencies: [Ui]
});
```

Register (**YOU MUST include the `.ts` file extension in the `src` prop** — omitting it will cause a build failure):

```tsx
<Infra.Core.Pulumi src={"/extensions/MyCorePulumiHandler.ts"} />
```

### Use Cases for Pulumi Handlers

- Add custom AWS resources (CloudWatch alarms, extra S3 buckets, Lambda functions)
- Modify existing resource properties (Lambda memory, timeouts, environment variables)
- Add conditional infrastructure based on environment
- Integrate with third-party infrastructure providers

## Declarative Infrastructure Components

These components go directly in `webiny.config.tsx` -- no separate extension file needed:

### AWS Configuration

```tsx
{/* Set the AWS region */}
<Infra.Aws.DefaultRegion name={"us-east-1"} />

{/* Apply tags to all AWS resources -- multiple calls are merged */}
<Infra.Aws.Tags tags={{ OWNER: "me", PROJECT: "my-project" }} />
<Infra.Aws.Tags tags={{ COST_CENTER: "engineering" }} />
```

### Search & Networking

OpenSearch, DynamoDB and the S3 bucket belong to the Core app, so they live under `Infra.Core`. The older top-level names (`Infra.OpenSearch`, `Infra.DynamoDb`, `Infra.S3Bucket`) still work and point at the same components.

```tsx
{
  /* Enable/disable OpenSearch */
}
<Infra.Core.OpenSearch enabled={true} />;

{
  /* Enable/disable VPC deployment */
}
<Infra.Vpc enabled={false} />;
```

### Backups

Both are on by default for production environments and off for all others. Set `enabled` to override that in either direction.

```tsx
{
  /* DynamoDB point-in-time recovery (primary, audit logs and, with OpenSearch, the ddb-os table) */
}
<Infra.Core.DynamoDb.Pitr enabled={false} />;

{
  /* S3 versioning on the File Manager bucket */
}
<Infra.Core.S3Bucket.Versioning enabled={false} />;
```

### Resource Naming

```tsx
{
  /* Prefix all Pulumi resource names */
}
<Infra.PulumiResourceNamePrefix prefix={"myproj-"} />;

{
  /* Define which environments use production-grade infrastructure */
}
<Infra.ProductionEnvironments environments={["prod", "staging"]} />;
```

### Custom Domains

```tsx
<Infra.Admin.CustomDomains
  domains={["admin.example.com"]}
  sslMethod="sni-only"
  certificateArn="arn:aws:acm:us-east-1:123456789:certificate/abc-123"
/>
```

### Blue-Green Deployments

```tsx
<Infra.BlueGreenDeployments
  enabled={true}
  domains={{
    acmCertificateArn: "arn:aws:acm:us-east-1:123456789:certificate/abc-123",
    sslSupportMethod: "sni-only",
    domains: {
      api: ["api.example.com"],
      admin: ["admin.example.com"],
      website: ["website.example.com"],
      preview: ["preview.example.com"]
    }
  }}
  deployments={[
    { name: "green", env: "dev", variant: "green" },
    { name: "blue", env: "dev", variant: "blue" }
  ]}
/>
```

## Storage: the default storage and extra tenant storages

A project has exactly one **default storage**: the deploy's own database, picked the way it always was. Root runs on it, and so does every tenant whose core record names no storage. It has no `id` or `label` prop; inside the API its id is `default`, and its label comes from its family ("Default (DynamoDB + OpenSearch)").

| Hosting    | Config                                                                | Default storage       |
| ---------- | --------------------------------------------------------------------- | --------------------- |
| AWS        | no database component                                                 | DynamoDB              |
| AWS        | `<Infra.Core.OpenSearch enabled />`                                   | DynamoDB + OpenSearch |
| AWS        | `<Infra.AuroraPostgres />`                                            | Aurora Postgres       |
| Standalone | exactly one of `<Infra.Sqlite>`, `<Infra.Postgres>`, `<Infra.Pglite>` | that database         |

**Extra storages** sit under one namespace, `Infra.TenantStorage`. The rule: anything under `Infra.TenantStorage` is an extra storage tenants can be placed on; any other database component is the default. Only a tenant whose core `settings.storage` names an extra storage's `id` runs on it. Root always stays on the default storage.

Every `Infra.TenantStorage.*` component takes:

- `id`: a lowercase slug (`pg-eu`), stored in each tenant placed on it, so it can't change once tenants run there. Never `default`, and unique across all `Infra.TenantStorage.*` components (a Postgres and a PGlite storage can't share one).
- `label`: the name the Tenant Manager shows.
- `retired` (optional): no longer offered for new tenants; tenants already on it keep running.

All are `multiple`: declare as many as you need.

```tsx
// AWS: root on DynamoDB + OpenSearch, sub-tenants on their own Aurora cluster
<Infra.Core.OpenSearch enabled />
<Infra.Vpc enabled />
<Infra.TenantStorage.AuroraPostgres id="pg-eu" label="Postgres EU" />

// Standalone: an extra Postgres server, by its connection details (nothing is provisioned)
<Infra.Postgres host="db-main" port={5432} user="webiny" password={pw} database="webiny" />
<Infra.TenantStorage.Postgres id="pg-b" label="Postgres B" host="db-b" port={5432} user="webiny" password={pw} database="webiny" />
<HeadlessCmsPg />
<AcoPg />

// Local work: root on SQLite, tenants on a PGlite that `webiny watch` starts
<Infra.Sqlite filename="./.webiny/server.sqlite" />
<Infra.TenantStorage.Pglite id="local-pg" label="Local Postgres" dataDir="./.webiny/pglite-tenants" />
<HeadlessCmsPg />
<AcoPg />
```

| Component                              | Hosting    | Props besides `id`, `label`, `retired`                                                                                            |
| -------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `<Infra.TenantStorage.AuroraPostgres>` | AWS        | `minCapacity`, `maxCapacity`, `readers`, `rdsProxy` (as `<Infra.AuroraPostgres />`)                                               |
| `<Infra.TenantStorage.Postgres>`       | Standalone | `host`, `port`, `user`, `password`, `database`, `ssl`, … (as `<Infra.Postgres>`)                                                  |
| `<Infra.TenantStorage.Pglite>`         | Standalone | `dataDir` (default `./.webiny/pglite-<id>`), `port` (a free one when omitted). Local work only: a deployed build never starts it. |

**AWS specifics.**

- Each `<Infra.TenantStorage.AuroraPostgres>` provisions a **new** Aurora Serverless v2 cluster (secret, optional RDS Proxy) in the project's VPC. It can't point at an existing cluster. Ids are at most 20 characters, since they name AWS resources.
- It needs a VPC (`<Infra.Vpc enabled />`; production has one by default). The API Lambdas run in it, and with a DynamoDB default a DynamoDB gateway endpoint keeps that traffic off the NAT.
- The cluster gets the same production protections as `<Infra.AuroraPostgres />`: Pulumi `protect`, `deletionProtection`, retained backups with a final snapshot, and the secret's recovery window.
- The API bundle carries both families: the default composition plus the Postgres storages. A deploy with no declared storage builds exactly as before.
- Every deploy runs the SQL schema setup on every declared cluster.
- The storages' connections are kept in a Secrets Manager secret, which every API function reads at cold start (`WEBINY_TENANT_STORAGES_SECRET_ARN` and `WEBINY_TENANT_STORAGES_SECRET_VERSION`). It holds no passwords. A deploy with more storages than the secret (64 KB) or the schema setup role's inline policies (10,240 characters) can hold (about 38 PlanetScale and Supabase storages) is refused before Pulumi runs.
- `webiny watch` reads that secret with your AWS credentials (they need `secretsmanager:GetSecretValue` on it) and gives each local run the list as `WEBINY_TENANT_STORAGES`.
- With `<Infra.TenantStorage.AuroraPostgres>`, the component also renders `<HeadlessCmsPg />` and `<AcoPg />`. They register only for tenants on a Postgres storage, so a DynamoDB default keeps its own CMS.

**Standalone specifics.**

- Add `<HeadlessCmsPg />` and `<AcoPg />` (from `@webiny/api-headless-cms-pg/project` and `@webiny/api-aco-pg/project`) yourself. They register only for tenants on a Postgres storage, so a SQLite default keeps its own CMS.
- `webiny watch` and `webiny-standalone serve` set `WEBINY_TENANT_STORAGES` from the config and start one PGlite per `<Infra.TenantStorage.Pglite>`. A server started with `node start.mjs` must set `WEBINY_TENANT_STORAGES` itself.

**The storages line.** The deploy (before Pulumi runs), `webiny watch`, `serve` and the standalone build print one line derived from the config, e.g. `Storages: default = DynamoDB + OpenSearch (root); pg-eu = Aurora Postgres "Postgres EU"`. Retired storages are marked `(retired)`.

**Removing a storage.** Tenants keep their storage's id in their settings, so a storage can't just disappear:

1. Clear its tenants off it. There is no move today (an installed tenant's storage can't be changed): delete those tenants, or recreate them on another storage first.
2. Mark it `retired` and deploy (or restart the standalone server). No new tenant can be placed on it from then on.
3. Remove the declaration and deploy again. On AWS in production, the cluster is still protected: unprotect it by hand first.

Skipping step 2 is refused. On AWS, `EnsureStoragesNotRemoved` (a `CoreBeforeDeploy` hook, rendered by `ProjectAws`, compared with the `storages` core stack output) fails the deploy before Pulumi runs: "Storage `pg-eu` was removed but not retired." On standalone, the server records the declared storages in root's global key-value store at start and refuses to start with the same message. Neither checks whether tenants are left on a retired storage: that's up to the operator.

A tenant whose `settings.storage` names a storage the deploy no longer declares fails at runtime with "storage `x` is not configured" (`TenantStorageNotConfiguredError`), before any connection is opened.

**Choosing a tenant's storage.** With `<Project.FeatureFlags features={{ perTenantStorage: true }} />`, root's Tenant Manager shows a Storage select on the Tenant form (a plain select whose options come with the Tenant model: the default storage preselected, retired storages labelled "(retired)" and refused when the tenant is installed), a Storage column and root's storage. The flag only gates that UI: declarations and routing work without it, and a tenant already on an extra storage keeps running there when the flag is off. A tenant created by a sub-tenant goes on its creator's storage. Once installed, a tenant's storage can't be changed.

## Environment-Conditional Configuration

Use `<Infra.Env.Is>` to apply settings only in specific environments:

```tsx
{
  /* Production only */
}
<Infra.Env.Is env="prod">
  <Infra.Aws.Tags tags={{ ENV: "production" }} />
  <Infra.Core.OpenSearch enabled={true} />
</Infra.Env.Is>;

{
  /* Non-production (accepts array) */
}
<Infra.Env.Is env={["dev", "staging"]}>
  <Infra.Aws.Tags tags={{ ENV: "non-production" }} />
  <Infra.Core.OpenSearch enabled={false} />
</Infra.Env.Is>;
```

## Project-Level Settings

```tsx
{
  /* Disable telemetry */
}
<Project.Telemetry enabled={false} />;

{
  /* Auto-install for CI/CD (skip the installation wizard) */
}
{
  process.env.WEBINY_CLI_AUTO_INSTALL && (
    <Project.AutoInstall
      adminUser={{
        firstName: "Ad",
        lastName: "Min",
        email: "admin@webiny.com",
        password: "12345678"
      }}
    />
  );
}
```

## All Infrastructure Components Reference

| Component                                               | Purpose                                              |
| ------------------------------------------------------- | ---------------------------------------------------- |
| `<Infra.Aws.DefaultRegion name="..." />`                | Set the AWS region                                   |
| `<Infra.Aws.Tags tags={{ ... }} />`                     | Tag all AWS resources                                |
| `<Infra.Core.OpenSearch enabled={bool} />`              | Enable/disable OpenSearch cluster                    |
| `<Infra.AuroraPostgres />`                              | Aurora Postgres as the default storage               |
| `<Infra.TenantStorage.AuroraPostgres id label />`       | Extra tenant storage: its own Aurora cluster (AWS)   |
| `<Infra.TenantStorage.Postgres id label host … />`      | Extra tenant storage: a Postgres server (standalone) |
| `<Infra.TenantStorage.Pglite id label />`               | Extra tenant storage: local PGlite (standalone)      |
| `<Infra.Vpc enabled={bool} />`                          | Enable/disable VPC deployment                        |
| `<Infra.Core.DynamoDb.Pitr enabled={bool} />`           | DynamoDB point-in-time recovery                      |
| `<Infra.Core.S3Bucket.Versioning enabled={bool} />`     | S3 versioning on File Manager bucket                 |
| `<Infra.PulumiResourceNamePrefix prefix="..." />`       | Prefix Pulumi resource names                         |
| `<Infra.ProductionEnvironments environments={[...]} />` | Define production-grade environments                 |
| `<Infra.Admin.CustomDomains ... />`                     | Custom domains for Admin app                         |
| `<Infra.BlueGreenDeployments ... />`                    | Blue-green deployment configuration                  |
| `<Infra.Env.Is env="..." />`                            | Conditional config per environment                   |
| `<Infra.Core.Pulumi src="..." />`                       | Register a custom Pulumi handler                     |
| `<Project.Telemetry enabled={bool} />`                  | Enable/disable telemetry                             |
| `<Project.AutoInstall adminUser={{ ... }} />`           | Auto-install for CI/CD                               |

## Quick Reference

```
Pulumi import:   import { CorePulumi } from "webiny/infra/core";
Ui import:       import { Ui } from "webiny/infra";
Interface:       CorePulumi.Interface
Export:          CorePulumi.createImplementation({ implementation, dependencies })
Register:        <Infra.Core.Pulumi src={"/extensions/MyHandler.ts"} />
Deploy:          yarn webiny deploy core  (infrastructure changes)
```

## Related Skills

- `webiny-project-structure` -- Full `webiny.config.tsx` anatomy
- `webiny-local-development` -- Deployment commands and environment management
- `webiny-full-stack-architect` -- Full-stack extensions that may require custom infrastructure
