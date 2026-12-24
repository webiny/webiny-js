import React from "react";
import { EnvVar } from "@webiny/project/extensions/EnvVar.js";
// The module alone: the package index brings the file storages and their clients.
import { Postgres } from "@webiny/project-extensions-standalone/extensions/Postgres.js";
import {
    SUPABASE_COMPONENT,
    SUPABASE_TRANSACTION_POOLER_PORT,
    type SupabaseParams
} from "~/params.js";
import { SupabaseConfig } from "~/infra/SupabaseConfig.js";
import { SUPABASE_CA_SOURCE } from "~/infra/supabaseCa.js";
import { SupabaseStandaloneHooks } from "./SupabaseStandaloneHooks.js";

/**
 * `<Infra.Core.Supabase />` in a standalone project (`webiny-standalone watch`, `serve`, `build`):
 * the same params and the same two roles as on AWS, as a plain Postgres connection the server
 * opens.
 *
 * - The server's requests go through the transaction pooler (6543) as `<appRole>.<ref>`, with TLS
 *   verified against Supabase's root CA, this package's copy of it.
 * - The schema setup the server runs at start goes through the session pooler (5432) as
 *   `<migratorRole>.<ref>`, and its connection is closed when the setup is done.
 * - Every connection sends `schema` as its `search_path`.
 *
 * The passwords go into the server's env, as `<Infra.Core.Postgres>`'s does: there are no secrets
 * to read them from. It renders `<Infra.Core.Postgres>`, so the server builds on the Postgres
 * storage, as it does for any Postgres. The default storage's schema setup checks the schema
 * (`WEBINY_PG_SCHEMA`) exists and is the one its session creates tables in before it creates
 * anything.
 */
export const SupabaseStandalone = (params: SupabaseParams) => {
    const database = SupabaseConfig.fromParams(params);
    return (
        <>
            <Postgres
                component={SUPABASE_COMPONENT}
                host={database.poolerHost}
                port={SUPABASE_TRANSACTION_POOLER_PORT}
                user={database.poolerUser(database.appRole)}
                password={database.appPassword}
                database={database.database}
                ssl={{ ca: SUPABASE_CA_SOURCE }}
            />
            {Object.entries(database.toStandaloneEnv()).map(([varName, value]) => (
                <EnvVar key={varName} varName={varName} value={value} />
            ))}
            <SupabaseStandaloneHooks />
        </>
    );
};
