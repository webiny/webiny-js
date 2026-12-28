import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { SettingsKey } from "~/api/contracts/index.js";

describe("settings keys", () => {
    it("validates concrete keys", () => {
        expect(SettingsKey.isValid("baseUrl")).toBe(true);
        expect(SettingsKey.isValid("cms.models.article-2.entryUrlTemplate")).toBe(true);
        expect(SettingsKey.isValid("2cms.x")).toBe(false);
        expect(SettingsKey.isValid("cms.*.x")).toBe(false);
        expect(SettingsKey.isValid("a..b")).toBe(false);
        expect(SettingsKey.isValid("x".repeat(201))).toBe(false);
    });

    it("validates field keys", () => {
        expect(SettingsKey.isValidFieldKey("cms.models.*.entryUrlTemplate")).toBe(true);
        expect(SettingsKey.isValidFieldKey("cms.*x.y")).toBe(false);
        expect(SettingsKey.isValidFieldKey("cms.*.x.*")).toBe(false);
        expect(SettingsKey.isValidFieldKey("*.x")).toBe(false);
    });

    it("matches field keys", () => {
        expect(
            SettingsKey.matchesFieldKey(
                "cms.models.*.entryUrlTemplate",
                "cms.models.article-2.entryUrlTemplate"
            )
        ).toBe(true);
        expect(
            SettingsKey.matchesFieldKey(
                "cms.models.*.entryUrlTemplate",
                "cms.models.a.b.entryUrlTemplate"
            )
        ).toBe(false);
        expect(SettingsKey.matchesFieldKey("baseUrl", "baseUrl")).toBe(true);
    });
});
