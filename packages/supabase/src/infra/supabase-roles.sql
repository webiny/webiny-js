-- The one-time setup of a Supabase database for <Infra.Core.Supabase /> or an
-- <Infra.Core.TenantStorage.Supabase>.
--
-- Run it once per storage, as `postgres`, in the Dashboard's SQL editor, before the first deploy.
-- Set the five values at the top first:
--
-- - `schema_name`, `app_role`, `migrator_role`: the component's `schema`, `appRole` and
--   `migratorRole` (defaults: `webiny`, `webiny_app`, `webiny_migrator`). One Supabase project can
--   hold several storages: give each a schema and a role pair of its own (e.g. `webiny_s1`,
--   `webiny_s1_app`, `webiny_s1_migrator`), so one storage's password can't reach another's data.
-- - the two passwords: give the same two to the component as `appPassword` and `migratorPassword`,
--   from environment variables whose names don't start with `WEBINY_` (the deploy copies those into
--   the functions' env): the deploy stores them in Secrets Manager secrets of its own.
--
-- The deploy never connects as `postgres` and never changes a role's settings. It runs the schema
-- setup as the migrator role, which owns the schema; the API runs as the app role, which only reads
-- and writes rows. Every connection names the schema as its `search_path`, and the schema setup
-- refuses to run if the schema doesn't exist.

do $setup$
declare
    schema_name text := 'webiny';
    app_role text := 'webiny_app';
    app_password text := '<app role password>';
    migrator_role text := 'webiny_migrator';
    migrator_password text := '<migrator role password>';
begin
    execute format('create role %I login password %L', migrator_role, migrator_password);
    execute format('create role %I login password %L', app_role, app_password);

    -- `postgres` isn't a superuser on Supabase: it needs the migrator's rights to create the schema
    -- in its name and to set its default privileges. Without this, `grant usage` below only gives the
    -- notice "no privileges were granted" and grants nothing. The plain form works on Postgres 15 and
    -- 16+: the membership is inherited (`postgres` has INHERIT) and, on 16+, settable by default.
    execute format('grant %I to postgres', migrator_role);

    -- Webiny's tables live in a schema of their own, apart from `public` and Supabase's own grants
    -- on it, and from every other storage's schema.
    execute format('create schema %I authorization %I', schema_name, migrator_role);
    execute format('grant usage on schema %I to %I', schema_name, app_role);
    execute format(
        'alter default privileges for role %I in schema %I grant select, insert, update, delete on tables to %I',
        migrator_role, schema_name, app_role
    );
    execute format(
        'alter default privileges for role %I in schema %I grant usage, select on sequences to %I',
        migrator_role, schema_name, app_role
    );

    -- The pooler drops every startup setting but `search_path`, so the roles carry their settings.
    -- The `search_path` here is a fallback: the connections send the schema themselves.
    -- The schema setup runs long statements: no statement timeout (the server's default is 2 minutes).
    execute format('alter role %I set search_path = %I', migrator_role, schema_name);
    execute format('alter role %I set statement_timeout = 0', migrator_role);

    -- The API's timeouts. No `idle_session_timeout`: behind the transaction pooler it only ends the
    -- pooler's own database connections, which the pooler replaces.
    execute format('alter role %I set search_path = %I', app_role, schema_name);
    execute format('alter role %I set statement_timeout = %L', app_role, '30s');
    execute format('alter role %I set lock_timeout = %L', app_role, '5s');
    execute format('alter role %I set idle_in_transaction_session_timeout = %L', app_role, '60s');
end
$setup$;
