import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { richTextMarks } from "./richTextDiff.js";
import { richTextToText } from "./richTextDiff.js";

const text = (value: string, format = 0) => ({ type: "text", text: value, format });
const paragraph = (...children: object[]) => ({ type: "wby-paragraph", children });
const link = (...children: object[]) => ({ type: "wby-link", children });
/** A rich text value as the API returns it: the Lexical state as JSON, and its HTML. */
const value = (...children: object[]) => ({
    state: JSON.stringify({ root: { type: "root", children } }),
    html: ""
});

describe("richTextToText", () => {
    it("puts a break after every block, but not around a link", () => {
        const result = richTextToText(
            value(
                paragraph(text("Read "), link(text("the docs")), text(".")),
                paragraph(text("End"))
            )
        );
        expect(result?.text).toBe("Read the docs.\nEnd\n");
    });

    it("reads the state itself and its JSON", () => {
        const state = { root: { type: "root", children: [paragraph(text("Hi"))] } };
        expect(richTextToText(state)?.text).toBe("Hi\n");
        expect(richTextToText(JSON.stringify(state))?.text).toBe("Hi\n");
    });

    it("reads an empty value as no text, and anything else as no state", () => {
        expect(richTextToText(null)?.text).toBe("");
        expect(richTextToText("not json")).toBeNull();
        expect(richTextToText({ html: "<p>x</p>" })).toBeNull();
    });
});

describe("richTextMarks", () => {
    const before = value(
        paragraph(text("Compare mode shows both "), text("side by side", 1), text(".")),
        paragraph(text("This line goes."))
    );
    const after = value(
        paragraph(text("Compare mode shows both "), text("side by side", 1), text(" and more.")),
        paragraph(text("A new line."))
    );

    it("marks added words on the open revision, at offsets of the editor's text", () => {
        const result = richTextMarks("current", before, after)!;
        expect(result.text).toBe("Compare mode shows both side by side and more.A new line.");
        const marked = result.marks.map(mark => [
            result.text.slice(mark.start, mark.end),
            mark.kind
        ]);
        expect(marked).toEqual([
            [" and more", "added"],
            ["A new line", "added"]
        ]);
    });

    it("marks removed words on the baseline", () => {
        const result = richTextMarks("baseline", before, after)!;
        expect(result.text).toBe("Compare mode shows both side by side.This line goes.");
        const marked = result.marks.map(mark => [
            result.text.slice(mark.start, mark.end),
            mark.kind
        ]);
        expect(marked).toEqual([["This line goes", "removed"]]);
    });

    it("marks every word of a value that was empty before", () => {
        const result = richTextMarks("current", null, value(paragraph(text("New"))))!;
        expect(result.marks).toEqual([{ start: 0, end: 3, kind: "added" }]);
    });

    it("marks nothing when a value is not a Lexical state", () => {
        expect(richTextMarks("current", "<p>old</p>", value(paragraph(text("New"))))).toBeNull();
    });
});
