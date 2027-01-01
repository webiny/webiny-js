import React from "react";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { ExtensionDefinitions } from "@webiny/project/extensions/index.js";
import { ExternalTenantStorage } from "@webiny/project-extensions-aws/extensions/index.js";
import { HeadlessCmsPg } from "@webiny/api-headless-cms-pg/project.js";
import { AcoPg } from "@webiny/api-aco-pg/project.js";
import {
    SUPABASE_DEFAULT_POOL_SIZE,
    SUPABASE_STORAGE_FAMILY,
    SUPABASE_TENANT_STORAGE_COMPONENT,
    SUPABASE_TENANT_STORAGE_EXTENSION_TYPE,
    tenantStorageSupabaseParamsSchema
} from "./params.js";
import { SupabaseHooks } from "./SupabaseHooks.js";
import { TenantStorageSupabaseStandalone } from "./standalone/TenantStorageSupabaseStandalone.js";
import { ProjectHosting } from "@webiny/project/extensions/hosting/index.js";
import { SupabaseConnectionType } from "./SupabaseConnectionType.js";

/**
 * An extra storage tenants can be placed on, in a Supabase database: a project of its own, or a
 * schema of its own in a project another storage uses (`schema`, default `webiny`). Only tenants
 * whose `settings.storage` names its `id` run on it; root and every other tenant stay on the default
 * storage: this one when it's marked with `default`, else the main storage, whichever it is
 * (DynamoDB, DynamoDB + OpenSearch, `<Infra.Core.AuroraPostgres />` or `<Infra.Core.Supabase />` on
 * AWS; SQLite, Postgres, PGlite or `<Infra.Core.Supabase />` in a standalone project), or another
 * tenant storage marked so. Webiny creates no database and needs no VPC for it. The same component, with
 * the same params, in AWS and standalone projects.
 *
 * It connects as `<Infra.Core.Supabase />` does, with a role pair of its own: the API through the
 * transaction pooler as `<appRole>.<projectRef>`, the schema setup through the session pooler as
 * `<migratorRole>.<projectRef>`, both in `schema`. The deploy stores the two passwords in two
 * secrets of the storage's own; pass them from env vars without the `WEBINY_` prefix. A standalone
 * server runs the storage's schema setup when it starts. Set the roles and the schema up once, as
 * `postgres`, with `@webiny/supabase/infra/supabase-roles.sql`.
 *
 * Retire a storage (`retired`) before removing its declaration: the deploy refuses to go on when a
 * storage that wasn't retired disappears, as for every extra storage.
 *
 * What it renders, each piece in this package (see its DEVELOPMENT.md):
 * - on AWS, `ExternalTenantStorage`: the storage for the deploy's shared parts (its id checked with
 *   every other storage's, the storages line, the removal guard, the API's entry with tenant
 *   storages and knex + pg in its bundles), and nothing in the core app; and the package's deploy
 *   steps (`SupabaseHooks`), which handle every Supabase database of the config at once;
 * - in a standalone project, `TenantStorageSupabaseStandalone`:
 *   `<Infra.Core.TenantStorage.Postgres>` on the transaction pooler, with its schema and the schema
 *   setup's own connection, and the same refusal as the AWS deploy check before the server is
 *   watched or built;
 * - `<HeadlessCmsPg />` and `<AcoPg />`, which register only for tenants on a Postgres storage.
 * - in both, `SupabaseConnectionType`: the storage's `SqlConnectionType/<storage id>` build param
 *   names the `supabase` connection type, and an API extension registers it with Webiny's
 *   Supavisor error handler, so its connections ask only Supabase's handlers.
 */
export const TenantStorageSupabase = defineExtension({
    type: SUPABASE_TENANT_STORAGE_EXTENSION_TYPE,
    tags: { runtimeContext: "project", hosting: ["aws", "standalone"] },
    description:
        "Declare an extra storage tenants can be placed on: a Supabase database, through its shared pooler.",
    multiple: true,
    paramsSchema: tenantStorageSupabaseParamsSchema,
    render: params => {
        const hosting = ProjectHosting.fromEnv();

        return (
            <>
                <ExtensionDefinitions src={import.meta.dirname + "/definitions.js"} />
                {hosting.isStandalone() && <TenantStorageSupabaseStandalone {...params} />}
                {hosting.isAws() && (
                    <>
                        <ExternalTenantStorage
                            id={params.id}
                            label={params.label}
                            // Only when set: a property rendered with an undefined value becomes an
                            // empty object in the config, which the schema refuses.
                            {...(params.retired !== undefined && { retired: params.retired })}
                            {...(params.default !== undefined && { default: params.default })}
                            {...(params.default && { poolSize: SUPABASE_DEFAULT_POOL_SIZE })}
                            family={SUPABASE_STORAGE_FAMILY}
                            component={SUPABASE_TENANT_STORAGE_COMPONENT}
                        />
                        <SupabaseHooks />
                    </>
                )}
                <SupabaseConnectionType storageId={params.id} />
                <HeadlessCmsPg />
                <AcoPg />
            </>
        );
    }
});
