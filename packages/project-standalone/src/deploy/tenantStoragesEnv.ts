import { formatStoragesLine } from "@webiny/project/tenantStorages/index.js";
import type { StandaloneDatabase } from "./getStandaloneDbDriver.js";
import type { StandaloneTenantStorage } from "./getStandaloneDbDriver.js";

/**
 * The env var the api reads its extra storages from (`createPgTenantStorages` in
 * `@webiny/api-storage-pg`): a JSON list of `{ id, label, retired, type, connection }`, where
 * `connection` holds the storage's `WEBINY_PG_*` settings. One variable for all of them, set from the
 * config by `webiny watch` and `webiny-standalone serve`.
 */
export const TENANT_STORAGES_ENV = "WEBINY_TENANT_STORAGES";

/**
 * The value of `WEBINY_TENANT_STORAGES` for the declared storages. A PGlite storage's port is the
 * one its database started on (`ports`, by storage id), unless the config sets one.
 */
export const toTenantStoragesEnv = (
    storages: StandaloneTenantStorage[],
    ports: Record<string, number> = {}
): string => {
    const entries = storages.map(storage => {
        const connection = { ...storage.connection };
        const port = ports[storage.id];
        if (port !== undefined) {
            connection.WEBINY_PG_PORT = String(port);
        }
        if (!connection.WEBINY_PG_PORT && !connection.WEBINY_PG_CONNECTION_STRING) {
            throw new Error(
                `${storage.component} has no port yet: its database hasn't started. The api starts once every database is ready.`
            );
        }
        return {
            id: storage.id,
            label: storage.label,
            retired: storage.retired,
            type: "postgres",
            connection
        };
    });
    return JSON.stringify(entries);
};

/** `Storages: default = SQLite (root); local-pg = PGlite "Local Postgres"`, from the config. */
export const formatStandaloneStoragesLine = (database: StandaloneDatabase): string => {
    return formatStoragesLine({
        defaultFamily: database.family,
        storages: database.tenantStorages
    });
};
