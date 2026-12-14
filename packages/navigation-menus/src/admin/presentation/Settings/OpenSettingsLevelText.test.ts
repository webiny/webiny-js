import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import { OpenSettingsLevelText } from "./OpenSettingsLevelText.js";

const german: SettingsLevelValues = { level: "language", language: "de", values: {} };
const global: SettingsLevelValues = { level: "global", language: null, values: {} };

describe("OpenSettingsLevelText", () => {
    it("names the level by its label", () => {
        expect(OpenSettingsLevelText.from(german, "German").text).toBe("Open German settings");
        expect(OpenSettingsLevelText.from(global, "site-wide").text).toBe(
            "Open site-wide settings"
        );
    });

    it("says language when the language has no name and the label is its code", () => {
        expect(OpenSettingsLevelText.from(german, "de").text).toBe("Open language settings");
    });
});
