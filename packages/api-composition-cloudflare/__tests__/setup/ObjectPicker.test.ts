import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ObjectPicker } from "~/setup/ObjectPicker.js";
import type { ApiObjects } from "~/object/index.js";

const UNREACHABLE = -1;

describe("ObjectPicker", () => {
    // The distance of each object started during a test, in the order they start.
    let startedDistances: number[];
    let known: Map<string, number>;
    let started: string[];
    let keptLoaded: string[];

    beforeEach(() => {
        startedDistances = [];
        known = new Map();
        started = [];
        keptLoaded = [];
    });

    const objects: ApiObjects = {
        getByName: name => ({
            fetch: async () => new Response(),
            keepLoaded: async () => {
                keptLoaded.push(name);
            },
            measureDatabaseDistance: async () => {
                if (!known.has(name)) {
                    known.set(name, startedDistances[started.length] ?? 1);
                    started.push(name);
                }
                const distance = known.get(name)!;
                if (distance === UNREACHABLE) {
                    throw new Error("Connection refused.");
                }
                return distance;
            }
        })
    };

    const pick = async (current: string[] = [], count = 3) => {
        const picker = new ObjectPicker({ objects, count, ownDistanceMs: 1 });
        const { picked } = await picker.pick(current);
        return picked.map(({ name }) => name);
    };

    it("stops starting objects once enough are near, and keeps the picked ones loaded", async () => {
        startedDistances = [1, 2, 90, 1];
        const picked = await pick();

        expect(started).toHaveLength(4);
        expect([...picked].sort()).toEqual([started[0], started[1], started[3]].sort());
        expect(keptLoaded).toEqual(picked);
    });

    it("starts up to 12, and takes the fastest when too few are near", async () => {
        startedDistances = [90, 80, 70, 60, 50, 40, 30, 20, 100, 1, 90, 90];
        const picked = await pick();

        expect(started).toHaveLength(12);
        expect(picked).toEqual([started[9], started[7], started[6]]);
    });

    it("keeps the current objects, also when one is a little slower", async () => {
        known = new Map(Object.entries({ a: 1, b: 2, c: 5 }));
        expect(await pick(["a", "b", "c"])).toEqual(["a", "b", "c"]);
        expect(started).toEqual([]);
    });

    it("replaces only the current object that is clearly slow or can't be reached", async () => {
        known = new Map(Object.entries({ a: 1, b: 40, c: UNREACHABLE }));
        const picked = await pick(["a", "b", "c"]);

        expect(picked[0]).toBe("a");
        expect(picked).toHaveLength(3);
        expect(picked).not.toContain("b");
        expect(picked).not.toContain("c");
    });

    it("replaces current objects that are all far from the database", async () => {
        known = new Map(Object.entries({ a: 40, b: 40, c: 40 }));
        const picked = await pick(["a", "b", "c"]);
        expect(picked.every(name => started.includes(name))).toBe(true);
    });

    it("fails when too few objects reach the database", async () => {
        startedDistances = Array(12).fill(UNREACHABLE);
        await expect(pick()).rejects.toThrow("Only 0 of 3 API objects could reach the database.");
    });
});
