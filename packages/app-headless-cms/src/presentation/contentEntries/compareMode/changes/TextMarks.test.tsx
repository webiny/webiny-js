/**
 * @vitest-environment jsdom
 */
import React from "react";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { TextMarks } from "./TextMarks.js";
import { firstMarkScroll } from "./textMarksLayer.js";
import type { IWordDiffPart } from "./wordDiff.js";

const parts: IWordDiffPart[] = [
    { text: "The ", kind: "same" },
    { text: "new", kind: "added" },
    { text: " title", kind: "same" }
];

const Field = ({ children }: { children: React.ReactNode }) => {
    return (
        <div>
            {children}
            <TextMarks parts={parts} />
        </div>
    );
};

const layerOf = (container: HTMLElement) => {
    return container.querySelector<HTMLElement>("[data-compare-text-marks]")!;
};

describe("TextMarks", () => {
    beforeEach(() => {
        vi.stubGlobal(
            "ResizeObserver",
            class {
                observe() {}
                disconnect() {}
            }
        );
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
    });

    it("marks the changed words over the input and leaves the input in place", () => {
        const { container } = render(
            <Field>
                <input defaultValue={"The new title"} />
            </Field>
        );
        const layer = layerOf(container);
        expect(container.querySelector("input")).not.toBeNull();
        expect(layer.style.display).toBe("block");
        const words = [...layer.querySelectorAll("[data-compare-word]")];
        expect(words.map(word => word.textContent)).toEqual(["new"]);
    });

    it("hides the marks while the input shows another text, and brings them back", () => {
        const { container } = render(
            <Field>
                <input defaultValue={"The new title"} />
            </Field>
        );
        const input = container.querySelector("input")!;
        fireEvent.input(input, { target: { value: "The new title!" } });
        expect(layerOf(container).style.display).toBe("none");
        fireEvent.input(input, { target: { value: "The new title" } });
        expect(layerOf(container).style.display).toBe("block");
    });

    it("marks nothing in a custom renderer that does not show the text", () => {
        const { container } = render(
            <Field>
                <button>{"The new title"}</button>
                <input type={"hidden"} defaultValue={"The new title"} />
            </Field>
        );
        expect(layerOf(container).style.display).toBe("none");
    });

    it("gives a textarea its own height back when the marks go", () => {
        const Toggled = ({ marked }: { marked: boolean }) => {
            return (
                <div>
                    <textarea defaultValue={"The new title"} />
                    {marked ? <TextMarks parts={parts} /> : null}
                </div>
            );
        };
        const { container, rerender } = render(<Toggled marked={true} />);
        const textarea = container.querySelector("textarea")!;
        expect(textarea.style.minHeight).not.toBe("");
        rerender(<Toggled marked={false} />);
        expect(textarea.style.minHeight).toBe("");
    });
});

describe("firstMarkScroll", () => {
    it("does not scroll when the first change fits", () => {
        expect(firstMarkScroll({ offsetLeft: 40, offsetWidth: 60 }, 200)).toBe(0);
    });

    it("scrolls to a first change past the end, with room before it", () => {
        expect(firstMarkScroll({ offsetLeft: 500, offsetWidth: 60 }, 200)).toBe(476);
    });
});
