import React from "react";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { ExtensionDefinitions } from "@webiny/project/extensions/index.js";
import { ExternalTenantStorage } from "@webiny/project-extensions-aws/extensions/index.js";
import { HeadlessCmsPg } from "@webiny/api-headless-cms-pg/project.js";
import { AcoPg } from "@webiny/api-aco-pg/project.js";
import {
    PLANETSCALE_DEFAULT_POOL_SIZE,
    PLANETSCALE_STORAGE_FAMILY,
    PLANETSCALE_TENANT_STORAGE_COMPONENT,
    PLANETSCALE_TENANT_STORAGE_EXTENSION_TYPE,
    tenantStoragePlanetScaleParamsSchema
} from "./params.js";
import { PlanetScaleHooks } from "./PlanetScaleHooks.js";
import { TenantStoragePlanetScaleStandalone } from "./standalone/TenantStoragePlanetScaleStandalone.js";
import { TenantStoragePlanetScaleCloudflare } from "./cloudflare/TenantStoragePlanetScaleCloudflare.js";
import { ProjectHosting } from "@webiny/project/extensions/hosting/index.js";
import { PlanetScaleConnectionType } from "./PlanetScaleConnectionType.js";

/**
 * An extra storage tenants can be placed on, in a PlanetScale Postgres branch: a branch of its own,
 * or a schema of its own in a branch another storage uses (`schema`, default `webiny`). Only
 * tenants whose `settings.storage` names its `id` run on it; root and every other tenant stay on the
 * default storage: this one when it's marked with `default`, else the main storage, whichever it is
 * (DynamoDB, DynamoDB + OpenSearch, `<Infra.Core.AuroraPostgres />` or `<Infra.Core.PlanetScale />`
 * on AWS; SQLite, Postgres, PGlite or `<Infra.Core.PlanetScale />` in a standalone project;
 * `<Infra.Core.PlanetScale />` on Cloudflare), or
 * another tenant storage marked so. Webiny creates no database and needs no
 * VPC for it. The same component, with the same params, in AWS, standalone and Cloudflare projects.
 *
 * It connects as `<Infra.Core.PlanetScale />` does, with a role pair of its own: the API through
 * the branch's PgBouncer (6432) as `<appRole>.<branchId>`, the schema setup directly (5432) as
 * `<migratorRole>.<branchId>`, both in `schema`. The deploy stores the two passwords in two secrets
 * of the storage's own; pass them from env vars without the `WEBINY_` prefix. A standalone server
 * runs the storage's schema setup when it starts. Set the roles and the
 * schema up once, as `postgres`, with `@webiny/planetscale/infra/planetscale-roles.sql`, and set the
 * branch's PgBouncer `max_db_connections` by hand when the storage has a branch of its own (see
 * DEVELOPMENT.md).
 *
 * Retire a storage (`retired`) before removing its declaration: the deploy refuses to go on when a
 * storage that wasn't retired disappears, as for every extra storage.
 *
 * What it renders, each piece in this package (see its DEVELOPMENT.md):
 * - on AWS, `ExternalTenantStorage`: the storage for the deploy's shared parts (its id checked with
 *   every other storage's, the storages line, the removal guard, the API's entry with tenant
 *   storages and knex + pg in its bundles), and nothing in the core app; and the package's deploy
 *   steps (`PlanetScaleHooks`), which handle every PlanetScale database of the config at once;
 * - in a standalone project, `TenantStoragePlanetScaleStandalone`:
 *   `<Infra.Core.TenantStorage.Postgres>` on PgBouncer, with its schema and the schema setup's own
 *   connection, and the same refusal as the AWS deploy check before the server is watched or built;
 * - in a Cloudflare project, `TenantStoragePlanetScaleCloudflare`: the storage for the deploy's
 *   shared parts (`CloudflareTenantStorage`), and the same refusal;
 * - `<HeadlessCmsPg />` and `<AcoPg />`, which register only for tenants on a Postgres storage.
 * - in all of them, `PlanetScaleConnectionType`: the storage's `SqlConnectionType/<storage id>` build
 *   param names the `planetscale` connection type, and an API extension registers it with
 *   Webiny's PgBouncer error handler, so its connections ask only PlanetScale's handlers.
 */
export const TenantStoragePlanetScale = defineExtension({
    type: PLANETSCALE_TENANT_STORAGE_EXTENSION_TYPE,
    tags: { runtimeContext: "project", hosting: ["aws", "standalone", "cloudflare"] },
    description:
        "Declare an extra storage tenants can be placed on: a PlanetScale Postgres database, through its PgBouncer.",
    multiple: true,
    paramsSchema: tenantStoragePlanetScaleParamsSchema,
    render: params => {
        const hosting = ProjectHosting.fromEnv();

        return (
            <>
                <ExtensionDefinitions src={import.meta.dirname + "/definitions.js"} />
                {hosting.isStandalone() && <TenantStoragePlanetScaleStandalone {...params} />}
                {hosting.isCloudflare() && <TenantStoragePlanetScaleCloudflare {...params} />}
                {hosting.isAws() && (
                    <>
                        <ExternalTenantStorage
                            id={params.id}
                            label={params.label}
                            // Only when set: a property rendered with an undefined value becomes an
                            // empty object in the config, which the schema refuses.
                            {...(params.retired !== undefined && { retired: params.retired })}
                            {...(params.default !== undefined && { default: params.default })}
                            {...(params.default && { poolSize: PLANETSCALE_DEFAULT_POOL_SIZE })}
                            family={PLANETSCALE_STORAGE_FAMILY}
                            component={PLANETSCALE_TENANT_STORAGE_COMPONENT}
                        />
                        <PlanetScaleHooks />
                    </>
                )}
                <PlanetScaleConnectionType storageId={params.id} />
                <HeadlessCmsPg />
                <AcoPg />
            </>
        );
    }
});
