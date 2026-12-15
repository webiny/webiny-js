import React from "react";
import { createPathResolver } from "@webiny/project";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import {
    ApiAfterBuild,
    ApiBeforeWatch,
    ExtensionDefinitions
} from "@webiny/project/extensions/index.js";
import {
    ApiPulumi,
    CoreBeforeDeploy,
    ExternalPostgres
} from "@webiny/project-extensions-aws/extensions/index.js";
import { HeadlessCmsPg } from "@webiny/api-headless-cms-pg/project.js";
import { AcoPg } from "@webiny/api-aco-pg/project.js";
import {
    SUPABASE_DEFAULT_POOL_SIZE,
    SUPABASE_EXTENSION_TYPE,
    SUPABASE_STORAGE_FAMILY,
    supabaseParamsSchema
} from "./params.js";

/* The deploy-time code: each file is loaded by path, by the deploy step it hooks into. */
const infra = createPathResolver(import.meta.dirname, "infra");

/**
 * Postgres on AWS, in a Supabase project: the API, with the Postgres CMS storage and the ACO folder
 * catalog, runs on a Supabase database instead of an Aurora cluster. Webiny creates no database, no
 * RDS Proxy and needs no VPC: the functions reach the project's shared pooler over the internet,
 * with TLS verified against Supabase's root CA, which the api build ships in the functions' code.
 *
 * - The API's functions go through the transaction pooler (port 6543) as `<appRole>.<projectRef>`.
 * - Every deploy's schema setup goes through the session pooler (port 5432) as
 *   `<migratorRole>.<projectRef>`, and never changes a role's settings.
 * - The deploy stores the two roles' passwords in two Secrets Manager secrets it creates, one per
 *   role, and the functions read them from there. Pass them from env vars without the `WEBINY_`
 *   prefix (e.g. `SUPABASE_APP_PASSWORD`): the deploy copies every `WEBINY_*` variable into the API
 *   functions' env, where anyone who can view the functions would read them.
 *
 * The roles and the `webiny` schema are created once, as `postgres`, with the SQL in
 * `@webiny/supabase/infra/supabase-roles.sql`. The deploy never connects as `postgres`.
 *
 * What it renders, each piece in this package (see its DEVELOPMENT.md):
 * - `definitions`: registers this extension with the project SDK, which otherwise skips it when it
 *   reads the config, so the deploy steps below would find no Supabase settings;
 * - `ExternalPostgres`: what every Postgres database needs (the `pg` database setup, the Postgres
 *   handlers, knex + pg in the api bundles), and nothing in the core app;
 * - `infra/ValidateSupabaseBeforeCoreDeploy`: refuses settings Supabase can't run with;
 * - `infra/SupabaseApiPulumi`: the secrets, every API function's connection, and the schema setup's
 *   own role and connection;
 * - `infra/CopySupabaseCaAfterApiBuild`: Supabase's root CA into the api bundles;
 * - `infra/RefuseApiWatchWithSupabase`: watching the API isn't supported yet;
 * - `<HeadlessCmsPg />` and `<AcoPg />`, as `<Infra.AuroraPostgres />` does.
 */
export const Supabase = defineExtension({
    type: SUPABASE_EXTENSION_TYPE,
    tags: { runtimeContext: "project", hosting: "aws" },
    description: "Run the API on a Supabase Postgres database, through its shared pooler.",
    paramsSchema: supabaseParamsSchema,
    render: params => {
        return (
            <>
                <ExtensionDefinitions src={import.meta.dirname + "/definitions.js"} />
                <ExternalPostgres
                    storageFamily={SUPABASE_STORAGE_FAMILY}
                    component="<Infra.Supabase />"
                    poolSize={params.poolSize ?? SUPABASE_DEFAULT_POOL_SIZE}
                />
                <CoreBeforeDeploy src={infra("ValidateSupabaseBeforeCoreDeploy.js")} />
                <ApiPulumi src={infra("SupabaseApiPulumi.js")} />
                <ApiAfterBuild src={infra("CopySupabaseCaAfterApiBuild.js")} />
                <ApiBeforeWatch src={infra("RefuseApiWatchWithSupabase.js")} />
                <HeadlessCmsPg />
                <AcoPg />
            </>
        );
    }
});
