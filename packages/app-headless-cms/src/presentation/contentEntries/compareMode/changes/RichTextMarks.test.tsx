/**
 * @vitest-environment jsdom
 */
import React from "react";
import { cleanup } from "@testing-library/react";
import { render } from "@testing-library/react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { RichTextMarks } from "./RichTextMarks.js";
import { markedRanges } from "./richTextMarksLayer.js";
import type { IRichTextMarks } from "./richTextDiff.js";

const editor = (html: string): HTMLElement => {
    const root = document.createElement("div");
    root.innerHTML = html;
    return root;
};

const texts = (root: HTMLElement, marks: IRichTextMarks) => {
    return markedRanges(root, marks).map(({ range }) => range.toString());
};

describe("markedRanges", () => {
    it("splits a mark at every text node, so no range holds a whole paragraph", () => {
        const root = editor("<p>one <b>two</b></p><p>three</p><p>four</p>");
        const marks: IRichTextMarks = {
            text: "one twothreefour",
            marks: [{ start: 4, end: 14, kind: "added" }]
        };
        expect(texts(root, marks)).toEqual(["two", "three", "fo"]);
    });

    it("finds several marks in one text node, and one that starts at its edge", () => {
        const root = editor("<p>one two three</p><p>four</p>");
        const marks: IRichTextMarks = {
            text: "one two threefour",
            marks: [
                { start: 0, end: 3, kind: "removed" },
                { start: 8, end: 13, kind: "removed" },
                { start: 13, end: 17, kind: "removed" }
            ]
        };
        expect(texts(root, marks)).toEqual(["one", "three", "four"]);
    });

    it("skips the text of a decorator, like an image caption", () => {
        const root = editor(`<p>one</p><div contenteditable="false">caption</div><p>two</p>`);
        const marks: IRichTextMarks = {
            text: "onetwo",
            marks: [{ start: 3, end: 6, kind: "added" }]
        };
        expect(texts(root, marks)).toEqual(["two"]);
    });

    it("finds nothing while the editor shows another text", () => {
        const marks: IRichTextMarks = {
            text: "one",
            marks: [{ start: 0, end: 3, kind: "added" }]
        };
        expect(texts(editor("<p>one!</p>"), marks)).toEqual([]);
    });
});

describe("markedRanges with typed text", () => {
    it("finds the words again after text typed before them", () => {
        const root = editor("<p>typed one</p><p>two</p>");
        const marks: IRichTextMarks = {
            text: "onetwo",
            marks: [{ start: 3, end: 6, kind: "added" }]
        };
        expect(markedRanges(root, marks, true).map(({ range }) => range.toString())).toEqual([
            "two"
        ]);
    });
});

describe("RichTextMarks", () => {
    const marks: IRichTextMarks = {
        text: "The new title",
        marks: [{ start: 4, end: 7, kind: "added" }]
    };

    const rects = vi.fn(() => [new DOMRect(10, 20, 30, 15)]);

    const words = (container: HTMLElement) => {
        return [...container.querySelectorAll<HTMLElement>("[data-compare-word]")];
    };

    /** Lets the mutation observers run. */
    const settle = () => new Promise(resolve => setTimeout(resolve, 0));

    beforeEach(() => {
        rects.mockClear();
        vi.stubGlobal(
            "DOMRect",
            class {
                constructor(
                    public left: number,
                    public top: number,
                    public width: number,
                    public height: number
                ) {}
            }
        );
        vi.stubGlobal(
            "ResizeObserver",
            class {
                observe() {}
                unobserve() {}
                disconnect() {}
            }
        );
        // jsdom has no layout, so it does not have this method.
        Object.defineProperty(Range.prototype, "getClientRects", {
            configurable: true,
            value: rects
        });
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
        Reflect.deleteProperty(Range.prototype, "getClientRects");
    });

    const Field = () => (
        <div>
            <div data-lexical-editor={true} dangerouslySetInnerHTML={{ __html: "<p></p>" }} />
            <RichTextMarks marks={marks} />
        </div>
    );

    it("draws the boxes once the editor has its text, and moves them while typing", async () => {
        const { container } = render(<Field />);
        const paragraph = container.querySelector("p")!;
        expect(words(container)).toHaveLength(0);

        paragraph.textContent = "The new title";
        await settle();
        const [word, ...others] = words(container);
        expect(others).toHaveLength(0);
        expect(word.dataset.compareWord).toBe("added");
        expect(word.style.left).toBe("10px");
        expect(word.style.width).toBe("30px");
        expect(paragraph.innerHTML).toBe("The new title");

        paragraph.firstChild!.nodeValue = "The new title!";
        await settle();
        expect(words(container)).toHaveLength(1);
    });

    it("draws nothing in an editor that never had the text of the marks", async () => {
        const { container } = render(<Field />);
        container.querySelector("p")!.textContent = "The new title!";
        await settle();
        expect(words(container)).toHaveLength(0);
    });

    it("does not draw again because of its own boxes", async () => {
        const { container } = render(<Field />);
        container.querySelector("p")!.textContent = "The new title";
        await settle();
        await settle();
        expect(rects).toHaveBeenCalledTimes(1);
    });
});
