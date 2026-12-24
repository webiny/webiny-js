import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsListModel } from "~/api/domain/EntryListQuery.js";
import type { CmsListModelField } from "~/api/domain/EntryListQuery.js";
import type { EntryListQuery } from "~/api/domain/EntryListQuery.js";
import { EntryListQuerySchema } from "~/api/domain/EntryListQuerySchema.js";
import { CmsListFields } from "~/api/domain/CmsListFields.js";
import { EntryListQueryChecker } from "~/api/domain/EntryListQueryChecker.js";
import { WhereKey } from "~/api/domain/WhereKey.js";
import { EntryListWhereMapper } from "~/api/domain/EntryListWhereMapper.js";

const field = (
    input: Partial<CmsListModelField> & Pick<CmsListModelField, "fieldId" | "type">
): CmsListModelField => {
    return { label: input.fieldId, ...input };
};

const article: CmsListModel = {
    fields: [
        field({ fieldId: "title", type: "text", label: "Title" }),
        field({ fieldId: "slug", type: "text" }),
        field({ fieldId: "summary", type: "long-text" }),
        field({ fieldId: "price", type: "number" }),
        field({ fieldId: "featured", type: "boolean" }),
        field({ fieldId: "publishDate", type: "datetime", settings: { type: "date" } }),
        field({
            fieldId: "eventAt",
            type: "datetime",
            settings: { type: "dateTimeWithTimezone" }
        }),
        field({ fieldId: "startTime", type: "datetime", settings: { type: "time" } }),
        field({
            fieldId: "category",
            type: "text",
            predefinedValues: {
                enabled: true,
                values: [
                    { label: "News", value: "news" },
                    { label: "Guide", value: "guide" }
                ]
            }
        }),
        field({ fieldId: "tags", type: "text", list: true }),
        field({ fieldId: "author", type: "ref" })
    ]
};

const check = (where?: EntryListQuery["where"], sort: string[] = []) => {
    return EntryListQueryChecker.check(article, { modelId: "article", where, sort, limit: 10 });
};

describe("EntryListQuerySchema", () => {
    it("should apply the default limit and sort", () => {
        const parsed = EntryListQuerySchema.schema.parse({ modelId: "article" });
        expect(parsed).toEqual({
            modelId: "article",
            sort: ["firstPublishedOn_DESC"],
            limit: EntryListQuerySchema.DEFAULT_LIMIT
        });
    });

    it("should accept 50 conditions and 50 keys", () => {
        const result = EntryListQuerySchema.schema.safeParse({
            modelId: "article",
            where: {
                OR: Array.from({ length: 50 }, () => ({ price: 1 })),
                ...Object.fromEntries(Array.from({ length: 49 }, (_, i) => [`field${i}`, i]))
            }
        });
        expect(result.success).toBe(true);
    });

    it("should accept a nested query of depth 3", () => {
        const result = EntryListQuerySchema.schema.safeParse({
            modelId: "article",
            where: { price_gte: 10, OR: [{ AND: [{ title_contains: "x", tags_in: ["a"] }] }] }
        });
        expect(result.success).toBe(true);
    });

    it.each([
        ["depth 4", { OR: [{ OR: [{ OR: [{ a: 1 }] }] }] }],
        ["empty AND", { AND: [] }],
        ["empty object in OR", { OR: [{}] }],
        ["empty where", {}],
        ["201 characters", { title: "x".repeat(201) }],
        ["51 elements", { price_in: Array.from({ length: 51 }, (_, i) => i) }],
        ["nested object value", { title: { a: 1 } }],
        ["51 AND conditions", { AND: Array.from({ length: 51 }, () => ({ price: 1 })) }],
        ["51 OR conditions", { OR: Array.from({ length: 51 }, () => ({ price: 1 })) }],
        [
            "51 keys in one condition",
            Object.fromEntries(Array.from({ length: 51 }, (_, i) => [`field${i}`, i]))
        ]
    ])("should reject %s", (_, where) => {
        expect(EntryListQuerySchema.schema.safeParse({ modelId: "article", where }).success).toBe(
            false
        );
    });

    it("should reject an empty sort", () => {
        expect(
            EntryListQuerySchema.schema.safeParse({ modelId: "article", sort: [] }).success
        ).toBe(false);
    });

    it("should reject limit 101 and two sort keys", () => {
        expect(
            EntryListQuerySchema.schema.safeParse({ modelId: "article", limit: 101 }).success
        ).toBe(false);
        expect(
            EntryListQuerySchema.schema.safeParse({
                modelId: "article",
                sort: ["title_ASC", "price_ASC"]
            }).success
        ).toBe(false);
    });
});

describe("CmsListFields", () => {
    it("should list the supported fields and the system fields", () => {
        const fields = CmsListFields.from(article).toList();
        expect(fields.map(item => item.id)).toEqual([
            "title",
            "slug",
            "summary",
            "price",
            "featured",
            "publishDate",
            "eventAt",
            "category",
            "folderId",
            "createdOn",
            "firstPublishedOn",
            "lastPublishedOn"
        ]);
        const byId = (id: string) => fields.find(item => item.id === id);
        expect(byId("title")?.valueType).toBe("text");
        expect(byId("summary")).toMatchObject({
            valueType: "text",
            sortable: false,
            operators: ["contains", "not_contains"]
        });
        expect(byId("publishDate")).toMatchObject({
            valueType: "dateOnly",
            operators: ["eq", "not", "lt", "lte", "gt", "gte"],
            sortable: true
        });
        expect(byId("eventAt")).toMatchObject({
            valueType: "date",
            operators: ["eq", "not", "lt", "lte", "gt", "gte"],
            sortable: true
        });
        expect(byId("category")).toMatchObject({
            valueType: "choice",
            options: [
                { label: "News", value: "news" },
                { label: "Guide", value: "guide" }
            ]
        });
        expect(byId("folderId")).toMatchObject({ operators: ["eq"], sortable: false });
        expect(byId("createdOn")).toMatchObject({
            valueType: "date",
            operators: [],
            sortable: true
        });
    });

    it("should not list model fields named like CMS storage keys", () => {
        const model: CmsListModel = {
            fields: [
                field({ fieldId: "location", type: "text" }),
                field({ fieldId: "published", type: "boolean" })
            ]
        };
        const ids = CmsListFields.from(model)
            .toList()
            .map(item => item.id);
        expect(ids).not.toContain("location");
        expect(ids).not.toContain("published");
        const issues = EntryListQueryChecker.check(model, {
            modelId: "m",
            where: { location: "x", AND: [{ published: true }] },
            sort: [],
            limit: 10
        });
        expect(issues.map(item => [item.path, item.error.code])).toEqual([
            ["where.location", "fieldRemoved"],
            ["where.AND.0.published", "fieldRemoved"]
        ]);
    });

    it("should not list a model field that uses a system id", () => {
        const fields = CmsListFields.from({
            fields: [field({ fieldId: "folderId", type: "text" })]
        }).toList();
        expect(fields.filter(item => item.id === "folderId")).toHaveLength(1);
        expect(fields.find(item => item.id === "folderId")?.operators).toEqual(["eq"]);
    });
});

describe("EntryListQueryChecker", () => {
    it("should accept a valid query", () => {
        const issues = check(
            {
                price_gte: 10,
                price_between: [1, 5],
                category_in: ["news"],
                publishDate_gt: "2026-01-01",
                publishDate_lte: "2026-02-10",
                publishDate: "2026-02-10",
                publishDate_not: "2026-02-11",
                eventAt: "2026-02-10T00:00:00.000Z",
                eventAt_gte: "2026-01-01",
                title: null,
                folderId: "f1",
                OR: [{ featured: true }]
            },
            ["price_DESC"]
        );
        expect(issues).toEqual([]);
    });

    it("should report an unknown field as removed", () => {
        const issues = check({ nope: "x", missing_gte: 1 });
        expect(issues.map(item => [item.path, item.error.code, item.error.field])).toEqual([
            ["where.nope", "fieldRemoved", "nope"],
            ["where.missing_gte", "fieldRemoved", "missing"]
        ]);
    });

    it("should report operators that are not allowed", () => {
        const issues = check({ summary_startsWith: "x", featured_gt: true });
        expect(issues.map(item => [item.error.code, item.error.field])).toEqual([
            ["operatorNotAllowed", "summary"],
            ["operatorNotAllowed", "featured"]
        ]);
    });

    it.each([
        ["price_gte", "10"],
        ["publishDate", "yesterday"],
        ["publishDate", "2026-02-10T00:00:00.000Z"],
        ["publishDate_gte", "2026-02-10T00:00:00.000Z"],
        ["publishDate_lt", "2026-02-30"],
        ["publishDate_not", "2026-2-10"],
        ["eventAt", "2026-02-10"],
        ["eventAt_gte", "2026-02-31"],
        ["eventAt_not", "2026-02-10"],
        ["price_between", [1]],
        ["price", [1]],
        ["category_in", "news"],
        ["price_gte", null],
        ["folderId", null]
    ])("should report a bad value for %s as fieldTypeChanged", (key, value) => {
        const where = { [key]: value } as EntryListQuery["where"];
        const issues = check(where);
        expect(issues).toHaveLength(1);
        expect(issues[0].error.code).toBe("fieldTypeChanged");
        expect(issues[0].path).toBe(`where.${key}`);
    });

    it.each([
        "publishDate",
        "publishDate_not",
        "publishDate_lt",
        "publishDate_lte",
        "publishDate_gt",
        "publishDate_gte"
    ])("should accept a day for the date-only %s", key => {
        expect(check({ [key]: "2026-02-10" })).toEqual([]);
    });

    it.each([
        [{ OR: [{ wbyDeleted: false }] }, "where.OR.0.wbyDeleted", "wbyDeleted"],
        [{ AND: [{ location: { folderId: "x" } }] }, "where.AND.0.location", "location"],
        [{ published: true }, "where.published", "published"]
    ])("should reject the system key at %s", (stored, path, name) => {
        const where = stored as EntryListQuery["where"];
        const issues = check(where);
        expect(issues).toHaveLength(1);
        expect(issues[0].path).toBe(path);
        expect(issues[0].error).toMatchObject({ code: "fieldRemoved", field: name });
    });

    it("should tag where issues with the conditions area", () => {
        const issues = check({
            nope: "x",
            summary_startsWith: "x",
            price: "high",
            OR: "x"
        } as never);
        expect(issues).toHaveLength(4);
        expect(issues.map(item => item.error.area)).toEqual([
            "conditions",
            "conditions",
            "conditions",
            "conditions"
        ]);
    });

    it("should tag sort issues with the order area", () => {
        expect(check(undefined, ["slug2_ASC"])[0].error.area).toBe("order");
        expect(check(undefined, ["summary_ASC"])[0].error.area).toBe("order");
    });

    it("should check sort", () => {
        expect(check(undefined, ["slug2_ASC"])[0]).toMatchObject({
            path: "sort.0",
            error: { code: "fieldRemoved", field: "slug2" }
        });
        expect(check(undefined, ["summary_ASC"])[0].error.code).toBe("operatorNotAllowed");
        expect(check(undefined, ["firstPublishedOn_DESC"])).toEqual([]);
    });
});

describe("WhereKey.parse", () => {
    const ids = new Set(["title", "price"]);

    it("should parse the longest operator suffix", () => {
        expect(WhereKey.parse("title_not_contains", ids)).toEqual({
            fieldId: "title",
            operator: "not_contains"
        });
        expect(WhereKey.parse("price_not_in", ids)).toEqual({
            fieldId: "price",
            operator: "not_in"
        });
    });

    it("should treat an exact field id as equality", () => {
        expect(WhereKey.parse("title", ids)).toEqual({ fieldId: "title", operator: "eq" });
    });

    it("should return null for an unknown key", () => {
        expect(WhereKey.parse("nope_gte", ids)).toBeNull();
        expect(WhereKey.parse("title_foo", ids)).toBeNull();
    });
});

describe("EntryListWhereMapper", () => {
    it("should rewrite folderId at every level and keep the rest", () => {
        expect(
            EntryListWhereMapper.map(article, {
                price_gte: 1,
                folderId: "f1",
                OR: [{ folderId: "f2" }, { AND: [{ title: "x", folderId: "f3" }] }]
            })
        ).toEqual({
            price_gte: 1,
            wbyAco_location: { folderId: "f1" },
            OR: [
                { wbyAco_location: { folderId: "f2" } },
                { AND: [{ title: "x", wbyAco_location: { folderId: "f3" } }] }
            ]
        });
    });

    it.each([
        [
            "publishDate",
            {
                AND: [
                    {
                        publishDate_gte: "2026-02-10T00:00:00.000Z",
                        publishDate_lt: "2026-02-11T00:00:00.000Z"
                    }
                ]
            }
        ],
        [
            "publishDate_not",
            {
                AND: [
                    {
                        OR: [
                            { publishDate_lt: "2026-02-10T00:00:00.000Z", publishDate_not: null },
                            { publishDate_gte: "2026-02-11T00:00:00.000Z" }
                        ]
                    }
                ]
            }
        ],
        [
            "publishDate_lt",
            { AND: [{ publishDate_lt: "2026-02-10T00:00:00.000Z", publishDate_not: null }] }
        ],
        [
            "publishDate_lte",
            { AND: [{ publishDate_lt: "2026-02-11T00:00:00.000Z", publishDate_not: null }] }
        ],
        ["publishDate_gt", { AND: [{ publishDate_gte: "2026-02-11T00:00:00.000Z" }] }],
        ["publishDate_gte", { AND: [{ publishDate_gte: "2026-02-10T00:00:00.000Z" }] }]
    ])("should expand the date-only %s into day bounds", (key, expected) => {
        expect(EntryListWhereMapper.map(article, { [key]: "2026-02-10" })).toEqual(expected);
    });

    it("should expand across a month end and keep the other conditions", () => {
        expect(
            EntryListWhereMapper.map(article, {
                price: 1,
                publishDate_lte: "2026-12-31",
                AND: [{ title: "x" }],
                OR: [{ publishDate: null }, { eventAt_gte: "2026-01-01" }]
            })
        ).toEqual({
            price: 1,
            AND: [
                { title: "x" },
                { publishDate_lt: "2027-01-01T00:00:00.000Z", publishDate_not: null }
            ],
            OR: [{ publishDate: null }, { eventAt_gte: "2026-01-01" }]
        });
    });
});
