-- The one-time setup of a Supabase project for <Infra.Supabase />.
--
-- Run it once, as `postgres`, in the Dashboard's SQL editor, before the first deploy. Replace the
-- two passwords first, and give the same two to the component as `appPassword` and
-- `migratorPassword`, from environment variables whose names don't start with `WEBINY_` (the deploy
-- copies those into the functions' env): the deploy stores them in Secrets Manager secrets of its
-- own. If you change the role names here, set `appRole` and `migratorRole` to match.
--
-- The deploy never connects as `postgres` and never changes a role's settings. It runs the schema
-- setup as `webiny_migrator`, which owns the `webiny` schema; the API runs as `webiny_app`, which
-- only reads and writes rows.

create role webiny_migrator login password '<webiny_migrator password>';
create role webiny_app login password '<webiny_app password>';

-- `postgres` isn't a superuser on Supabase: it needs the migrator's rights to create the schema in
-- its name and to set its default privileges. Without this, `grant usage` below only gives the
-- notice "no privileges were granted" and grants nothing. The plain form works on Postgres 15 and
-- 16+: the membership is inherited (`postgres` has INHERIT) and, on 16+, settable by default.
grant webiny_migrator to postgres;

-- Webiny's tables live in their own schema, apart from `public` and Supabase's own grants on it.
create schema webiny authorization webiny_migrator;
grant usage on schema webiny to webiny_app;
alter default privileges for role webiny_migrator in schema webiny
    grant select, insert, update, delete on tables to webiny_app;
alter default privileges for role webiny_migrator in schema webiny
    grant usage, select on sequences to webiny_app;

-- The pooler drops every startup setting but `search_path`, so the roles carry their settings.
-- The schema setup runs long statements: no statement timeout (the server's default is 2 minutes).
alter role webiny_migrator set search_path = webiny;
alter role webiny_migrator set statement_timeout = 0;

-- The API's timeouts. No `idle_session_timeout`: behind the transaction pooler it only ends the
-- pooler's own database connections, which the pooler replaces.
alter role webiny_app set search_path = webiny;
alter role webiny_app set statement_timeout = '30s';
alter role webiny_app set lock_timeout = '5s';
alter role webiny_app set idle_in_transaction_session_timeout = '60s';
