import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { EffectiveBaseUrl } from "./EffectiveBaseUrl.js";

interface ICase {
    name: string;
    values: unknown[];
    expected: string | null;
}

const CASES: ICase[] = [
    {
        name: "the most specific value",
        values: ["https://de.a", "https://a"],
        expected: "https://de.a"
    },
    {
        name: "a lower level past a missing one",
        values: [undefined, "https://a"],
        expected: "https://a"
    },
    { name: "a lower level past an empty one", values: ["", "https://a"], expected: "https://a" },
    { name: "null past a non-string", values: [1, null], expected: null },
    { name: "null without levels", values: [], expected: null }
];

describe("EffectiveBaseUrl", () => {
    it.each(CASES)("gives $name", ({ values, expected }) => {
        expect(EffectiveBaseUrl.from(values).value()).toBe(expected);
    });
});
