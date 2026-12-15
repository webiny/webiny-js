import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { chunkIds } from "./chunkIds.js";

describe("chunkIds", () => {
    it("splits a list into chunks of at most the size, in order", () => {
        expect(chunkIds([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
        expect(chunkIds([], 200)).toEqual([]);
    });
});
