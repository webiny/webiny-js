import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { diffWords } from "./wordDiff.js";

describe("diffWords", () => {
    it("keeps equal text as one part", () => {
        expect(diffWords("Webiny 6 is here", "Webiny 6 is here")).toEqual([
            { text: "Webiny 6 is here", kind: "same" }
        ]);
    });

    it("marks added words", () => {
        expect(diffWords("Webiny 6 is here", "Webiny 6 is here: faster builds")).toEqual([
            { text: "Webiny 6 is here", kind: "same" },
            { text: ": faster builds", kind: "added" }
        ]);
    });

    it("marks a replaced word between kept ones", () => {
        expect(diffWords("you host yourself today", "you host in AWS today")).toEqual([
            { text: "you host ", kind: "same" },
            { text: "yourself", kind: "removed" },
            { text: "in AWS", kind: "added" },
            { text: " today", kind: "same" }
        ]);
    });

    it("gives back both texts when joined", () => {
        const parts = diffWords("a b c", "a x c d");
        const before = parts.filter(part => part.kind !== "added").map(part => part.text);
        const after = parts.filter(part => part.kind !== "removed").map(part => part.text);
        expect(before.join("")).toBe("a b c");
        expect(after.join("")).toBe("a x c d");
    });

    it("keeps punctuation apart from the word before it", () => {
        expect(diffWords("Compare mode demo", "Compare mode demo, updated")).toEqual([
            { text: "Compare mode demo", kind: "same" },
            { text: ", updated", kind: "added" }
        ]);
    });

    it("marks single words in a long text", () => {
        const words = Array.from({ length: 3000 }, (_, index) => `word${index}`);
        const before = words.join(" ");
        const after = words.with(1500, "changed").join(" ");
        expect(diffWords(before, after)).toEqual([
            { text: `${words.slice(0, 1500).join(" ")} `, kind: "same" },
            { text: "word1500", kind: "removed" },
            { text: "changed", kind: "added" },
            { text: ` ${words.slice(1501).join(" ")}`, kind: "same" }
        ]);
    });

    it("marks a long text as a whole when most of it changed", () => {
        const before = Array.from({ length: 1000 }, (_, index) => `old${index}`).join(" ");
        const after = Array.from({ length: 1000 }, (_, index) => `new${index}`).join(" ");
        expect(diffWords(before, after)).toEqual([
            { text: before, kind: "removed" },
            { text: after, kind: "added" }
        ]);
    });
});
