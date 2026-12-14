import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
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

    it("words the errors tag with the count, singular for one", () => {
        expect(SettingsScopeItemTexts.from(2, 0).errorTag).toBeNull();
        expect(SettingsScopeItemTexts.from(2, 1).errorTag).toBe("1 error");
        expect(SettingsScopeItemTexts.from(2, 3).errorTag).toBe("3 errors");
    });
});
