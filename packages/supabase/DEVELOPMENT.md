# @webiny/supabase

Runs the Webiny API on a [Supabase](https://supabase.com) Postgres database instead of an Aurora
cluster, on AWS: `<Infra.Supabase />`.

Webiny creates no database, no RDS Proxy and needs no VPC. The API's Lambda functions reach the
project's shared pooler (Supavisor) over the internet, with TLS verified against Supabase's root CA:

- The API's functions go through the **transaction pooler** (port 6543) as `webiny_app.<ref>`, a
  role that only reads and writes rows.
- Every deploy's schema setup goes through the **session pooler** (port 5432) as
  `webiny_migrator.<ref>`, the role that owns the `webiny` schema.
- The two roles' passwords live in two Secrets Manager secrets the deploy creates. No password is
  in a function's env.

Everything that is specific to Supabase is in this package. The shared packages only know about a
Postgres database "the project connects to but Webiny doesn't create" (`ExternalPostgres` in
`@webiny/project-extensions-aws` and `@webiny/project-aws`), with no Supabase in it.

## What's where

| File                                            | What it does                                                                                                                                                                                                                                                                    |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/Supabase.tsx`                              | The `<Infra.Supabase />` component. It renders every piece below, plus `ExternalPostgres` (the `pg` database setup, the Postgres handlers, knex + pg in the api bundles), `<HeadlessCmsPg />` and `<AcoPg />`. It imports no Pulumi.                                            |
| `src/params.ts`                                 | The component's params, their defaults, and the pooler's ports.                                                                                                                                                                                                                 |
| `src/definitions.ts`                            | Registers `<Infra.Supabase />` with the project SDK (`<ExtensionDefinitions>`). The SDK skips extension types it has no definition for, so without it the deploy steps below would find no Supabase settings.                                                                   |
| `src/infra/`                                    | Deploy-time code. Each file is loaded by path, by the deploy step it hooks into, so a project without `<Infra.Supabase />` loads none of it.                                                                                                                                    |
| `src/infra/SupabaseApiPulumi.ts`                | `ApiPulumi`: the api app's Pulumi part. It creates the two secrets, gives every API function the transaction pooler's env, lets the API role read only the app role's secret, and gives the schema setup a role of its own, the migrator's secret and the session pooler's env. |
| `src/infra/SupabaseConfig.ts`                   | The params with their defaults filled in, and the `WEBINY_PG_*` env they give the functions (`toLambdaEnv`) and the schema setup (`toSchemaSetupEnv`).                                                                                                                          |
| `src/infra/SupabaseSecrets.ts`                  | The two Secrets Manager secrets, `supabase-app-pg` and `supabase-migrator-pg`, stored encrypted in the Pulumi state.                                                                                                                                                            |
| `src/infra/ValidateSupabaseBeforeCoreDeploy.ts` | `CoreBeforeDeploy`: refuses `<Infra.Supabase />` with `<Infra.AuroraPostgres />`, OpenSearch, blue-green deployments or tenant storages.                                                                                                                                        |
| `src/infra/CopySupabaseCaAfterApiBuild.ts`      | `ApiAfterBuild`: puts Supabase's root CA into the api bundles (`/var/task/supabase-ca.pem` in the functions).                                                                                                                                                                   |
| `src/infra/RefuseApiWatchWithSupabase.ts`       | `ApiBeforeWatch`: watching the API isn't supported yet (the CA path only exists in the deployed functions).                                                                                                                                                                     |
| `src/infra/supabase-ca.pem`, `supabaseCa.ts`    | Supabase Root 2021 CA, valid until April 2031, and where it goes.                                                                                                                                                                                                               |
| `src/infra/supabase-roles.sql`                  | The one-time role setup (below).                                                                                                                                                                                                                                                |
| `__tests__/supabase.test.tsx`                   | What the component renders and deploys, without AWS.                                                                                                                                                                                                                            |
| `__tests__/live/`                               | Opt-in tests against a real Supabase project. They skip themselves unless their settings are given.                                                                                                                                                                             |

### How the schema setup connects

The schema-setup function runs Webiny's own handler, in its root container, where an API extension
can't reach. So the setup's connection comes from env vars that `@webiny/api-composition-aws-pg`
reads for any database: `WEBINY_PG_SETUP_PORT`, `WEBINY_PG_SETUP_USER` and
`WEBINY_PG_SETUP_SECRET_ARN` replace the API's port, user and secret for the setup only. Because the
setup then logs in as another role than the API's, it leaves the roles' settings alone (no
`ALTER ROLE ... SET idle_session_timeout`). This package only sets those env vars
(`SupabaseConfig.toSchemaSetupEnv`).

## Setting a project up

### 1. Create the roles, once

Run `src/infra/supabase-roles.sql` (in the published package: `infra/supabase-roles.sql`) once, as
`postgres`, in the Dashboard's SQL editor. Replace the two passwords in it first. It creates:

- `webiny_migrator`, which owns the `webiny` schema, with no statement timeout;
- `webiny_app`, which may only read and write rows, with a 30 s statement timeout, a 5 s lock
  timeout and a 60 s idle-in-transaction timeout;
- `grant webiny_migrator to postgres`, which `postgres` needs to create the schema in the
  migrator's name.

The deploy never connects as `postgres` and never changes a role's settings.

### 2. Add the component

```tsx
<Infra.Supabase
  poolerHost="aws-0-eu-west-1.pooler.supabase.com"
  projectRef="abcdefghijklmnopqrst"
  appPassword={process.env.SUPABASE_APP_PASSWORD!}
  migratorPassword={process.env.SUPABASE_MIGRATOR_PASSWORD!}
/>
```

`poolerHost` and `projectRef` are in the Dashboard's **Connect** dialog. Optional: `database`
(default `postgres`), `appRole` (`webiny_app`), `migratorRole` (`webiny_migrator`) and `poolSize`,
the web function's pool (default 8; the plain Lambda functions keep 1).

> **Never pass a password in a variable whose name starts with `WEBINY_`.** The deploy copies every
> `WEBINY_*` variable of its shell into the env of every API function, where anyone who can view the
> functions reads it.

Deploy as usual: `yarn webiny deploy`. The core app gets no database; the api app's deploy creates
the secrets and runs the schema setup, which creates Webiny's tables in the `webiny` schema.

## Not supported yet

- Switching an existing project between Aurora and Supabase: nothing refuses it, and it doesn't
  move any data.
- Tenant storages (`<Infra.TenantStorage.AuroraPostgres>`) next to Supabase.
- Watching the API (`yarn webiny watch api`).
- The dedicated pooler (PgBouncer) of paid plans, and the direct connection (IPv6 only on Free).
