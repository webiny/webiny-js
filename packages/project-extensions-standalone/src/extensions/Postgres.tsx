import React from "react";
import { z } from "zod";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { EnvVar } from "@webiny/project/extensions/EnvVar.js";
import { MainStorage } from "@webiny/project/extensions/MainStorage.js";
import { HeadlessCmsPg } from "@webiny/api-headless-cms-pg/project.js";
import { AcoPg } from "@webiny/api-aco-pg/project.js";

const sslObjectSchema = z.object({
    rejectUnauthorized: z.boolean().optional().describe("Reject unverified SSL certificates."),
    ca: z.string().optional().describe("Path to SSL CA certificate file."),
    key: z.string().optional().describe("Path to SSL client key file."),
    cert: z.string().optional().describe("Path to SSL client certificate file.")
});

/**
 * A Postgres server's connection details: the default storage's (`<Infra.Core.Postgres>`) and an
 * extra storage's (`<Infra.Core.TenantStorage.Postgres>`) take the same ones.
 */
export const postgresConnectionSchema = {
    host: z.string().describe("Postgres server hostname."),
    port: z.number().describe("Postgres server port."),
    user: z.string().describe("Postgres user."),
    password: z.string().describe("Postgres password."),
    database: z.string().describe("Postgres database name."),
    ssl: z
        .union([z.boolean(), sslObjectSchema])
        .optional()
        .describe("SSL config: true to enable, or object with certificate file paths."),
    connectionString: z
        .string()
        .optional()
        .describe("Full connection string (overrides host/port/user/password/database)."),
    applicationName: z
        .string()
        .optional()
        .describe(
            "Application name for pg_stat_activity. Connection poolers such as Supabase's Supavisor drop it at connect."
        ),
    connectionTimeoutMillis: z.number().optional().describe("Milliseconds to wait for connection."),
    statementTimeout: z.number().optional().describe("Milliseconds before a statement times out."),
    queryTimeout: z.number().optional().describe("Milliseconds before a query times out."),
    idleInTransactionSessionTimeout: z
        .number()
        .optional()
        .describe("Milliseconds before an idle-in-transaction session times out."),
    parseInputDatesAsUTC: z
        .boolean()
        .optional()
        .describe("Parse input date values as UTC instead of local time."),
    options: z
        .string()
        .optional()
        .describe("Postgres connection options string (e.g. -c search_path=myschema)."),
    keepAlive: z.boolean().optional().describe("Enable TCP keep-alive."),
    keepAliveInitialDelayMillis: z
        .number()
        .optional()
        .describe("Milliseconds before first TCP keep-alive probe."),
    retryMs: z
        .number()
        .optional()
        .describe(
            "Milliseconds to retry a read or transaction that lost its connection (failover, restart). 0 turns retries off. Default: 15000."
        )
};

const postgresParamsSchema = z.object({
    ...postgresConnectionSchema,
    component: z
        .string()
        .min(1)
        .optional()
        .describe(
            "Internal: set by a Postgres provider's own component that renders this one, e.g. `<Infra.Core.Acme />`, so messages about the main storage name it."
        )
});

export type PostgresConnectionParams = z.infer<typeof postgresParamsSchema>;

/**
 * The connection details under the `WEBINY_PG_*` names the API's Postgres connection reads
 * (`readPgConnectionEnv`). Settings that aren't set are left out.
 */
export const toPostgresConnectionEnv = (
    params: PostgresConnectionParams
): Record<string, string> => {
    const env: Record<string, string | undefined> = {
        WEBINY_PG_HOST: params.host,
        WEBINY_PG_PORT: String(params.port),
        WEBINY_PG_USER: params.user,
        WEBINY_PG_PASSWORD: params.password,
        WEBINY_PG_DATABASE: params.database
    };

    const ssl = params.ssl;
    if (typeof ssl === "boolean") {
        env.WEBINY_PG_SSL = String(ssl);
    } else if (ssl) {
        env.WEBINY_PG_SSL_REJECT_UNAUTHORIZED = optionalString(ssl.rejectUnauthorized);
        env.WEBINY_PG_SSL_CA = ssl.ca;
        env.WEBINY_PG_SSL_KEY = ssl.key;
        env.WEBINY_PG_SSL_CERT = ssl.cert;
        // An object turns TLS on, as it does in node-postgres. With none of its fields set, the
        // variables above carry nothing, so TLS is asked for on its own (the API reads the
        // `WEBINY_PG_SSL_*` fields first and `WEBINY_PG_SSL` only without them).
        const hasFields =
            ssl.rejectUnauthorized !== undefined || Boolean(ssl.ca || ssl.key || ssl.cert);
        if (!hasFields) {
            env.WEBINY_PG_SSL = "true";
        }
    }

    env.WEBINY_PG_CONNECTION_STRING = params.connectionString;
    env.WEBINY_PG_APPLICATION_NAME = params.applicationName;
    env.WEBINY_PG_CONNECTION_TIMEOUT_MILLIS = optionalString(params.connectionTimeoutMillis);
    env.WEBINY_PG_STATEMENT_TIMEOUT = optionalString(params.statementTimeout);
    env.WEBINY_PG_QUERY_TIMEOUT = optionalString(params.queryTimeout);
    env.WEBINY_PG_IDLE_IN_TRANSACTION_SESSION_TIMEOUT = optionalString(
        params.idleInTransactionSessionTimeout
    );
    env.WEBINY_PG_PARSE_INPUT_DATES_AS_UTC = optionalString(params.parseInputDatesAsUTC);
    env.WEBINY_PG_OPTIONS = params.options;
    env.WEBINY_PG_KEEP_ALIVE = optionalString(params.keepAlive);
    env.WEBINY_PG_KEEP_ALIVE_INITIAL_DELAY_MILLIS = optionalString(
        params.keepAliveInitialDelayMillis
    );
    env.WEBINY_PG_RETRY_MS = optionalString(params.retryMs);

    return Object.fromEntries(
        Object.entries(env).filter((entry): entry is [string, string] => entry[1] !== undefined)
    );
};

function optionalString(value: string | number | boolean | undefined): string | undefined {
    if (value === undefined) {
        return undefined;
    }
    return String(value);
}

export const Postgres = defineExtension({
    type: "Infra/Postgres",
    tags: { runtimeContext: "project", hosting: "standalone" },
    description: "Configure the standalone hosting type's Postgres database connection.",
    paramsSchema: postgresParamsSchema,
    render: props => {
        return (
            <>
                <MainStorage component={props.component ?? "<Infra.Core.Postgres />"} />
                {Object.entries(toPostgresConnectionEnv(props)).map(([varName, value]) => (
                    <EnvVar key={varName} varName={varName} value={value} />
                ))}
                <HeadlessCmsPg />
                <AcoPg />
            </>
        );
    }
});
