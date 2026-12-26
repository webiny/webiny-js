---
name: webiny-database-storages
description: >
  Configuring the databases a Webiny project runs on, in AWS and standalone projects: the default
  storage and extra tenant storages (Infra.Core.TenantStorage), on DynamoDB, PlanetScale Postgres,
  Supabase, Aurora Postgres, a Postgres server or PGlite. Use this skill when the developer wants to
  add, change, retire or remove a tenant storage, place tenants on separate databases, connect Webiny to
  PlanetScale or Supabase, declare several storages at once, set up their database roles and
  passwords, or turn on the Tenant Manager's storage picker (perTenantStorage). Also relevant for
  Infra.Core.DynamoDb, Infra.Core.PlanetScale, Infra.Core.Supabase, Infra.Core.AuroraPostgres,
  Infra.Core.Sqlite, Infra.Core.Postgres, Infra.Core.Pglite, Infra.Core.TenantStorage.PlanetScale,
  Infra.Core.TenantStorage.Supabase, Infra.Core.TenantStorage.AuroraPostgres, planetscale-roles.sql,
  supabase-roles.sql, multi-tenant data isolation, and errors like "declares no main storage",
  "storage is not configured" or "was removed but not retired".
---

# Database Storages

## TL;DR

A project has one **default storage** (`<Infra.Core.DynamoDb />` on AWS, unless it runs on Postgres; `<Infra.Core.Sqlite>`, say, in a standalone project) and any number of **extra tenant storages**, all declared in `webiny.config.tsx`. No storage is implied: what the config declares is what's deployed. Extra ones are `<Infra.Core.TenantStorage.PlanetScale>`, `<Infra.Core.TenantStorage.Supabase>`, `<Infra.Core.TenantStorage.AuroraPostgres>` (AWS), `<Infra.Core.TenantStorage.Postgres>` and `<Infra.Core.TenantStorage.Pglite>` (standalone), in any mix. For PlanetScale and Supabase, first run the package's roles SQL once per storage, with **a schema and a role pair of its own for each**, and read the passwords from env vars whose names **don't start with `WEBINY_`**. Turn on the `perTenantStorage` feature flag so the Tenant Manager offers the storages, then deploy.

## The default storage

A project has exactly one **default storage** (also called its main storage), the project's own database. Root runs on it, and so does every tenant whose core record names no storage. It has no `id` or `label` prop; inside the API its id is `default`, and its label comes from its family ("Default (DynamoDB + OpenSearch)").

| Hosting    | Config                                                                  | Default storage       |
| ---------- | ----------------------------------------------------------------------- | --------------------- |
| AWS        | `<Infra.Core.DynamoDb />`                                               | DynamoDB              |
| AWS        | `<Infra.Core.DynamoDb />` and `<Infra.Core.OpenSearch enabled />`       | DynamoDB + OpenSearch |
| AWS        | `<Infra.Core.AuroraPostgres />`                                         | Aurora Postgres       |
| Both       | `<Infra.Core.PlanetScale>`                                              | PlanetScale Postgres  |
| Both       | `<Infra.Core.Supabase>`                                                 | Supabase Postgres     |
| Standalone | `<Infra.Core.Sqlite>`, `<Infra.Core.Postgres>` or `<Infra.Core.Pglite>` | that database         |

**Always declare exactly one of these databases.** There is no implied default: a core or API deploy whose config declares none, or two different ones, is refused before Pulumi runs, on a first deploy too. A standalone project refuses both before it builds, watches or serves the API. OpenSearch isn't a storage of its own: it adds to DynamoDB, so a project with OpenSearch has both lines, in any order. `<Infra.Core.DynamoDb />` takes no props; `<Infra.Core.DynamoDb.Pitr />` only sets its backups and doesn't declare it.

**DynamoDB and DynamoDB + OpenSearch are two presets, chosen once, at the first deploy.** They store data differently, so OpenSearch can't be added to a deployed project or removed from it, and `enabled={false}` counts as removing it. A core deploy or an API deploy that changes it is refused before Pulumi runs. To switch, destroy the project and deploy it again from scratch.

`<Infra.Core.DynamoDb />` can't be combined with a Postgres default storage. `<Infra.Core.AuroraPostgres />`, `<Infra.Core.PlanetScale>` and `<Infra.Core.Supabase>` can't be combined with OpenSearch or blue-green deployments, which only work with DynamoDB.

## Extra tenant storages

**Extra storages** sit under one namespace, `Infra.Core.TenantStorage`. The rule: anything under `Infra.Core.TenantStorage` is an extra storage tenants can be placed on; any other database component is the default. Only a tenant whose core `settings.storage` names an extra storage's `id` runs on it. Root always stays on the default storage.

Every `Infra.Core.TenantStorage.*` component takes:

- `id`: a lowercase slug (`pg-eu`), stored in each tenant placed on it, so it can't change once tenants run there. Never `default`, and unique across all `Infra.Core.TenantStorage.*` components, whatever their kind. On AWS, at most 20 characters, since it names AWS resources.
- `label`: the name the Tenant Manager shows.
- `retired` (optional): no longer offered for new tenants; tenants already on it keep running.

All are `multiple`: declare as many as you need, of any kinds, next to any default storage.

| Component                                   | Hosting    | Props besides `id`, `label`, `retired`                                                                                            |
| ------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `<Infra.Core.TenantStorage.PlanetScale>`    | Both       | `host`, `branchId`, and the props both providers share (below)                                                                    |
| `<Infra.Core.TenantStorage.Supabase>`       | Both       | `poolerHost`, `projectRef`, and the props both providers share (below)                                                            |
| `<Infra.Core.TenantStorage.AuroraPostgres>` | AWS        | `minCapacity`, `maxCapacity`, `readers`, `rdsProxy` (as `<Infra.Core.AuroraPostgres />`)                                          |
| `<Infra.Core.TenantStorage.Postgres>`       | Standalone | `host`, `port`, `user`, `password`, `database`, `ssl`, … (as `<Infra.Core.Postgres>`)                                             |
| `<Infra.Core.TenantStorage.Pglite>`         | Standalone | `dataDir` (default `./.webiny/pglite-<id>`), `port` (a free one when omitted). Local work only: a deployed build never starts it. |

## Adding a PlanetScale or Supabase storage

Webiny connects to these databases but doesn't create them. Do the steps in this order: a deploy (or a standalone start) fails while the schema or the roles don't exist.

### 1. Create the database

- **PlanetScale:** a **Postgres 18** database (no other version is supported). On its **Connect** page, create the default `postgres` role and keep its password. The page shows the `host`, and the user `postgres.<branch id>`: the part after the dot is the `branchId`.
- **Supabase:** a project. The Dashboard's **Connect** dialog shows the shared pooler's host (`poolerHost`) and the project's reference (`projectRef`). Use the shared pooler, not the direct connection or the dedicated pooler.

Pick the region the Webiny project runs in: every query pays the round trip.

### 2. Create a schema and a role pair, once per storage

Each storage needs its own schema and two roles: an **app** role the API runs as, and a **migrator** role that owns the schema and runs the schema setup. The package ships the SQL:

- `node_modules/@webiny/planetscale/infra/planetscale-roles.sql`: run as `postgres` on port 5432.
- `node_modules/@webiny/supabase/infra/supabase-roles.sql`: run as `postgres`, in the Dashboard's SQL editor.

Copy the file outside the project, set the five values at its top, run it, then delete the copy (it holds the passwords). Run it again with other names for each further storage:

```sql
schema_name text := 'webiny_s1';
app_role text := 'webiny_s1_app';
app_password text := '<app role password>';
migrator_role text := 'webiny_s1_migrator';
migrator_password text := '<migrator role password>';
```

For PlanetScale, with psql 17 or later:

```sh
psql 'host=<host> port=5432 user=postgres.<branch id> dbname=postgres sslnegotiation=direct sslmode=verify-full sslrootcert=system' \
  -f /tmp/webiny-s1-roles.sql
```

### 3. PlanetScale only: cap PgBouncer's connections, once per branch

Without a cap, a burst of requests can take every database connection and lock the schema setup out. On the dashboard (**Clusters**, the branch, **Parameters**), or with the PlanetScale CLI:

```sh
pscale branch resize <database> <branch> --parameters pgbouncer.max_db_connections=15
```

15 suits the smallest size (PS-5). On a larger one, use its `max_connections` minus the 3 reserved, minus PlanetScale's own sessions, minus 4. All storages on one branch share the cap.

### 4. Set the passwords as env vars

In `.env` (or `.env.<environment>`), which git must ignore, and in the CI's secrets:

```sh
PLANETSCALE_HOST=aws-eu-central-1-2.pg.psdb.cloud
PLANETSCALE_BRANCH_ID=abc123def456
PLANETSCALE_S1_APP_PASSWORD=
PLANETSCALE_S1_MIGRATOR_PASSWORD=
```

**NEVER name these variables `WEBINY_*`.** An AWS deploy copies every `WEBINY_*` variable into the API functions' env, where anyone who can view the functions reads the password. Never write a password into `webiny.config.tsx` either.

### 5. Declare the storage

```tsx
<Infra.Core.TenantStorage.PlanetScale
  id="ps-1"
  label="PlanetScale 1"
  host={process.env.PLANETSCALE_HOST || ""}
  branchId={process.env.PLANETSCALE_BRANCH_ID || ""}
  schema="webiny_s1"
  appRole="webiny_s1_app"
  appPassword={process.env.PLANETSCALE_S1_APP_PASSWORD || ""}
  migratorRole="webiny_s1_migrator"
  migratorPassword={process.env.PLANETSCALE_S1_MIGRATOR_PASSWORD || ""}
/>
```

| Prop                              | Provider    | Required | Value                                                                                                                                       |
| --------------------------------- | ----------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `host`                            | PlanetScale | yes      | The branch's host, with no protocol or port                                                                                                 |
| `branchId`                        | PlanetScale | yes      | The part after the dot in `postgres.<branch id>`                                                                                            |
| `poolerHost`                      | Supabase    | yes      | The shared pooler's host, e.g. `aws-0-eu-west-1.pooler.supabase.com`                                                                        |
| `projectRef`                      | Supabase    | yes      | The project's reference: the `<ref>` in `<ref>.supabase.co`                                                                                 |
| `appPassword`, `migratorPassword` | both        | yes      | The two roles' passwords from step 2                                                                                                        |
| `schema`                          | both        | no       | Default `webiny`                                                                                                                            |
| `appRole`, `migratorRole`         | both        | no       | Defaults `webiny_app`, `webiny_migrator`. The role's name, without `.<branch id>` or `.<ref>`                                               |
| `database`                        | both        | no       | Default `postgres`                                                                                                                          |
| `poolSize`                        | both        | no       | Only on `<Infra.Core.PlanetScale>` and `<Infra.Core.Supabase>` (default 8). A tenant storage doesn't take it: it uses the default storage's |

- **Storages may share a PlanetScale branch or a Supabase project**, each in its own schema with its own role pair. The deploy refuses two storages in the same schema, or one role used for two schemas: tenants' data would mix. The defaults fit only one storage per branch or project, so always set `schema`, `appRole` and `migratorRole` on a tenant storage.
- **Storages that share a database share its connection limits.** On Supabase's smallest compute, one project realistically holds the default storage and one or two tenant storages. For more, use a larger compute or more projects.
- For a separate database per storage, give each its own `host` and `branchId` (or `poolerHost` and `projectRef`), and run step 2 in each.
- To make one the **default storage** instead, use `<Infra.Core.PlanetScale>` or `<Infra.Core.Supabase>` with the same props and no `id` or `label`.
- They need no VPC, and they bring the Postgres CMS and folder storage themselves: don't add `<HeadlessCmsPg />` or `<AcoPg />` for them.
- In a standalone project, don't render `<Infra.Core.Postgres>` next to `<Infra.Core.PlanetScale>` or `<Infra.Core.Supabase>`: both set the server's one Postgres connection.

### 6. Deploy

AWS: `yarn webiny deploy` (all apps, so the storage picker reaches the Admin app too). Every deploy runs the schema setup, which creates Webiny's tables, in every declared storage. Standalone: restart the server, which runs the schema setup when it starts.

## Turning on the storage picker

Tenants need multi-tenancy, which is part of the project's Webiny licence. With this flag, root's Tenant Manager shows a Storage select on the Tenant form (the default storage preselected; retired storages labelled "(retired)" and refused when the tenant is installed), a Storage column and root's storage:

```tsx
<Project.FeatureFlags features={{ perTenantStorage: true }} />
```

If the config already renders `<Project.FeatureFlags>`, add the flag to it. The flag only gates that UI: declarations and routing work without it, and a tenant already on an extra storage keeps running there when the flag is off. A tenant created by a sub-tenant goes on its creator's storage. Once installed, a tenant's storage can't be changed.

## Full Examples

### AWS: DynamoDB default, with PlanetScale, Supabase and Aurora tenant storages

Five PlanetScale storages in five schemas of one branch, created in a loop, next to one Supabase and one Aurora storage. Step 2 has to run once for each PlanetScale and Supabase storage.

```tsx
// webiny.config.tsx
import React from "react";
import { Infra, Project } from "webiny/extensions";
import { Cognito } from "@webiny/cognito";

const planetScaleStorages = [1, 2, 3, 4, 5];

export const Extensions = () => {
  return (
    <>
      <Project.FeatureFlags features={{ perTenantStorage: true }} />

      <Infra.Aws.DefaultRegion name={"eu-central-1"} />
      <Infra.Core.DynamoDb />
      {/* Only the Aurora storage needs the VPC. */}
      <Infra.Vpc enabled={true} />

      {planetScaleStorages.map(n => (
        <Infra.Core.TenantStorage.PlanetScale
          key={n}
          id={`ps-${n}`}
          label={`PlanetScale ${n}`}
          host={process.env.PLANETSCALE_HOST || ""}
          branchId={process.env.PLANETSCALE_BRANCH_ID || ""}
          schema={`webiny_s${n}`}
          appRole={`webiny_s${n}_app`}
          appPassword={process.env[`PLANETSCALE_S${n}_APP_PASSWORD`] || ""}
          migratorRole={`webiny_s${n}_migrator`}
          migratorPassword={process.env[`PLANETSCALE_S${n}_MIGRATOR_PASSWORD`] || ""}
        />
      ))}

      <Infra.Core.TenantStorage.Supabase
        id="sb-1"
        label="Supabase 1"
        poolerHost={process.env.SUPABASE_POOLER_HOST || ""}
        projectRef={process.env.SUPABASE_PROJECT_REF || ""}
        schema="webiny_s1"
        appRole="webiny_s1_app"
        appPassword={process.env.SUPABASE_S1_APP_PASSWORD || ""}
        migratorRole="webiny_s1_migrator"
        migratorPassword={process.env.SUPABASE_S1_MIGRATOR_PASSWORD || ""}
      />

      <Infra.Core.TenantStorage.AuroraPostgres
        id="au-1"
        label="Aurora 1"
        minCapacity={0.5}
        maxCapacity={2}
      />

      <Cognito />
    </>
  );
};
```

To add a sixth PlanetScale storage later: run the roles SQL for `webiny_s6`, set its two passwords, add `6` to the list and deploy. The functions pick the new list up with the deploy; nothing has to be restarted.

### AWS: DynamoDB + OpenSearch default, with an Aurora tenant storage

```tsx
<Infra.Core.DynamoDb />
<Infra.Core.OpenSearch enabled />
<Infra.Vpc enabled />
<Infra.Core.TenantStorage.AuroraPostgres id="pg-eu" label="Postgres EU" />
```

### Standalone

PlanetScale and Supabase storages are declared exactly as on AWS. Two more kinds exist only here:

```tsx
import { HeadlessCmsPg } from "@webiny/api-headless-cms-pg/project";
import { AcoPg } from "@webiny/api-aco-pg/project";

// An extra Postgres server, by its connection details (nothing is provisioned)
<Infra.Core.Postgres host="db-main" port={5432} user="webiny" password={pw} database="webiny" />
<Infra.Core.TenantStorage.Postgres id="pg-b" label="Postgres B" host="db-b" port={5432} user="webiny" password={pw} database="webiny" />
<HeadlessCmsPg />
<AcoPg />

// Local work: root on SQLite, tenants on a PGlite that `webiny watch` starts
<Infra.Core.Sqlite filename="./.webiny/server.sqlite" />
<Infra.Core.TenantStorage.Pglite id="local-pg" label="Local Postgres" dataDir="./.webiny/pglite-tenants" />
<HeadlessCmsPg />
<AcoPg />
```

## AWS specifics

- Each `<Infra.Core.TenantStorage.AuroraPostgres>` provisions a **new** Aurora Serverless v2 cluster (secret, optional RDS Proxy) in the project's VPC. It can't point at an existing cluster.
- It needs a VPC (`<Infra.Vpc enabled />`; production has one by default). The API Lambdas run in it, and with a DynamoDB default a DynamoDB gateway endpoint keeps that traffic off the NAT.
- The cluster gets the same production protections as `<Infra.Core.AuroraPostgres />`: Pulumi `protect`, `deletionProtection`, retained backups with a final snapshot, and the secret's recovery window.
- The API bundle carries both families: the default composition plus the Postgres storages. A deploy with no declared storage builds exactly as before.
- With `<Infra.Core.TenantStorage.AuroraPostgres>`, the component also renders `<HeadlessCmsPg />` and `<AcoPg />`. They register only for tenants on a Postgres storage, so a DynamoDB default keeps its own CMS.
- The two passwords of each PlanetScale and Supabase storage are stored in two Secrets Manager secrets the deploy creates.
- The storages' connections are kept in one more Secrets Manager secret, which every API function reads at cold start (`WEBINY_TENANT_STORAGES_SECRET_ARN` and `WEBINY_TENANT_STORAGES_SECRET_VERSION`). It holds no passwords.
- **About 38 PlanetScale and Supabase storages fit in one project.** The limits are the secret (64 KB) and the schema setup role's inline policies (10,240 characters). The deploy refuses a longer list before Pulumi runs.
- `webiny watch` reads that secret with your AWS credentials (they need `secretsmanager:GetSecretValue` on it) and gives each local run the list as `WEBINY_TENANT_STORAGES`.

## Standalone specifics

- With `<Infra.Core.TenantStorage.Postgres>` or `<Infra.Core.TenantStorage.Pglite>`, add `<HeadlessCmsPg />` and `<AcoPg />` yourself. They register only for tenants on a Postgres storage, so a SQLite default keeps its own CMS.
- `webiny watch` and `webiny-standalone serve` set `WEBINY_TENANT_STORAGES` from the config and start one PGlite per `<Infra.Core.TenantStorage.Pglite>`. A server started with `node start.mjs` must set `WEBINY_TENANT_STORAGES` itself.
- There are no secrets: the passwords go into the server's env.

## Checking the storages

The deploy (before Pulumi runs), `webiny watch`, `serve` and the standalone build print one line derived from the config, e.g. `Storages: default = DynamoDB + OpenSearch (root); pg-eu = Aurora Postgres "Postgres EU"`. Retired storages are marked `(retired)`. Read it to confirm every storage you declared is there.

## Removing a storage

Tenants keep their storage's id in their settings, so a storage can't just disappear:

1. Mark it `retired` and deploy (or restart the standalone server). No new tenant can be placed on it from then on, and the tenants already on it keep running.
2. Clear its tenants off it, only once step 1 is live: before that, a new tenant can still land on it. There is no move today (an installed tenant's storage can't be changed): delete those tenants, or recreate them on another storage first.
3. Check that no tenant is left on it, then remove the declaration and deploy again. A tenant left behind stops working ("storage is not configured"). On AWS in production, an Aurora cluster is still protected: unprotect it by hand first. A PlanetScale or Supabase database is yours: Webiny never deletes its schema or roles.

Skipping step 1 is refused. On AWS, `EnsureStoragesNotRemoved` (a `CoreBeforeDeploy` hook, rendered by `ProjectAws`, compared with the `storages` core stack output) fails the deploy before Pulumi runs: "Storage `pg-eu` was removed but not retired." On standalone, the server records the declared storages in root's global key-value store at start and refuses to start with the same message. Neither checks whether tenants are left on a retired storage: that's up to the operator.

## Common errors

| Message                                                                         | Cause and fix                                                                                  |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| "Your project config declares no main storage."                                 | Add `<Infra.Core.DynamoDb />`, also when the config has `<Infra.Core.OpenSearch enabled />`    |
| "Your project config declares more than one main storage."                      | Keep one `Infra.Core.*` database. A deployed project keeps the one it runs on                  |
| "Cannot deploy without OpenSearch. …" or "Cannot deploy with OpenSearch. …"     | Put `<Infra.Core.OpenSearch enabled />` back, or remove it: a deployed project can't change it |
| "Must be the role's password."                                                  | The password's env var is empty or misspelled. Set it in `.env` or the CI's secrets            |
| "… both use the schema …" or "… both use the role …"                            | Two storages share a schema or a role in one branch or project. Give each its own (step 2)     |
| "… isn't a lowercase slug" or "… is longer than 20 characters"                  | Change the `id`, before any tenant runs on the storage                                         |
| "Storage `x` was removed but not retired."                                      | Put the declaration back with `retired`, deploy, clear its tenants, then remove it             |
| "storage `x` is not configured" (`TenantStorageNotConfiguredError`), at runtime | A tenant's `settings.storage` names a storage the deploy no longer declares. Declare it again  |

## Quick Reference

```
Import:           import { Infra, Project } from "webiny/extensions";
Default storage:  <Infra.Core.DynamoDb /> (AWS), <Infra.Core.PlanetScale>, <Infra.Core.Supabase> or <Infra.Core.AuroraPostgres />
                  Standalone only: <Infra.Core.Sqlite>, <Infra.Core.Postgres> or <Infra.Core.Pglite>
                  With OpenSearch: <Infra.Core.DynamoDb /> and <Infra.Core.OpenSearch enabled />
Extra storages:   <Infra.Core.TenantStorage.PlanetScale | Supabase | AuroraPostgres | Postgres | Pglite>
Roles SQL:        node_modules/@webiny/planetscale/infra/planetscale-roles.sql
                  node_modules/@webiny/supabase/infra/supabase-roles.sql
Storage picker:   <Project.FeatureFlags features={{ perTenantStorage: true }} />
Deploy:           yarn webiny deploy
```

## Related Skills

- `webiny-infrastructure-extensions` -- VPC, regions, tags and the other `<Infra.*>` components
- `webiny-project-structure` -- Full `webiny.config.tsx` anatomy
- `webiny-local-development` -- Deploy commands, environments and watch mode
