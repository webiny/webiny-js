/**
 * @vitest-environment jsdom
 */
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { isOnDark } from "./background.js";
import { lightness } from "./background.js";

describe("lightness", () => {
    it("reads the colours a browser reports", () => {
        expect(lightness("rgb(255, 255, 255)")).toBeCloseTo(1);
        expect(lightness("rgb(30, 30, 30)")).toBeLessThan(0.2);
        expect(lightness("oklch(0.25 0.02 260)")).toBe(0.25);
    });

    it("skips a colour that is see-through", () => {
        expect(lightness("rgba(0, 0, 0, 0)")).toBeNull();
        expect(lightness("rgb(0 0 0 / 0.1)")).toBeNull();
    });
});

describe("isOnDark", () => {
    it("uses the first background behind the element", () => {
        const outer = document.createElement("div");
        outer.style.backgroundColor = "rgb(20, 20, 20)";
        const inner = document.createElement("p");
        outer.appendChild(inner);
        document.body.appendChild(outer);
        expect(isOnDark(inner)).toBe(true);
        inner.style.backgroundColor = "rgb(255, 255, 255)";
        expect(isOnDark(inner)).toBe(false);
    });
});
