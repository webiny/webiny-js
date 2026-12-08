import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { ConcurrencySlots } from "@webiny/utils/ConcurrencySlots.js";

/**
 * One item of a `…ByIds` bulk use case: the id it was given and that item's own `Result`. One item
 * failing never fails the bulk use case: its error is in its `result`.
 *
 * A bulk use case that loops over a single-record repository builds its items with `collect`:
 *
 * ```ts
 * const items = await BulkItem.collect(params.ids, id => this.repository.execute({ id }));
 * return Result.ok(items);
 * ```
 */
export class BulkItem<TValue, TError> {
    /**
     * How many items of a bulk use case run at once. `BatchingGraphQLClient` groups up to 10
     * operations into one HTTP request, so this keeps a bulk run to about one request at a time.
     */
    static readonly CONCURRENCY = 10;

    private constructor(
        readonly id: string,
        readonly result: Result<TValue, TError>
    ) {}

    /**
     * Runs `run` for every id, at most `CONCURRENCY` at once, and returns one item per id in the
     * order of `ids`. An item starts as soon as a running one finishes. A failed `Result` stays that
     * item's result and never stops the others. `run` should return a `Result` for every failure,
     * but when it rejects anyway, that item fails with `DomainError.from(error)` and the other
     * items still run.
     */
    static async collect<TValue, TError>(
        ids: string[],
        run: (id: string) => Promise<Result<TValue, TError>>
    ): Promise<BulkItem<TValue, TError | DomainError>[]> {
        const slots = new ConcurrencySlots(BulkItem.CONCURRENCY);
        const items = ids.map(id => BulkItem.runInSlot(slots, id, run));
        return Promise.all(items);
    }

    private static async runInSlot<TValue, TError>(
        slots: ConcurrencySlots,
        id: string,
        run: (id: string) => Promise<Result<TValue, TError>>
    ): Promise<BulkItem<TValue, TError | DomainError>> {
        // The slots are never closed, so `acquire` always grants one.
        await slots.acquire();
        try {
            const result: Result<TValue, TError | DomainError> = await run(id);
            return new BulkItem(id, result);
        } catch (error) {
            const failed: Result<TValue, TError | DomainError> = Result.fail(
                DomainError.from(error)
            );
            return new BulkItem(id, failed);
        } finally {
            slots.release();
        }
    }
}
