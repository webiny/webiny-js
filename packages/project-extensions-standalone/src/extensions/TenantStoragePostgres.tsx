import React from "react";
import { z } from "zod";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { tenantStorageIdentitySchema } from "@webiny/project/tenantStorages/index.js";
import { HeadlessCmsPg } from "@webiny/api-headless-cms-pg/project.js";
import { AcoPg } from "@webiny/api-aco-pg/project.js";
import { postgresConnectionSchema, toPostgresConnectionEnv } from "./Postgres.js";

/**
 * A schema name the API accepts (`PgSchema` in @webiny/api-storage-pg): a lowercase, unquoted
 * Postgres identifier. A copy, because config packages can't depend on the API's storage package:
 * it sits above `@webiny/project-extensions` in the workspace graph, so a dependency on it would
 * make a cycle.
 */
export const SCHEMA_NAME_PATTERN = /^[a-z_][a-z0-9_]{0,62}$/;

const setupConnectionSchema = z
    .object({
        host: z.string().min(1).optional().describe("Host. Default: the storage's `host`."),
        port: z.number().int().optional().describe("Port. Default: the storage's `port`."),
        user: z.string().min(1).optional().describe("User. Default: the storage's `user`."),
        password: z
            .string()
            .min(1)
            .optional()
            .describe("Password. Default: the storage's `password`.")
    })
    .describe(
        "A connection of the storage's own for its schema setup, which the server runs at start and closes afterwards: each field set replaces the storage's, everything else (database, TLS, schema) stays the storage's. For a database the API reaches through a transaction-mode pooler, whose schema setup has to hold one session (another port) and may log in as the role that owns the schema (another user). Can't be combined with `connectionString`. Default: the setup runs on the storage's connection."
    );

const paramsSchema = z.object({
    ...tenantStorageIdentitySchema,
    ...postgresConnectionSchema,
    schema: z
        .string()
        .regex(
            SCHEMA_NAME_PATTERN,
            "Must be a Postgres schema name in lowercase: letters, digits and underscores."
        )
        .optional()
        .describe(
            "The schema the storage's tables live in. Every connection sends it as its `search_path`, and the schema setup refuses to run if it doesn't exist or the session isn't in it. Default: the server's or the role's own `search_path`."
        ),
    setup: setupConnectionSchema.optional()
});

export type TenantStoragePostgresParams = z.infer<typeof paramsSchema>;

/**
 * The storage's connection under the `WEBINY_PG_*` names the API reads for it from
 * `WEBINY_TENANT_STORAGES` (`createPgTenantStorages` in @webiny/api-storage-pg):
 * `<Infra.Core.Postgres>`'s settings, plus its schema (`WEBINY_PG_SCHEMA`) and its schema setup's
 * own connection (`WEBINY_PG_SETUP_HOST`, `_PORT`, `_USER`, `_PASSWORD`), the names the default
 * storage's env uses.
 */
export const toTenantStoragePostgresConnectionEnv = (
    params: TenantStoragePostgresParams
): Record<string, string> => {
    const env = toPostgresConnectionEnv(params);
    if (params.schema) {
        env.WEBINY_PG_SCHEMA = params.schema;
    }
    const setup = params.setup;
    if (setup) {
        if (params.connectionString) {
            throw new Error(
                `<Infra.Core.TenantStorage.Postgres id="${params.id}"> can't take both \`setup\` and \`connectionString\`: the connection string's host, port, user and password would win. Set the storage's connection with \`host\`, \`port\`, \`user\` and \`password\` instead.`
            );
        }
        const setupEnv: Record<string, string | undefined> = {
            WEBINY_PG_SETUP_HOST: setup.host,
            WEBINY_PG_SETUP_PORT: setup.port === undefined ? undefined : String(setup.port),
            WEBINY_PG_SETUP_USER: setup.user,
            WEBINY_PG_SETUP_PASSWORD: setup.password
        };
        for (const [name, value] of Object.entries(setupEnv)) {
            if (value !== undefined) {
                env[name] = value;
            }
        }
    }
    return env;
};

/*
 * An extra storage tenants can be placed on: a Postgres server the project runs, reached with the
 * same connection details as `<Infra.Core.Postgres>`. Nothing is provisioned. Only tenants whose
 * `settings.storage` names its `id` run on it; root and every other tenant stay on the default
 * storage (the database `<Infra.Core.Sqlite>`, `<Infra.Core.Postgres>` or `<Infra.Core.Pglite>`
 * picks).
 *
 * Optionally, its tables live in a `schema` of their own, and its schema setup, which the server runs
 * at start, connects elsewhere (`setup`): another port or user, e.g. a pooler's session port as the
 * role that owns the schema.
 *
 * Renders the Postgres CMS and folder modules tenants on it need. They register only for tenants on
 * a Postgres storage, so a SQLite default keeps its own CMS.
 *
 * The API reads the declared storages from `WEBINY_TENANT_STORAGES`, which `webiny watch` and
 * `webiny-standalone serve` set from the config. Retire a storage (`retired`) before removing its
 * declaration: the server refuses to start when a storage that wasn't retired disappears.
 */
export const TenantStoragePostgres = defineExtension({
    type: "Infra/TenantStorage/Postgres",
    tags: { runtimeContext: "project", hosting: "standalone" },
    description:
        "Declare an extra Postgres storage tenants can be placed on, by its connection details (standalone hosting type).",
    multiple: true,
    paramsSchema,
    render: () => {
        return (
            <>
                <HeadlessCmsPg />
                <AcoPg />
            </>
        );
    }
});
