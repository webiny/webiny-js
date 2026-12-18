import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { isLayoutPanelEnabled } from "./isLayoutPanelEnabled.js";

describe("isLayoutPanelEnabled", () => {
    it("is enabled for a model without tags", () => {
        expect(isLayoutPanelEnabled({ tags: [] })).toBe(true);
    });

    it("is disabled for a model tagged $layoutPanel:false", () => {
        expect(isLayoutPanelEnabled({ tags: ["$hidden:true", "$layoutPanel:false"] })).toBe(false);
    });
});
