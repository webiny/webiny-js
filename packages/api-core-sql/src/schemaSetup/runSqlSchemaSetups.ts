import type { Container } from "@webiny/feature/api";
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorageId.js";
import { SqlSchemaSetupRunner } from "./abstractions.js";
import { type ISqlSchemaSetupRequest } from "./abstractions.js";

export interface RunSqlSchemaSetupsParams {
    /** The root container the storages are registered in. */
    root: Container;
    /** Registers a request's parts in each setup's container. */
    request: ISqlSchemaSetupRequest;
}

export interface SqlSchemaSetupResult {
    /** The storage's id: `default`, or an extra storage's. */
    storage: string;
    /** The names of the steps its setup ran, in order. */
    steps: string[];
}

/**
 * Runs the schema setup of every SQL storage registered in the root: the default storage first, then
 * each extra one in the order it was registered. Each storage's runner opens its own transaction on
 * its own connection (behind its own advisory lock on Postgres), so a storage's setup never waits for
 * another's. The first failure stops the rest: a server must not start with a storage whose tables
 * may be missing.
 */
export async function runSqlSchemaSetups(
    params: RunSqlSchemaSetupsParams
): Promise<SqlSchemaSetupResult[]> {
    const runners = params.root.resolveAll(SqlSchemaSetupRunner);
    const storageOf = (runner: SqlSchemaSetupRunner.Interface) => {
        return TenantStorageId.from(runner.storage);
    };
    const ordered = [
        ...runners.filter(runner => storageOf(runner).isDefault()),
        ...runners.filter(runner => !storageOf(runner).isDefault())
    ];

    const results: SqlSchemaSetupResult[] = [];
    for (const runner of ordered) {
        const steps = await runner.run({ request: params.request });
        results.push({ storage: storageOf(runner).toString(), steps });
    }
    return results;
}
