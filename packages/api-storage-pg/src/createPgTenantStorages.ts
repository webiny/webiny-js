import type { Knex } from "knex";
import type { SqlStorage } from "@webiny/api-core-sql";
import { createPgConnection } from "./createPgConnection.js";
import { createPgStorage } from "./createPgStorage.js";
import { readPgSchemaSetupEnv } from "./readPgSchemaSetupEnv.js";
import { PgSchema } from "./PgSchema.js";

/** The env var the extra storages are read from. `webiny watch` and `serve` set it from the config. */
export const TENANT_STORAGES_ENV = "WEBINY_TENANT_STORAGES";

/** One extra storage in `WEBINY_TENANT_STORAGES`. */
export interface TenantStorageEnvEntry {
    id: string;
    label: string;
    retired?: boolean;
    /** The storage's family. Only `postgres` is read here. */
    type: string;
    /**
     * The storage's connection, under the `WEBINY_PG_*` names `<Infra.Core.Postgres>` uses, with
     * its schema (`WEBINY_PG_SCHEMA`) and its schema setup's own connection
     * (`WEBINY_PG_SETUP_HOST`, `_PORT`, `_USER`, `_PASSWORD`) when it has them, as the default
     * storage's env does.
     */
    connection: Record<string, string>;
}

type Env = Record<string, string | undefined>;

const isRecord = (value: unknown): value is Record<string, unknown> => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};

const isStringRecord = (value: unknown): value is Record<string, string> => {
    return isRecord(value) && Object.values(value).every(item => typeof item === "string");
};

/**
 * The extra storages in `WEBINY_TENANT_STORAGES`, checked: a malformed value stops the API with a
 * message naming the variable, rather than a connection error later. Unset or empty means none.
 */
export function readTenantStoragesEnv(env: Env = process.env): TenantStorageEnvEntry[] {
    const raw = env[TENANT_STORAGES_ENV];
    if (!raw) {
        return [];
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch (error) {
        throw new Error(
            `${TENANT_STORAGES_ENV} isn't valid JSON: ${error instanceof Error ? error.message : String(error)}.`
        );
    }
    if (!Array.isArray(parsed)) {
        throw new Error(`${TENANT_STORAGES_ENV} must be a JSON list of storages.`);
    }

    return parsed.map((entry, index) => {
        const valid =
            isRecord(entry) &&
            typeof entry.id === "string" &&
            entry.id.length > 0 &&
            typeof entry.label === "string" &&
            typeof entry.type === "string" &&
            (entry.retired === undefined || typeof entry.retired === "boolean") &&
            isStringRecord(entry.connection);
        if (!valid) {
            throw new Error(
                `${TENANT_STORAGES_ENV}[${index}] must have a string "id", "label" and "type", an optional boolean "retired", and a "connection" of string settings.`
            );
        }
        return entry as unknown as TenantStorageEnvEntry;
    });
}

export interface CreatePgTenantStoragesParams {
    /**
     * The ids of the storages the build declares (`<Infra.Core.TenantStorage.*>`). Each must be in
     * the env, and the env may hold no other: a storage the build doesn't know would put tenants on
     * a database nobody declared.
     */
    ids: string[];
    /** Where `WEBINY_TENANT_STORAGES` is read from. Default: `process.env`. */
    env?: Env;
    /** Builds a storage's connection from its settings. Default: `createPgConnection`. */
    connect?: (connection: Record<string, string>) => Knex;
}

/* A storage's setup settings, as a connection's settings: only those that are set. */
const toConnectionSettings = (env: Env): Record<string, string> => {
    return Object.fromEntries(
        Object.entries(env).filter((entry): entry is [string, string] => entry[1] !== undefined)
    );
};

/**
 * The extra Postgres storages of the standalone API, each with its own connection pool, for
 * `createSqlApiHandler({ storages })`. Their connections are read from `WEBINY_TENANT_STORAGES` when
 * the API starts; the default storage's `WEBINY_PG_*` settings never fill in for one.
 *
 * A storage whose entry has `WEBINY_PG_SETUP_*` settings runs its schema setup at start on a
 * connection of its own with them (e.g. another port and the role that owns the schema), closed when
 * the setup is done; without them, on the storage's connection. With a `WEBINY_PG_SCHEMA`, the setup
 * first checks that the schema exists and is the one its session creates tables in.
 */
export function createPgTenantStorages(params: CreatePgTenantStoragesParams): SqlStorage[] {
    const entries = readTenantStoragesEnv(params.env);
    const connect =
        params.connect ??
        ((connection: Record<string, string>) => createPgConnection({ env: connection }));

    for (const id of params.ids) {
        if (!entries.some(entry => entry.id === id)) {
            throw new Error(
                `Storage "${id}" is declared in webiny.config, but ${TENANT_STORAGES_ENV} has no connection for it. \`webiny watch\` and \`webiny-standalone serve\` set it from the config; a server started otherwise needs it in its environment.`
            );
        }
    }

    return entries.map(entry => {
        if (!params.ids.includes(entry.id)) {
            throw new Error(
                `${TENANT_STORAGES_ENV} has storage "${entry.id}", which webiny.config doesn't declare. Declare it with <Infra.Core.TenantStorage.*> and build again.`
            );
        }
        if (entry.type !== "postgres") {
            throw new Error(
                `Storage "${entry.id}" in ${TENANT_STORAGES_ENV} is of type "${entry.type}"; the standalone API runs extra storages on Postgres only.`
            );
        }
        const setupEnv = readStorageSetting(entry.id, () => readPgSchemaSetupEnv(entry.connection));
        const schema = readStorageSetting(entry.id, () =>
            PgSchema.parse(entry.connection.WEBINY_PG_SCHEMA)
        );
        return createPgStorage({
            id: entry.id,
            label: entry.label,
            retired: entry.retired === true,
            knex: connect(entry.connection),
            setupKnex: setupEnv ? () => connect(toConnectionSettings(setupEnv)) : undefined,
            schema
        });
    });
}

/* A storage's setting, read when the API starts: an invalid one names the storage. */
function readStorageSetting<T>(id: string, read: () => T): T {
    try {
        return read();
    } catch (error) {
        throw new Error(
            `Storage "${id}" in ${TENANT_STORAGES_ENV}: ${error instanceof Error ? error.message : String(error)}`
        );
    }
}
