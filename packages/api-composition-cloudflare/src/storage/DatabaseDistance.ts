import type { Knex } from "knex";

const ROUND_TRIPS = 5;

export class DatabaseDistance {
    // The fastest of a few small queries, in milliseconds. The first one only opens the connection.
    static async measure(knex: Knex): Promise<number> {
        await knex.raw("SELECT 1");

        const durations: number[] = [];
        for (let i = 0; i < ROUND_TRIPS; i++) {
            const startedAt = performance.now();
            await knex.raw("SELECT 1");
            durations.push(performance.now() - startedAt);
        }
        return Math.min(...durations);
    }
}
