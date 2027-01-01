import React from "react";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { ExtensionDefinitions } from "@webiny/project/extensions/index.js";
import { ExternalPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import { HeadlessCmsPg } from "@webiny/api-headless-cms-pg/project.js";
import { AcoPg } from "@webiny/api-aco-pg/project.js";
import {
    SUPABASE_COMPONENT,
    SUPABASE_DEFAULT_POOL_SIZE,
    SUPABASE_EXTENSION_TYPE,
    SUPABASE_STORAGE_FAMILY,
    supabaseParamsSchema
} from "./params.js";
import { SupabaseHooks } from "./SupabaseHooks.js";
import { SupabaseStandalone } from "./standalone/SupabaseStandalone.js";
import { ProjectHosting } from "@webiny/project/extensions/hosting/index.js";
import { SupabaseConnectionType } from "./SupabaseConnectionType.js";

/**
 * Postgres in a Supabase project: the API, with the Postgres CMS storage and the ACO folder catalog,
 * runs on a Supabase database. The same component, with the same params, in AWS and standalone
 * projects: Supabase is an external service, reached the same way from both. In both, the API's
 * requests go through the transaction pooler (port 6543) as `<appRole>.<projectRef>`, the schema
 * setup through the session pooler (port 5432) as `<migratorRole>.<projectRef>`, with TLS verified
 * against Supabase's root CA, which this package ships, and the tables live in `schema` (default
 * `webiny`), which every connection sends as its `search_path`.
 *
 * On AWS, Webiny creates no database, no RDS Proxy and needs no VPC: the functions reach the
 * project's shared pooler over the internet.
 * - The deploy stores the two roles' passwords in two Secrets Manager secrets it creates, one per
 *   role, and the functions read them from there. Pass them from env vars without the `WEBINY_`
 *   prefix (e.g. `SUPABASE_APP_PASSWORD`): the deploy copies every `WEBINY_*` variable into the API
 *   functions' env, where anyone who can view the functions would read them.
 * - Every deploy runs the schema setup, which never changes a role's settings.
 *
 * In a standalone project, the server connects as it does to any Postgres (`SupabaseStandalone`), and
 * runs the schema setup when it starts.
 *
 * The roles and the schema are created once, as `postgres`, with the SQL in
 * `@webiny/supabase/infra/supabase-roles.sql`. Webiny never connects as `postgres`.
 *
 * What it renders, each piece in this package (see its DEVELOPMENT.md):
 * - `definitions`: registers this extension with the project SDK, which otherwise skips it when it
 *   reads the config, so the deploy steps below would find no Supabase settings;
 * - on AWS, `ExternalPostgres`: what every Postgres database needs (the `pg` database setup, the
 *   Postgres handlers, knex + pg in the api bundles), and nothing in the core app; and the package's
 *   deploy steps (`SupabaseHooks`): its deploy check, its Pulumi (the secrets, every API function's
 *   connection, and the schema setup's own role and connection), Supabase's root CA into the api
 *   bundles, and the same CA for `webiny watch api`;
 * - in a standalone project, `SupabaseStandalone`: `<Infra.Core.Postgres>` with the transaction
 *   pooler's connection, the schema setup's own, and the same refusal as the AWS deploy check
 *   before the server is watched or built;
 * - `<HeadlessCmsPg />` and `<AcoPg />`, as `<Infra.Core.AuroraPostgres />` does.
 * - in both, `SupabaseConnectionType`: the storage's `SqlConnectionType/<storage id>` build param
 *   names the `supabase` connection type, and an API extension registers it with Webiny's
 *   Supavisor error handler, so its connections ask only Supabase's handlers.
 */
export const Supabase = defineExtension({
    type: SUPABASE_EXTENSION_TYPE,
    tags: { runtimeContext: "project", hosting: ["aws", "standalone"] },
    description: "Run the API on a Supabase Postgres database, through its shared pooler.",
    paramsSchema: supabaseParamsSchema,
    render: params => {
        const hosting = ProjectHosting.fromEnv();

        return (
            <>
                <ExtensionDefinitions src={import.meta.dirname + "/definitions.js"} />
                {hosting.isStandalone() && <SupabaseStandalone {...params} />}
                {hosting.isAws() && (
                    <>
                        <ExternalPostgres
                            storageFamily={SUPABASE_STORAGE_FAMILY}
                            component={SUPABASE_COMPONENT}
                            poolSize={params.poolSize ?? SUPABASE_DEFAULT_POOL_SIZE}
                        />
                        <SupabaseHooks />
                    </>
                )}
                <SupabaseConnectionType />
                <HeadlessCmsPg />
                <AcoPg />
            </>
        );
    }
});
