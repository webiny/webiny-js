import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { EffectiveTrailingSlash } from "./EffectiveTrailingSlash.js";

interface ICase {
    name: string;
    values: unknown[];
    expected: string | null;
}

const CASES: ICase[] = [
    { name: "the most specific value", values: ["add", "remove"], expected: "add" },
    { name: "a lower level past a missing one", values: [undefined, "remove"], expected: "remove" },
    { name: "a lower level past an invalid string", values: ["", "add"], expected: "add" },
    { name: "a lower level past a wrong case", values: ["ADD", "leave"], expected: "leave" },
    { name: "a lower level past a non-string", values: [1, "remove"], expected: "remove" },
    { name: "leave as a set value", values: ["leave", "add"], expected: "leave" },
    { name: "null with only invalid values", values: ["x", null, 2], expected: null },
    { name: "null without levels", values: [], expected: null }
];

describe("EffectiveTrailingSlash", () => {
    it.each(CASES)("gives $name", ({ values, expected }) => {
        expect(EffectiveTrailingSlash.from(values).value()).toBe(expected);
    });
});
