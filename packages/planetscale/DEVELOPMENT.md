# @webiny/planetscale

Runs the Webiny API on a [PlanetScale Postgres](https://planetscale.com/postgres) database:
`<Infra.Core.PlanetScale />`, the same component with the same params in AWS projects (instead of an
Aurora cluster), in standalone projects (instead of a Postgres server of your own, see "Standalone
projects" below) and in Cloudflare projects (see "Cloudflare projects" below). `<Infra.Core.TenantStorage.PlanetScale>` adds a PlanetScale database as an
extra storage tenants can be placed on, next to any default storage (on AWS: DynamoDB, DynamoDB +
OpenSearch, Aurora or PlanetScale; in a standalone project: SQLite, Postgres, PGlite or PlanetScale; in
a Cloudflare project: PlanetScale).

Webiny creates no database, no RDS Proxy and needs no VPC. The API reaches the branch's host over
the internet, with TLS verified against Node.js's own roots (PlanetScale's certificates are Let's
Encrypt's, so there's no CA to ship):

- The API goes through the branch's **PgBouncer** (port 6432, transaction mode) as
  `webiny_app.<branch id>`, a role that only reads and writes rows.
- Every deploy's schema setup goes to the **database directly** (port 5432) as
  `webiny_migrator.<branch id>`, the role that owns the `webiny` schema.
- On AWS, the two roles' passwords live in two Secrets Manager secrets the deploy creates. No
  password is in a function's env.

Each database's tables live in a schema of its own (`schema`, default `webiny`), which every
connection sends as its `search_path` (`WEBINY_PG_SCHEMA`), with a role pair of its own. So one
PlanetScale branch can hold the default storage and tenant storages side by side.

Only **Postgres 18** is supported: PgBouncer keeps the `search_path` each client sends apart only
on Postgres 18 and later.

Everything that is specific to PlanetScale is in this package. The shared packages only know about
a Postgres database "the project connects to but Webiny doesn't create" (`ExternalPostgres` and
`ExternalTenantStorage` in `@webiny/project-extensions-aws` and `@webiny/project-aws`,
`CloudflarePostgres` and `CloudflareTenantStorage` in `@webiny/project-extensions-cloudflare`), and about
a SQL connection whose errors its own handlers judge (`SqlConnectionType` in `@webiny/api-core-sql`,
below). PgBouncer's errors are handled here, with no pooler or provider named in either.

## What's where

| File                                                    | What it does                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/PlanetScale.tsx`                                   | The `<Infra.Core.PlanetScale />` component: the default storage. On AWS it renders `ExternalPostgres` (the `pg` database setup, the Postgres handlers, knex + pg in the api bundles) and the deploy steps (`PlanetScaleHooks`); in a standalone project `PlanetScaleStandalone`; in a Cloudflare project `PlanetScaleCloudflare`; in all `<HeadlessCmsPg />` and `<AcoPg />`. It imports no Pulumi. |
| `src/TenantStoragePlanetScale.tsx`                      | The `<Infra.Core.TenantStorage.PlanetScale>` component: an extra storage. On AWS it renders `ExternalTenantStorage` (its id, label and size for the deploy's shared storage checks and guard) and the deploy steps; in a standalone project `TenantStoragePlanetScaleStandalone`; in a Cloudflare project `TenantStoragePlanetScaleCloudflare`; in all `<HeadlessCmsPg />` and `<AcoPg />`.         |
| `src/PlanetScaleHooks.tsx`                              | The AWS deploy steps below, which both components render. Each step reads every PlanetScale database of the config; the project SDK registers a step several components name once. No build or watch step: there's no CA to copy.                                                                                                                                                                   |
| `src/params.ts`                                         | Both components' params (the connection params they share, `schema` included), their defaults, the two ports and the default pool sizes.                                                                                                                                                                                                                                                            |
| `src/definitions.ts`                                    | Registers both components with the project SDK (`<ExtensionDefinitions>`). Reading a rendered type back without its definition fails, so the deploy steps can't run with no settings.                                                                                                                                                                                                               |
| `src/PlanetScaleConnectionType.tsx`                     | What both components render so a storage's connections ask only PlanetScale's error handlers: the storage's `SqlConnectionType/<storage id>` build param and the API extension below. The same for every hosting type.                                                                                                                                                                              |
| `src/api/`                                              | The API's runtime code (imported from `@webiny/planetscale/api/index.js`, not the package's index): the `PlanetScaleConnectionErrorHandler` abstraction, Webiny's `PgBouncerConnectionErrorHandler`, and `PlanetScaleConnectionErrors`, the API extension that registers the `planetscale` connection type and that handler.                                                                        |
| `src/infra/`                                            | Deploy-time code. Each file is loaded by path, by the deploy step it hooks into, so a project without PlanetScale loads none of it.                                                                                                                                                                                                                                                                 |
| `src/infra/PlanetScaleApiPulumi.ts`                     | `ApiPulumi`: the api app's Pulumi part. It creates two secrets per database, gives every API function the default's PgBouncer env, adds each storage's entry to the tenant storages' secret (`addTenantStorageEntries`), lets the API role read only the app roles' secrets, and gives the schema setup a role of its own that can read every secret, the Aurora clusters' included.                |
| `src/infra/PlanetScaleConfig.ts`                        | A database's params with their defaults filled in, its `WEBINY_PG_*` env for the functions (`toLambdaEnv`), the schema setup (`toSchemaSetupEnv`) and a standalone server (`toStandaloneEnv`), what a Cloudflare project declares (`toCloudflareDatabase`), and a storage's entry in the tenant storages' secret (`PlanetScaleTenantStorage.toEntry`).                                              |
| `src/infra/PlanetScaleSecrets.ts`                       | A database's two Secrets Manager secrets: `planetscale-app-pg` and `planetscale-migrator-pg`, a storage's prefixed with `storage-<id>-`, stored encrypted in the Pulumi state.                                                                                                                                                                                                                      |
| `src/infra/ValidatePlanetScaleBeforeCoreDeploy.ts`      | `CoreBeforeDeploy`: refuses `<Infra.Core.PlanetScale />` with OpenSearch or blue-green deployments, and any two PlanetScale databases in one branch and schema, or one role pair in two schemas. A second main storage is refused by `@webiny/project-aws`, for every main storage alike.                                                                                                           |
| `src/infra/ValidatePlanetScaleBeforeApiDeploy.ts`       | `ApiBeforeDeploy`: the same checks, for `deploy api` on its own.                                                                                                                                                                                                                                                                                                                                    |
| `src/infra/PlanetScaleDatabases.ts`                     | The project's PlanetScale databases and their refusal of two in one branch and schema, or one role pair in two schemas (`assertApart`), which the AWS deploy checks and the standalone and Cloudflare checks run.                                                                                                                                                                                   |
| `src/infra/planetscale-roles.sql`                       | The one-time setup of a schema and its role pair (below).                                                                                                                                                                                                                                                                                                                                           |
| `src/standalone/PlanetScaleStandalone.tsx`              | `<Infra.Core.PlanetScale />` in a standalone project: `<Infra.Core.Postgres>` on PgBouncer as the app role, with TLS, plus the schema, the pool size and the schema setup's own connection (`WEBINY_PG_SETUP_*`) as env vars. No deploy steps.                                                                                                                                                      |
| `src/standalone/TenantStoragePlanetScaleStandalone.tsx` | `<Infra.Core.TenantStorage.PlanetScale>` in a standalone project: `<Infra.Core.TenantStorage.Postgres>` on PgBouncer as the storage's app role, with TLS, its `schema`, and its schema setup's own connection (`setup`) directly as its migrator. No deploy steps.                                                                                                                                  |
| `src/standalone/PlanetScaleStandaloneHooks.tsx`         | The standalone steps both components render: `ValidatePlanetScaleBeforeApiWatch` and `ValidatePlanetScaleBeforeApiBuild`, which run `PlanetScaleDatabases.assertApart` before the server is watched or built. Both components render them in a Cloudflare project too.                                                                                                                              |
| `src/cloudflare/PlanetScaleCloudflare.tsx`              | `<Infra.Core.PlanetScale />` in a Cloudflare project: it declares the database with `CloudflarePostgres` (`@webiny/project-extensions-cloudflare`), which turns it into the settings of the API and of the setup Worker, and renders the checks above.                                                                                                                                              |
| `src/cloudflare/TenantStoragePlanetScaleCloudflare.tsx` | `<Infra.Core.TenantStorage.PlanetScale>` in a Cloudflare project: the same with `CloudflareTenantStorage`.                                                                                                                                                                                                                                                                                          |
| `src/cloudflare/PlanetScaleRegion.ts`                   | Reads the database's cloud region from its host, as Cloudflare names it (`aws:eu-central-1`).                                                                                                                                                                                                                                                                                                       |
| `__tests__/planetscale.test.tsx`                        | What `<Infra.Core.PlanetScale />` renders and deploys on AWS, without AWS.                                                                                                                                                                                                                                                                                                                          |
| `__tests__/tenantStorages.test.tsx`                     | What `<Infra.Core.TenantStorage.PlanetScale>` renders and deploys next to each kind of default, without AWS.                                                                                                                                                                                                                                                                                        |
| `__tests__/connectionErrors.test.tsx`                   | PgBouncer's errors through PlanetScale's handler, the build param each storage adds, and the functions' env left as it was.                                                                                                                                                                                                                                                                         |
| `__tests__/standalone.test.tsx`                         | What both components render in a standalone project, the connections the server opens with them, and the standalone checks.                                                                                                                                                                                                                                                                         |
| `__tests__/cloudflare.test.tsx`                         | What both components declare in a Cloudflare project, the settings the API and the setup Worker get from it, and the checks before the build.                                                                                                                                                                                                                                                       |
| `__tests__/PlanetScaleRegion.test.ts`                   | The region read from AWS, Google Cloud and Azure hosts.                                                                                                                                                                                                                                                                                                                                             |
| `../api-composition-cloudflare/__tests__/storage/`      | `planetScaleSettings.test.ts` and `planetScaleErrors.test.ts` run the API and the setup Worker with what the components render: who logs in where, and PgBouncer's errors.                                                                                                                                                                                                                          |
| `../api-composition-aws-pg/__tests__/planetscale/`      | `livePlanetScale.test.ts`: opt-in tests that run the API's Lambda handler against a real PlanetScale branch, skipped unless `WEBINY_TEST_PLANETSCALE` is set (below). They live in `@webiny/api-composition-aws-pg`, whose handler they drive: this package can't depend on that one, because it would make a cycle in the workspace graph.                                                         |

### How the schema setup connects

The schema-setup function runs Webiny's own handler, in its root container, where an API extension
can't reach. So the setup's connection comes from env vars that `@webiny/api-composition-aws-pg`
reads for any database: `WEBINY_PG_SETUP_PORT`, `WEBINY_PG_SETUP_USER` and
`WEBINY_PG_SETUP_SECRET_ARN` replace the API's port, user and secret for the setup only. The setup
needs the direct connection because it holds one session for its whole run (DDL and a session-level
lock), which PgBouncer in transaction mode doesn't keep. Because the setup then logs in as another
role than the API's, it leaves the roles' settings alone. This package only sets those env vars
(`PlanetScaleConfig.toSchemaSetupEnv`).

A standalone server runs the setup itself when it starts. `createPgStorage` (`@webiny/api-storage-pg`)
reads `WEBINY_PG_SETUP_HOST`, `_PORT`, `_USER` and `_PASSWORD` for the default storage, opens the
setup's own connection with them in place of the storage's, and closes it when the setup is done. An
extra storage takes the same names from its entry in `WEBINY_TENANT_STORAGES`, which
`<Infra.Core.TenantStorage.Postgres>`'s `setup` param fills. In a standalone project this package sets
them (`PlanetScaleConfig.toStandaloneEnv` for the default, `setup` for a storage).

On Cloudflare the setup Worker runs the setup, and it alone gets `WEBINY_PG_SETUP_*`.
`CloudflareDatabases` (`@webiny/project-extensions-cloudflare`) gives the API and the setup Worker
settings of their own, and each its own version of `WEBINY_TENANT_STORAGES`, so the API never sees a
migrator's password.

Before either setup creates anything, it checks that the configured schema exists and is the
session's `current_schema()` (`assertSetupSchema` in `@webiny/api-storage-pg`).

### PgBouncer's errors

A connection's errors are judged the way an event's handlers are found: each connection names its
own handler abstraction, and asks only that one.

- Each PlanetScale storage adds a build param, `SqlConnectionType/<storage id>` = `planetscale`
  (`default` for the default storage), which is written into the API's code. The schema setup's
  connection belongs to the same storage, so it reads the same param.
- Both components also add an API extension (`src/api/PlanetScaleConnectionErrors.ts`), a plain one,
  as any feature's. It registers the `planetscale` connection type, whose handler abstraction is
  `PlanetScaleConnectionErrorHandler`, and Webiny's handler of it, `PgBouncerConnectionErrorHandler`.
- Extensions register per request, but the connections are built once per process, in the API's
  root container. So at start, right after the storages register, the API registers a request's
  services, extensions included, in one throwaway child of the root (the same one the CORS allowed
  headers are read from), and hands each storage's connection the handlers of its type from there
  (`attachSqlConnectionErrorHandlers` in `@webiny/api-core-sql`). In a standalone project that is
  before the schema setup at start, so its connection errors reach the handlers too.
- When a read or a transaction fails, the retry (`withPgConnectionRetry` in `@webiny/api-storage-pg`)
  asks the handlers of its storage's type first: `retry`, `fail` or no opinion, with `fail` beating
  `retry`. Then Postgres's own rules decide. A Supabase or Aurora storage in the same project never
  asks PlanetScale's handlers, and the other way round.
- A storage whose param names a type nobody registered stops the API at startup, naming both.
- Handlers are built once, at start, in that throwaway container, which has no tenant and no
  identity. A handler may depend only on root services: one that needs a tenant or an identity
  can't be built there, and stops the start with a message saying so.

`PgBouncerConnectionErrorHandler` retries three of PgBouncer's errors for up to 15 s, matched on
their message, because all of them use the code `08P01`, which PgBouncer also uses for a wrong
password:

- `no more connections allowed (max_client_conn)`: the client limit (below). Logged as the pooler's
  client limit, like Supabase's `EMAXCONN`.
- `server login has been failing, cached error: …`: PgBouncer's own login to the database failed a
  moment ago (e.g. the database was full). Clears within seconds. Not retried when the cached error
  is a failed password.
- `server conn crashed?`: the database connection behind the client was lost (a restart or a
  failover). The transaction is retried, after the usual check of whether its commit landed.

A wrong password (`08P01 SASL authentication failed`), `query_wait_timeout` (the client already
waited 120 s) and `53300` aren't retried.

A project adds its own handler to PlanetScale's connections as it would an event handler: implement
`PlanetScaleConnectionErrorHandler` (`@webiny/planetscale/api/index.js`) and register it with a
plain API extension. It may depend only on root services (see above).

```ts
// extensions/api/MyPlanetScaleErrors.ts
import { PlanetScaleConnectionErrorHandler } from "@webiny/planetscale/api/index.js";

class MyPlanetScaleErrors implements PlanetScaleConnectionErrorHandler.Interface {
  handle({ error }: PlanetScaleConnectionErrorHandler.Context) {
    // Return { action: "retry" }, { action: "fail" }, or undefined for no opinion.
    return undefined;
  }
}

export default PlanetScaleConnectionErrorHandler.createImplementation({
  implementation: MyPlanetScaleErrors,
  dependencies: []
});
```

```tsx
// webiny.config.tsx
<Api.Extension src={"/extensions/api/MyPlanetScaleErrors.ts"} />
```

## Setting a project up

### 1. Create the database and the default role

1. Create a **Postgres 18** database at https://app.planetscale.com, in the region of your AWS
   project (`eu-central` is AWS eu-central-1). The smallest size (PS-5, single node) is enough to try
   Webiny on AWS or standalone; there's no free plan. For a Cloudflare project take a PS-10 or larger
   (see "Cloudflare projects").
2. On the database's **Connect** page, create the default role (`postgres`) and keep its password:
   it's shown once. Its user is `postgres.<branch id>`; the part after the dot is the **branch id**,
   and the host (e.g. `aws-eu-central-1-2.pg.psdb.cloud`) is on the same page.

### 2. Create the roles, once

Run `src/infra/planetscale-roles.sql` (in the published package: `infra/planetscale-roles.sql`) once
per storage, as `postgres`, on the direct connection (port 5432), with any client that can run a `do`
block. Copy it out of `node_modules` and set the five values at its top first: the schema, the two
role names and their passwords. It refuses to run while the password placeholders are still in it.
With psql 17 or later (`sslnegotiation` is new in 17), in the form PlanetScale's docs give:

```sh
cp node_modules/@webiny/planetscale/infra/planetscale-roles.sql /tmp/webiny-roles.sql
# edit the five values at the top of /tmp/webiny-roles.sql, then:
psql 'host=<host> port=5432 user=postgres.<branch id> dbname=postgres sslnegotiation=direct sslmode=verify-full sslrootcert=system' \
  -f /tmp/webiny-roles.sql
rm /tmp/webiny-roles.sql
```

With its defaults it creates:

- `webiny_migrator`, which owns the `webiny` schema, with no statement timeout;
- `webiny_app`, which may only read and write rows, with a 30 s statement timeout, a 5 s lock
  timeout and a 60 s idle-in-transaction timeout;
- `grant webiny_migrator to postgres`, which `postgres` needs to create the schema in the migrator's
  name.

PlanetScale shows roles created with SQL as **unmanaged**: they aren't listed on the dashboard and
don't expire. Both log in on either port as `<role>.<branch id>`. The script can be run again: it
creates what's missing and sets the two passwords each time. The deploy never connects as `postgres`
and never changes a role's settings.

### 3. Cap PgBouncer's database connections

PgBouncer opens up to 20 database connections **per role**, with no cap across roles. On a PS-5 or a
PS-10 (25 connections, 3 reserved, 4 taken by PlanetScale's own sessions) a burst of API requests
takes every free connection and keeps it idle for up to 10 minutes. During that time the schema setup,
and so a deploy or a standalone start, is refused with `53300` (too many connections). Cap them, once
per branch:

- on the dashboard: **Clusters**, the branch, the **Parameters** tab, PgBouncer's
  `max_db_connections` = `15`, then **Queue parameter changes** and **Apply changes**; or
- with the PlanetScale CLI:

  ```sh
  pscale branch resize <database> <branch> --parameters pgbouncer.max_db_connections=15
  pscale branch parameters <database> <branch>   # to read it back
  ```

The change takes effect in about half a minute, with no restart. **15 suits PS-5 and PS-10**, which
both start with 25 connections. On a larger database, or after raising `max_connections`, set it to
`max_connections`, minus the 3 reserved, minus PlanetScale's own sessions (as `postgres`:
`select usename, count(*) from pg_stat_activity group by 1`), minus 4 more to leave free.
Check it again after every resize. The cap covers every role through PgBouncer, so tenant storages
on the same branch share it; a tenant storage on a branch of its own needs its own cap.

Webiny can't set or read this itself: PgBouncer's settings aren't reachable over SQL, only with a
PlanetScale login or service token. `create-webiny-project` doesn't ask about it; its next steps
include it.

### 4. Add the component

```tsx
<Infra.Core.PlanetScale
  host="aws-eu-central-1-2.pg.psdb.cloud"
  branchId="abc123def456"
  appPassword={process.env.PLANETSCALE_APP_PASSWORD!}
  migratorPassword={process.env.PLANETSCALE_MIGRATOR_PASSWORD!}
/>
```

Optional: `database` (default `postgres`), `schema` (`webiny`), `appRole` (`webiny_app`),
`migratorRole` (`webiny_migrator`), `region` (Cloudflare projects only, see "Region and network") and
`poolSize`, the web function's pool (default 8; the plain Lambda functions keep 1; on Cloudflare each
API object's pool, default 5). A larger pool doesn't serve requests faster on a small database: PgBouncer
runs them all on the database connections the cap allows.

> **Never pass a password in a variable whose name starts with `WEBINY_`.** The deploy copies every
> `WEBINY_*` variable of its shell into the env of every API function, where anyone who can view the
> functions reads it.

Deploy as usual: `yarn webiny deploy`. The core app gets no database; the api app's deploy creates
the secrets and runs the schema setup, which creates Webiny's tables in the schema.

A new project can start this way: `create-webiny-project` offers **Postgres (PlanetScale)**. Its
`webiny.config.tsx` reads the four settings from `PLANETSCALE_HOST`, `PLANETSCALE_BRANCH_ID`,
`PLANETSCALE_APP_PASSWORD` and `PLANETSCALE_MIGRATOR_PASSWORD`, and it prints the steps above
instead of offering to deploy right away.

### 5. Tenant storages (optional)

`<Infra.Core.TenantStorage.PlanetScale>` adds a PlanetScale database tenants can be placed on, next to any
default storage. It takes `id`, `label` and `retired`, as every tenant storage does, and the same
connection params as `<Infra.Core.PlanetScale />` except `poolSize`: every function gives each storage the
default storage's pool.

```tsx
<Infra.Core.TenantStorage.PlanetScale
  id="s1"
  label="PlanetScale S1"
  host="aws-eu-central-1-2.pg.psdb.cloud"
  branchId="abc123def456"
  schema="webiny_s1"
  appRole="webiny_s1_app"
  migratorRole="webiny_s1_migrator"
  appPassword={process.env.PLANETSCALE_S1_APP_PASSWORD!}
  migratorPassword={process.env.PLANETSCALE_S1_MIGRATOR_PASSWORD!}
/>
```

- **One schema and one role pair per storage.** Run `planetscale-roles.sql` once for each, with its
  schema and role names. A storage can live on the same branch as the default (another schema) or on
  a branch of its own (another host and branch id, and its own PgBouncer cap). Each app role can only
  use its own schema, so one storage's password can't reach another storage's data.
- **The deploy check refuses** two PlanetScale databases in the same branch and schema, and one role
  pair used for two schemas: either would mix tenants' data.
- **One default storage, tenant storages of any provider.** A project has one default storage
  (`<Infra.Core.PlanetScale />`, `<Infra.Core.Supabase />`, `<Infra.Core.AuroraPostgres />` or
  DynamoDB); two of them are refused. Tenant storages of PlanetScale, Supabase and Aurora may sit
  next to it and next to each other, on AWS and in standalone. On AWS the schema-setup function
  reads every provider's passwords through one IAM role, which the providers share.
- **On AWS the storages' connections live in one Secrets Manager secret,** without their passwords.
  The API's functions get only its ARN and version in their env, and read it once at cold start. A
  deploy that changes the list updates the functions too, so none keeps the old one.
- **About 38 PlanetScale and Supabase storages fit in one project on AWS.** AWS allows 10,240
  characters of inline policy per role, and the shared role names two secrets for each of them. The
  deploy refuses a longer list before it creates anything.
- With more than one storage declared, root's Tenant Manager asks for the storage of every new tenant.
  It preselects none, and a tenant without one can't be installed. A tenant's own record stays in the
  default storage; its data goes to its storage's schema.
- Retire a storage (`retired`) before removing its declaration: the deploy refuses to go on when a
  storage that wasn't retired disappears.

### 6. Watching the API

`yarn webiny watch api` works on AWS, with nothing of this package's in it. The forwarded requests run
on your machine with the deployed functions' env, and reach PgBouncer over the internet (see IP
restrictions below). They read the app role's password from its secret with the deployed function's AWS
credentials, which come with that env. The watch session itself reads the tenant storages' secret, with
your AWS credentials, so those need `secretsmanager:GetSecretValue` on it.
Expect each query to take a round trip to the database's region. As with every watch session,
redeploy the api app (`yarn webiny deploy api`) when you're done: the deployed functions are
forwarders until then.

### 7. Standalone projects

`<Infra.Core.PlanetScale />` and `<Infra.Core.TenantStorage.PlanetScale>` work in a standalone project with the
same params and the same roles as on AWS. `<Infra.Core.PlanetScale />` takes the place of
`<Infra.Core.Postgres>`, `<Infra.Core.Pglite>` or `<Infra.Core.Sqlite>`; a PlanetScale tenant storage works next to
any of them. Don't render `<Infra.Core.Postgres>` next to it: both are the server's one Postgres
connection, and the later wins.

- The server's requests go through PgBouncer (6432) as `<appRole>.<branch id>`, with a pool of
  `poolSize` (default 8); a tenant storage's as its own app role.
- When the server starts (`webiny-standalone watch`, `serve`), it runs each database's schema setup
  on the direct connection (5432) as its `<migratorRole>.<branch id>`, then closes that connection.
  Each start checks every table, so from far away it adds several seconds.
- Before a setup creates anything, it checks the database's schema exists and is the one its session
  creates tables in.
- Before the server is watched or built, the same checks as the AWS deploy's refuse two PlanetScale
  databases in one branch and schema, one role pair in two schemas, and `<Infra.Core.PlanetScale />`
  next to `<Infra.Core.Supabase />`.
- TLS is verified against Node.js's own roots, as on AWS.
- There are no secrets: the passwords go into the server's env (a tenant storage's into its
  `WEBINY_TENANT_STORAGES` entry), as `<Infra.Core.Postgres>`'s does. Read them from env vars, as on AWS.
- Run `planetscale-roles.sql` and cap PgBouncer once per database, as for AWS. A standalone server
  and an AWS environment can share a branch, each in a schema of its own with its own role pair; the
  cap is then shared too.

A new standalone project can start this way too: `create-webiny-project` offers **Postgres
(PlanetScale)** for standalone projects. Its `webiny.config.tsx` renders `<Infra.Core.PlanetScale />` from
the same four `PLANETSCALE_*` variables as the AWS template, and it prints the same setup steps,
ending with `yarn dev`.

In this monorepo, `WEBINY_DB=planetscale yarn webiny-standalone watch` renders it from the four
`PLANETSCALE_*` variables, plus `PLANETSCALE_SCHEMA`, `PLANETSCALE_APP_ROLE` and
`PLANETSCALE_MIGRATOR_ROLE` when they're set (`webiny.config.standalone.tsx`), e.g. to run the local
server in a schema of its own on a branch an AWS environment also uses.
`WEBINY_DB=planetscale yarn webiny deploy` renders it in the AWS config (`webiny.config.aws.tsx`).

### 8. Cloudflare projects

Both components work in a Cloudflare project with the same params and the same roles. There is no
command yet that deploys a Cloudflare project: the components declare the databases, and the deploy
that reads them isn't built.

- Use a **PS-10 or larger**. It has twice the CPU and memory of a PS-5, and it's the size Webiny on
  Cloudflare was tested on. It starts with the same 25 database connections, so it needs the cap of
  step 3 just as much.
- Measured on a single-node PS-10 in Frankfurt, with 50 content models and the cap at 15: one query
  took 2 to 3 ms and a publish about 205 ms inside the Worker. 20 requests at once used at most 19 of
  the 25 connections, and 20 during a deploy, with no failed request.
- The API connects straight to PgBouncer (6432) as `<appRole>.<branch id>`, without Hyperdrive. Each
  API object keeps a pool of `poolSize` connections (default 5), one pool per storage. Every storage
  gets the default storage's pool size.
- The setup Worker runs each database's schema setup on the direct connection (5432) as its
  `<migratorRole>.<branch id>`. Only that Worker gets the migrators' users and passwords.
- The API runs next to the default storage's database (see "Region and network").
- The passwords, and the whole `WEBINY_TENANT_STORAGES` list, are declared as secrets, apart from the
  plain variables.
- Before the API is built, the project refuses pools that don't fit PgBouncer's client limit (see
  "Size for the connection limits") and a default storage whose region it can't tell. Before it's
  watched or built, it also refuses two PlanetScale databases in one branch and schema, and one role
  pair in two schemas.
- Run `planetscale-roles.sql` and cap PgBouncer once per database, as for AWS.

### The live tests

`packages/api-composition-aws-pg/__tests__/planetscale/livePlanetScale.test.ts` drives the API's
Lambda handler against a real branch, with the env `<Infra.Core.PlanetScale />` deploys and nothing
injected: the schema setup as the migrator on 5432 (twice, the second changing nothing), then
install, CMS and ACO requests as the app role through PgBouncer with no DDL, and a wrong password
failing at once. It's skipped unless `WEBINY_TEST_PLANETSCALE` is set:

```sh
WEBINY_TEST_PLANETSCALE=1 \
PLANETSCALE_HOST=... PLANETSCALE_BRANCH_ID=... \
PLANETSCALE_SCHEMA=webiny_live PLANETSCALE_APP_ROLE=webiny_live_app PLANETSCALE_MIGRATOR_ROLE=webiny_live_migrator \
PLANETSCALE_APP_PASSWORD=... PLANETSCALE_MIGRATOR_PASSWORD=... \
yarn test packages/api-composition-aws-pg/__tests__/planetscale/livePlanetScale.test.ts
```

Give it a schema and role pair of its own (`planetscale-roles.sql`): it refuses to start on a schema
that holds tables, and drops what it created when it ends. `WEBINY_TEST_PLANETSCALE_REPORT=<file>`
writes what it observed there, without passwords.

## Operating it

### Size for the connection limits

Two limits apply, and on a small database the second binds:

- **PgBouncer's client limit:** 400 clients (`max_client_conn`; PlanetScale's docs say 100, the
  setting is 400). The next client gets `FATAL 08P01 no more connections allowed (max_client_conn)`,
  which Webiny retries for up to 15 s and logs as the pooler's client limit. Count the clients like
  this:

  ```
  plain function environments × 1 + web function environments × poolSize + vanished clients ≤ 400
  ```

  An idle or frozen Lambda environment keeps its connection, so count every environment that existed
  recently. A client that vanished without closing its connection loses its slot within about a
  minute. Leave headroom for a deploy, when old and new function versions hold connections together.

  On Cloudflare, count API objects instead. There are 3 by default (`WEBINY_API_OBJECT_COUNT`, 1 to
  12), plus one for background tasks. During a deploy the old and the new ones can run together:

  ```
  each storage:         (API objects + 1) × 2 × poolSize   (40 by default)
  the default storage:  + poolSize + 12                    (17 by default)
  each other storage:   + 1
  ```

  The second line is the setup Worker: its own pool, and up to 12 objects it starts to find the ones
  closest to the database. The third is its check that the root tenant isn't on another storage, which
  reads each one once. So one storage can use up to 57 clients, and each further storage on the same
  branch 41 more. The project adds up the storages that share a branch, and refuses to build the
  API when they could pass 400. It doesn't count other projects that use the same branch.

- **The database's connections:** at most `max_db_connections` (step 3) for every role through
  PgBouncer together. Requests beyond that wait in PgBouncer, with no error, for up to 120 s
  (`query_wait_timeout`); a request that waits longer fails. Measured on PS-5 with the cap at 15: two
  busy environments used all 15, and no request failed. If requests start waiting, resize the
  database and raise the cap. On a PS-10, `max_connections` can also go from 25 up to 100
  (`pgconf.max_connections`), which restarts the database.

**Restart the database outside busy hours.** Changing `max_connections` on a single-node PS-10 took the
database away for about 2 seconds, but PgBouncer held every client for about 30. On Cloudflare an API
object stops waiting for an answer to start after 30 seconds, so the requests running at that moment
got a 504, which the API Worker logs with the state of its pools. The next ones worked again without
any action. The limit doesn't stop the work itself, so a write that got a 504 may still complete:
check before you repeat it. Connections cut without a restart failed none of 6,535 requests.

PlanetScale may end connections held for more than 24 hours. Webiny's connections recover from a lost
connection on their next query, so this needs nothing from you.

### Change a role's settings

The roles carry their timeouts (`ALTER ROLE ... SET`), which apply through PgBouncer. A changed
setting only reaches database connections that start after the change, and PgBouncer keeps reusing the
old ones. So after changing one, end the role's idle connections, as `postgres`:

```sql
alter role webiny_app set statement_timeout = '30s';
select pg_terminate_backend(pid) from pg_stat_activity
where usename = 'webiny_app' and state = 'idle';
```

Clients don't notice: their next query goes to a fresh connection. Never set `idle_session_timeout`
on a role behind PgBouncer: in transaction mode it only churns PgBouncer's connections.

### Rotate a password

1. Run `planetscale-roles.sql` again with the new password (or, as `postgres`,
   `alter role webiny_app password '...';`).
2. On AWS, set the new value in the variable the config reads (e.g. `PLANETSCALE_APP_PASSWORD`) and
   deploy the api app: the deploy updates the role's secret. In a standalone project, restart the
   server with the new value.

Between the two steps, new connections are refused. On AWS the functions don't recover from that by
themselves right away: PgBouncer reports a wrong password as `08P01`, not `28P01`, so the functions
don't recognise it as a refused login and read the secret again only after 5 minutes. Keep the window
short and outside busy hours; connections already open keep working. Rotating the migrator's password
affects only the next deploy's schema setup. This order wasn't tested end to end.

### Region and network

- Put the database in the AWS region of the Webiny project (`<Infra.Aws.DefaultRegion>`): every query
  pays the round trip between them.
- On Cloudflare the API runs next to the default storage's database. The region is read from the host:
  `aws-eu-central-1-2.pg.psdb.cloud` is `aws:eu-central-1`. Google Cloud and Azure hosts are read the
  same way (`gcp-…`, `azure-…`), but PlanetScale doesn't document their form and no real one was
  tried. When the host doesn't tell, set `region`, e.g. `region="gcp:us-east4"`; it also wins over the
  host. Without either, the API isn't built. A tenant storage in another region works, but each of its
  queries pays the round trip.
- The host has IPv4 addresses only, which Lambda functions outside a VPC reach. Inside a VPC
  (production environments) they reach it through the VPC's NAT gateways. A VPC deploy wasn't tested.
- PlanetScale's **IP restrictions** only fit when the functions have fixed outgoing addresses, i.e. a
  VPC with NAT gateways and their Elastic IPs; `webiny watch api` and a standalone server also need
  your machine's address allowed. AWS PrivateLink wasn't tried.

## Not supported yet

- **Deploying a Cloudflare project.** The components are ready for it, the deploy isn't.
- **Postgres 17.** Only 18 keeps each client's `search_path` apart behind PgBouncer.
- **A dedicated PgBouncer** (PlanetScale's paid add-on, reached as `<role>.<branch id>|<name>`).
  Webiny uses the PgBouncer every branch has.
- **Webiny setting PgBouncer's `max_db_connections` itself**, on deploy or on a local start. It's set
  by hand (step 3).
- Moving a tenant's or a project's data between storages. Switching the default storage (e.g. from
  `<Infra.Core.AuroraPostgres />` to `<Infra.Core.PlanetScale />`) is allowed: the deploy warns that no data is
  moved. The switch between DynamoDB and Postgres is refused.
