import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { withWhere } from "./withWhere.js";

describe("withWhere", () => {
    it("writes a changed where and keeps the other keys", () => {
        expect(withWhere({ limit: 5, where: { a: 1 } }, { b: 2 })).toEqual({
            limit: 5,
            where: { b: 2 }
        });
    });

    it("removes where for no filter", () => {
        expect(withWhere({ limit: 5, where: { a: 1 } }, undefined)).toEqual({ limit: 5 });
    });

    it("is null for the same filter, key order and no filter alike", () => {
        expect(withWhere({ where: { a: 1, b: 2 } }, { b: 2, a: 1 })).toBeNull();
        expect(withWhere({}, undefined)).toBeNull();
    });
});
