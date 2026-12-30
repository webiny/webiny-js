import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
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
    label: "Entry URL",
    group: "CMS",
    description: "Per model"
};
const DEFAULT: SettingsFieldInfo = {
    key: "cms.entryUrlTemplate",
    label: "Default entry URL",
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
    valueLabels: () => null,
    baseUrl: null,
    trailingSlash: null,
    changedItemKey: null,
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
                        error: null,
                        defaultsNote: null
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
            label: "Model URL"
        };
        const sections = SettingsSections.from(
            create({
                fields: [PER_MODEL, model],
                segments: [
                    {
                        prefix: "cms.models",
                        label: "Per model",
                        segments: [{ value: "a", label: "Article" }],
                        error: null,
                        defaultsNote: null
                    }
                ]
            })
        ).toList();
        const rows = sections[0].segmentGroups[0].items[0].rows;
        expect(rows.map(row => row.label)).toEqual([
            "Article \u00b7 Entry URL",
            "Article \u00b7 Model URL"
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
                        error: null,
                        defaultsNote: null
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
                    {
                        prefix: "cms.models",
                        label: "Per model",
                        segments: [],
                        error: "Failed.",
                        defaultsNote: null
                    }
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
                    {
                        prefix: "cms.models",
                        label: "Per model",
                        segments: [],
                        error: "Failed.",
                        defaultsNote: null
                    }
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

    describe("segment item summaries", () => {
        const segments = [
            {
                prefix: "cms.models",
                label: "Per model",
                segments: [
                    { value: "a", label: "Article" },
                    { value: "b", label: "Blog" }
                ],
                error: null,
                defaultsNote: null
            }
        ];

        it("adds keys, totals, field labels and summaries to items", () => {
            const [, cms] = SettingsSections.from(
                create({
                    scope: german,
                    values: { "cms.models.a.entryUrlTemplate": "/a" },
                    segments
                })
            ).toList();
            const [article, blog] = cms.segmentGroups[0].items;
            expect(cms.segmentGroups[0].total).toBe(2);
            expect(cms.segmentTotal).toBe(2);
            expect(article.key).toBe("CMS:cms.models:a");
            expect(article.rows[0].fieldLabel).toBe("Entry URL");
            expect(article.rows[0].label).toBe("Article");
            expect(article.summary.description).toBe("Entry URL /a");
            expect(article.summary.sourceTag.text).toBe("Set for German");
            expect(blog.summary.description).toBe("Uses defaults");
            expect(blog.summary.sourceTag.text).toBe("Uses defaults");
        });

        it("tags an item with an own key from a lower level", () => {
            const [, cms] = SettingsSections.from(
                create({
                    scope: german,
                    inherited: [globalLevel({ "cms.models.b.entryUrlTemplate": "/g" })],
                    segments
                })
            ).toList();
            const blog = cms.segmentGroups[0].items[1];
            expect(blog.summary.sourceTag.text).toBe("From site-wide");
        });

        it("builds the Defaults item over the plain rows", () => {
            const [general, cms] = SettingsSections.from(
                create({ values: { "cms.entryUrlTemplate": "/d" }, segments })
            ).toList();
            expect(general.defaults).toBeNull();
            expect(general.segmentTotal).toBe(0);
            expect(cms.defaults?.key).toBe("CMS:defaults");
            expect(cms.defaults?.label).toBe("Defaults");
            expect(cms.defaults?.rows).toBe(cms.rows);
            expect(cms.defaults?.setCount).toBe(1);
            expect(cms.defaults?.summary.title).toBe("Defaults");
            expect(cms.defaults?.summary.description).toBe("Default entry URL /d");
            expect(cms.defaults?.summary.sourceTag.text).toBe("Set site-wide");
        });

        it("carries the segment provider's defaults note; none without", () => {
            const noted = [{ ...segments[0], defaultsNote: "Each model previews." }];
            const [general, cms] = SettingsSections.from(create({ segments: noted })).toList();
            expect(cms.defaultsNote).toBe("Each model previews.");
            expect(general.defaultsNote).toBeNull();
            const [, plain] = SettingsSections.from(create({ segments })).toList();
            expect(plain.defaultsNote).toBeNull();
        });

        it("says Unsaved changes only on the changed item", () => {
            const [, cms] = SettingsSections.from(
                create({
                    values: { "cms.models.a.entryUrlTemplate": "/a" },
                    segments,
                    changedItemKey: "CMS:cms.models:a"
                })
            ).toList();
            const [article, blog] = cms.segmentGroups[0].items;
            expect(article.summary.description).toBe("Unsaved changes");
            expect(blog.summary.description).toBe("Uses defaults");
            expect(cms.defaults?.summary.description).toBe("Not set");
        });

        it("gives each row the value labels of its key", () => {
            const labels: Record<string, string> = { add: "Always add" };
            const [general] = SettingsSections.from(
                create({ valueLabels: key => (key === "trailingSlash" ? labels : null) })
            ).toList();
            const slash = general.rows.find(row => row.key === "trailingSlash");
            const base = general.rows.find(row => row.key === "baseUrl");
            expect(slash?.valueLabels).toBe(labels);
            expect(base?.valueLabels).toBeNull();
        });

        it("says Not set on an empty Defaults item", () => {
            const [, cms] = SettingsSections.from(create({ segments })).toList();
            expect(cms.defaults?.summary.description).toBe("Not set");
        });

        it("marks an item with a row error", () => {
            const [, cms] = SettingsSections.from(
                create({
                    values: { "cms.models.a.entryUrlTemplate": "/a" },
                    errors: { "cms.models.a.entryUrlTemplate": "Invalid." },
                    segments
                })
            ).toList();
            const summary = cms.segmentGroups[0].items[0].summary;
            expect(summary.hasError).toBe(true);
            expect(summary.description).toBe("Invalid.");
        });
    });
});
