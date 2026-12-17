import React from "react";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { externalPostgresParamsSchema } from "@webiny/project-extensions-aws/extensions/index.js";
import { createPathResolver } from "@webiny/project";
import {
    ApiAfterBuild,
    DatabaseSetup,
    ProjectDecorator
} from "@webiny/project/extensions/index.js";

const p = createPathResolver(import.meta.dirname, "Postgres");

/**
 * The internal `ExternalPostgres` a Postgres provider's extension renders: the API runs on a
 * Postgres database Webiny doesn't create. The core and api apps read its params through
 * `PostgresDatabaseConfig.fromExtension`; the core app adds no cluster for it, and the api app gives the
 * functions no database env (the provider's own extension does).
 */
export const ExternalPostgres = defineExtension({
    type: "Infra/ExternalPostgres",
    tags: { runtimeContext: "project", hosting: "aws" },
    description: "A Postgres database the API connects to, which Webiny doesn't create (internal).",
    paramsSchema: externalPostgresParamsSchema,
    render: () => {
        return (
            <>
                <DatabaseSetup setupName="pg" />
                {/* Every API function runs the one api bundle: its Postgres entry, with knex + pg. */}
                <ProjectDecorator src={p("ReplaceApiLambdaFnHandlers.js")} />
                {/* The RDS CA bundle only for Aurora tenant storages: the database isn't on Amazon RDS. */}
                <ApiAfterBuild src={p("CopyPgModulesOnlyAfterApiBuild.js")} />
            </>
        );
    }
});
