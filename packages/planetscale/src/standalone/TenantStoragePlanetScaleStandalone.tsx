import React from "react";
// The module alone: the package index brings the file storages and their clients.
import { TenantStoragePostgres } from "@webiny/project-extensions-standalone/extensions/TenantStoragePostgres.js";
import {
    PLANETSCALE_DIRECT_PORT,
    PLANETSCALE_PGBOUNCER_PORT,
    type TenantStoragePlanetScaleParams
} from "~/params.js";
import { PlanetScaleConfig } from "~/infra/PlanetScaleConfig.js";
import { PlanetScaleStandaloneHooks } from "./PlanetScaleStandaloneHooks.js";

/**
 * `<Infra.Core.TenantStorage.PlanetScale>` in a standalone project: the same params and the same
 * role pair as on AWS, as a `<Infra.Core.TenantStorage.Postgres>` the server opens.
 *
 * - Requests of tenants on it go through the branch's PgBouncer (6432) as `<appRole>.<branch id>`.
 * - Its schema setup, which the server runs at start, goes to the database directly (5432) as
 *   `<migratorRole>.<branch id>` (`setup`), on a connection closed when the setup is done.
 * - Both use TLS verified against Node.js's own roots: there is no CA to ship.
 * - Every connection sends `schema` as its `search_path`, and the setup first checks the schema
 *   exists and is the one its session creates tables in.
 *
 * The passwords go into the storage's `WEBINY_TENANT_STORAGES` entry in the server's env, as
 * `<Infra.Core.TenantStorage.Postgres>`'s does: there are no secrets to read them from.
 */
export const TenantStoragePlanetScaleStandalone = (params: TenantStoragePlanetScaleParams) => {
    const database = PlanetScaleConfig.fromParams(params);
    return (
        <>
            <TenantStoragePostgres
                id={params.id}
                label={params.label}
                // Only when set: a property rendered with an undefined value becomes an empty object
                // in the config, which the schema refuses.
                {...(params.retired !== undefined && { retired: params.retired })}
                {...(params.default !== undefined && { default: params.default })}
                host={database.host}
                port={PLANETSCALE_PGBOUNCER_PORT}
                user={database.branchUser(database.appRole)}
                password={database.appPassword}
                database={database.database}
                ssl={true}
                schema={database.schema}
                setup={{
                    port: PLANETSCALE_DIRECT_PORT,
                    user: database.branchUser(database.migratorRole),
                    password: database.migratorPassword
                }}
            />
            <PlanetScaleStandaloneHooks />
        </>
    );
};
