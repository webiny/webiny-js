import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Knex } from "knex";
import { RacingTransaction } from "~/query/RacingTransaction.js";

describe("RacingTransaction", () => {
    /* Every transaction fails with the next one of these codes, until there are none left. */
    const run = async (codes: string[]) => {
        let attempts = 0;
        const knex = {
            transaction: async (work: (trx: unknown) => Promise<unknown>) => {
                attempts++;
                const result = await work({});
                const code = codes.shift();
                if (code) {
                    throw Object.assign(new Error(`Failed with ${code}.`), { code });
                }
                return result;
            }
        } as unknown as Knex;
        const outcome = await new RacingTransaction(knex)
            .run(async () => "done")
            .catch(error => {
                return (error as Error).message;
            });
        return { outcome, attempts };
    };

    it("starts over when another write was faster", async () => {
        expect(await run([])).toEqual({ outcome: "done", attempts: 1 });
        expect(await run(["23505", "40P01"])).toEqual({ outcome: "done", attempts: 3 });
        expect(await run(["40001"])).toEqual({ outcome: "done", attempts: 2 });
    });

    it("gives up after a few times, and at once on any other error", async () => {
        const codes = ["23505", "23505", "23505", "23505"];
        expect(await run(codes)).toEqual({ outcome: "Failed with 23505.", attempts: 3 });
        expect(await run(["23502"])).toEqual({ outcome: "Failed with 23502.", attempts: 1 });
    });
});
