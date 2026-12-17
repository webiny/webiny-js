import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { IdChunks } from "~/admin/editor/presentation/editor/IdChunks.js";

describe("IdChunks.of", () => {
    it("splits a list into chunks of at most the size, in order", () => {
        expect(IdChunks.of([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
        expect(IdChunks.of([], 200)).toEqual([]);
    });
});
