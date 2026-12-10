import { describe, expect, it } from "vitest";
import { SettingsScopeItemTexts } from "./SettingsScopeItemTexts.js";

describe("SettingsScopeItemTexts", () => {
    it("says nothing is set and has no tag for zero", () => {
        const texts = SettingsScopeItemTexts.from(0);
        expect(texts.description).toBe("Nothing set");
        expect(texts.tag).toBeNull();
    });

    it("uses the singular for one value", () => {
        const texts = SettingsScopeItemTexts.from(1);
        expect(texts.description).toBe("1 value set");
        expect(texts.tag).toBe("1 set");
    });

    it("uses the plural for more values", () => {
        const texts = SettingsScopeItemTexts.from(3);
        expect(texts.description).toBe("3 values set");
        expect(texts.tag).toBe("3 set");
    });
});
