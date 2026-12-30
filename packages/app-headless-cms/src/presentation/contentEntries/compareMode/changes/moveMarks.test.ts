import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { moveMarks } from "./moveMarks.js";
import { moveParts } from "./moveMarks.js";
import type { IWordDiffPart } from "./wordDiff.js";

const marked = (before: string, word: string, after: string) => {
    const start = before.indexOf(word);
    return moveMarks([{ start, end: start + word.length }], before, after).map(mark => {
        return after.slice(mark.start, mark.end);
    });
};

describe("moveMarks", () => {
    it("keeps a mark on its word when text before or after it is typed or deleted", () => {
        expect(marked("one two three", "two", "one more two three")).toEqual(["two"]);
        expect(marked("one two three", "two", "two three")).toEqual(["two"]);
        expect(marked("one two three", "two", "one two three four")).toEqual(["two"]);
    });

    it("grows a mark with what is typed inside it", () => {
        expect(marked("one two three", "two", "one twXo three")).toEqual(["twXo"]);
    });

    it("leaves out a mark whose text was typed over", () => {
        expect(marked("one new three", "new", "one three")).toEqual([]);
        expect(marked("one two three", "two", "")).toEqual([]);
    });
});

describe("moveParts", () => {
    const parts: IWordDiffPart[] = [
        { text: "The ", kind: "same" },
        { text: "new", kind: "added" },
        { text: " title", kind: "same" }
    ];

    it("gives back the typed text, with the marks on the same words", () => {
        expect(moveParts(parts, "All The new title")).toEqual([
            { text: "All The ", kind: "same" },
            { text: "new", kind: "added" },
            { text: " title", kind: "same" }
        ]);
        expect(moveParts(parts, "")).toEqual([]);
    });
});
