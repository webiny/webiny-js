import { DomainError, Result } from "@webiny/feature/admin";
import { mapWithConcurrency } from "@webiny/utils/mapWithConcurrency.js";

/**
 * How many items of a bulk action run at once. `BatchingGraphQLClient` groups up to 10 operations
 * into one HTTP request, so this keeps a bulk run to about one request at a time.
 */
export const BULK_ACTION_CONCURRENCY = 10;

export interface BulkItem<TValue, TError> {
    id: string;
    result: Result<TValue, TError>;
}

/**
 * Runs `run` for every id, at most `BULK_ACTION_CONCURRENCY` at once, and returns one item per id
 * in the order of `ids`. A failed `Result` stays that item's result and never stops the others.
 * `run` should return a `Result` for every failure, but when it rejects anyway (for example an
 * event handler after the gateway call threw), that item fails with `DomainError.from(error)` and
 * the other items still run.
 *
 * Bulk use cases that loop over a single-record repository share it:
 *
 * ```ts
 * const items = await runForEachId(params.ids, id => this.repository.execute({ id }));
 * return Result.ok({ items });
 * ```
 */
export async function runForEachId<TValue, TError>(
    ids: string[],
    run: (id: string) => Promise<Result<TValue, TError>>
): Promise<BulkItem<TValue, TError | DomainError>[]> {
    return mapWithConcurrency(ids, BULK_ACTION_CONCURRENCY, async id => {
        try {
            const result: Result<TValue, TError | DomainError> = await run(id);
            return { id, result };
        } catch (error) {
            return { id, result: Result.fail(DomainError.from(error)) };
        }
    });
}
