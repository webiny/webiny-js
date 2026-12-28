import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ListLimit } from "./ListLimit.js";

describe("ListLimit.followText", () => {
    it("keeps the typed text while it means the stored limit", () => {
        expect(ListLimit.followText("0", undefined)).toBe("0");
        expect(ListLimit.followText("", undefined)).toBe("");
        expect(ListLimit.followText(" 7", 7)).toBe(" 7");
    });

    it("shows a limit changed from outside", () => {
        expect(ListLimit.followText("10", 30)).toBe("30");
        expect(ListLimit.followText("10", undefined)).toBe("");
    });
});
