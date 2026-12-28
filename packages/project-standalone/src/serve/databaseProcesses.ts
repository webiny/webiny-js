import { type IServerProcessSpec } from "@webiny/project/features/Watch/watchers/ServersWatcher.js";
import type { StandaloneDatabase } from "../deploy/getStandaloneDbDriver.js";
import { TENANT_STORAGES_ENV, toTenantStoragesEnv } from "../deploy/tenantStoragesEnv.js";
import { createPgliteProcess, PglitePorts } from "./spawnPglite.js";
import { applyPgliteConnection } from "./applyPgliteConnection.js";

export interface DatabaseProcesses {
    /** One PGlite process per `<Infra.Core.Pglite>` and `<Infra.Core.TenantStorage.Pglite>`. */
    specs: IServerProcessSpec[];
    /**
     * Resolves once every database accepts connections, with the api's environment set for them:
     * the default PGlite's whole `WEBINY_PG_*` connection, and `WEBINY_TENANT_STORAGES` for the
     * extra storages.
     * The api is spawned after it, with the environment as it is then.
     */
    ready: Promise<void>;
}

/**
 * The databases `watch` / `serve` run next to the api: the default storage's PGlite
 * (`<Infra.Core.Pglite>`, process `db`) and each extra PGlite storage's (`db:<id>`). Their ports
 * are picked as they start, from one pool, so two never take the same one. Extra Postgres storages
 * (`<Infra.Core.TenantStorage.Postgres>`) run on servers the project runs: nothing starts for them,
 * they only go into `WEBINY_TENANT_STORAGES`.
 */
export const createDatabaseProcesses = (database: StandaloneDatabase): DatabaseProcesses => {
    const pglites = [
        ...(database.pglite ? [database.pglite] : []),
        ...database.tenantStorages.flatMap(storage => (storage.pglite ? [storage.pglite] : []))
    ];
    const ports = new PglitePorts(pglites);
    const specs: IServerProcessSpec[] = [];
    const readies: Promise<void>[] = [];

    if (database.pglite) {
        const db = createPgliteProcess(database.pglite, {
            name: "db",
            ports,
            onPort: port => {
                applyPgliteConnection(port);
            }
        });
        specs.push(db.spec);
        readies.push(db.ready);
    }

    const storagePorts: Record<string, number> = {};
    for (const storage of database.tenantStorages) {
        if (!storage.pglite) {
            continue;
        }
        const db = createPgliteProcess(storage.pglite, {
            name: `db:${storage.id}`,
            ports,
            onPort: port => {
                storagePorts[storage.id] = port;
            }
        });
        specs.push(db.spec);
        readies.push(db.ready);
    }

    const ready = Promise.all(readies).then(() => {
        if (database.tenantStorages.length > 0) {
            process.env[TENANT_STORAGES_ENV] = toTenantStoragesEnv(
                database.tenantStorages,
                storagePorts
            );
        }
    });
    // Nothing may be waiting (e.g. the api is not served); a failed start is reported by its process.
    ready.catch(() => undefined);

    return { specs, ready };
};
