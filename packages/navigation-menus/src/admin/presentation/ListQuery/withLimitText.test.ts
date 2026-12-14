import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { withLimitText } from "./withLimitText.js";

describe("withLimitText", () => {
    it("writes an integer limit of at least 1", () => {
        expect(withLimitText({ sort: ["x_ASC"], limit: 10 }, "25")).toEqual({
            sort: ["x_ASC"],
            limit: 25
        });
    });

    it("removes the limit for an empty, non-integer or below-one text", () => {
        expect(withLimitText({ limit: 10 }, "")).toEqual({});
        expect(withLimitText({ limit: 10 }, "2.5")).toEqual({});
        expect(withLimitText({ limit: 10 }, "0")).toEqual({});
    });

    it("is null when the stored limit does not change", () => {
        expect(withLimitText({ limit: 10 }, " 10 ")).toBeNull();
        expect(withLimitText({}, "0")).toBeNull();
    });
});
