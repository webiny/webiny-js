import type { Knex } from "knex";
import { ProcessCache } from "@webiny/api-core/features/processCache/index.js";
import { DatabaseConnection } from "@webiny/api-core-sql";

/**
 * Per-process cache of the row estimates estimateMatches asks for (planner estimates and counts up
 * to a limit), keyed by statement and bindings.
 *
 * The estimates only pick how a filtered list is read and whether it is counted, and the planner's
 * own figures change only when Postgres refreshes the table statistics, so a short-lived copy
 * gives the same choices without the statements: a list request ran about 2.3 of them, a quarter
 * of its database time (pgLambda benchmark).
 *
 * `PgStorageConfig.estimateTtlMs` sets how long an estimate is kept (default 60 s, 0 turns the
 * cache off). At most MAX_ENTRIES are kept; the oldest go first.
 */
const MAX_ENTRIES = 2_000;

const estimates = new ProcessCache<number>(MAX_ENTRIES);

/*
 * The cached estimate for `key`, or `compute()`'s. Concurrent callers on one connection share one
 * computation; a failed one is not kept.
 */
export const cachedEstimate = (
    db: Knex,
    key: string,
    ttl: number,
    compute: () => Promise<number>
): Promise<number> => {
    if (ttl === 0) {
        return compute();
    }
    return estimates.load({
        key,
        owner: DatabaseConnection.from(db).identity(),
        load: async () => {
            const value = await compute();
            return { value, expiresAt: Date.now() + ttl };
        }
    });
};

export const clearEstimateCache = (): void => {
    estimates.clear();
};
