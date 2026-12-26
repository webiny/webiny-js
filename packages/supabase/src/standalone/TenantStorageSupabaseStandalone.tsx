import React from "react";
// The module alone: the package index brings the file storages and their clients.
import { TenantStoragePostgres } from "@webiny/project-extensions-standalone/extensions/TenantStoragePostgres.js";
import {
    SUPABASE_SESSION_POOLER_PORT,
    SUPABASE_TRANSACTION_POOLER_PORT,
    type TenantStorageSupabaseParams
} from "~/params.js";
import { SupabaseConfig } from "~/infra/SupabaseConfig.js";
import { SUPABASE_CA_SOURCE } from "~/infra/supabaseCa.js";
import { SupabaseStandaloneHooks } from "./SupabaseStandaloneHooks.js";

/**
 * `<Infra.Core.TenantStorage.Supabase>` in a standalone project: the same params and the same role
 * pair as on AWS, as a `<Infra.Core.TenantStorage.Postgres>` the server opens.
 *
 * - Requests of tenants on it go through the transaction pooler (6543) as `<appRole>.<ref>`, with TLS
 *   verified against Supabase's root CA, this package's copy of it.
 * - Its schema setup, which the server runs at start, goes through the session pooler (5432) as
 *   `<migratorRole>.<ref>` (`setup`), on a connection closed when the setup is done.
 * - Every connection sends `schema` as its `search_path`, and the setup first checks the schema
 *   exists and is the one its session creates tables in.
 *
 * The passwords go into the storage's `WEBINY_TENANT_STORAGES` entry in the server's env, as
 * `<Infra.Core.TenantStorage.Postgres>`'s does: there are no secrets to read them from.
 */
export const TenantStorageSupabaseStandalone = (params: TenantStorageSupabaseParams) => {
    const database = SupabaseConfig.fromParams(params);
    return (
        <>
            <TenantStoragePostgres
                id={params.id}
                label={params.label}
                // Only when set: a property rendered with an undefined value becomes an empty object
                // in the config, which the schema refuses.
                {...(params.retired !== undefined && { retired: params.retired })}
                {...(params.default !== undefined && { default: params.default })}
                host={database.poolerHost}
                port={SUPABASE_TRANSACTION_POOLER_PORT}
                user={database.poolerUser(database.appRole)}
                password={database.appPassword}
                database={database.database}
                ssl={{ ca: SUPABASE_CA_SOURCE }}
                schema={database.schema}
                setup={{
                    port: SUPABASE_SESSION_POOLER_PORT,
                    user: database.poolerUser(database.migratorRole),
                    password: database.migratorPassword
                }}
            />
            <SupabaseStandaloneHooks />
        </>
    );
};
