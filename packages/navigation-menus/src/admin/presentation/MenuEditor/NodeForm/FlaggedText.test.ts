import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { FlaggedText } from "./FlaggedText.js";

describe("FlaggedText", () => {
    it("words the flagged position", () => {
        expect(FlaggedText.from({ index: 2, total: 5 }).toString()).toBe("Node 2 of 5 flagged");
        expect(FlaggedText.from({ index: null, total: 5 }).toString()).toBe("5 flagged");
        expect(FlaggedText.from(null).toString()).toBe("");
    });

    it("is empty when no node is flagged", () => {
        expect(FlaggedText.from({ index: null, total: 0 }).toString()).toBe("");
    });
});
