import type { Knex } from "knex";
import type { Container } from "@webiny/di";
import type { AwsTenantStorages } from "@webiny/api-composition-aws";
import { type SqlStorage, SqlStorages } from "@webiny/api-core-sql";
import {
    createPgStorage,
    PgSchema,
    TENANT_STORAGES_ENV,
    type TenantStorageEnvEntry
} from "@webiny/api-storage-pg";
import {
    createLambdaPgConnection,
    getLambdaPgKnex
} from "~/connection/createLambdaPgConnection.js";
import { getSchemaSetupPgConnectionOptions } from "~/connection/schemaSetupPgEnv.js";
import { SchemaSetupUser, SqlSchemaSetupConnection } from "~/schemaSetup/index.js";
import { SqlSchemaSetupFeature } from "~/schemaSetup/feature.js";
import { withStorageErrorHandlers } from "~/connection/withStorageErrorHandlers.js";
import { attachStorageConnectionErrorHandlers } from "~/connection/attachStorageConnectionErrorHandlers.js";
import { readTenantStorages } from "./readTenantStorages.js";

type Env = Record<string, string | undefined>;

/** The storage family `createAwsPgTenantStorages` runs. */
const POSTGRES = "postgres";

export interface CreateAwsPgTenantStoragesOptions {
    /**
     * Where the storages' list (`WEBINY_TENANT_STORAGES`, else the secret in
     * `WEBINY_TENANT_STORAGES_SECRET_ARN`) and the function's pool size are read from. Default:
     * `process.env`.
     */
    env?: Env;
    /**
     * The connection a storage's requests run on. Default: the execution environment's pool of the
     * storage (`getLambdaPgKnex`), from its settings in the list. Injectable so tests
     * can point a storage at a local Postgres.
     */
    connect?: (storage: TenantStorageEnvEntry) => Knex;
    /**
     * Opens the connection a storage's schema setup runs on; the setup closes it. Default: a
     * connection to the storage's `WEBINY_PG_WRITER_HOST`, else its `WEBINY_PG_HOST`.
     */
    connectSetup?: (storage: TenantStorageEnvEntry) => Knex;
}

/*
 * A storage's settings, with the function's pool size: one execution environment of the web function
 * serves several requests at once, so its deploy sets `WEBINY_PG_POOL_MAX` on it, and every Postgres
 * storage of the function gets that pool. A storage's own setting wins.
 */
const settingsOf = (storage: TenantStorageEnvEntry, env: Env): Env => {
    const poolMax = env.WEBINY_PG_POOL_MAX;
    if (!poolMax || storage.connection.WEBINY_PG_POOL_MAX) {
        return storage.connection;
    }
    return { ...storage.connection, WEBINY_PG_POOL_MAX: poolMax };
};

/* The API's requests connect elsewhere than the setup (an RDS Proxy): the setup waits for it. */
const apiConnectionToWaitFor = (settings: Env, storageKnex: Knex): (() => Knex) | undefined => {
    const apiHost = settings.WEBINY_PG_HOST;
    const writerHost = settings.WEBINY_PG_WRITER_HOST;
    if (!apiHost || !writerHost || apiHost === writerHost) {
        return undefined;
    }
    return withStorageErrorHandlers(storageKnex, () => createLambdaPgConnection({ env: settings }));
};

/**
 * Registers the declared Postgres storages in the root (see `createAwsPgTenantStorages`).
 *
 * @param options.mainStorage whether the API has a main storage, registered before these. Without
 * one, one of these must be the default storage.
 */
export const registerAwsPgTenantStorages = async (
    container: Container,
    options: CreateAwsPgTenantStoragesOptions & { mainStorage: boolean }
): Promise<void> => {
    const env = options.env ?? process.env;
    const entries = await readTenantStorages(env);
    if (options.mainStorage && !entries.length) {
        return;
    }

    const storages: SqlStorage[] = [];
    const setupConnections: SqlSchemaSetupConnection.Interface[] = [];
    for (const entry of entries) {
        if (entry.type !== POSTGRES) {
            throw new Error(
                `Storage "${entry.id}" in ${TENANT_STORAGES_ENV} is of type "${entry.type}"; the API on AWS runs extra storages on Postgres only.`
            );
        }
        const settings = settingsOf(entry, env);
        const knex = options.connect
            ? options.connect(entry)
            : getLambdaPgKnex({ storage: entry.id, env: settings });

        const storage = createPgStorage({
            id: entry.id,
            label: entry.label,
            retired: entry.isRetired(),
            isDefault: entry.isDefault(),
            knex,
            // The schema-setup event set every storage up before the deploy finished.
            schemaManaged: true
        });
        storages.push(storage);
        setupConnections.push({
            storage: storage.id,
            schema: PgSchema.parse(settings.WEBINY_PG_SCHEMA),
            // A storage's setup logs in with the storage's own settings, as its API does, unless
            // its entry names another user (`WEBINY_PG_SETUP_USER`).
            user: options.connectSetup
                ? SchemaSetupUser.apiUser()
                : SchemaSetupUser.fromEnv(settings),
            // The storage's connection type's error handlers, as its API connection has them.
            open: withStorageErrorHandlers(
                knex,
                options.connectSetup
                    ? () => options.connectSetup!(entry)
                    : () => createLambdaPgConnection(getSchemaSetupPgConnectionOptions(settings))
            ),
            openApi: options.connectSetup ? undefined : apiConnectionToWaitFor(settings, knex)
        });
    }

    // Next to a main storage, which is the default one and may not be a SQL storage, these are only
    // some of the deploy's storages.
    const ordered = options.mainStorage
        ? storages
        : SqlStorages.from({ storages }).inRegistrationOrder();
    for (const storage of ordered) {
        storage.register(container);
    }
    for (const setupConnection of setupConnections) {
        container.registerInstance(SqlSchemaSetupConnection, setupConnection);
    }

    // Every deploy sets each storage's schema up with the schema-setup event, whatever the default
    // storage is: a DynamoDB default has none of its own.
    SqlSchemaSetupFeature.register(container);

    // Their connections get their connection types' error handlers, from the extensions: here too,
    // because a DynamoDB default doesn't attach them.
    await attachStorageConnectionErrorHandlers(container);
};

/**
 * The extra Postgres storages of the API on AWS, for the `tenantStorages` of the DynamoDB, DynamoDB +
 * OpenSearch and Postgres handlers: each an Aurora cluster the deploy provisions
 * (`<Infra.Core.TenantStorage.AuroraPostgres>`), or a database the project connects to that a
 * provider's extension adds. Their connections are read once, as the API starts, from the Secrets
 * Manager secret the deploy keeps them in (`WEBINY_TENANT_STORAGES_SECRET_ARN` and `_VERSION` on
 * every API function), or from an inline `WEBINY_TENANT_STORAGES`, which wins: a JSON list of
 * `{ id, label, retired, default, type, connection }`, where `connection` holds the storage's `WEBINY_PG_*`
 * settings (its proxy or writer host, its writer host, its secret's ARN, its `WEBINY_PG_SCHEMA`).
 * Neither set, or an empty list: no extra storage.
 *
 * Each storage gets its own connection pool per execution environment (`getLambdaPgKnex`) and its own
 * schema-setup connection, so the schema-setup event sets every storage up. The setup connects as
 * the storage's API does, on its writer host, with the entry's `WEBINY_PG_SETUP_*` replacing those
 * settings, as they do for the default storage (`getSchemaSetupPgConnectionOptions`). Only the
 * tenants whose `settings.storage` names one run on it; root, the tenant registry and the global
 * key-value store stay on the default storage.
 */
export function createAwsPgTenantStorages(
    options: CreateAwsPgTenantStoragesOptions = {}
): AwsTenantStorages {
    return {
        register: container => {
            return registerAwsPgTenantStorages(container, { ...options, mainStorage: true });
        }
    };
}
