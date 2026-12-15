import { describe, expect, it } from "vitest";
import { pairBy } from "./pairing.js";

const keys = (pairs: { key: string; baseline: string | null; current: string | null }[]) => {
    return pairs.map(pair => `${pair.baseline ?? "-"}/${pair.current ?? "-"}`);
};

const pair = (baseline: string[], current: string[]) => {
    return keys(pairBy(baseline, current, item => item));
};

describe("pairBy", () => {
    it("pairs the same keys in the order of the current side", () => {
        expect(pair(["a", "b", "c"], ["c", "a", "b"])).toEqual(["c/c", "a/a", "b/b"]);
    });

    it("puts a removed item after the item it followed", () => {
        expect(pair(["a", "b", "c"], ["a", "c"])).toEqual(["a/a", "b/-", "c/c"]);
    });

    it("puts a removed first item first", () => {
        expect(pair(["a", "b"], ["b"])).toEqual(["a/-", "b/b"]);
    });

    it("keeps removed items that follow each other in their order", () => {
        expect(pair(["a", "b", "c", "d"], ["a", "d"])).toEqual(["a/a", "b/-", "c/-", "d/d"]);
    });

    it("leaves an added item where it is", () => {
        expect(pair(["a", "b"], ["a", "x", "b"])).toEqual(["a/a", "-/x", "b/b"]);
    });

    it("pairs a list that lost every item", () => {
        expect(pair(["a", "b"], [])).toEqual(["a/-", "b/-"]);
    });
});
