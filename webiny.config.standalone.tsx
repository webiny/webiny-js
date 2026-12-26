import React from "react";
import { Api, Infra } from "webiny/extensions";
import { SelfHostedAuth } from "@webiny/self-hosted-auth";
import { SelfHostedAuthSql } from "@webiny/self-hosted-auth-sql/project";

/**
 * Standalone-only extensions, rendered by webiny.config.tsx when WEBINY_HOSTING_TYPE === "standalone".
 * No Pulumi / no AWS infra here.
 */
export const StandaloneExtensions = () => {
    return (
        <>
            {/* SQL database, picked by WEBINY_DB:
                - unset: SQLite file (default)
                - "pglite": PGlite (Postgres compiled to WebAssembly), which `webiny watch` starts next to
                  the api, nothing to install
                - "postgres": a Postgres server you run, configured with WEBINY_PG_*
                - "supabase": a Supabase project, through its shared pooler, configured with
                  SUPABASE_POOLER_HOST, SUPABASE_PROJECT_REF, SUPABASE_APP_PASSWORD and
                  SUPABASE_MIGRATOR_PASSWORD (its roles set up once with
                  @webiny/supabase/infra/supabase-roles.sql)
                - "planetscale": a PlanetScale Postgres branch, through its PgBouncer, configured
                  with PLANETSCALE_HOST, PLANETSCALE_BRANCH_ID, PLANETSCALE_APP_PASSWORD and
                  PLANETSCALE_MIGRATOR_PASSWORD (its roles set up once with
                  @webiny/planetscale/infra/planetscale-roles.sql). Optionally PLANETSCALE_SCHEMA,
                  PLANETSCALE_APP_ROLE and PLANETSCALE_MIGRATOR_ROLE, e.g. to run the local server
                  in a schema of its own on a branch an AWS environment also uses
                - "tenant-storages": no main storage, only tenant storages, two PGlite databases that
                  `webiny watch` starts. The one marked with `default` holds the root tenant
                Relative paths resolve against the project root (not the disposable app
                workspace), so data persists across builds/watch restarts. */}
            {process.env.WEBINY_DB === "planetscale" ? (
                <Infra.Core.PlanetScale
                    host={process.env.PLANETSCALE_HOST || ""}
                    branchId={process.env.PLANETSCALE_BRANCH_ID || ""}
                    appPassword={process.env.PLANETSCALE_APP_PASSWORD || ""}
                    migratorPassword={process.env.PLANETSCALE_MIGRATOR_PASSWORD || ""}
                    // Passed only when set, as an undefined prop reaches the extension as null
                    // and fails validation.
                    {...(process.env.PLANETSCALE_SCHEMA
                        ? { schema: process.env.PLANETSCALE_SCHEMA }
                        : {})}
                    {...(process.env.PLANETSCALE_APP_ROLE
                        ? { appRole: process.env.PLANETSCALE_APP_ROLE }
                        : {})}
                    {...(process.env.PLANETSCALE_MIGRATOR_ROLE
                        ? { migratorRole: process.env.PLANETSCALE_MIGRATOR_ROLE }
                        : {})}
                />
            ) : process.env.WEBINY_DB === "supabase" ? (
                <Infra.Core.Supabase
                    poolerHost={process.env.SUPABASE_POOLER_HOST || ""}
                    projectRef={process.env.SUPABASE_PROJECT_REF || ""}
                    appPassword={process.env.SUPABASE_APP_PASSWORD || ""}
                    migratorPassword={process.env.SUPABASE_MIGRATOR_PASSWORD || ""}
                />
            ) : process.env.WEBINY_DB === "pglite" ? (
                <Infra.Core.Pglite
                    dataDir={process.env.WEBINY_PGLITE_DIR || "./.webiny/postgres"}
                    // Unset: the first free port from 54320. Passed only when set, as an
                    // undefined prop reaches the extension as null and fails validation.
                    {...(process.env.WEBINY_PGLITE_PORT
                        ? { port: Number(process.env.WEBINY_PGLITE_PORT) }
                        : {})}
                />
            ) : process.env.WEBINY_DB === "tenant-storages" ? (
                <>
                    <Infra.Core.TenantStorage.Pglite
                        id="main"
                        label="Main"
                        dataDir="./.webiny/pglite-main"
                        default
                    />
                    <Infra.Core.TenantStorage.Pglite
                        id="eu"
                        label="Europe"
                        dataDir="./.webiny/pglite-eu"
                    />
                </>
            ) : process.env.WEBINY_DB === "postgres" ? (
                <Infra.Core.Postgres
                    host={process.env.WEBINY_PG_HOST || "localhost"}
                    port={Number(process.env.WEBINY_PG_PORT) || 5432}
                    user={process.env.WEBINY_PG_USER || "postgres"}
                    password={process.env.WEBINY_PG_PASSWORD || "webiny"}
                    database={process.env.WEBINY_PG_DATABASE || "webiny"}
                />
            ) : (
                <Infra.Core.Sqlite
                    filename={process.env.WEBINY_SQL_FILENAME || "./.webiny/server.sqlite"}
                />
            )}

            {/* An extra storage tenants can be placed on, opt-in with WEBINY_PGLITE_STORAGE=1: a
                second PGlite that `webiny watch` starts next to the default database, so root runs
                on SQLite (or whichever database is picked above) and tenants on Postgres. */}
            {process.env.WEBINY_PGLITE_STORAGE === "1" ? (
                <Infra.Core.TenantStorage.Pglite
                    id="local-pg"
                    label="Local Postgres"
                    dataDir="./.webiny/pglite-tenants"
                />
            ) : null}

            {/* Local file storage for uploaded files. The path resolves like
                the SQLite file — against the project root — so uploads persist across rebuilds. */}
            <Infra.FileStorage.Disk
                path={process.env.WEBINY_LOCAL_STORAGE_PATH || "./.webiny/storage"}
            />

            {/* No URL components here. The API reads its public URLs from WEBINY_API_URL and
                WEBINY_ADMIN_URL at startup: `webiny watch` and `webiny serve` set both when they
                spawn it, and a deployed API gets them from its environment. The admin bundle calls
                `/api` on its own origin unless WEBINY_ADMIN_API_URL is set when it is built. The
                WebSocket URL follows the API URL unless WEBINY_ADMIN_WS_API_URL is set. */}

            {/* Auth: built-in self-hosted IdP (login screen + JWT), with its logins stored in the
                SQL database. Its JWT signing secret is WEBINY_SELF_HOSTED_AUTH_SECRET, read from the
                environment. */}
            <SelfHostedAuth />
            <SelfHostedAuthSql />

            {/* MCP demo: the OAuth issuer is the ngrok tunnel's URL, so claude.ai can reach the
                local app. Standalone only. */}
            <Api.Extension src={"/extensions/mcpDemo/TunnelIssuer.ts"} />
        </>
    );
};
