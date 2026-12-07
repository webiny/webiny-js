import type { Result } from "@webiny/feature/admin";
import { mapWithConcurrency } from "@webiny/utils/mapWithConcurrency.js";

/**
 * How many items of a bulk page action are in flight at once. `BatchingGraphQLClient` groups up to
 * 10 operations into one HTTP request, so this keeps a bulk run to about one request at a time.
 */
export const BULK_PAGE_ACTION_CONCURRENCY = 10;

export interface BulkItem<TValue, TError> {
    id: string;
    result: Result<TValue, TError>;
}

/**
 * Runs `run` for every id, at most `BULK_PAGE_ACTION_CONCURRENCY` at once, and returns one item per
 * id in the order of `ids`. A failed `Result` stays that item's result and never stops the others.
 * `run` returns a `Result` for every failure (the repository wraps what the gateway threw), so
 * nothing here catches.
 */
export async function runForEachId<TValue, TError>(
    ids: string[],
    run: (id: string) => Promise<Result<TValue, TError>>
): Promise<BulkItem<TValue, TError>[]> {
    return mapWithConcurrency(ids, BULK_PAGE_ACTION_CONCURRENCY, async id => {
        return { id, result: await run(id) };
    });
}
