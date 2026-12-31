import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Knex } from "knex";
import { cachedEstimate } from "~/features/search/estimateCache.js";
import { clearEstimateCache } from "~/features/search/estimateCache.js";

const TTL = 60_000;

const createConnection = () => {
    const config = {};
    // Knex gives a transaction its connection's config.
    const handle = () => ({ client: { config } }) as unknown as Knex;
    return { db: handle(), transaction: handle() };
};

describe("cachedEstimate", () => {
    beforeEach(() => {
        clearEstimateCache();
    });

    it("computes an estimate once for a connection and its transactions", async () => {
        const { db, transaction } = createConnection();
        const compute = vi.fn(async () => 5);

        const estimates = await Promise.all([
            cachedEstimate(db, "k", TTL, compute),
            cachedEstimate(transaction, "k", TTL, compute)
        ]);

        expect(estimates).toEqual([5, 5]);
        expect(compute).toHaveBeenCalledTimes(1);
    });

    it("doesn't wait on an estimate that another connection abandoned", async () => {
        void cachedEstimate(createConnection().db, "k", TTL, () => new Promise(() => {}));

        expect(await cachedEstimate(createConnection().db, "k", TTL, async () => 7)).toBe(7);
    });

    it("reuses a finished estimate on another connection to the same database", async () => {
        await cachedEstimate(createConnection().db, "k", TTL, async () => 7);
        const compute = vi.fn(async () => 9);

        expect(await cachedEstimate(createConnection().db, "k", TTL, compute)).toBe(7);
        expect(compute).not.toHaveBeenCalled();
    });

    it("computes every time when the cache is off", async () => {
        const { db } = createConnection();
        const compute = vi.fn(async () => 5);

        await cachedEstimate(db, "k", 0, compute);
        await cachedEstimate(db, "k", 0, compute);

        expect(compute).toHaveBeenCalledTimes(2);
    });
});
