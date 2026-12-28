import { z } from "zod";
import { tenantStorageIdentitySchema } from "@webiny/project/tenantStorages/index.js";
// The module alone, not the package's index: a project's config loads no file storage or client.
// Not `PgSchema` from @webiny/api-storage-pg: that package depends, through others, on
// @webiny/project-extensions, which re-exports this one, so depending on it makes a cycle.
import { SCHEMA_NAME_PATTERN } from "@webiny/project-extensions-standalone/extensions/TenantStoragePostgres.js";

/** The type `<Infra.Core.Supabase />` records its params under in the project config. */
export const SUPABASE_EXTENSION_TYPE = "Infra/Supabase";

/** The type each `<Infra.Core.TenantStorage.Supabase>` records its params under. */
export const SUPABASE_TENANT_STORAGE_EXTENSION_TYPE = "Infra/TenantStorage/Supabase";

/* How the two components are named in the deploy's messages. */
export const SUPABASE_COMPONENT = "<Infra.Core.Supabase />";
export const SUPABASE_TENANT_STORAGE_COMPONENT = "<Infra.Core.TenantStorage.Supabase>";

/** How a deploy names the default storage, e.g. in its storages line. */
export const SUPABASE_STORAGE_FAMILY = "Supabase Postgres";

/* Supavisor's ports on the shared pooler host: transaction mode, and session mode. */
export const SUPABASE_TRANSACTION_POOLER_PORT = 6543;
export const SUPABASE_SESSION_POOLER_PORT = 5432;

export const SUPABASE_DEFAULT_DATABASE = "postgres";
export const SUPABASE_DEFAULT_APP_ROLE = "webiny_app";
export const SUPABASE_DEFAULT_MIGRATOR_ROLE = "webiny_migrator";
export const SUPABASE_DEFAULT_SCHEMA = "webiny";

/*
 * Connections one execution environment of the API's web function keeps. Every environment's
 * connections count against the shared pooler's client limit (200 on the smallest compute), and
 * the pooler runs each user's transactions on about 15 database connections whatever the clients,
 * so a pool as big as Aurora's 16 only queues in the pooler. 8 is a judgement from those two
 * numbers, not a measured optimum. The plain Lambda functions keep 1.
 */
export const SUPABASE_DEFAULT_POOL_SIZE = 8;
const SUPABASE_MAX_POOL_SIZE = 64;

const rolePassword = (role: string, envVar: string) =>
    z
        .string()
        .min(1, "Must be the role's password.")
        .describe(
            `The password of the ${role} role, as set by the one-time role setup. On AWS, the deploy stores it in a Secrets Manager secret of its own, which the functions read it from; it never goes into a function's env. In a standalone project, it goes into the server's env, as \`<Infra.Core.Postgres>\`'s password does. Read it from an environment variable, e.g. \`process.env.${envVar}\`, rather than writing it into the config, and not from one whose name starts with \`WEBINY_\`: an AWS deploy copies every \`WEBINY_*\` variable into the API functions' env.`
        );

const roleName = (defaultName: string, what: string) =>
    z
        .string()
        .regex(/^[a-z_][a-z0-9_]*$/, "Must be a Postgres role name in lowercase.")
        .optional()
        .describe(`${what} Default: \`${defaultName}\`.`);

/*
 * How a Supabase database is reached and logged into: the default storage's
 * (`<Infra.Core.Supabase />`) and each extra storage's (`<Infra.Core.TenantStorage.Supabase>`)
 * alike.
 */
const supabaseConnectionShape = {
    poolerHost: z
        .string()
        .regex(
            /^[a-z0-9-]+(\.[a-z0-9-]+)+$/,
            "Must be a host name, like `aws-0-eu-west-1.pooler.supabase.com`, with no protocol or port."
        )
        .describe(
            "The host of the project's shared pooler (Supavisor), from the Dashboard's Connect dialog, e.g. `aws-0-eu-west-1.pooler.supabase.com`."
        ),
    projectRef: z
        .string()
        .regex(/^[a-z0-9]+$/, "Must be the project's reference: lowercase letters and digits.")
        .describe(
            "The project's reference (the `<ref>` in `<ref>.supabase.co`). The pooler routes a login by it: the API logs in as `<appRole>.<ref>`."
        ),
    database: z
        .string()
        .min(1)
        .optional()
        .describe(`The database. Default: \`${SUPABASE_DEFAULT_DATABASE}\`.`),
    schema: z
        .string()
        .regex(
            SCHEMA_NAME_PATTERN,
            "Must be a Postgres schema name in lowercase: letters, digits and underscores."
        )
        .optional()
        .describe(
            `The schema Webiny's tables live in, owned by \`migratorRole\`. Every connection sends it as its \`search_path\`, and the schema setup refuses to run if it doesn't exist. One Supabase project can hold several storages, each in a schema of its own with a role pair of its own. Default: \`${SUPABASE_DEFAULT_SCHEMA}\`.`
        ),
    appRole: roleName(
        SUPABASE_DEFAULT_APP_ROLE,
        "The role the API runs as: it reads and writes rows and changes no schema."
    ),
    appPassword: rolePassword("API's", "SUPABASE_APP_PASSWORD"),
    migratorRole: roleName(
        SUPABASE_DEFAULT_MIGRATOR_ROLE,
        "The role that owns the schema, which the schema setup runs as: every AWS deploy's, and a standalone server's at start."
    ),
    migratorPassword: rolePassword("schema setup's", "SUPABASE_MIGRATOR_PASSWORD")
};

export const supabaseParamsSchema = z.object({
    ...supabaseConnectionShape,
    poolSize: z
        .number()
        .int()
        .min(1)
        .max(SUPABASE_MAX_POOL_SIZE)
        .optional()
        .describe(
            `The most connections one execution environment of the API's web function keeps open, to this database and to each extra storage; the plain Lambda functions keep 1. In a standalone project, the most the server keeps open. Default: ${SUPABASE_DEFAULT_POOL_SIZE}.`
        )
});

export type SupabaseParams = z.infer<typeof supabaseParamsSchema>;

/*
 * An extra storage's: its identity and its database. No pool size: the web function gives every
 * storage the default storage's.
 */
export const tenantStorageSupabaseParamsSchema = z.object({
    ...tenantStorageIdentitySchema,
    ...supabaseConnectionShape
});

export type TenantStorageSupabaseParams = z.infer<typeof tenantStorageSupabaseParamsSchema>;
