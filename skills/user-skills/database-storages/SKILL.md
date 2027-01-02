---
name: webiny-database-storages
description: >
  Configuring the databases a Webiny project runs on, in AWS and standalone projects: the default
  storage and extra tenant storages (Infra.Core.TenantStorage), on DynamoDB, PlanetScale Postgres,
  Supabase, Aurora Postgres, a Postgres server or PGlite. Use this skill when the developer wants to
  add, change, retire or remove a tenant storage, place tenants on separate databases, connect Webiny to
  PlanetScale or Supabase, declare several storages at once, set up their database roles and
  passwords, make a tenant storage the project's default storage (the `default` prop), pick a
  tenant's storage in the Tenant Manager, or move an installed tenant to another storage. Also relevant for
  Infra.Core.DynamoDb, Infra.Core.PlanetScale, Infra.Core.Supabase, Infra.Core.AuroraPostgres,
  Infra.Core.Sqlite, Infra.Core.Postgres, Infra.Core.Pglite, Infra.Core.TenantStorage.PlanetScale,
  Infra.Core.TenantStorage.Supabase, Infra.Core.TenantStorage.AuroraPostgres, planetscale-roles.sql,
  supabase-roles.sql, multi-tenant data isolation, and errors like "declares no main storage",
  "storage is not configured", "was removed but not retired", "Select a storage for tenant" or
  "Moving the default storage isn't supported yet".
---

# Database Storages

## TL;DR

A project has one **default storage** (`<Infra.Core.DynamoDb />` on AWS, unless it runs on Postgres; `<Infra.Core.Sqlite>`, say, in a standalone project) and any number of **extra tenant storages**, all declared in `webiny.config.tsx`. A new project can declare tenant storages only, and mark one of them with `default`. No storage is implied: what the config declares is what's deployed. Extra ones are `<Infra.Core.TenantStorage.PlanetScale>`, `<Infra.Core.TenantStorage.Supabase>`, `<Infra.Core.TenantStorage.AuroraPostgres>` (AWS), `<Infra.Core.TenantStorage.Postgres>` and `<Infra.Core.TenantStorage.Pglite>` (standalone), in any mix. For PlanetScale and Supabase, first run the package's roles SQL once per storage, with **a schema and a role pair of its own for each**, and read the passwords from env vars whose names **don't start with `WEBINY_`**. Then deploy. With more than one storage declared, root's Tenant Manager asks for the storage of every new tenant by itself: there is nothing to turn on.

## The default storage

A project has exactly one **default storage**. Root runs on it, and it holds every tenant's core record. It is one of two:

- **The main storage**: the project's own database, declared with one of the components below. It has no `id` or `label` prop; inside the API its id is `default`, and its label comes from its family ("Default (DynamoDB + OpenSearch)"). A tenant whose core record names no storage is on it.
- **A tenant storage marked with `default`**, in a new project that declares no main storage: see "A tenant storage as the default storage" below.

The main storages:

| Hosting    | Config                                                                  | Main storage          |
| ---------- | ----------------------------------------------------------------------- | --------------------- |
| AWS        | `<Infra.Core.DynamoDb />`                                               | DynamoDB              |
| AWS        | `<Infra.Core.DynamoDb />` and `<Infra.Core.OpenSearch enabled />`       | DynamoDB + OpenSearch |
| AWS        | `<Infra.Core.AuroraPostgres />`                                         | Aurora Postgres       |
| Both       | `<Infra.Core.PlanetScale>`                                              | PlanetScale Postgres  |
| Both       | `<Infra.Core.Supabase>`                                                 | Supabase Postgres     |
| Standalone | `<Infra.Core.Sqlite>`, `<Infra.Core.Postgres>` or `<Infra.Core.Pglite>` | that database         |

**Always declare exactly one default storage:** one of these databases, or one tenant storage marked with `default`, never both. A config with none, or with more than one, is refused: on AWS by a core or API deploy before Pulumi runs, on a first deploy too; in a standalone project before the API is built, watched or served. There is no implied default. OpenSearch isn't a storage of its own: it adds to DynamoDB, so a project with OpenSearch has both lines, in any order. `<Infra.Core.DynamoDb />` takes no props; `<Infra.Core.DynamoDb.Pitr />` only sets its backups and doesn't declare it.

**DynamoDB and DynamoDB + OpenSearch are two presets, chosen once, at the first deploy.** They store data differently, so OpenSearch can't be added to a deployed project or removed from it, and `enabled={false}` counts as removing it. A core deploy or an API deploy that changes it is refused before Pulumi runs. To switch, destroy the project and deploy it again from scratch.

`<Infra.Core.DynamoDb />` can't be combined with a Postgres default storage. `<Infra.Core.AuroraPostgres />`, `<Infra.Core.PlanetScale>`, `<Infra.Core.Supabase>` and a tenant storage marked with `default` can't be combined with OpenSearch or blue-green deployments, which only work with DynamoDB.

### A tenant storage as the default storage

**For new projects only**, on AWS and standalone. Leave the main storage out and mark one `Infra.Core.TenantStorage.*` component, of any kind, with `default`:

```tsx
// AWS
<Infra.Vpc enabled />
<Infra.Core.TenantStorage.AuroraPostgres id="main" label="Main" default />
<Infra.Core.TenantStorage.AuroraPostgres id="eu" label="Europe" />

// Standalone
<Infra.Core.TenantStorage.Pglite id="main" label="Main" default />
<Infra.Core.TenantStorage.Pglite id="eu" label="Europe" />
```

- One storage at most has `default`, never next to a main storage, and never on a `retired` one.
- Only the prop makes a storage the default one. The `id` is just a name, for the Tenant Manager and the tenants' records: `id="main"` without `default` is an ordinary tenant storage.
- **It can't be set, moved or cleared once the project has data**, and the storage's `id` can't change, nor can the storage be retired, removed or replaced with another kind. Nothing is moved or deleted: put the config back, as the message says.
- On AWS, a core or API deploy compares the config with the default storage the core was deployed with, and refuses any change before Pulumi runs.
- A standalone server reads every declared database at start, and refuses to start when root is on another storage.
- **In a standalone project, two changes look like a new project, so the server can't refuse them:** removing the old default storage's declaration while the new default database is empty, and pointing the same storage at an empty database. The server then starts on the empty database, as a project that isn't installed. Don't install it again: put the old declaration or connection back.

## Extra tenant storages

Everything under one namespace, `Infra.Core.TenantStorage`, is a **tenant storage**: a storage tenants can be placed on, extra to the default one unless it's marked with `default`. Any other database component is a main storage. A tenant runs on the storage whose `id` its core `settings.storage` names. Root always stays on the default storage.

Every `Infra.Core.TenantStorage.*` component takes:

- `id`: a lowercase slug (`pg-eu`), stored in each tenant placed on it, so it can't change once tenants run there. Never `default`, and unique across all `Infra.Core.TenantStorage.*` components, whatever their kind. On AWS, at most 20 characters, since it names AWS resources.
- `label`: the name the Tenant Manager shows.
- `retired` (optional): no longer offered for new tenants; tenants already on it keep running.
- `default` (optional): makes it the project's default storage, in place of a main one. New projects only; see "A tenant storage as the default storage" above.

All are `multiple`: declare as many as you need, of any kinds, next to any default storage.

| Component                                   | Hosting    | Props besides `id`, `label`, `retired`, `default`                                                                                 |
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

15 suits PS-5 and PS-10, which both start with 25 connections. On a larger one, use its `max_connections` minus the 3 reserved, minus PlanetScale's own sessions, minus 4. All storages on one branch share the cap.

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
- To make one the **default storage** instead, use `<Infra.Core.PlanetScale>` or `<Infra.Core.Supabase>` with the same props and no `id` or `label`. In a new project, marking the tenant storage with `default` does it too: its web function pool is then 8 connections, as theirs.
- They need no VPC, and they bring the Postgres CMS and folder storage themselves: don't add `<HeadlessCmsPg />` or `<AcoPg />` for them.
- In a standalone project, don't render `<Infra.Core.Postgres>` next to `<Infra.Core.PlanetScale>` or `<Infra.Core.Supabase>`: both set the server's one Postgres connection.

### 6. Deploy

AWS: `yarn webiny deploy core`, then `yarn webiny deploy api`, or `yarn webiny deploy` for all apps. The Admin app reads the storages from the API, so adding one needs no Admin deploy. Every deploy runs the schema setup, which creates Webiny's tables, in every declared storage. Standalone: restart the server, which runs the schema setup when it starts.

## Picking a tenant's storage

Tenants need multi-tenancy, which is part of the project's Webiny licence. There is no flag for the picker: the number of declared storages decides, retired ones included.

- **One storage:** nothing to pick. The Tenant Manager shows no storage anywhere, and every new tenant goes on it.
- **More than one:** the Tenant form gets a **Storage** field, the list a Storage column, and the sidebar's tenant menu a line with root's storage. The field starts empty and is required: no storage is preselected, not even the default one. "Default (…)" in a label only says which storage holds root.

Rules:

- A tenant root creates through GraphQL or the SDK names its storage in `extensions.storage`. Without one, installing it is refused: "Select a storage for tenant …". The entry itself can be saved, and the storage set later.
- Retired storages are labelled "(retired)" and refused when the tenant is installed.
- A tenant created by a sub-tenant goes on its creator's storage. Sub-tenants have no picker.
- Code that calls core's `CreateTenantUseCase` picks the storage with `settings.storage`. Without it, the tenant goes on the default storage.
- Every tenant's core record names its storage. Once the tenant is installed, only moving it changes that (see "Moving a tenant to another storage"). Tenants installed while the project had one storage show it as soon as a second one is declared.

## Full Examples

### AWS: DynamoDB default, with PlanetScale, Supabase and Aurora tenant storages

Five PlanetScale storages in five schemas of one branch, created in a loop, next to one Supabase and one Aurora storage. Step 2 has to run once for each PlanetScale and Supabase storage.

```tsx
// webiny.config.tsx
import React from "react";
import { Infra } from "webiny/extensions";
import { Cognito } from "@webiny/cognito";

const planetScaleStorages = [1, 2, 3, 4, 5];

export const Extensions = () => {
  return (
    <>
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

// A new project without a main storage: root on the storage marked with `default`
<Infra.Core.TenantStorage.Postgres id="main" label="Main" default host="db-main" port={5432} user="webiny" password={pw} database="webiny" />
<Infra.Core.TenantStorage.Postgres id="pg-b" label="Postgres B" host="db-b" port={5432} user="webiny" password={pw} database="webiny" />
<HeadlessCmsPg />
<AcoPg />
```

## AWS specifics

- With a tenant storage marked with `default`, the core creates no DynamoDB tables. With an Aurora one, `webiny watch api` is refused, as with `<Infra.Core.AuroraPostgres />`: your machine can't reach the database root is on.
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

The deploy (before Pulumi runs), `webiny watch`, `serve` and the standalone build print one line derived from the config, e.g. `Storages: default = DynamoDB + OpenSearch (root); pg-eu = Aurora Postgres "Postgres EU"`. Retired storages are marked `(retired)`. A tenant storage marked with `default` comes first: `Storages: main = PGlite "Main" (default, root); eu = PGlite "Europe"`. Read it to confirm every storage you declared is there.

## Moving a tenant to another storage

Root can move an installed tenant from any storage except SQLite to a declared Postgres storage that isn't retired. The root tenant can't be moved, and moving a tenant doesn't move the tenants it created.

1. In root's Tenant Manager, open the tenant's options menu, pick **Change storage** and start the move. A background task copies the tenant's data and checks the content of every record. The tenant can be used all the time, on its current storage.
2. The tenant switches to the new storage by itself as soon as the copy is checked. From the next request it runs there.
3. The Storage column then says **Catching up**: what was changed on the old storage during the copy is carried over in rounds. Until the first round has finished, an edit made during the copy shows its old content, a new entry is missing, and a deleted one is back. Catching up takes at least 16 minutes, because work that started before the switch can still write to the old storage.

The people in the tenant see a bar at the top of their Admin after the switch, also in the content entry editor and in the Website Builder editor, whatever their permissions:

- **"Data sync in progress. You can add new content, but please wait before changing existing content."** Until everything that people changed on the old storage has arrived. That's usually a minute or two after the switch, long before the catching up ends. The bar only asks them to wait: nothing is blocked, and it says nothing to those who change content through the API or an SDK.
- **"Data sync finished. Reload to see the latest content."** In every browser that was open before that, also in one that missed the sync itself. Somebody who goes on with an entry opened earlier could save its old content over the new one.
- **"Data sync stopped. Some recent changes are missing here. Please contact your administrator."** When catching up failed before their changes had arrived. It goes away after a successful **Try again**.

An open browser shows them within a few seconds, without a reload. Where the websocket is blocked or not set up, it takes up to 30 seconds. The Admin shows one bar at a time, the most severe one, so an error about the project's license hides the first two.

To follow a move, click **Show move** in the Storage column, or pick **Show last move** in the tenant's options menu, also after the move ended. The panel shows only the tenant's latest move. It updates by itself, like the Storage column, also without a websocket:

- The storage the tenant runs on right now, and each step with its time.
- How much is copied, in total and per kind of data.
- After the switch: whether the changes made during the copy have arrived, what every round carried over, how long it goes on at least, and how many of the tenant's background tasks wait.
- **Conflicts:** changes that weren't carried over, mostly because the record was changed on both storages. The new storage keeps its version, and the old storage still has the other one. An entry with all its revisions counts as one record. Compare them by hand if the other version matters.
- **Records that weren't copied:** records on DynamoDB that no part of Webiny knows, such as a project's own. Copy them yourself if the tenant needs them.
- **Deleted models that still have entries:** the entries were copied as they are.

**Cancel move** in the panel ends a move until the switch begins. The tenant stays where it is. After the switch, a move can't be canceled.

- A record that was changed on both storages keeps the new storage's version. The old storage still has the other one.
- The tenant's background tasks move along. One that wasn't finished waits after the switch until what it did on the old storage has arrived. So do scheduled actions, such as scheduled publishing.
- A failure before the switch leaves the tenant where it is, and **Try again** starts over. After a failure while catching up, the tenant stays on the new storage without some of the latest changes, and its waiting tasks don't run: press **Try again** to go on. If it failed in the middle of the switch, the panel can't say yet on which storage the tenant runs: **Try again** finds out and completes the switch. The Storage column and the panel say why a move failed. Until the move is finished, the tenant can't be moved again.
- The old data stays on the old storage. Nothing deletes it, and there is no switch back. The tenant can be moved back only if its old storage is a declared Postgres storage that isn't retired. Otherwise the move is one-way: a tenant that left DynamoDB, or a retired storage, can't return to it.
- Uploaded files aren't copied: they don't depend on the storage.
- Through GraphQL, as root with the Tenant Manager permission: `tenantManager { moveTenantToStorage(tenantId, storage) }`, `getTenantMove(tenantId)` for its steps, progress, rounds, conflicts, error, waiting tasks and how long it catches up at least, `cancelTenantMove(tenantId, moveId)` until the switch, and `retryTenantMove(tenantId, moveId)` after a failure.

## Removing a storage

Tenants keep their storage's id in their settings, so a storage can't just disappear:

1. Mark it `retired` and deploy (or restart the standalone server). No new tenant can be placed on it from then on, and the tenants already on it keep running.
2. Clear its tenants off it, only once step 1 is live: before that, a new tenant can still land on it. Move those tenants to another storage (see "Moving a tenant to another storage"), or delete them.
3. Check that no tenant is left on it, then remove the declaration and deploy again. A tenant left behind stops working ("storage is not configured"). On AWS in production, an Aurora cluster is still protected: unprotect it by hand first. A PlanetScale or Supabase database is yours: Webiny never deletes its schema or roles.

Skipping step 1 is refused. On AWS, `EnsureStoragesNotRemoved` (a `CoreBeforeDeploy` hook, rendered by `ProjectAws`, compared with the `storages` core stack output) fails the deploy before Pulumi runs: "Storage `pg-eu` was removed but not retired." On standalone, the server records the declared storages in root's global key-value store at start and refuses to start with the same message. Neither checks whether tenants are left on a retired storage: that's up to the operator.

## Common errors

| Message                                                                              | Cause and fix                                                                                                                                             |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Your project config declares no main storage." (AWS)                                | Add `<Infra.Core.DynamoDb />`, also when the config has `<Infra.Core.OpenSearch enabled />`. Or, in a new project, mark one tenant storage with `default` |
| "No database configured. …" (standalone)                                             | Add a main storage, or, in a new project, mark one tenant storage with `default`                                                                          |
| "Your project config declares a main storage and a default tenant storage."          | Remove the main storage or the `default` prop. With data, keep the one the project runs on                                                                |
| "… marks more than one tenant storage with `default`."                               | Keep it on one. With data, on the storage root is on                                                                                                      |
| "Your project config retires its default storage."                                   | Remove `retired` from the storage marked with `default`                                                                                                   |
| "Moving the default storage isn't supported yet.", at a deploy or a standalone start | Root is on another storage. Make that one the default again, as the message says                                                                          |
| "The default storage's database was set up as …", at a standalone start              | The default storage's `id` or component changed. Declare it as it was                                                                                     |
| "The API was built with … as the default storage, but …", at a standalone start      | `WEBINY_TENANT_STORAGES` marks another default than the build. Set it from the same config                                                                |
| "Your project config declares more than one main storage."                           | Keep one `Infra.Core.*` database. A deployed project keeps the one it runs on                                                                             |
| "Cannot deploy without OpenSearch. …" or "Cannot deploy with OpenSearch. …"          | Put `<Infra.Core.OpenSearch enabled />` back, or remove it: a deployed project can't change it                                                            |
| "Must be the role's password."                                                       | The password's env var is empty or misspelled. Set it in `.env` or the CI's secrets                                                                       |
| "… both use the schema …" or "… both use the role …"                                 | Two storages share a schema or a role in one branch or project. Give each its own (step 2)                                                                |
| "… isn't a lowercase slug" or "… is longer than 20 characters"                       | Change the `id`, before any tenant runs on the storage                                                                                                    |
| "Storage `x` was removed but not retired."                                           | Put the declaration back with `retired`, deploy, clear its tenants, then remove it                                                                        |
| "Select a storage for tenant "x" before installing it!"                              | More than one storage is declared and the tenant names none. Pick one in its Storage field, or set `extensions.storage`                                   |
| "storage `x` is not configured" (`TenantStorageNotConfiguredError`), at runtime      | A tenant's `settings.storage` names a storage the deploy no longer declares. Declare it again                                                             |

## Quick Reference

```
Import:           import { Infra } from "webiny/extensions";
Default storage:  <Infra.Core.DynamoDb /> (AWS), <Infra.Core.PlanetScale>, <Infra.Core.Supabase> or <Infra.Core.AuroraPostgres />
                  Standalone only: <Infra.Core.Sqlite>, <Infra.Core.Postgres> or <Infra.Core.Pglite>
                  With OpenSearch: <Infra.Core.DynamoDb /> and <Infra.Core.OpenSearch enabled />
                  New project, no main storage: `default` on one tenant storage
Extra storages:   <Infra.Core.TenantStorage.PlanetScale | Supabase | AuroraPostgres | Postgres | Pglite>
Roles SQL:        node_modules/@webiny/planetscale/infra/planetscale-roles.sql
                  node_modules/@webiny/supabase/infra/supabase-roles.sql
Storage picker:   in the Tenant Manager by itself, with more than one storage declared
Deploy:           yarn webiny deploy
```

## Related Skills

- `webiny-infrastructure-extensions` -- VPC, regions, tags and the other `<Infra.*>` components
- `webiny-project-structure` -- Full `webiny.config.tsx` anatomy
- `webiny-local-development` -- Deploy commands, environments and watch mode
