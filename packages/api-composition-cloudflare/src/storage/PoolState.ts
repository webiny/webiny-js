import type { SqlStorage } from "@webiny/api-core-sql";

export class PoolState {
    private constructor(
        readonly storage: string,
        readonly used: number,
        readonly free: number,
        readonly waiting: number,
        readonly connecting: number,
        readonly max: number
    ) {}

    static of(storage: SqlStorage): PoolState {
        const { pool } = storage.knex.client;
        return new PoolState(
            storage.id,
            pool.numUsed(),
            pool.numFree(),
            pool.numPendingAcquires(),
            pool.numPendingCreates(),
            pool.max
        );
    }
}
