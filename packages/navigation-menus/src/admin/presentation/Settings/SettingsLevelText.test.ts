import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { SettingsLevelText } from "./SettingsLevelText.js";

describe("SettingsLevelText", () => {
    it("names each level; only the language level uses the language name", () => {
        expect(SettingsLevelText.from("global", "German").text).toBe("site-wide");
        expect(SettingsLevelText.from("language", "German").text).toBe("German");
        expect(SettingsLevelText.from("menu", "German").text).toBe("this menu");
        expect(SettingsLevelText.from("node", "German").text).toBe("this node");
    });
});
