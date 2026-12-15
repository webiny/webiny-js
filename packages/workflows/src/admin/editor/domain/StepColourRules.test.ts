// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { StepColourRules } from "./StepColourRules.js";

describe("STEP_COLOURS (R273)", () => {
    it("lists the ten presets in the prototype's order as theme token strings", () => {
        expect(StepColourRules.PALETTE).toEqual([
            { label: "Orange", value: "var(--color-primary-500)" },
            { label: "Rust", value: "var(--color-primary-800)" },
            { label: "Amber", value: "var(--color-warning-600)" },
            { label: "Olive", value: "var(--color-warning-800)" },
            { label: "Teal", value: "var(--color-success-500)" },
            { label: "Green", value: "var(--color-success-800)" },
            { label: "Red", value: "var(--color-destructive-500)" },
            { label: "Maroon", value: "var(--color-destructive-700)" },
            { label: "Gray", value: "var(--color-neutral-500)" },
            { label: "Ink", value: "var(--color-neutral-900)" }
        ]);
    });

    it("takes Orange for a new step and a neutral token for an empty stored colour", () => {
        expect(StepColourRules.DEFAULT).toBe("var(--color-primary-500)");
        expect(StepColourRules.FALLBACK).toBe("var(--color-neutral-500)");
    });

    it("words the hex rule as the design does", () => {
        expect(StepColourRules.HEX_MESSAGE).toBe("Enter a hex colour, e.g. #3B6FD4.");
    });
});

describe("isHexColour", () => {
    it("accepts #RRGGBB in either case", () => {
        expect(StepColourRules.isHex("#3B6FD4")).toBe(true);
        expect(StepColourRules.isHex("#3b6fd4")).toBe(true);
    });

    it("refuses anything else", () => {
        expect(StepColourRules.isHex("#3B6FD")).toBe(false);
        expect(StepColourRules.isHex("#3B6FD4A")).toBe(false);
        expect(StepColourRules.isHex("3B6FD4")).toBe(false);
        expect(StepColourRules.isHex("#GGGGGG")).toBe(false);
        expect(StepColourRules.isHex("var(--color-primary-500)")).toBe(false);
        expect(StepColourRules.isHex("")).toBe(false);
    });
});

describe("isValidStepColour (R273)", () => {
    it("accepts a preset token string", () => {
        expect(StepColourRules.isValid("var(--color-primary-500)")).toBe(true);
    });

    it("accepts #RRGGBB in either case", () => {
        expect(StepColourRules.isValid("#3B6FD4")).toBe(true);
        expect(StepColourRules.isValid("#3b6fd4")).toBe(true);
    });

    it("rejects an unfinished or malformed hex", () => {
        expect(StepColourRules.isValid("#")).toBe(false);
        expect(StepColourRules.isValid("#3B6")).toBe(false);
        expect(StepColourRules.isValid("#3B6FD4A")).toBe(false);
        expect(StepColourRules.isValid("#GGGGGG")).toBe(false);
    });

    it("keeps a loaded value that is neither a preset nor a hex (it is not a hex error)", () => {
        expect(StepColourRules.isValid("blue")).toBe(true);
        expect(StepColourRules.isValid("")).toBe(true);
    });
});
