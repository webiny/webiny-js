import type { Knex } from "knex";

/* A unique value was taken meanwhile, a deadlock, and a serialization failure. */
const LOST_RACES = ["23505", "40P01", "40001"];
const ATTEMPTS = 3;

/*
 * A Postgres transaction next to other writes to the same rows. When another one was faster, it starts
 * over, and then sees what the other one wrote.
 */
export class RacingTransaction {
    public constructor(private readonly db: Knex) {}

    public async run<T>(work: (trx: Knex.Transaction) => Promise<T>): Promise<T> {
        for (let attempt = 1; ; attempt++) {
            try {
                return await this.db.transaction(work);
            } catch (error) {
                const { code } = error as { code?: string };
                if (attempt === ATTEMPTS || !code || !LOST_RACES.includes(code)) {
                    throw error;
                }
            }
        }
    }
}
