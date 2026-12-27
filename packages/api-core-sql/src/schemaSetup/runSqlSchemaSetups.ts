import type { Container } from "@webiny/feature/api";
// A deep import: the package root pulls in all of api-core.
import { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/abstractions.js";
import { SqlSchemaSetupRunner, type ISqlSchemaSetupRequest } from "./abstractions.js";

export interface RunSqlSchemaSetupsParams {
    /** The root container the storages are registered in, with its `TenantStorages`. */
    root: Container;
    /** Registers a request's parts in each setup's container. */
    request: ISqlSchemaSetupRequest;
}

export interface SqlSchemaSetupResult {
    /** The storage's id. */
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
    const storages = params.root.resolve(TenantStorages);
    const ordered = [
        ...runners.filter(runner => storages.isDefault(runner.storage)),
        ...runners.filter(runner => !storages.isDefault(runner.storage))
    ];

    const results: SqlSchemaSetupResult[] = [];
    for (const runner of ordered) {
        const steps = await runner.run({ request: params.request });
        results.push({ storage: runner.storage, steps });
    }
    return results;
}
