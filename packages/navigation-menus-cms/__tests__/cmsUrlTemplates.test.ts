import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { renderUrlTemplate } from "@webiny/navigation-menus/api/contracts/index.js";
import { validateUrlTemplate } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationResolvedSettings } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationSettingsLevel } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationCmsEntry } from "~/api/domain/NavigationCmsEntry.js";
import type { CmsUrlTemplateField } from "~/api/domain/CmsUrlTemplateModel.js";
import type { CmsUrlTemplateModel } from "~/api/domain/CmsUrlTemplateModel.js";
import { CMS_MODEL_URL_TEMPLATE_KEYS } from "~/api/domain/cmsUrlTemplateKeys.js";
import { cmsEntryUrlTemplateKeys } from "~/api/domain/cmsUrlTemplateKeys.js";
import { cmsGenericEntryUrlTemplateKeys } from "~/api/domain/cmsUrlTemplateKeys.js";
import { cmsEntryUrlTemplateValues } from "~/api/domain/cmsUrlTemplateValues.js";
import { cmsModelUrlTemplateValues } from "~/api/domain/cmsUrlTemplateValues.js";
import { pickCmsUrlTemplate } from "~/api/domain/pickCmsUrlTemplate.js";
import { cmsUrlTemplateSchema } from "~/api/domain/cmsUrlTemplateSchema.js";

const field = (
    input: Partial<CmsUrlTemplateField> & Pick<CmsUrlTemplateField, "fieldId" | "type">
) => {
    const result: CmsUrlTemplateField = {
        label: input.fieldId,
        validation: [],
        ...input
    };
    return result;
};

const article: CmsUrlTemplateModel = {
    modelId: "article",
    titleFieldId: "title",
    fields: [
        field({ fieldId: "title", type: "text", label: "Title" }),
        field({
            fieldId: "slug",
            type: "text",
            label: "Slug",
            validation: [{ name: "unique", message: "Unique" }]
        }),
        field({ fieldId: "summary", type: "long-text" }),
        field({ fieldId: "price", type: "number" }),
        field({ fieldId: "publishDate", type: "datetime", settings: { type: "date" } }),
        field({ fieldId: "startTime", type: "datetime", settings: { type: "time" } }),
        field({ fieldId: "tags", type: "text", list: true }),
        field({ fieldId: "author", type: "ref" })
    ]
};

const entry: NavigationCmsEntry = {
    modelId: "article",
    id: "abc#0001",
    entryId: "abc",
    createdOn: "2026-03-04T10:00:00.000Z",
    firstPublishedOn: "2026-04-05T10:00:00.000Z",
    values: {
        title: "Hello",
        slug: "hello-world",
        summary: "Long",
        price: 10,
        publishDate: "2026-05-06",
        tags: ["a"],
        internalNote: "secret"
    }
};

type SettingsLevelFixture = [NavigationSettingsLevel, Record<string, unknown>];

const createSettings = (levels: SettingsLevelFixture[]): NavigationResolvedSettings => {
    const resolved = levels.map(([level, values]) => ({ level, values }));
    const find = (key: string) => resolved.find(item => Object.hasOwn(item.values, key));
    return {
        levels: resolved,
        value: key => find(key)?.values[key],
        source: key => find(key)?.level
    };
};

describe("cmsEntryUrlTemplateKeys", () => {
    const keys = cmsEntryUrlTemplateKeys(article);
    const names = keys.map(key => key.name);

    it("lists text, date and system keys only", () => {
        expect(names).toEqual([
            "modelId",
            "language",
            "entry.id",
            "entry.entryId",
            "entry.createdOn",
            "entry.firstPublishedOn",
            "entry.lastPublishedOn",
            "entry.values.title",
            "entry.values.slug",
            "entry.values.publishDate"
        ]);
        for (const excluded of ["summary", "tags", "author", "startTime", "price"]) {
            expect(names).not.toContain(`entry.values.${excluded}`);
        }
    });

    it("flags unique, date and title keys", () => {
        const byName = new Map(keys.map(key => [key.name, key]));
        expect(byName.get("entry.values.slug")).toMatchObject({
            kind: "text",
            label: "Slug",
            uniquePerEntry: true
        });
        expect(byName.get("entry.values.publishDate")).toMatchObject({ kind: "date" });
        expect(byName.get("entry.values.title")?.warning?.code).toBe("titleField");
        expect(byName.get("entry.values.title")?.uniquePerEntry).toBeUndefined();
        expect(byName.get("entry.lastPublishedOn")?.warning).toEqual({
            code: "lastPublishedOn",
            message: "The URL changes on every republish."
        });
        expect(byName.get("entry.id")?.uniquePerEntry).toBe(true);
        expect(byName.get("entry.entryId")?.uniquePerEntry).toBe(true);
    });

    it("lists the generic and model keys", () => {
        expect(cmsGenericEntryUrlTemplateKeys().map(key => key.name)).toEqual(names.slice(0, 7));
        expect(CMS_MODEL_URL_TEMPLATE_KEYS.map(key => key.label)).toEqual(["Model ID", "Language"]);
    });
});

describe("cmsEntryUrlTemplateValues", () => {
    const values = cmsEntryUrlTemplateValues(article, entry, "en");
    const render = (template: string) => renderUrlTemplate(template, values);

    it("renders listed keys", () => {
        expect(render("/blog/{entry.values.slug}").url).toBe("/blog/hello-world");
        expect(render("/{entry.firstPublishedOn:date:YYYY}/{modelId}/{language}").url).toBe(
            "/2026/article/en"
        );
    });

    it("renders a datetime field value", () => {
        expect(render("/{entry.values.publishDate:date:YYYY}/{entry.values.slug}").url).toBe(
            "/2026/hello-world"
        );
    });

    it("never exposes values of unlisted keys", () => {
        for (const key of ["price", "summary", "tags", "internalNote", "author"]) {
            expect(render(`/{entry.values.${key}}`)).toMatchObject({ reason: "missingValue" });
        }
        expect(Object.keys(values).filter(key => key.startsWith("entry.values."))).toEqual([
            "entry.values.title",
            "entry.values.slug",
            "entry.values.publishDate"
        ]);
    });

    it("gives a model template modelId and language", () => {
        expect(cmsModelUrlTemplateValues("article", "en")).toEqual({
            modelId: "article",
            language: "en"
        });
    });

    it("accepts every listed key in validation", () => {
        const result = validateUrlTemplate("/{entry.values.slug}", {
            keys: cmsEntryUrlTemplateKeys(article),
            requireUniqueKey: true
        });
        expect(result.errors).toEqual([]);
        expect(result.warnings).toEqual([]);
    });
});

describe("pickCmsUrlTemplate", () => {
    const nodeLevel: SettingsLevelFixture = [
        "node",
        { "cms.entryUrlTemplate": "/node/{entry.id}" }
    ];
    const menuLevel: SettingsLevelFixture = [
        "menu",
        { "cms.entryUrlTemplate": "/menu/{entry.id}" }
    ];
    const languageLevel: SettingsLevelFixture = [
        "language",
        { "cms.entryUrlTemplate": "/lang/{entry.id}" }
    ];
    const globalLevel: SettingsLevelFixture = [
        "global",
        { "cms.models.article.entryUrlTemplate": "/global-article/{entry.id}" }
    ];

    it("prefers the node override", () => {
        const settings = createSettings([nodeLevel, menuLevel, languageLevel, globalLevel]);
        expect(pickCmsUrlTemplate(settings, "entry", "article")).toBe("/node/{entry.id}");
    });

    it("prefers the menu level over deeper levels", () => {
        const settings = createSettings([menuLevel, languageLevel, globalLevel]);
        expect(pickCmsUrlTemplate(settings, "entry", "article")).toBe("/menu/{entry.id}");
    });

    it("lets a language default beat a global per-model template", () => {
        const settings = createSettings([languageLevel, globalLevel]);
        expect(pickCmsUrlTemplate(settings, "entry", "article")).toBe("/lang/{entry.id}");
        expect(pickCmsUrlTemplate(createSettings([globalLevel]), "entry", "article")).toBe(
            "/global-article/{entry.id}"
        );
    });

    it("prefers the per-model template on the same level", () => {
        const settings = createSettings([
            [
                "menu",
                {
                    "cms.entryUrlTemplate": "/default/{entry.id}",
                    "cms.models.article.entryUrlTemplate": "/model/{entry.id}"
                }
            ]
        ]);
        expect(pickCmsUrlTemplate(settings, "entry", "article")).toBe("/model/{entry.id}");
        expect(pickCmsUrlTemplate(settings, "entry", "product")).toBe("/default/{entry.id}");
    });

    it("reads the model kind and returns undefined when nothing is set", () => {
        expect(pickCmsUrlTemplate(createSettings([]), "entry", "article")).toBeUndefined();
        const settings = createSettings([["menu", { "cms.modelUrlTemplate": "/m/{modelId}" }]]);
        expect(pickCmsUrlTemplate(settings, "model", "article")).toBe("/m/{modelId}");
        expect(pickCmsUrlTemplate(settings, "entry", "article")).toBeUndefined();
    });
});

describe("cmsUrlTemplateSchema", () => {
    it.each([
        "javascript:{entry.id}",
        "//host/{entry.id}",
        "/\\host/{entry.id}",
        "blog/{entry.id}",
        "/{bad",
        `/${"a".repeat(500)}`,
        "   "
    ])("rejects %s", value => {
        expect(cmsUrlTemplateSchema.safeParse(value).success).toBe(false);
    });

    it.each([
        "/x/{entry.id}",
        "https://shop.example.com/{entry.values.slug}",
        "HTTP://a.b/{modelId}"
    ])("accepts %s", value => {
        expect(cmsUrlTemplateSchema.safeParse(value).success).toBe(true);
    });

    it("trims the value", () => {
        expect(cmsUrlTemplateSchema.parse("  /x/{entry.id}  ")).toBe("/x/{entry.id}");
    });
});
