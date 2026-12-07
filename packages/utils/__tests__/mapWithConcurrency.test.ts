import { describe, expect, it } from "vitest";
import { mapWithConcurrency } from "~/mapWithConcurrency.js";

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

describe("mapWithConcurrency", () => {
    it("resolves with the results in the order of the items, not the order they finished in", async () => {
        const results = await mapWithConcurrency([30, 5, 15, 0], 2, async (ms, index) => {
            await delay(ms);
            return `${index}:${ms}`;
        });

        expect(results).toEqual(["0:30", "1:5", "2:15", "3:0"]);
    });

    it("never has more than `limit` calls in flight", async () => {
        let inFlight = 0;
        let maxInFlight = 0;
        const items = Array.from({ length: 25 }, (_, i) => i);

        await mapWithConcurrency(items, 10, async item => {
            inFlight++;
            maxInFlight = Math.max(maxInFlight, inFlight);
            await delay(item % 3);
            inFlight--;
            return item;
        });

        expect(maxInFlight).toBe(10);
    });

    it("starts the next item as soon as any call finishes", async () => {
        const started: number[] = [];

        await mapWithConcurrency([0, 1, 2], 2, async item => {
            started.push(item);
            // Item 0 is slow, so item 2 must start before it finishes.
            await delay(item === 0 ? 30 : 1);
            if (item === 0) {
                expect(started).toContain(2);
            }
            return item;
        });

        expect(started).toEqual([0, 1, 2]);
    });

    it("resolves with an empty array for no items", async () => {
        await expect(mapWithConcurrency([], 10, async () => 1)).resolves.toEqual([]);
    });

    it("rejects with the error a call threw and starts no further items", async () => {
        const started: number[] = [];

        const promise = mapWithConcurrency([0, 1, 2, 3], 1, async item => {
            started.push(item);
            if (item === 1) {
                throw new Error("Item 1 broke.");
            }
            return item;
        });

        await expect(promise).rejects.toThrow("Item 1 broke.");
        expect(started).toEqual([0, 1]);
    });

    it("refuses a limit that is not a positive whole number", async () => {
        await expect(mapWithConcurrency([1], 0, async x => x)).rejects.toThrow(
            "positive whole number"
        );
    });
});
