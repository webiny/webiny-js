import React from "react";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { supabaseParamsSchema } from "@webiny/project-extensions-aws/extensions/index.js";
import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { createPathResolver } from "@webiny/project";
import {
    ApiAfterBuild,
    DatabaseSetup,
    ProjectDecorator
} from "@webiny/project/extensions/index.js";

const pg = createPathResolver(import.meta.dirname, "Postgres");
const supabase = createPathResolver(import.meta.dirname, "Supabase");

/**
 * The internal `SupabaseDatabase` that `<Infra.Supabase />` renders: the API runs on a Supabase
 * database. The api app reads these params through `getPostgresConfigFromExtension` and connects
 * every function to the project's pooler. Unlike `AuroraPostgresCluster`, it adds nothing to the
 * core app: no cluster, no RDS Proxy, no VPC.
 */
export const SupabaseDatabase = defineExtension({
    type: "Infra/SupabaseDatabase",
    tags: { runtimeContext: "project", hosting: "aws" },
    description: "The Supabase database the API runs on (internal).",
    paramsSchema: supabaseParamsSchema,
    render: () => {
        return (
            <>
                <DatabaseSetup setupName="pg" />
                <CoreBeforeDeploy src={supabase("ValidateSupabaseBeforeCoreDeploy.js")} />
                {/* Every API function runs the one api bundle: its Postgres entry, with knex + pg. */}
                <ProjectDecorator src={pg("ReplaceApiLambdaFnHandlers.js")} />
                <ApiAfterBuild src={pg("CopyPgModulesAfterApiBuild.js")} />
                <ApiAfterBuild src={supabase("CopySupabaseCaAfterApiBuild.js")} />
            </>
        );
    }
});
