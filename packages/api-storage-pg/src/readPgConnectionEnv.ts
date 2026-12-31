import fs from "node:fs";
import type { Knex } from "knex";
import type { ConnectionOptions } from "node:tls";
import { toBoolean } from "@webiny/stdlib";
import { PgSchema } from "./PgSchema.js";

type Env = Record<string, string | undefined>;

/*
 * The connection string's own TLS parameters (node-postgres reads these from it).
 * `sslnegotiation=direct` turns TLS on by itself.
 */
const CONNECTION_STRING_TLS = /[?&](ssl|sslmode|sslrootcert|sslcert|sslkey|sslnegotiation)=/i;

const TLS_VARS = [
    "WEBINY_PG_SSL",
    "WEBINY_PG_SSL_CA",
    "WEBINY_PG_SSL_KEY",
    "WEBINY_PG_SSL_CERT",
    "WEBINY_PG_SSL_REJECT_UNAUTHORIZED"
];

/*
 * The connection string's own startup options. node-postgres lets them replace the `options` this
 * builds, `WEBINY_PG_SCHEMA`'s `search_path` included.
 */
const CONNECTION_STRING_OPTIONS = /[?&]options=/i;

/** How long a read or transaction that lost its connection is retried by default, in milliseconds. */
export const DEFAULT_PG_RETRY_MS = 15_000;

export interface PgConnectionEnv {
    /**
     * The connection settings that are set in the env. Each is left out when its variable isn't set,
     * so a caller's own defaults apply.
     */
    connection: Knex.PgConnectionConfig;
    /** Pool size (`WEBINY_PG_POOL_MAX`). */
    poolMax?: number;
    /**
     * Connections the pool keeps open when idle (`WEBINY_PG_POOL_MIN`). `0` closes them all, for a
     * host that bills for as long as a connection is open.
     */
    poolMin?: number;
    /** The server's version (`WEBINY_PG_VERSION`, e.g. `18.0`), so Knex doesn't ask the server for it. */
    version?: string;
    /**
     * How long to retry a read or transaction that lost its connection (`WEBINY_PG_RETRY_MS`);
     * 0 turns retries off.
     */
    retryMs?: number;
}

/**
 * The Postgres connection settings in the env, under the `WEBINY_PG_*` names
 * `<Infra.Core.Postgres>` sets. Shared by every handler that connects to Postgres (the standalone
 * server and Lambda), so they read the same variables the same way.
 *
 * TLS is set either in `WEBINY_PG_CONNECTION_STRING` (`sslmode`, `sslrootcert`, …) or with the
 * `WEBINY_PG_SSL*` variables, not both: node-postgres lets the connection string's TLS settings
 * replace the others, so a private CA in `WEBINY_PG_SSL_CA` would be dropped without a word. The
 * same goes for startup options: in the connection string's `options=`, or in `WEBINY_PG_OPTIONS`
 * and `WEBINY_PG_SCHEMA`, not both.
 */
export function readPgConnectionEnv(env: Env = process.env): PgConnectionEnv {
    const envBool = (name: string): boolean | undefined => {
        const value = env[name];
        // Only convert when the var is actually set — an unset (or empty) var must stay `undefined`,
        // not become `false`. Callers rely on the `undefined` distinction (e.g. the SSL config is
        // only applied when a WEBINY_PG_SSL* var is explicitly present); returning `false` for unset
        // would always trigger it. Deploy tooling often exports unused vars as "", so "" is unset.
        return value ? toBoolean(value) : undefined;
    };

    const envInt = (name: string): number | undefined => {
        const value = env[name];
        if (value === undefined) {
            return undefined;
        }
        const n = Number(value);
        return isNaN(n) ? undefined : n;
    };

    const connection: Knex.PgConnectionConfig = {};

    const host = env.WEBINY_PG_HOST;
    if (host) {
        connection.host = host;
    }
    const port = envInt("WEBINY_PG_PORT");
    if (port) {
        connection.port = port;
    }
    const user = env.WEBINY_PG_USER;
    if (user) {
        connection.user = user;
    }
    const password = env.WEBINY_PG_PASSWORD;
    if (password) {
        connection.password = password;
    }
    const database = env.WEBINY_PG_DATABASE;
    if (database) {
        connection.database = database;
    }

    const connectionString = env.WEBINY_PG_CONNECTION_STRING;
    if (connectionString) {
        connection.connectionString = connectionString;
        // An empty var configures nothing below, so it doesn't count as setting TLS.
        const tlsVars = TLS_VARS.filter(name => !!env[name]);
        if (CONNECTION_STRING_TLS.test(connectionString) && tlsVars.length > 0) {
            throw new Error(
                `TLS is set twice: in WEBINY_PG_CONNECTION_STRING and in ${tlsVars.join(", ")}. ` +
                    "The connection string's TLS settings would replace the others, so set TLS in one place."
            );
        }
        const optionVars = ["WEBINY_PG_OPTIONS", "WEBINY_PG_SCHEMA"].filter(name => !!env[name]);
        if (CONNECTION_STRING_OPTIONS.test(connectionString) && optionVars.length > 0) {
            throw new Error(
                `Startup options are set twice: in WEBINY_PG_CONNECTION_STRING (options=) and in ${optionVars.join(", ")}. ` +
                    "The connection string's options would replace the others (and with them the schema's search_path), so set them in one place."
            );
        }
    }

    const sslCa = env.WEBINY_PG_SSL_CA;
    const sslKey = env.WEBINY_PG_SSL_KEY;
    const sslCert = env.WEBINY_PG_SSL_CERT;
    const sslRejectUnauthorized = envBool("WEBINY_PG_SSL_REJECT_UNAUTHORIZED");

    if (sslCa || sslKey || sslCert || sslRejectUnauthorized !== undefined) {
        const sslConfig: ConnectionOptions = {};
        if (sslCa) {
            sslConfig.ca = fs.readFileSync(sslCa, "utf8");
        }
        if (sslKey) {
            sslConfig.key = fs.readFileSync(sslKey, "utf8");
        }
        if (sslCert) {
            sslConfig.cert = fs.readFileSync(sslCert, "utf8");
        }
        if (sslRejectUnauthorized !== undefined) {
            sslConfig.rejectUnauthorized = sslRejectUnauthorized;
        }
        connection.ssl = sslConfig;
    } else {
        const ssl = envBool("WEBINY_PG_SSL");
        if (ssl !== undefined) {
            connection.ssl = ssl;
        }
    }

    // Some connection poolers drop it at connect, so behind one it may have no effect.
    const applicationName = env.WEBINY_PG_APPLICATION_NAME;
    if (applicationName) {
        connection.application_name = applicationName;
    }

    const connectionTimeoutMillis = envInt("WEBINY_PG_CONNECTION_TIMEOUT_MILLIS");
    if (connectionTimeoutMillis !== undefined) {
        connection.connectionTimeoutMillis = connectionTimeoutMillis;
    }

    const statementTimeout = envInt("WEBINY_PG_STATEMENT_TIMEOUT");
    if (statementTimeout !== undefined) {
        connection.statement_timeout = statementTimeout;
    }

    const queryTimeout = envInt("WEBINY_PG_QUERY_TIMEOUT");
    if (queryTimeout !== undefined) {
        connection.query_timeout = queryTimeout;
    }

    const idleInTransactionSessionTimeout = envInt("WEBINY_PG_IDLE_IN_TRANSACTION_SESSION_TIMEOUT");
    if (idleInTransactionSessionTimeout !== undefined) {
        connection.idle_in_transaction_session_timeout = idleInTransactionSessionTimeout;
    }

    const parseInputDatesAsUTC = envBool("WEBINY_PG_PARSE_INPUT_DATES_AS_UTC");
    if (parseInputDatesAsUTC !== undefined) {
        connection.parseInputDatesAsUTC = parseInputDatesAsUTC;
    }

    // `WEBINY_PG_SCHEMA`: the schema the tables live in, sent as the session's `search_path`. Unset:
    // the server's or the role's own `search_path`, as before.
    const pgOptions = [
        env.WEBINY_PG_OPTIONS,
        PgSchema.parse(env.WEBINY_PG_SCHEMA)?.toSearchPathOption()
    ]
        .filter(Boolean)
        .join(" ");
    if (pgOptions) {
        connection.options = pgOptions;
    }

    const keepAlive = envBool("WEBINY_PG_KEEP_ALIVE");
    if (keepAlive !== undefined) {
        connection.keepAlive = keepAlive;
    }

    const keepAliveInitialDelayMillis = envInt("WEBINY_PG_KEEP_ALIVE_INITIAL_DELAY_MILLIS");
    if (keepAliveInitialDelayMillis !== undefined) {
        connection.keepAliveInitialDelayMillis = keepAliveInitialDelayMillis;
    }

    return {
        connection,
        // A database that serves one connection at a time (`<Infra.Core.Pglite>`) sets the pool
        // size.
        poolMax: envInt("WEBINY_PG_POOL_MAX"),
        // An empty variable is an unset one, not a minimum of 0.
        poolMin: env.WEBINY_PG_POOL_MIN ? envInt("WEBINY_PG_POOL_MIN") : undefined,
        version: env.WEBINY_PG_VERSION || undefined,
        retryMs: envInt("WEBINY_PG_RETRY_MS")
    };
}
