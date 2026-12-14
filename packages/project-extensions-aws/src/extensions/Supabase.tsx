import React from "react";
import { z } from "zod";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { HeadlessCmsPg } from "@webiny/api-headless-cms-pg/project.js";
import { AcoPg } from "@webiny/api-aco-pg/project.js";

/* Supavisor's ports on the shared pooler host: transaction mode, and session mode. */
export const SUPABASE_TRANSACTION_POOLER_PORT = 6543;
export const SUPABASE_SESSION_POOLER_PORT = 5432;

export const SUPABASE_DEFAULT_DATABASE = "postgres";
export const SUPABASE_DEFAULT_APP_ROLE = "webiny_app";
export const SUPABASE_DEFAULT_MIGRATOR_ROLE = "webiny_migrator";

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
            `The password of the ${role} role, as set by the one-time role setup. The deploy stores it in a Secrets Manager secret of its own, which the functions read it from; it never goes into a function's env. Read it from an environment variable, e.g. \`process.env.${envVar}\`, rather than writing it into the config, and not from one whose name starts with \`WEBINY_\`: the deploy copies every \`WEBINY_*\` variable into the API functions' env.`
        );

const roleName = (defaultName: string, what: string) =>
    z
        .string()
        .regex(/^[a-z_][a-z0-9_]*$/, "Must be a Postgres role name in lowercase.")
        .optional()
        .describe(`${what} Default: \`${defaultName}\`.`);

export const supabaseParamsSchema = z.object({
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
    appRole: roleName(
        SUPABASE_DEFAULT_APP_ROLE,
        "The role the API runs as: it reads and writes rows and changes no schema."
    ),
    appPassword: rolePassword("API's", "SUPABASE_APP_PASSWORD"),
    migratorRole: roleName(
        SUPABASE_DEFAULT_MIGRATOR_ROLE,
        "The role that owns the `webiny` schema, which every deploy's schema setup runs as."
    ),
    migratorPassword: rolePassword("schema setup's", "SUPABASE_MIGRATOR_PASSWORD"),
    poolSize: z
        .number()
        .int()
        .min(1)
        .max(SUPABASE_MAX_POOL_SIZE)
        .optional()
        .describe(
            `The most connections one execution environment of the API's web function keeps open. The plain Lambda functions keep 1. Default: ${SUPABASE_DEFAULT_POOL_SIZE}.`
        )
});

export type SupabaseParams = z.infer<typeof supabaseParamsSchema>;

/**
 * Internal: what the API needs to run on a Supabase database. Projects use `<Infra.Supabase />`,
 * which renders this. Exported because `@webiny/project-aws` registers its implementation, which
 * renders the database setup, the deploy checks and the api build steps, and reads its params
 * (`getPostgresConfigFromExtension`).
 */
export const SupabaseDatabase = defineExtension({
    type: "Infra/SupabaseDatabase",
    tags: { runtimeContext: "project", hosting: "aws" },
    description: "The Supabase database the API runs on (internal).",
    paramsSchema: supabaseParamsSchema,
    render: () => {
        throw new Error(`"Infra.Supabase" requires the "@webiny/project-aws" package.`);
    }
});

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
 * `@webiny/project-aws/extensions/Supabase/supabase-roles.sql`. The deploy never connects as
 * `postgres`.
 *
 * Renders `<HeadlessCmsPg />` and `<AcoPg />` itself, as `<Infra.AuroraPostgres />` does.
 */
export const Supabase = defineExtension({
    type: "Infra/Supabase",
    tags: { runtimeContext: "project", hosting: "aws" },
    description: "Run the API on a Supabase Postgres database, through its shared pooler.",
    paramsSchema: supabaseParamsSchema,
    render: params => {
        // Unset settings are left out, so the defaults apply.
        const databaseParams = Object.fromEntries(
            Object.entries(params).filter(([, value]) => value !== undefined)
        ) as SupabaseParams;

        return (
            <>
                <SupabaseDatabase {...databaseParams} />
                <HeadlessCmsPg />
                <AcoPg />
            </>
        );
    }
});
