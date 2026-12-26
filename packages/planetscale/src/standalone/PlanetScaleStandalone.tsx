import React from "react";
import { EnvVar } from "@webiny/project/extensions/EnvVar.js";
// The module alone: the package index brings the file storages and their clients.
import { Postgres } from "@webiny/project-extensions-standalone/extensions/Postgres.js";
import {
    PLANETSCALE_COMPONENT,
    PLANETSCALE_PGBOUNCER_PORT,
    type PlanetScaleParams
} from "~/params.js";
import { PlanetScaleConfig } from "~/infra/PlanetScaleConfig.js";
import { PlanetScaleStandaloneHooks } from "./PlanetScaleStandaloneHooks.js";

/**
 * `<Infra.Core.PlanetScale />` in a standalone project (`webiny-standalone watch`, `serve`,
 * `build`): the same params and the same two roles as on AWS, as a plain Postgres connection the
 * server opens.
 *
 * - The server's requests go through the branch's PgBouncer (6432) as `<appRole>.<branch id>`.
 * - The schema setup the server runs at start goes to the database directly (5432) as
 *   `<migratorRole>.<branch id>`, and its connection is closed when the setup is done.
 * - Both use TLS verified against Node.js's own roots (`ssl: true`): PlanetScale's certificates are
 *   Let's Encrypt's, so there is no CA to ship.
 * - Every connection sends `schema` as its `search_path`.
 *
 * The passwords go into the server's env, as `<Infra.Core.Postgres>`'s does: there are no secrets
 * to read them from. It renders `<Infra.Core.Postgres>`, so the server builds on the Postgres
 * storage, as it does for any Postgres. The default storage's schema setup checks the schema
 * (`WEBINY_PG_SCHEMA`) exists and is the one its session creates tables in before it creates
 * anything.
 */
export const PlanetScaleStandalone = (params: PlanetScaleParams) => {
    const database = PlanetScaleConfig.fromParams(params);
    return (
        <>
            <Postgres
                component={PLANETSCALE_COMPONENT}
                host={database.host}
                port={PLANETSCALE_PGBOUNCER_PORT}
                user={database.branchUser(database.appRole)}
                password={database.appPassword}
                database={database.database}
                ssl={true}
            />
            {Object.entries(database.toStandaloneEnv()).map(([varName, value]) => (
                <EnvVar key={varName} varName={varName} value={value} />
            ))}
            <PlanetScaleStandaloneHooks />
        </>
    );
};
