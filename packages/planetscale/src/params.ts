import { z } from "zod";
import { tenantStorageIdentitySchema } from "@webiny/project/tenantStorages/index.js";
import { CloudRegion } from "@webiny/project-extensions-cloudflare/databases/CloudRegion.js";
// The module alone, not the package's index: a project's config loads no file storage or client.
// Not `PgSchema` from @webiny/api-storage-pg: that package depends, through others, on
// @webiny/project-extensions, which re-exports this one, so depending on it makes a cycle.
import { SCHEMA_NAME_PATTERN } from "@webiny/project-extensions-standalone/extensions/TenantStoragePostgres.js";

/** The type `<Infra.Core.PlanetScale />` records its params under in the project config. */
export const PLANETSCALE_EXTENSION_TYPE = "Infra/PlanetScale";

/** The type each `<Infra.Core.TenantStorage.PlanetScale>` records its params under. */
export const PLANETSCALE_TENANT_STORAGE_EXTENSION_TYPE = "Infra/TenantStorage/PlanetScale";

/* How the two components are named in the deploy's messages. */
export const PLANETSCALE_COMPONENT = "<Infra.Core.PlanetScale />";
export const PLANETSCALE_TENANT_STORAGE_COMPONENT = "<Infra.Core.TenantStorage.PlanetScale>";

/** How a deploy names the default storage, e.g. in its storages line. */
export const PLANETSCALE_STORAGE_FAMILY = "PlanetScale Postgres";

/*
 * The two ports on the branch's host: PgBouncer, which runs every client's transactions on a few
 * database connections (transaction mode only), and the database itself, directly.
 */
export const PLANETSCALE_PGBOUNCER_PORT = 6432;
export const PLANETSCALE_DIRECT_PORT = 5432;

export const PLANETSCALE_DEFAULT_DATABASE = "postgres";
export const PLANETSCALE_DEFAULT_APP_ROLE = "webiny_app";
export const PLANETSCALE_DEFAULT_MIGRATOR_ROLE = "webiny_migrator";
export const PLANETSCALE_DEFAULT_SCHEMA = "webiny";

/*
 * Connections one execution environment of the API's web function keeps. Measured on the smallest
 * database (PS-5, 25 connections): one busy environment used 8 of the database's connections, and a
 * pool of 16 served requests no faster than 8, because PgBouncer runs them all on the few database
 * connections it may open. Its 400 client slots are far from what binds. The plain Lambda
 * functions keep 1.
 */
export const PLANETSCALE_DEFAULT_POOL_SIZE = 8;
const PLANETSCALE_MAX_POOL_SIZE = 64;

/*
 * The same for one API object on Cloudflare. Smaller, because several objects run the API all the
 * time, each with a pool of its own, and a deploy runs old and new ones together.
 */
export const PLANETSCALE_CLOUDFLARE_POOL_SIZE = 5;

/*
 * The clients one branch's PgBouncer accepts (`max_client_conn`), as read on a PS-5. PlanetScale's
 * docs say 100.
 */
export const PLANETSCALE_PGBOUNCER_MAX_CLIENTS = 400;

const rolePassword = (role: string, envVar: string) =>
    z
        .string()
        .min(1, "Must be the role's password.")
        .describe(
            `The password of the ${role} role, as set by the one-time role setup. On AWS, the deploy stores it in a Secrets Manager secret of its own, which the functions read it from; it never goes into a function's env. On Cloudflare, it is a secret of the Workers that need it: the migrator's goes to the setup Worker only. Read it from an environment variable, e.g. \`process.env.${envVar}\`, rather than writing it into the config, and not from one whose name starts with \`WEBINY_\`: an AWS deploy copies every \`WEBINY_*\` variable into the API functions' env.`
        );

const roleName = (defaultName: string, what: string) =>
    z
        .string()
        .regex(/^[a-z_][a-z0-9_]*$/, "Must be a Postgres role name in lowercase.")
        .optional()
        .describe(`${what} Default: \`${defaultName}\`.`);

/*
 * How a PlanetScale Postgres branch is reached and logged into: the default storage's
 * (`<Infra.Core.PlanetScale />`) and each extra storage's
 * (`<Infra.Core.TenantStorage.PlanetScale>`) alike.
 */
const planetScaleConnectionShape = {
    host: z
        .string()
        .regex(
            /^[a-z0-9-]+(\.[a-z0-9-]+)+$/,
            "Must be a host name, like `aws-eu-central-1-2.pg.psdb.cloud`, with no protocol or port."
        )
        .describe(
            "The branch's host, from the database's Connect page, e.g. `aws-eu-central-1-2.pg.psdb.cloud`. Its PgBouncer (6432) and the database itself (5432) are both on it."
        ),
    branchId: z
        .string()
        .regex(/^[a-z0-9]+$/, "Must be the branch's id: lowercase letters and digits.")
        .describe(
            "The branch's id: the part after the dot in the `postgres.<branch id>` user the Connect page shows. The host is shared by many branches, and routes a login by it: the API logs in as `<appRole>.<branch id>`."
        ),
    database: z
        .string()
        .min(1)
        .optional()
        .describe(`The database. Default: \`${PLANETSCALE_DEFAULT_DATABASE}\`.`),
    schema: z
        .string()
        .regex(
            SCHEMA_NAME_PATTERN,
            "Must be a Postgres schema name in lowercase: letters, digits and underscores."
        )
        .optional()
        .describe(
            `The schema Webiny's tables live in, owned by \`migratorRole\`. Every connection sends it as its \`search_path\`, and the schema setup refuses to run if it doesn't exist. One branch can hold several storages, each in a schema of its own with a role pair of its own. Default: \`${PLANETSCALE_DEFAULT_SCHEMA}\`.`
        ),
    appRole: roleName(
        PLANETSCALE_DEFAULT_APP_ROLE,
        "The role the API runs as, through PgBouncer: it reads and writes rows and changes no schema."
    ),
    appPassword: rolePassword("API's", "PLANETSCALE_APP_PASSWORD"),
    migratorRole: roleName(
        PLANETSCALE_DEFAULT_MIGRATOR_ROLE,
        "The role that owns the schema, which every deploy's schema setup runs as, on the direct connection."
    ),
    migratorPassword: rolePassword("schema setup's", "PLANETSCALE_MIGRATOR_PASSWORD"),
    region: CloudRegion.schema
        .optional()
        .describe(
            "Only used on Cloudflare, where the API runs next to the default storage's database: the cloud region the database is in, e.g. `aws:eu-central-1`. Default: read from `host`. Set it when the build says it can't tell."
        )
};

export const planetScaleParamsSchema = z.object({
    ...planetScaleConnectionShape,
    poolSize: z
        .number()
        .int()
        .min(1)
        .max(PLANETSCALE_MAX_POOL_SIZE)
        .optional()
        .describe(
            `The most connections one execution environment of the API's web function keeps open, to this database and to each extra storage; the plain Lambda functions keep 1. On Cloudflare, the same for each API object. Default: ${PLANETSCALE_DEFAULT_POOL_SIZE}, on Cloudflare ${PLANETSCALE_CLOUDFLARE_POOL_SIZE}.`
        )
});

export type PlanetScaleParams = z.infer<typeof planetScaleParamsSchema>;

/*
 * An extra storage's: its identity and its database. No pool size: the web function, and an API
 * object on Cloudflare, gives every storage the default storage's.
 */
export const tenantStoragePlanetScaleParamsSchema = z.object({
    ...tenantStorageIdentitySchema,
    ...planetScaleConnectionShape
});

export type TenantStoragePlanetScaleParams = z.infer<typeof tenantStoragePlanetScaleParamsSchema>;
