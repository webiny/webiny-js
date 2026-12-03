import { describe, it, expect } from "vitest";
import {
    isValidSettingsKey,
    isValidSettingsFieldKey,
    matchesSettingsFieldKey
} from "~/features/navigationMenus/index.js";

describe("settings keys", () => {
    it("validates concrete keys", () => {
        expect(isValidSettingsKey("baseUrl")).toBe(true);
        expect(isValidSettingsKey("cms.models.article-2.entryUrlTemplate")).toBe(true);
        expect(isValidSettingsKey("2cms.x")).toBe(false);
        expect(isValidSettingsKey("cms.*.x")).toBe(false);
        expect(isValidSettingsKey("a..b")).toBe(false);
        expect(isValidSettingsKey("x".repeat(201))).toBe(false);
    });

    it("validates field keys", () => {
        expect(isValidSettingsFieldKey("cms.models.*.entryUrlTemplate")).toBe(true);
        expect(isValidSettingsFieldKey("cms.*x.y")).toBe(false);
    });

    it("matches field keys", () => {
        expect(
            matchesSettingsFieldKey(
                "cms.models.*.entryUrlTemplate",
                "cms.models.article-2.entryUrlTemplate"
            )
        ).toBe(true);
        expect(
            matchesSettingsFieldKey(
                "cms.models.*.entryUrlTemplate",
                "cms.models.a.b.entryUrlTemplate"
            )
        ).toBe(false);
        expect(matchesSettingsFieldKey("baseUrl", "baseUrl")).toBe(true);
    });
});
