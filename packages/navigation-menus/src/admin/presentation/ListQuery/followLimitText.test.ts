import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { followLimitText } from "./followLimitText.js";

describe("followLimitText", () => {
    it("keeps the typed text while it means the stored limit", () => {
        expect(followLimitText("0", undefined)).toBe("0");
        expect(followLimitText("", undefined)).toBe("");
        expect(followLimitText(" 7", 7)).toBe(" 7");
    });

    it("shows a limit changed from outside", () => {
        expect(followLimitText("10", 30)).toBe("30");
        expect(followLimitText("10", undefined)).toBe("");
    });
});
