import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { FolderMoves } from "~/domain/FolderMoves.js";

type Parents = Record<string, string | null>;

const findLoops = (moves: Parents, current: Parents) => {
    const toMap = (parents: Parents) => new Map(Object.entries(parents));
    const loops = FolderMoves.from(toMap(moves), toMap(current)).findLoops();
    return loops.map(({ ids, refusedIds }) => ({
        ids: [...ids].sort(),
        refusedIds: [...refusedIds].sort()
    }));
};

describe("FolderMoves", () => {
    it("finds no loop among folders that stay in a tree", () => {
        const current = { a: null, b: "a", c: "b", d: null };
        expect(findLoops({}, current)).toEqual([]);
        expect(findLoops({ c: "d", d: "a", new: "c" }, current)).toEqual([]);
        // Swapped, and both are known.
        expect(findLoops({ a: "b", b: null }, current)).toEqual([]);
        // Its folder isn't anywhere.
        expect(findLoops({ c: "nowhere" }, current)).toEqual([]);
    });

    it("refuses the moved folder, and not what is only next to the loop", () => {
        const current = { a: "b", b: null, c: "a", d: null };
        expect(findLoops({ c: "a", b: "c", d: "b" }, current)).toEqual([
            { ids: ["a", "b", "c"], refusedIds: ["b"] }
        ]);
        expect(findLoops({ d: "d" }, current)).toEqual([{ ids: ["d"], refusedIds: ["d"] }]);
    });

    it("finds every loop once", () => {
        const current = { a: "b", b: null, c: "d", d: null };
        expect(findLoops({ b: "a", d: "c", e: "b", f: "e" }, current)).toEqual([
            { ids: ["a", "b"], refusedIds: ["b"] },
            { ids: ["c", "d"], refusedIds: ["d"] }
        ]);
    });

    it("refuses a new folder only when all of them are new", () => {
        // "a" moves into a new folder, whose folder was moved into "a" here.
        expect(findLoops({ new: "b", a: "new" }, { a: null, b: "a" })).toEqual([
            { ids: ["a", "b", "new"], refusedIds: ["a"] }
        ]);
        expect(findLoops({ one: "two", two: "one" }, {})).toEqual([
            { ids: ["one", "two"], refusedIds: ["one", "two"] }
        ]);
    });
});
