import { describe, it, expect, beforeEach } from "vitest";
import { useHandler } from "~tests/helpers/useHandler.js";
import { SettingsValidator } from "~/api/features/SettingsValidator/abstractions.js";
import { dropNullSettings } from "~/api/domain/settings.js";
import { TestTemplateSettingsField, templateValidateCalls } from "~tests/helpers/settings.js";

const getValidator = async () => {
    const { container } = await useHandler({
        register: c => c.register(TestTemplateSettingsField)
    }).handle();
    return container.resolve(SettingsValidator) as SettingsValidator.Interface;
};

const run = async (values: Record<string, unknown>, previous: Record<string, unknown> = {}) => {
    const validator = await getValidator();
    return validator.execute([{ ref: "m", level: "menu", values, previous }]);
};

describe("SettingsValidator", () => {
    beforeEach(() => {
        templateValidateCalls.length = 0;
    });

    it.each([["https://www.siemens.com/de"], [" https://a.com "]])("accepts %s", async baseUrl => {
        expect((await run({ baseUrl })).issues).toEqual([]);
    });

    it.each([
        ["javascript:alert(1)"],
        ["https://x.com/?a=1"],
        ["/de"],
        ["https://"],
        ["https:a.com"]
    ])("rejects baseUrl %s", async baseUrl => {
        const { issues } = await run({ baseUrl });
        expect(issues).toHaveLength(1);
        expect(issues[0]).toMatchObject({ ref: "m", key: "baseUrl", code: "invalidSetting" });
    });

    it("rejects an unknown trailingSlash mode", async () => {
        const { issues } = await run({ trailingSlash: "always" });
        expect(issues.map(i => i.code)).toEqual(["invalidSetting"]);
    });

    it("reports unknown keys only when changed", async () => {
        expect((await run({ nope: 1 })).issues.map(i => i.code)).toEqual(["unknownSetting"]);
        expect((await run({ nope: 1 }, { nope: 1 })).issues).toEqual([]);
    });

    it("reports invalid keys", async () => {
        expect((await run({ "bad key": 1 })).issues.map(i => i.code)).toEqual([
            "invalidSettingKey"
        ]);
    });

    it("drops null settings", () => {
        expect(dropNullSettings({ trailingSlash: "add", baseUrl: null })).toEqual({
            trailingSlash: "add"
        });
    });

    it("calls a field's validate once for all maps", async () => {
        const validator = await getValidator();
        const output = await validator.execute([
            {
                ref: "g",
                level: "global",
                values: { "test.template": "/same" },
                previous: {}
            },
            {
                ref: "l",
                level: "language",
                language: "de",
                values: { "test.template": "/same" },
                previous: {}
            }
        ]);
        expect(templateValidateCalls).toHaveLength(1);
        expect(templateValidateCalls[0]).toHaveLength(2);
        expect(output.issues).toEqual([]);
        expect(output.warnings.map(w => w.ref)).toEqual(["g", "l"]);
        expect(output.warnings.every(w => w.code === "sameTemplate")).toBe(true);
    });
});
