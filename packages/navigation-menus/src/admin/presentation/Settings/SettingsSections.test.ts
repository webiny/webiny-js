import { describe, expect, it } from "vitest";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import { SettingsSections } from "./SettingsSections.js";
import type { SettingsSectionsInput } from "./SettingsSectionsInput.js";
import type { SettingsScope } from "./SettingsScope.js";

const BASE: SettingsFieldInfo = {
    key: "baseUrl",
    label: "Base URL",
    group: "General",
    description: null
};
const SLASH: SettingsFieldInfo = {
    key: "trailingSlash",
    label: "Trailing slash",
    group: "General",
    description: null
};
const PER_MODEL: SettingsFieldInfo = {
    key: "cms.models.*.entryUrlTemplate",
    label: "Entry URL template",
    group: "CMS",
    description: "Per model"
};
const DEFAULT: SettingsFieldInfo = {
    key: "cms.entryUrlTemplate",
    label: "Default entry URL template",
    group: "CMS",
    description: null
};

const siteWide: SettingsScope = { level: "global", language: null, label: "site-wide" };
const german: SettingsScope = { level: "language", language: "de", label: "German" };

const globalLevel = (values: Record<string, unknown>): SettingsLevelValues => ({
    level: "global",
    language: null,
    values
});

const labelFor = (level: SettingsLevelValues): string =>
    level.level === "global" ? "site-wide" : "German";

const create = (overrides: Partial<SettingsSectionsInput> = {}): SettingsSectionsInput => ({
    scope: siteWide,
    fields: [BASE, SLASH, DEFAULT, PER_MODEL],
    segments: [],
    values: {},
    inherited: [],
    cascadeKeys: key => [key],
    levelLabel: labelFor,
    errors: {},
    warnings: {},
    readOnly: false,
    ...overrides
});

describe("SettingsSections", () => {
    it("makes one section per group in API order", () => {
        const sections = SettingsSections.from(create()).toList();
        expect(sections.map(section => section.title)).toEqual(["General", "CMS"]);
        expect(sections[0].rows.map(row => row.key)).toEqual(["baseUrl", "trailingSlash"]);
        expect(sections[1].rows.map(row => row.key)).toEqual(["cms.entryUrlTemplate"]);
    });

    it("has no source or action on site-wide rows", () => {
        const [general] = SettingsSections.from(create({ values: { baseUrl: "/x" } })).toList();
        expect(general.rows[0].set).toBe(true);
        expect(general.rows[0].value).toBe("/x");
        expect(general.rows[0].source).toBeNull();
        expect(general.rows[0].actionText).toBeNull();
    });

    it("shows Not set when nothing resolves", () => {
        const [general] = SettingsSections.from(create({ scope: german, values: {} })).toList();
        expect(general.rows[0].set).toBe(false);
        expect(general.rows[0].source?.text).toBe("Not set");
    });

    it("reads inherited and set rows for a language", () => {
        const [general] = SettingsSections.from(
            create({
                scope: german,
                values: { trailingSlash: "add" },
                inherited: [globalLevel({ baseUrl: "https://a.b" })]
            })
        ).toList();
        expect(general.rows[0].inheritedValue).toBe("https://a.b");
        expect(general.rows[0].source?.text).toBe("From site-wide");
        expect(general.rows[0].actionText).toBe("Set for German");
        expect(general.rows[1].set).toBe(true);
        expect(general.rows[1].source?.text).toBe("Set for German");
        expect(general.rows[1].actionText).toBe("Use site-wide");
    });

    it("reads From German for a per-model row with a German default and a global value", () => {
        const key = "cms.models.a.entryUrlTemplate";
        const sections = SettingsSections.from(
            create({
                scope: german,
                values: { "cms.entryUrlTemplate": "/de/{slug}" },
                inherited: [globalLevel({ [key]: "/g" })],
                segments: [
                    {
                        prefix: "cms.models",
                        label: "Per model",
                        segments: [{ value: "a", label: "Article" }],
                        error: null
                    }
                ],
                cascadeKeys: next => (next === key ? [key, "cms.entryUrlTemplate"] : [next])
            })
        ).toList();
        const row = sections[1].segmentGroups[0].items[0].rows[0];
        expect(row.key).toBe(key);
        expect(row.set).toBe(false);
        expect(row.source?.text).toBe("From German");
        expect(row.inheritedValue).toBe("/de/{slug}");
    });

    it("labels a model's rows by the model name, with the setting label when it has two", () => {
        const model: SettingsFieldInfo = {
            ...PER_MODEL,
            key: "cms.models.*.modelUrlTemplate",
            label: "Model URL template"
        };
        const sections = SettingsSections.from(
            create({
                fields: [PER_MODEL, model],
                segments: [
                    {
                        prefix: "cms.models",
                        label: "Per model",
                        segments: [{ value: "a", label: "Article" }],
                        error: null
                    }
                ]
            })
        ).toList();
        const rows = sections[0].segmentGroups[0].items[0].rows;
        expect(rows.map(row => row.label)).toEqual([
            "Article \u00b7 Entry URL template",
            "Article \u00b7 Model URL template"
        ]);
    });

    it("expands a wildcard field per segment with stored segments and set counts", () => {
        const sections = SettingsSections.from(
            create({
                values: {
                    "cms.models.a.entryUrlTemplate": "/a",
                    "cms.models.gone.entryUrlTemplate": "/gone"
                },
                segments: [
                    {
                        prefix: "cms.models",
                        label: "Per model",
                        segments: [
                            { value: "a", label: "Article" },
                            { value: "b", label: "Blog" }
                        ],
                        error: null
                    }
                ]
            })
        ).toList();
        const group = sections[1].segmentGroups[0];
        expect(group.prefix).toBe("cms.models");
        expect(group.label).toBe("Per model");
        expect(group.error).toBeNull();
        expect(group.items.map(item => [item.value, item.label, item.setCount])).toEqual([
            ["a", "Article", 1],
            ["b", "Blog", 0],
            ["gone", "gone (not available)", 1]
        ]);
        expect(group.items[0].rows[0].key).toBe("cms.models.a.entryUrlTemplate");
        expect(group.items[0].rows[0].label).toBe("Article");
    });

    it("keeps stored keys only and the error when a provider failed", () => {
        const sections = SettingsSections.from(
            create({
                values: { "cms.models.a.entryUrlTemplate": "/a" },
                segments: [
                    { prefix: "cms.models", label: "Per model", segments: [], error: "Failed." }
                ]
            })
        ).toList();
        const group = sections[1].segmentGroups[0];
        expect(group.error).toBe("Failed.");
        expect(group.items.map(item => item.value)).toEqual(["a"]);
        expect(group.items.map(item => item.label)).toEqual(["a"]);
    });

    it("lists segments stored only on an inherited level when the provider failed", () => {
        const key = "cms.models.a.entryUrlTemplate";
        const sections = SettingsSections.from(
            create({
                scope: german,
                inherited: [globalLevel({ [key]: "/g" })],
                segments: [
                    { prefix: "cms.models", label: "Per model", segments: [], error: "Failed." }
                ]
            })
        ).toList();
        const [item] = sections[1].segmentGroups[0].items;
        expect(item.value).toBe("a");
        expect(item.setCount).toBe(0);
        expect(item.rows[0].set).toBe(false);
        expect(item.rows[0].source?.text).toBe("From site-wide");
    });

    it("lands errors, warnings and read-only on their key", () => {
        const [general] = SettingsSections.from(
            create({
                errors: { baseUrl: "Invalid." },
                warnings: { trailingSlash: ["Careful."] },
                readOnly: true
            })
        ).toList();
        expect(general.rows[0].error).toBe("Invalid.");
        expect(general.rows[0].readOnly).toBe(true);
        expect(general.rows[1].warnings).toEqual(["Careful."]);
        expect(general.rows[0].warnings).toEqual([]);
    });
});
