import type { Knex } from "knex";

/*
 * Runs a query that reads a part of many rows, in the order of an index and with a limit, in a short
 * transaction of its own. Postgres guesses how many rows a tenant or a model has. When the guess is
 * low, it can read and sort all of them for every part. Without sorts it follows the index, and reads
 * only the part's rows.
 */
export class IndexOrderedQuery {
    public constructor(private readonly db: Knex) {}

    public run<T>(query: (trx: Knex.Transaction) => Promise<T>): Promise<T> {
        return this.db.transaction(async trx => {
            await trx.raw("SET LOCAL enable_sort = off");
            return query(trx);
        });
    }
}
