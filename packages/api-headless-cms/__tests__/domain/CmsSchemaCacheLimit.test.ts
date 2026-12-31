import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CmsSchemaCacheLimit } from "~/domain/schemaCache/CmsSchemaCacheLimit.js";

const expectLimit = (value: unknown, maxModels: number) => {
    const limit = CmsSchemaCacheLimit.from(value);
    expect(limit.allows(maxModels)).toBe(true);
    expect(limit.allows(maxModels + 1)).toBe(false);
};

describe("CMS schema cache limit value", () => {
    it("should default to 1,000 models when it is not set or not a whole number", () => {
        expectLimit(undefined, 1000);
        expectLimit(null, 1000);
        expectLimit("", 1000);
        expectLimit("abc", 1000);
        expectLimit(2.5, 1000);
    });

    it("should take a whole number, also as text", () => {
        expectLimit(100, 100);
        expectLimit(" 100 ", 100);
        expectLimit(0, 0);
    });

    it("should have no limit when it is negative", () => {
        expect(CmsSchemaCacheLimit.from(-1).allows(Number.MAX_SAFE_INTEGER)).toBe(true);
    });
});
