import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { isActivityLogEnabled } from "~/shared/isActivityLogEnabled.js";

describe("isActivityLogEnabled", () => {
    it("is enabled for a model without tags", () => {
        expect(isActivityLogEnabled({ tags: [] })).toBe(true);
    });

    it("is enabled for a hidden model without $collaboration:false", () => {
        expect(isActivityLogEnabled({ tags: ["$hidden:true"] })).toBe(true);
    });

    it("is disabled for a model tagged $collaboration:false", () => {
        expect(isActivityLogEnabled({ tags: ["$hidden:true", "$collaboration:false"] })).toBe(
            false
        );
    });
});
