-- The setup of a PlanetScale Postgres database for <Infra.Core.PlanetScale /> or an
-- <Infra.Core.TenantStorage.PlanetScale>: a schema and the role pair that uses it.
--
-- Run it as the branch's default `postgres` role, on the direct connection (port 5432), before the
-- first deploy: with psql, or any client that can run a `do` block. Set the five values at the top
-- first:
--
-- - `schema_name`, `app_role`, `migrator_role`: the component's `schema`, `appRole` and
--   `migratorRole` (defaults: `webiny`, `webiny_app`, `webiny_migrator`). One branch can hold
--   several storages: give each a schema and a role pair of its own (e.g. `webiny_s1`,
--   `webiny_s1_app`, `webiny_s1_migrator`), so one storage's password can't reach another's data.
-- - the two passwords: give the same two to the component as `appPassword` and `migratorPassword`.
--
-- It can be run again: it creates what's missing and leaves the rest as it is, except the two
-- passwords, which it sets each time. So running it with new passwords rotates them.
--
-- PlanetScale shows roles created this way as unmanaged: they aren't listed in the dashboard and
-- don't expire. You log in as `<role>.<branch id>`, like `postgres.<branch id>`.
--
-- The deploy never connects as `postgres` and never changes a role's settings. It runs the schema
-- setup as the migrator role, which owns the schema, on the direct connection (5432); the API runs
-- as the app role, which only reads and writes rows, through PgBouncer (6432). Every connection
-- names the schema as its `search_path`, and the schema setup refuses to run if the schema doesn't
-- exist.

do $setup$
declare
    schema_name text := 'webiny';
    app_role text := 'webiny_app';
    app_password text := '<app role password>';
    migrator_role text := 'webiny_migrator';
    migrator_password text := '<migrator role password>';
    schema_owner text;
begin
    if app_password like '<%' or migrator_password like '<%' then
        raise exception 'Set app_password and migrator_password at the top of the script first.';
    end if;

    -- `postgres` isn't a superuser on PlanetScale, but it has CREATEROLE: it may create and alter
    -- these roles, and it gets ADMIN on the ones it creates.
    if exists (select from pg_roles where rolname = migrator_role) then
        execute format('alter role %I login password %L', migrator_role, migrator_password);
    else
        execute format('create role %I login password %L', migrator_role, migrator_password);
    end if;
    if exists (select from pg_roles where rolname = app_role) then
        execute format('alter role %I login password %L', app_role, app_password);
    else
        execute format('create role %I login password %L', app_role, app_password);
    end if;

    -- `postgres` needs the migrator's rights to create the schema in its name and to set its
    -- default privileges. On Postgres 16+, ADMIN alone doesn't give them: the plain grant adds the
    -- INHERIT and SET options.
    if not pg_has_role('postgres', migrator_role, 'usage') then
        execute format('grant %I to postgres', migrator_role);
    end if;

    -- Webiny's tables live in a schema of their own, apart from `public` and every other storage's
    -- schema. A schema of that name that someone else owns is left alone, and the script stops.
    select pg_get_userbyid(nspowner) into schema_owner from pg_namespace where nspname = schema_name;
    if schema_owner is null then
        execute format('create schema %I authorization %I', schema_name, migrator_role);
    elsif schema_owner <> migrator_role then
        raise exception 'Schema "%" already exists and is owned by "%", not "%".',
            schema_name, schema_owner, migrator_role;
    end if;

    execute format('grant usage on schema %I to %I', schema_name, app_role);
    execute format(
        'alter default privileges for role %I in schema %I grant select, insert, update, delete on tables to %I',
        migrator_role, schema_name, app_role
    );
    execute format(
        'alter default privileges for role %I in schema %I grant usage, select on sequences to %I',
        migrator_role, schema_name, app_role
    );

    -- The `search_path` is a fallback: the connections send the schema themselves.
    -- The schema setup runs long statements, so it has no statement timeout.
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
