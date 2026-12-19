import type { Knex } from "knex";
import type {
    AwsTenantStorages,
    CreateWebinyApiHandlerConfig as BaseConfig
} from "@webiny/api-composition-aws";
import { getSqlTablePrefix } from "@webiny/api-core-sql";
import { createPgStorage, PgSchema } from "@webiny/api-storage-pg";
import {
    createLambdaPgConnection,
    getLambdaPgKnex
} from "~/connection/createLambdaPgConnection.js";
import { getSchemaSetupPgConnectionOptions } from "~/connection/schemaSetupPgEnv.js";
import { SchemaSetupUser, SqlSchemaSetupConnection } from "~/schemaSetup/index.js";
import { SqlSchemaSetupFeature } from "~/schemaSetup/feature.js";
import { withStorageErrorHandlers } from "~/connection/withStorageErrorHandlers.js";
import { attachStorageConnectionErrorHandlers } from "~/connection/attachStorageConnectionErrorHandlers.js";

export interface CreateAwsPgApiHandlerConfig extends Pick<BaseConfig, "extensions"> {
    /**
     * Knex client for Postgres. Defaults to the execution environment's connection
     * (`getLambdaPgKnex()`, from the `WEBINY_PG_*` env vars). Injectable so tests can point the
     * handler at a local Postgres.
     */
    knex?: Knex;
    /** Table name prefix. Defaults to `WEBINY_SQL_TABLE_PREFIX`. */
    tableNamePrefix?: string;
    /**
     * Opens the connection the schema-setup event runs on; the handler closes it when it's done.
     * Defaults to a connection to `WEBINY_PG_WRITER_HOST`, else `WEBINY_PG_HOST`: schema changes go
     * to the cluster's writer, not through RDS Proxy. `WEBINY_PG_SETUP_HOST`, `_PORT`, `_USER`,
     * `_PASSWORD` and `_SECRET_ARN` replace the API's settings for it (a database behind a
     * transaction-mode pooler: its session-mode port, as the role that owns the schema). Injectable
     * so tests can point it at a local Postgres.
     */
    createSetupKnex?: () => Knex;
    /**
     * Opens a connection the way the API's requests do, which the schema setup waits on until the
     * database accepts it. Defaults to a connection to `WEBINY_PG_HOST` when that isn't
     * `WEBINY_PG_WRITER_HOST` (the API goes through RDS Proxy); otherwise the setup doesn't wait.
     * Injectable so tests can point it at a local Postgres.
     */
    createApiKnex?: () => Knex;
    /**
     * More Postgres storages tenants can be placed on, each a cluster of its own:
     * `createAwsPgTenantStorages()`, for the storages the deploy declares. The cluster this handler
     * runs on stays the default storage (root's).
     */
    tenantStorages?: AwsTenantStorages;
}

/*
 * The writer, as the API's user, by default. `WEBINY_PG_SETUP_*` give the setup its own host, port,
 * user and password (see `getSchemaSetupPgConnectionOptions`).
 */
const openSchemaSetupConnection = (): Knex => {
    return createLambdaPgConnection(getSchemaSetupPgConnectionOptions());
};

/* The API's own connection settings, for the setup to wait on, when they point elsewhere. */
const apiConnectionToWaitFor = (): (() => Knex) | undefined => {
    const apiHost = process.env.WEBINY_PG_HOST;
    const writerHost = process.env.WEBINY_PG_WRITER_HOST;
    if (!apiHost || !writerHost || apiHost === writerHost) {
        return undefined;
    }
    return () => createLambdaPgConnection();
};

/* `withStorageErrorHandlers`, for a connection the setup may not have. */
const optionally = (knex: Knex, open: (() => Knex) | undefined): (() => Knex) | undefined => {
    return open ? withStorageErrorHandlers(knex, open) : undefined;
};

/**
 * The storage half of the composition, shared by the buffered, streaming and web function entry points
 * so they cannot drift.
 */
export function storageConfig(
    config: CreateAwsPgApiHandlerConfig
): Pick<BaseConfig, "extensions" | "registerRootStorage"> {
    return {
        extensions: config.extensions,
        registerRootStorage: async container => {
            // Built here, in `root`, rather than at factory time: one bundle exports both the buffered
            // and the streaming handler, and `root` runs once, lazily. The web function's bundle
            // registers the schema-setup event too; nothing sends it there.
            const tableNamePrefix = config.tableNamePrefix ?? (getSqlTablePrefix() || undefined);
            const knex = config.knex ?? getLambdaPgKnex();
            const storage = createPgStorage({
                knex,
                tableNamePrefix,
                // The schema-setup event set the schema up before the deploy finished.
                schemaManaged: true
            });
            storage.register(container);

            // The deploy-time schema setup: an event the deployment invokes this function with.
            SqlSchemaSetupFeature.register(container);
            container.registerInstance(SqlSchemaSetupConnection, {
                storage: storage.id,
                tableNamePrefix,
                // The schema the connection's `search_path` names, which the setup checks first.
                schema: PgSchema.parse(process.env.WEBINY_PG_SCHEMA),
                // The storage's connection type's error handlers, as its API connection has them.
                open: withStorageErrorHandlers(
                    knex,
                    config.createSetupKnex ?? openSchemaSetupConnection
                ),
                // An injected connection is taken to be the API's user, as before.
                user: config.createSetupKnex
                    ? SchemaSetupUser.apiUser()
                    : SchemaSetupUser.fromEnv(),
                openApi: optionally(knex, config.createApiKnex ?? apiConnectionToWaitFor())
            });

            // After the default storage: an extra storage's backend never replaces its parts.
            await config.tenantStorages?.register(container);

            // Every storage's connections get their connection type's error handlers, from the
            // extensions. Schema setup runs in its own invocation, after the root is complete.
            await attachStorageConnectionErrorHandlers(container);
        }
    };
}
