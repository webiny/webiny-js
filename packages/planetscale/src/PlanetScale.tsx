import React from "react";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { ExtensionDefinitions } from "@webiny/project/extensions/index.js";
import { ExternalPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import { HeadlessCmsPg } from "@webiny/api-headless-cms-pg/project.js";
import { AcoPg } from "@webiny/api-aco-pg/project.js";
import {
    PLANETSCALE_COMPONENT,
    PLANETSCALE_EXTENSION_TYPE,
    PLANETSCALE_STORAGE_FAMILY,
    planetScaleParamsSchema
} from "./params.js";
import { PlanetScaleConfig } from "./infra/PlanetScaleConfig.js";
import { PlanetScaleHooks } from "./PlanetScaleHooks.js";
import { PlanetScaleStandalone } from "./standalone/PlanetScaleStandalone.js";
import { PlanetScaleCloudflare } from "./cloudflare/PlanetScaleCloudflare.js";
import { ProjectHosting } from "@webiny/project/extensions/hosting/index.js";
import { PlanetScaleConnectionType } from "./PlanetScaleConnectionType.js";

/**
 * Postgres on a PlanetScale Postgres branch: the API, with the Postgres CMS storage and the ACO
 * folder catalog, runs on a PlanetScale database. The same component, with the same params, in
 * AWS, standalone and Cloudflare projects: PlanetScale is an external service, reached the same way
 * from each. In all of them, the API's requests go through the branch's
 * PgBouncer (port 6432) as `<appRole>.<branchId>`, the schema setup straight to the database (port
 * 5432) as `<migratorRole>.<branchId>`, both over TLS verified against Node.js's own roots
 * (PlanetScale's certificates are Let's Encrypt's: there is no CA to ship), and the tables live in
 * `schema` (default `webiny`), which every connection sends as its `search_path`.
 *
 * On AWS, Webiny creates no database, no RDS Proxy and needs no VPC: the functions reach the
 * branch's host over the internet.
 * - The deploy stores the two roles' passwords in two Secrets Manager secrets it creates, one per
 *   role, and the functions read them from there. Pass them from env vars without the `WEBINY_`
 *   prefix (e.g. `PLANETSCALE_APP_PASSWORD`): the deploy copies every `WEBINY_*` variable into the
 *   API functions' env, where anyone who can view the functions would read them.
 * - Every deploy runs the schema setup, which never changes a role's settings.
 *
 * In a standalone project, the server connects as it does to any Postgres
 * (`PlanetScaleStandalone`), and runs the schema setup when it starts.
 *
 * On Cloudflare, the API runs next to the database, in the region `host` names (`region` when it
 * can't be read from there). The migrator's password goes to the setup Worker only.
 *
 * In all of them, PgBouncer's `max_db_connections` is set on the branch by hand (see DEVELOPMENT.md):
 * Webiny can't read or change PgBouncer's settings over its database connection.
 *
 * The roles and the schema are created once, as `postgres`, with the SQL in
 * `@webiny/planetscale/infra/planetscale-roles.sql`. Webiny never connects as `postgres`.
 *
 * What it renders, each piece in this package (see its DEVELOPMENT.md):
 * - `definitions`: registers this extension with the project SDK, which otherwise skips it when it
 *   reads the config, so the deploy steps below would find no PlanetScale settings;
 * - on AWS, `ExternalPostgres`: what every Postgres database needs (the `pg` database setup, the
 *   Postgres handlers, knex + pg in the api bundles), and nothing in the core app; and the
 *   package's deploy steps (`PlanetScaleHooks`): its deploy check and its Pulumi (the secrets, every
 *   API function's connection, and the schema setup's own role and connection);
 * - in a standalone project, `PlanetScaleStandalone`: `<Infra.Core.Postgres>` with PgBouncer's
 *   connection, the schema setup's own, and the same refusal as the AWS deploy check before the
 *   server is watched or built;
 * - in a Cloudflare project, `PlanetScaleCloudflare`: the database for the deploy's shared parts
 *   (`CloudflarePostgres`: both Workers' settings, the region, and the check that the pools fit
 *   PgBouncer's client limit), and the same refusal;
 * - `<HeadlessCmsPg />` and `<AcoPg />`, as `<Infra.Core.AuroraPostgres />` does.
 * - in all of them, `PlanetScaleConnectionType`: the storage's `SqlConnectionType/<storage id>` build
 *   param names the `planetscale` connection type, and an API extension registers it with
 *   Webiny's PgBouncer error handler, so its connections ask only PlanetScale's handlers.
 */
export const PlanetScale = defineExtension({
    type: PLANETSCALE_EXTENSION_TYPE,
    tags: { runtimeContext: "project", hosting: ["aws", "standalone", "cloudflare"] },
    description: "Run the API on a PlanetScale Postgres database, through its PgBouncer.",
    paramsSchema: planetScaleParamsSchema,
    render: params => {
        const hosting = ProjectHosting.fromEnv();

        return (
            <>
                <ExtensionDefinitions src={import.meta.dirname + "/definitions.js"} />
                {hosting.isStandalone() && <PlanetScaleStandalone {...params} />}
                {hosting.isCloudflare() && <PlanetScaleCloudflare {...params} />}
                {hosting.isAws() && (
                    <>
                        <ExternalPostgres
                            storageFamily={PLANETSCALE_STORAGE_FAMILY}
                            component={PLANETSCALE_COMPONENT}
                            poolSize={PlanetScaleConfig.fromParams(params).getPoolSize()}
                        />
                        <PlanetScaleHooks />
                    </>
                )}
                <PlanetScaleConnectionType />
                <HeadlessCmsPg />
                <AcoPg />
            </>
        );
    }
});
