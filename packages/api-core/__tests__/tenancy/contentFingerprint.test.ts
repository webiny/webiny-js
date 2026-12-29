import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ContentFingerprint } from "~/domain/tenancy/ContentFingerprint.js";

describe("ContentFingerprint", () => {
    const same = (a: unknown, b: unknown) => {
        return ContentFingerprint.of(a) === ContentFingerprint.of(b);
    };

    it("is the same for what a database stores as the same", () => {
        expect(same({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 })).toBe(true);
        expect(same({ a: 1, gone: undefined }, { a: 1 })).toBe(true);
        expect(same([undefined], [null])).toBe(true);
        const now = new Date();
        expect(same({ now }, { now: now.toISOString() })).toBe(true);
        expect(same(1, 1.0)).toBe(true);
        expect(same(-0, 0)).toBe(true);
        // Half of a surrogate pair.
        expect(same("a\ud83d", "a\ufffd")).toBe(true);
    });

    it.each([
        ["a value", { a: 1 }, { a: 2 }],
        ["a type", { a: 1 }, { a: "1" }],
        ["a null", { a: null }, {}],
        ["an empty string", { a: "" }, { a: null }],
        ["the order of a list", [1, 2], [2, 1]],
        ["where something is", { a: { b: 1 } }, { a: {}, b: 1 }],
        ["a key", { a: 1 }, { b: 1 }],
        ["a list with one item", [1], 1]
    ])("differs by %s", (_, a, b) => {
        expect(same(a, b)).toBe(false);
    });

    it("stays the same between versions, because a move keeps it for its whole length", () => {
        expect(ContentFingerprint.of({ b: [1, "two", null], a: true })).toBe(
            "f696b62c20aee409969b391cb3cdf8ad9a60dc4853ac5863fd9d85aa8d802b31"
        );
    });
});
