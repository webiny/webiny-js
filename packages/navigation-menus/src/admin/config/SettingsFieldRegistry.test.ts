import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { SettingsFieldRegistry } from "./SettingsFieldRegistry.js";
import { TextSettingInput } from "~/admin/settingsFields/TextSettingInput.js";
import type { SettingContextInput } from "./SettingContextInput.js";

const input: SettingContextInput = {
    settingKey: "cms.models.article.entryUrlTemplate",
    level: "global",
    language: null,
    node: null
};

const Exact = () => null;
const Wild = () => null;
const Wild2 = () => null;

describe("SettingsFieldRegistry", () => {
    it("exact key beats a wildcard", () => {
        const registry = SettingsFieldRegistry.from([
            { key: "cms.models.*.entryUrlTemplate", input: Wild },
            { key: "cms.models.article.entryUrlTemplate", input: Exact }
        ]);
        expect(registry.inputFor("cms.models.article.entryUrlTemplate")).toBe(Exact);
    });

    it("first matching wildcard wins", () => {
        const registry = SettingsFieldRegistry.from([
            { key: "cms.models.*.entryUrlTemplate", input: Wild },
            { key: "cms.*.*.entryUrlTemplate", input: Wild2 }
        ]);
        expect(registry.inputFor("cms.models.article.entryUrlTemplate")).toBe(Wild);
        expect(registry.find("cms.models.article.entryUrlTemplate")?.input).toBe(Wild);
    });

    it("falls back to defaults without a match", () => {
        const registry = SettingsFieldRegistry.from([]);
        expect(registry.find("x")).toBeNull();
        expect(registry.inputFor("x")).toBe(TextSettingInput);
        expect(registry.contextFor(input)).toBeNull();
        expect(registry.cascadeKeys(input)).toEqual([input.settingKey]);
        expect(registry.emptyValue("x")).toBe("");
        expect(registry.valueLabelsFor("x")).toBeNull();
    });

    it("returns the registration's value labels", () => {
        const labels: Record<string, string> = { add: "Always add" };
        const registry = SettingsFieldRegistry.from([
            { key: "trailingSlash", valueLabels: labels }
        ]);
        expect(registry.valueLabelsFor("trailingSlash")).toBe(labels);
    });

    it("defaults for a registration without the optional members", () => {
        const registry = SettingsFieldRegistry.from([{ key: input.settingKey }]);
        expect(registry.inputFor(input.settingKey)).toBe(TextSettingInput);
        expect(registry.cascadeKeys(input)).toEqual([input.settingKey]);
    });

    it("uses the registration's previewContext, cascadeKeys and emptyValue", () => {
        const registry = SettingsFieldRegistry.from([
            {
                key: "cms.models.*.entryUrlTemplate",
                emptyValue: "leave",
                previewContext: i => ({ model: i.settingKey }),
                cascadeKeys: i => [i.settingKey, "cms.default"]
            }
        ]);
        expect(registry.contextFor(input)).toEqual({ model: input.settingKey });
        expect(registry.cascadeKeys(input)).toEqual([input.settingKey, "cms.default"]);
        expect(registry.emptyValue(input.settingKey)).toBe("leave");
    });
});
