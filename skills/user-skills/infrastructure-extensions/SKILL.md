---
name: webiny-infrastructure-extensions
description: >
  Modifying AWS infrastructure using Pulumi handlers and declarative Infra components.
  Use this skill when the developer wants to customize AWS infrastructure, add Pulumi handlers,
  configure DynamoDB, OpenSearch, VPC, resource tags, regions, custom domains, blue-green
  deployments, environment-conditional config, or manage production vs development infrastructure modes.
  Covers CorePulumi.Interface, the <Infra.*> declarative components, and <Infra.Env.Is>.
  For choosing a database (DynamoDB, Aurora, PlanetScale, Supabase) and tenant storages
  (Infra.Core.TenantStorage), use webiny-database-storages instead.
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

### Database, Search & Networking

OpenSearch, DynamoDB and the S3 bucket belong to the Core app, so they live under `Infra.Core`. `<Infra.OpenSearch />`, the name before 6.6.0, still works and is the same component, but write `<Infra.Core.OpenSearch />`. `yarn webiny upgrade` renames it in `webiny.config.tsx` only, not in other files.

Every storage is declared: a project on DynamoDB has the `<Infra.Core.DynamoDb />` line. A core or API deploy needs exactly one default storage, and is refused with none or with more than one: a main storage, such as `<Infra.Core.DynamoDb />`, or, in a new project, one tenant storage marked with `default` (see `webiny-database-storages`), never both. OpenSearch adds to DynamoDB, so a project with OpenSearch has both lines, in any order. Choose with or without OpenSearch before the first deploy: the two store data differently, so a deployed project can't add OpenSearch or remove it, and such a deploy is refused.

```tsx
{
  /* DynamoDB, the project's main storage */
}
<Infra.Core.DynamoDb />;

{
  /* Enable/disable OpenSearch, next to DynamoDB */
}
<Infra.Core.OpenSearch enabled={true} />;

{
  /* Enable/disable VPC deployment */
}
<Infra.Vpc enabled={false} />;
```

### Backups

Both are on by default for production environments and off for all others. Set `enabled` to override that in either direction. `<Infra.Core.DynamoDb.Pitr />` only configures DynamoDB: it doesn't replace the `<Infra.Core.DynamoDb />` line.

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

## Databases and tenant storages

The database components (`<Infra.Core.DynamoDb />`, `<Infra.Core.AuroraPostgres />`, `<Infra.Core.PlanetScale />`, `<Infra.Core.Supabase />`) and the extra storages tenants can be placed on (`<Infra.Core.TenantStorage.*>`) have a skill of their own: load `webiny-database-storages` before adding, changing or removing one.

## Environment-Conditional Configuration

Use `<Infra.Env.Is>` to apply settings only in specific environments. Keep the default storage outside of it, so every environment has one. OpenSearch can differ between environments, but each one keeps what it was first deployed with: a deploy that adds or removes it later is refused:

```tsx
<Infra.Core.DynamoDb />;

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

| Component                                               | Purpose                                           |
| ------------------------------------------------------- | ------------------------------------------------- |
| `<Infra.Aws.DefaultRegion name="..." />`                | Set the AWS region                                |
| `<Infra.Aws.Tags tags={{ ... }} />`                     | Tag all AWS resources                             |
| `<Infra.Core.DynamoDb />`                               | DynamoDB as the default storage                   |
| `<Infra.Core.OpenSearch enabled={bool} />`              | OpenSearch, chosen at the first deploy            |
| `<Infra.Core.AuroraPostgres />`                         | Aurora Postgres as the default storage            |
| `<Infra.Core.PlanetScale host branchId … />`            | PlanetScale Postgres as the default storage       |
| `<Infra.Core.Supabase poolerHost projectRef … />`       | Supabase Postgres as the default storage          |
| `<Infra.Core.TenantStorage.* id label … />`             | Extra tenant storages: `webiny-database-storages` |
| `<Infra.Vpc enabled={bool} />`                          | Enable/disable VPC deployment                     |
| `<Infra.Core.DynamoDb.Pitr enabled={bool} />`           | DynamoDB point-in-time recovery                   |
| `<Infra.Core.S3Bucket.Versioning enabled={bool} />`     | S3 versioning on File Manager bucket              |
| `<Infra.PulumiResourceNamePrefix prefix="..." />`       | Prefix Pulumi resource names                      |
| `<Infra.ProductionEnvironments environments={[...]} />` | Define production-grade environments              |
| `<Infra.Admin.CustomDomains ... />`                     | Custom domains for Admin app                      |
| `<Infra.BlueGreenDeployments ... />`                    | Blue-green deployment configuration               |
| `<Infra.Env.Is env="..." />`                            | Conditional config per environment                |
| `<Infra.Core.Pulumi src="..." />`                       | Register a custom Pulumi handler                  |
| `<Project.Telemetry enabled={bool} />`                  | Enable/disable telemetry                          |
| `<Project.AutoInstall adminUser={{ ... }} />`           | Auto-install for CI/CD                            |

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

- `webiny-database-storages` -- Databases and tenant storages: DynamoDB, Aurora, PlanetScale, Supabase
- `webiny-project-structure` -- Full `webiny.config.tsx` anatomy
- `webiny-local-development` -- Deployment commands and environment management
- `webiny-full-stack-architect` -- Full-stack extensions that may require custom infrastructure
