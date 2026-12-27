# @webiny/supabase

Runs the Webiny API on a [Supabase](https://supabase.com) Postgres database:
`<Infra.Core.Supabase />`, the same component with the same params in AWS projects (instead of an
Aurora cluster) and in standalone projects (instead of a Postgres server of your own, see
"Standalone projects" below). `<Infra.Core.TenantStorage.Supabase>` adds a Supabase database as an extra
storage tenants can be placed on, next to any default storage (on AWS: DynamoDB, DynamoDB +
OpenSearch, Aurora or Supabase; in a standalone project: SQLite, Postgres, PGlite or Supabase).

Webiny creates no database, no RDS Proxy and needs no VPC. The API's Lambda functions reach the
project's shared pooler (Supavisor) over the internet, with TLS verified against Supabase's root CA:

- The API's functions go through the **transaction pooler** (port 6543) as `webiny_app.<ref>`, a
  role that only reads and writes rows.
- Every deploy's schema setup goes through the **session pooler** (port 5432) as
  `webiny_migrator.<ref>`, the role that owns the `webiny` schema.
- The two roles' passwords live in two Secrets Manager secrets the deploy creates. No password is
  in a function's env.

Each database's tables live in a schema of its own (`schema`, default `webiny`), which every
connection sends as its `search_path` (`WEBINY_PG_SCHEMA`), with a role pair of its own. So one
Supabase project can hold the default storage and tenant storages side by side.

Everything that is specific to Supabase is in this package. The shared packages only know about a
Postgres database "the project connects to but Webiny doesn't create" (`ExternalPostgres` and
`ExternalTenantStorage` in `@webiny/project-extensions-aws` and `@webiny/project-aws`), and about
a SQL connection whose errors its own handlers judge (`SqlConnectionType` in `@webiny/api-core-sql`),
with no Supabase in either.

Supavisor's client-limit error (`EMAXCONN`, below) is handled here. Each Supabase storage adds a
build param, `SqlConnectionType/<storage id>` = `supabase` (`default` for the default storage), and
both components add a plain API extension that registers the `supabase` connection type and its
handler, `SupavisorConnectionErrorHandler`. At start, right after the storages register, the API reads
them from a throwaway child of its root with a request's registration (the one the CORS allowed
headers are read from) and hands them to each storage's connection. A Supabase storage's
connections, the schema setup's included, ask only `SupabaseConnectionErrorHandler`'s handlers, the
way an event asks only its own handler abstraction; then Postgres's own rules decide. A project adds
its own handler by implementing `SupabaseConnectionErrorHandler` (`@webiny/supabase/api/index.js`)
and registering it with `<Api.Extension src={...} />`. Handlers are built once, at start, with no
tenant and no identity, so a handler may depend only on root services.

## What's where

| File                                                 | What it does                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/Supabase.tsx`                                   | The `<Infra.Core.Supabase />` component: the default storage. It renders `ExternalPostgres` (the `pg` database setup, the Postgres handlers, knex + pg in the api bundles), the deploy steps (`SupabaseHooks`), `<HeadlessCmsPg />` and `<AcoPg />`. It imports no Pulumi.                                                                                                                    |
| `src/TenantStorageSupabase.tsx`                      | The `<Infra.Core.TenantStorage.Supabase>` component: an extra storage. It renders `ExternalTenantStorage` (its id, label and size for the deploy's shared storage checks and guard), the deploy steps, `<HeadlessCmsPg />` and `<AcoPg />`.                                                                                                                                                   |
| `src/SupabaseHooks.tsx`                              | The deploy steps below, which both components render. Each step reads every Supabase database of the config; the project SDK registers a step several components name once.                                                                                                                                                                                                                   |
| `src/params.ts`                                      | Both components' params (the connection params they share, `schema` included), their defaults, and the pooler's ports.                                                                                                                                                                                                                                                                        |
| `src/definitions.ts`                                 | Registers both components with the project SDK (`<ExtensionDefinitions>`). Reading a rendered type back without its definition fails, so the deploy steps can't run with no settings.                                                                                                                                                                                                         |
| `src/SupabaseConnectionType.tsx`                     | What both components render so a storage's connections ask only Supabase's error handlers: the storage's `SqlConnectionType/<storage id>` build param and the API extension below.                                                                                                                                                                                                            |
| `src/api/`                                           | The API's runtime code (imported from `@webiny/supabase/api/index.js`, not the package's index): the `SupabaseConnectionErrorHandler` abstraction, Webiny's `SupavisorConnectionErrorHandler` (`EMAXCONN`, retried and logged as the pooler's client limit), and `SupabaseConnectionErrors`, the API extension that registers the `supabase` connection type and that handler.                |
| `src/infra/`                                         | Deploy-time code. Each file is loaded by path, by the deploy step it hooks into, so a project without Supabase loads none of it.                                                                                                                                                                                                                                                              |
| `src/infra/SupabaseApiPulumi.ts`                     | `ApiPulumi`: the api app's Pulumi part. It creates two secrets per database, gives every API function the default's transaction-pooler env, adds each storage's entry to the tenant storages' secret (`addTenantStorageEntries`), lets the API role read only the app roles' secrets, and gives the schema setup a role of its own that can read every secret, the Aurora clusters' included. |
| `src/infra/SupabaseConfig.ts`                        | A database's params with their defaults filled in, its `WEBINY_PG_*` env for the functions (`toLambdaEnv`) and the schema setup (`toSchemaSetupEnv`), and a storage's entry in the tenant storages' secret (`SupabaseTenantStorage.toEntry`).                                                                                                                                                 |
| `src/infra/SupabaseSecrets.ts`                       | A database's two Secrets Manager secrets: `supabase-app-pg` and `supabase-migrator-pg`, a storage's prefixed with `storage-<id>-`, stored encrypted in the Pulumi state.                                                                                                                                                                                                                      |
| `src/infra/ValidateSupabaseBeforeCoreDeploy.ts`      | `CoreBeforeDeploy`: refuses `<Infra.Core.Supabase />` with OpenSearch or blue-green deployments, and any two Supabase databases in one project and schema, or one role pair in two schemas. A second main storage is refused by `@webiny/project-aws`, for every main storage alike.                                                                                                          |
| `src/infra/SupabaseDatabases.ts`                     | The project's Supabase databases and their refusal of two Supabase databases in one project and schema, or one role pair in two schemas: the AWS deploy check's, and the standalone checks'.                                                                                                                                                                                                  |
| `src/infra/CopySupabaseCaAfterApiBuild.ts`           | `ApiAfterBuild`: puts Supabase's root CA into the api bundles (`/var/task/supabase-ca.pem` in the functions).                                                                                                                                                                                                                                                                                 |
| `src/infra/UseLocalSupabaseCaInApiWatch.ts`          | `ApiBeforeWatch`: in `webiny watch api`, the deployed functions' CA path (`/var/task/supabase-ca.pem`) stands for this package's copy (`WatchLocalFilesService` in `@webiny/project-aws`).                                                                                                                                                                                                    |
| `src/infra/supabase-ca.pem`, `supabaseCa.ts`         | Supabase Root 2021 CA, valid until April 2031, and where it goes.                                                                                                                                                                                                                                                                                                                             |
| `src/infra/supabase-roles.sql`                       | The one-time setup of a schema and its role pair (below).                                                                                                                                                                                                                                                                                                                                     |
| `src/standalone/SupabaseStandalone.tsx`              | `<Infra.Core.Supabase />` in a standalone project: `<Infra.Core.Postgres>` on the transaction pooler as the app role, with this package's CA, plus the schema, the pool size and the schema setup's own connection (`WEBINY_PG_SETUP_*`) as env vars. No deploy steps.                                                                                                                        |
| `src/standalone/TenantStorageSupabaseStandalone.tsx` | `<Infra.Core.TenantStorage.Supabase>` in a standalone project: `<Infra.Core.TenantStorage.Postgres>` on the transaction pooler as the storage's app role, with this package's CA, its `schema`, and its schema setup's own connection (`setup`) through the session pooler as its migrator. No deploy steps.                                                                                  |
| `src/standalone/SupabaseStandaloneHooks.tsx`         | The standalone steps both components render: `ValidateSupabaseBeforeApiWatch` and `ValidateSupabaseBeforeApiBuild`, the same refusal as the AWS deploy check before the server is watched or built.                                                                                                                                                                                           |
| `__tests__/standalone.test.tsx`                      | What `<Infra.Core.Supabase />` and `<Infra.Core.TenantStorage.Supabase>` render in a standalone project, the connections the server opens with them, and the standalone checks.                                                                                                                                                                                                               |
| `__tests__/supabase.test.tsx`                        | What `<Infra.Core.Supabase />` renders and deploys, without AWS.                                                                                                                                                                                                                                                                                                                              |
| `__tests__/connectionErrors.test.tsx`                | `EMAXCONN` through Supabase's handler, the build param each storage adds, and the functions' env left as it was.                                                                                                                                                                                                                                                                              |
| `__tests__/tenantStorages.test.tsx`                  | What `<Infra.Core.TenantStorage.Supabase>` renders and deploys next to each kind of default, without AWS.                                                                                                                                                                                                                                                                                     |
| `../api-composition-aws-pg/__tests__/supabase/`      | Opt-in tests that run the API's Lambda handler against a real Supabase project, and skip themselves unless their settings are given. They live in `@webiny/api-composition-aws-pg`, whose handler they drive: this package can't depend on that one, because it would make a cycle in the workspace graph.                                                                                    |

### How the schema setup connects

The schema-setup function runs Webiny's own handler, in its root container, where an API extension
can't reach. So the setup's connection comes from env vars that `@webiny/api-composition-aws-pg`
reads for any database: `WEBINY_PG_SETUP_PORT`, `WEBINY_PG_SETUP_USER` and
`WEBINY_PG_SETUP_SECRET_ARN` replace the API's port, user and secret for the setup only. Because the
setup then logs in as another role than the API's, it leaves the roles' settings alone (no
`ALTER ROLE ... SET idle_session_timeout`). This package only sets those env vars
(`SupabaseConfig.toSchemaSetupEnv`).

A standalone server runs the setup itself when it starts. `createPgStorage` (`@webiny/api-storage-pg`)
reads `WEBINY_PG_SETUP_HOST`, `_PORT`, `_USER` and `_PASSWORD` for the default storage, opens the
setup's own connection with them in place of the storage's, and closes it when the setup is done.
An extra storage takes the same names from its entry in `WEBINY_TENANT_STORAGES`
(`createPgTenantStorages`), which `<Infra.Core.TenantStorage.Postgres>`'s `setup` param fills. In a
standalone project this package sets them (`SupabaseConfig.toStandaloneEnv` for the default,
`setup` for a storage).

Before either setup creates anything on a connection of its own, it checks that the configured
schema (`WEBINY_PG_SCHEMA`) exists and is the session's `current_schema()` (`assertSetupSchema` in
`@webiny/api-storage-pg`), the same check the AWS schema setup runs. A database that names no schema
(a local Postgres, PGlite) isn't checked.

## Setting a project up

### 1. Create the roles, once

Run `src/infra/supabase-roles.sql` (in the published package: `infra/supabase-roles.sql`) once per
storage, as `postgres`, in the Dashboard's SQL editor. Set the five values at its top first: the
schema, the two role names and their passwords. With its defaults it creates:

- `webiny_migrator`, which owns the `webiny` schema, with no statement timeout;
- `webiny_app`, which may only read and write rows, with a 30 s statement timeout, a 5 s lock
  timeout and a 60 s idle-in-transaction timeout;
- `grant webiny_migrator to postgres`, which `postgres` needs to create the schema in the
  migrator's name.

The deploy never connects as `postgres` and never changes a role's settings.

### 2. Add the component

```tsx
<Infra.Core.Supabase
  poolerHost="aws-0-eu-west-1.pooler.supabase.com"
  projectRef="abcdefghijklmnopqrst"
  appPassword={process.env.SUPABASE_APP_PASSWORD!}
  migratorPassword={process.env.SUPABASE_MIGRATOR_PASSWORD!}
/>
```

`poolerHost` and `projectRef` are in the Dashboard's **Connect** dialog. Optional: `database`
(default `postgres`), `schema` (`webiny`), `appRole` (`webiny_app`), `migratorRole`
(`webiny_migrator`) and `poolSize`, the web function's pool (default 8; the plain Lambda functions
keep 1). With Supabase, the web function takes as many requests at once per execution environment
as its pool has connections, so no request waits for one.

> **Never pass a password in a variable whose name starts with `WEBINY_`.** The deploy copies every
> `WEBINY_*` variable of its shell into the env of every API function, where anyone who can view the
> functions reads it.

Deploy as usual: `yarn webiny deploy`. The core app gets no database; the api app's deploy creates
the secrets and runs the schema setup, which creates Webiny's tables in the schema.

A new project can start this way: `create-webiny-project` offers **Postgres (Supabase)**. Its
`webiny.config.tsx` reads the four settings from `SUPABASE_POOLER_HOST`, `SUPABASE_PROJECT_REF`,
`SUPABASE_APP_PASSWORD` and `SUPABASE_MIGRATOR_PASSWORD`, and it prints the steps above instead of
offering to deploy right away.

### 3. Tenant storages (optional)

`<Infra.Core.TenantStorage.Supabase>` adds a Supabase database tenants can be placed on, next to any
default storage. It takes `id`, `label` and `retired`, as every tenant storage does, and the same
connection params as `<Infra.Core.Supabase />` except `poolSize`: every function gives each storage
the default storage's pool.

```tsx
<Infra.Core.TenantStorage.Supabase
  id="s1"
  label="Supabase s1"
  poolerHost="aws-0-eu-west-1.pooler.supabase.com"
  projectRef="abcdefghijklmnopqrst"
  schema="webiny_s1"
  appRole="webiny_s1_app"
  migratorRole="webiny_s1_migrator"
  appPassword={process.env.SUPABASE_S1_APP_PASSWORD!}
  migratorPassword={process.env.SUPABASE_S1_MIGRATOR_PASSWORD!}
/>
```

- **One schema and one role pair per storage.** Run `supabase-roles.sql` once for each, with its
  schema and role names. A storage can live in the same Supabase project as the default (another
  schema) or in a project of its own. Each app role can only use its own schema, so one storage's
  password can't reach another storage's data.
- **The deploy check refuses** two Supabase databases in the same project and schema, and one role
  pair used for two schemas: either would mix tenants' data.
- **Tenant storages of other providers** (`<Infra.Core.TenantStorage.PlanetScale>`,
  `<Infra.Core.TenantStorage.AuroraPostgres>`) may sit next to Supabase ones, with any one default
  storage. On AWS the schema-setup function reads every provider's passwords through one IAM role,
  which the providers share.
- **On AWS the storages' connections live in one Secrets Manager secret,** without their passwords.
  The API's functions get only its ARN and version in their env, and read it once at cold start. A
  deploy that changes the list updates the functions too, so none keeps the old one.
- **About 38 Supabase and PlanetScale storages fit in one project on AWS.** AWS allows 10,240
  characters of inline policy per role, and the shared role names two secrets for each of them. The
  deploy refuses a longer list before it creates anything.
- **Schema setup refuses to run** when the schema doesn't exist, or when the session would put tables
  in another schema, so tables never land in `public` by mistake.
- With more than one storage declared, root's Tenant Manager asks for the storage of every new tenant.
  It preselects none, and a tenant without one can't be installed. A tenant's own record stays in the
  default storage; its data goes to its storage's schema.
- Every storage counts against its Supabase project's limits (below): on the smallest compute, one
  project realistically holds the default and one or two storages.

### 4. Watching the API

`yarn webiny watch api` works. The forwarded requests run on your machine with the deployed functions'
env, and connect to the pooler over the internet, so your machine needs to reach it (see the IP
allowlists below). The functions' CA path (`/var/task/supabase-ca.pem`) doesn't exist on your machine,
so the watch session points it at this package's copy, for the default storage and every Supabase
tenant storage. The tenant storages' CA paths are in their secret, which the watch session reads with
your AWS credentials, so those need `secretsmanager:GetSecretValue` on it. Expect each query to take a round trip to the project's region.

### 5. Standalone projects

`<Infra.Core.Supabase />` and `<Infra.Core.TenantStorage.Supabase>` work in a standalone project with the
same params and the same roles as on AWS. `<Infra.Core.Supabase />` takes the place of
`<Infra.Core.Postgres>`, `<Infra.Core.Pglite>` or `<Infra.Core.Sqlite>`; a Supabase tenant storage works next to
any of them.

- The server's requests go through the transaction pooler (6543) as `<appRole>.<ref>`, with a pool of
  `poolSize` (default 8); a tenant storage's as its own app role.
- When the server starts (`webiny-standalone watch`, `serve`), it runs each database's schema setup
  through the session pooler (5432) as its `<migratorRole>.<ref>`, then closes that connection. Each
  start checks every table, so from far away it adds a few seconds.
- Before a setup creates anything, it checks the database's schema exists and is the one its session
  creates tables in: a missing schema stops the server with the same message as an AWS deploy, and
  no table is created.
- Before the server is watched or built, the same check as the AWS deploy's refuses two Supabase
  databases in one project and schema, or one role pair in two schemas.
- TLS is verified against this package's copy of Supabase's root CA.
- There are no secrets: the passwords go into the server's env (a tenant storage's into its
  `WEBINY_TENANT_STORAGES` entry), as `<Infra.Core.Postgres>`'s does. Read them from env vars, as on AWS.
- Run `supabase-roles.sql` once per database, as for AWS.

A new standalone project can start this way too: `create-webiny-project` offers **Postgres
(Supabase)** for standalone projects. Its `webiny.config.tsx` renders `<Infra.Core.Supabase />` from
the same four `SUPABASE_*` variables as the AWS template, and it prints the same setup steps, ending
with `yarn dev`.

In this monorepo, `WEBINY_DB=supabase yarn webiny-standalone watch` renders it from
`SUPABASE_POOLER_HOST`, `SUPABASE_PROJECT_REF`, `SUPABASE_APP_PASSWORD` and
`SUPABASE_MIGRATOR_PASSWORD` (`webiny.config.standalone.tsx`).

## Operating it

### Turn on SSL enforcement

A new Supabase project accepts connections without TLS. Webiny always connects over TLS and verifies
the certificate, but other clients may not. Turn on **Enforce SSL** (Database settings, SSL
configuration). It wasn't tried in the spike: whether it restarts the database and whether it
also encrypts the pooler's own connection to Postgres are open questions, so do it outside busy
hours.

### Use a paid plan for anything real

The Free plan pauses a project after a week of low activity and has no backups. It also has the
smallest compute, whose limits are below. Use a paid plan, with point-in-time recovery if you need
it, for anything beyond trying Webiny out. The dedicated pooler (PgBouncer) of paid plans isn't
supported: Webiny uses the shared pooler on every plan.

### Size for the pooler's client limit

The shared pooler admits a fixed number of clients per role and database: **200 on the smallest
compute**, more on larger ones. The next client gets `XX000 (EMAXCONN) max client connections
reached` when it connects; Webiny retries that for up to 15 s and logs it as the pooler's client
limit. Count the clients like this:

```
plain function environments × 1 + web function environments × poolSize + vanished clients ≤ limit
```

- Count every execution environment that existed recently, not today's concurrency: an idle or frozen
  Lambda environment keeps its connection, and the pooler never closes an idle client.
- A client that closed its connection frees its slot within seconds. One that vanished without
  closing it (a reclaimed environment, a dropped network) keeps it for about **17–19 minutes**.
- Leave headroom for a deploy, when old and new function versions hold connections at the same time.
- Behind those clients, the pooler runs each role's transactions on about 15 database connections
  on the smallest compute; extra clients queue in the pooler. The project's `max_connections` (60 on
  the smallest compute) is shared by every role, the Dashboard's and every tenant storage's
  included.
- The limit was measured for one role. Storages in one Supabase project share its compute and
  `max_connections` either way; whether each storage's app role gets a client limit of its own
  wasn't tested.

### Change a role's settings

The roles carry their timeouts (`ALTER ROLE ... SET`), because the pooler drops every setting a
client sends at connect except `search_path`. A changed setting only reaches database connections
that start after the change, and the pooler keeps reusing the old ones. So after changing one, end
the role's idle connections, as `postgres` in the SQL editor:

```sql
alter role webiny_app set statement_timeout = '30s';
select pg_terminate_backend(pid) from pg_stat_activity
where usename = 'webiny_app' and state = 'idle';
```

Clients don't notice: their next query goes to a fresh connection. Never set `idle_session_timeout`
on a role behind the pooler: in transaction mode it only churns the pooler's connections, in session
mode it kills the client's. Never change `postgres`'s settings for Webiny: the Dashboard's SQL editor
logs in as `postgres` and gets them too.

### Rotate a password

1. Set the new password on the role, as `postgres`: `alter role webiny_app password '...';`.
2. Set the new value in the variable the config reads (e.g. `SUPABASE_APP_PASSWORD`) and deploy the
   api app: the deploy updates the role's secret.

Between the two steps, new connections fail with `28P01` (wrong password); the functions read the
secret again after a refused login, so they recover once the deploy has updated it. Keep the window
short and outside busy hours: per Supabase's docs, the pooler blocks a client address for 2 minutes
after 10 failed logins within 150 s. Rotating the migrator's password affects only the next deploy's
schema setup. This order wasn't tested end to end in the spike. For a rotation with no failed logins,
Supabase suggests a new role instead, switched over with `appRole`; it needs the old role's rights on
the schema's existing tables too, and wasn't tried.

### Region and network

- Put the Webiny project in the AWS region of the Supabase project (`<Infra.Aws.DefaultRegion>`):
  from a Lambda in the same region, a new connection takes 15–40 ms and a query a few; from another
  continent every query pays the round trip.
- The functions reach the pooler over the internet: outside a VPC from Lambda's own addresses, inside
  one (production environments) through the VPC's NAT gateways. Supabase's **network restrictions**
  (IP allowlists) only fit when the functions have fixed outgoing addresses, i.e. a VPC with NAT
  gateways and their Elastic IPs; `webiny watch api` also needs your machine's address allowed. A VPC
  deploy wasn't tested in the spike.
- The direct connection (`db.<ref>.supabase.co`) is IPv6-only on Free and isn't used.

## Not supported yet

- The dedicated pooler (PgBouncer) of paid plans, and the direct connection.
- Moving a tenant's or a project's data between storages. Switching the default storage (e.g. from
  `<Infra.Core.AuroraPostgres />` to `<Infra.Core.Supabase />`) is allowed: the deploy warns that no
  data is moved, and outside production the core deploy deletes the Aurora cluster it no longer
  uses. The switch between DynamoDB and Postgres is refused.
