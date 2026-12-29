import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Expiry } from "~/domain/tenancy/Expiry.js";

describe("Expiry", () => {
    const now = new Date("2026-01-02T03:04:05.000Z");

    it.each([
        ["2026-01-02T03:04:04.999Z", true],
        ["2026-01-02T03:04:05.000Z", true],
        ["2026-01-02T03:04:05.001Z", false],
        [new Date("2026-01-02T03:04:04.000Z"), true],
        [null, false]
    ])("knows whether it has passed: %s", (expiresAt, hasPassed) => {
        expect(Expiry.from(expiresAt).hasPassed(now)).toBe(hasPassed);
    });

    it.each([["2026-01-02T03:04:05.000Z"], [now]])("converts a stored value: %s", expiresAt => {
        const expiry = Expiry.from(expiresAt);
        expect(expiry.toDate()).toEqual(now);
        expect(expiry.toISOString()).toBe("2026-01-02T03:04:05.000Z");
    });

    it("has no date when it never expires", () => {
        const expiry = Expiry.from(null);
        expect(expiry.toDate()).toBeNull();
        expect(expiry.toISOString()).toBeNull();
    });
});
