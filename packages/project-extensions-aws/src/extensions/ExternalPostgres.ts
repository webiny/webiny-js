import { z } from "zod";
import { defineExtension } from "@webiny/project/defineExtension/index.js";

export const EXTERNAL_POSTGRES_MAX_POOL_SIZE = 64;

export const externalPostgresParamsSchema = z.object({
    storageFamily: z
        .string()
        .min(1)
        .describe(
            "How the deploy names the default storage, e.g. in its storages line. A Postgres provider's own name, like `Acme Postgres`."
        ),
    component: z
        .string()
        .min(1)
        .optional()
        .describe(
            "How a project config adds the provider, e.g. `<Infra.Acme />`, for the deploy's messages about the default storage."
        ),
    poolSize: z
        .number()
        .int()
        .min(1)
        .max(EXTERNAL_POSTGRES_MAX_POOL_SIZE)
        .describe(
            "The most database connections one execution environment of the API's web function keeps open. The plain Lambda functions keep 1."
        )
});

export type ExternalPostgresParams = z.infer<typeof externalPostgresParamsSchema>;

/**
 * Internal: the API runs on a Postgres database the project connects to but Webiny doesn't create.
 * A Postgres provider's own extension renders it, and brings everything specific to the provider
 * itself: how the API's functions connect (their `WEBINY_PG_*` env), the secrets they read the
 * password from, how the schema setup connects, and any deploy checks.
 *
 * What it gives the API is what every Postgres database needs: the `pg` database setup, the
 * Postgres handlers in every API function, and knex + pg in the api bundles. It adds nothing to the
 * core app (no cluster, no RDS Proxy, no VPC) and gives the functions no database env.
 *
 * Exported because `@webiny/project-aws` registers its implementation and reads its params
 * (`PostgresDatabaseConfig.fromExtension`).
 */
export const ExternalPostgres = defineExtension({
    type: "Infra/ExternalPostgres",
    tags: { runtimeContext: "project", hosting: "aws" },
    description: "A Postgres database the API connects to, which Webiny doesn't create (internal).",
    paramsSchema: externalPostgresParamsSchema,
    render: () => {
        throw new Error(
            `An external Postgres database requires the "@webiny/project-aws" package.`
        );
    }
});
