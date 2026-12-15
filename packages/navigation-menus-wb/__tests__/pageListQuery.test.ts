import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PageListQuerySchema } from "~/api/domain/PageListQuerySchema.js";
import { PageListWhereMapper } from "~/api/domain/PageListWhereMapper.js";
import { PageListSortMapper } from "~/api/domain/PageListSortMapper.js";

describe("PageListWhereMapper", () => {
    it("should map every properties key to its own AND condition", () => {
        const where = PageListWhereMapper.map(
            { path_startsWith: "/blog", title_contains: "x" },
            "de"
        );

        expect(where).toEqual({
            AND: [
                { properties: { path_startsWith: "/blog" } },
                { properties: { title_contains: "x" } },
                { properties: { language: "de" } }
            ]
        });
    });

    it("should map path and title as equality conditions", () => {
        const where = PageListWhereMapper.map({ path: "/a", title: "A" });

        expect(where).toEqual({
            AND: [{ properties: { path: "/a" } }, { properties: { title: "A" } }]
        });
    });

    it("should map the folder to wbyAco_location at the top level and inside OR", () => {
        const where = PageListWhereMapper.map({
            folderId: "f1",
            OR: [{ folderId: "f2" }, { path: "/a", folderId: "f3" }]
        });

        expect(where).toEqual({
            wbyAco_location: { folderId: "f1" },
            OR: [
                { wbyAco_location: { folderId: "f2" } },
                {
                    AND: [{ properties: { path: "/a" } }],
                    wbyAco_location: { folderId: "f3" }
                }
            ]
        });
    });

    it("should nest OR and AND", () => {
        const where = PageListWhereMapper.map({
            title: "A",
            OR: [{ AND: [{ path: "/a" }, { path: "/b" }] }]
        });

        expect(where).toEqual({
            AND: [{ properties: { title: "A" } }],
            OR: [
                {
                    AND: [
                        { AND: [{ properties: { path: "/a" } }] },
                        { AND: [{ properties: { path: "/b" } }] }
                    ]
                }
            ]
        });
    });

    it("should map only the language when there is no where", () => {
        expect(PageListWhereMapper.map(undefined, "de")).toEqual({
            AND: [{ properties: { language: "de" } }]
        });
        expect(PageListWhereMapper.map(undefined)).toEqual({});
    });
});

describe("PageListSortMapper", () => {
    it("should map publishedOn to firstPublishedOn", () => {
        expect(PageListSortMapper.map(["publishedOn_ASC"])).toEqual(["firstPublishedOn_ASC"]);
        expect(PageListSortMapper.map(["publishedOn_DESC"])).toEqual(["firstPublishedOn_DESC"]);
    });
});

describe("PageListQuerySchema", () => {
    const parse = (value: unknown) => PageListQuerySchema.schema.safeParse(value);

    it("should apply the limit and sort defaults", () => {
        const result = parse({});

        expect(result.success).toBe(true);
        expect(result.data).toEqual({ sort: ["publishedOn_DESC"], limit: 10 });
    });

    it("should accept a nested where up to depth 3", () => {
        const result = parse({
            where: { OR: [{ AND: [{ path_startsWith: "/blog" }] }] }
        });

        expect(result.success).toBe(true);
    });

    it("should reject a where deeper than 3", () => {
        const result = parse({
            where: { OR: [{ AND: [{ OR: [{ path: "/a" }] }] }] }
        });

        expect(result.success).toBe(false);
    });

    it("should reject unknown and forbidden keys, also nested", () => {
        expect(parse({ where: { unknown: "x" } }).success).toBe(false);
        expect(parse({ where: { OR: [{ wbyDeleted: "x" }] } }).success).toBe(false);
        expect(parse({ where: { AND: [{ OR: [{ entryId: "x" }] }] } }).success).toBe(false);
        expect(parse({ where: { AND: [{ location: { folderId: "x" } }] } }).success).toBe(false);
        expect(parse({ where: { OR: [{ published: true }] } }).success).toBe(false);
        expect(parse({ where: { OR: [{ AND: [{ published: true }] }] } }).success).toBe(false);
        expect(parse({ where: { OR: [{ AND: [{ location: "x" }] }] } }).success).toBe(false);
    });

    it("should reject empty AND, OR and condition objects", () => {
        expect(parse({ where: { AND: [] } }).success).toBe(false);
        expect(parse({ where: { OR: [] } }).success).toBe(false);
        expect(parse({ where: { AND: [{}] } }).success).toBe(false);
        expect(parse({ where: {} }).success).toBe(false);
    });

    it("should reject empty and too long values", () => {
        expect(parse({ where: { path: "" } }).success).toBe(false);
        expect(parse({ where: { path: "a".repeat(201) } }).success).toBe(false);
        expect(parse({ where: { path: "a".repeat(200) } }).success).toBe(true);
    });

    it("should reject a limit outside 1 to 100", () => {
        expect(parse({ limit: 101 }).success).toBe(false);
        expect(parse({ limit: 0 }).success).toBe(false);
        expect(parse({ limit: 100 }).success).toBe(true);
    });

    it("should reject more than one sort and unknown sorts", () => {
        expect(parse({ sort: ["publishedOn_ASC", "publishedOn_DESC"] }).success).toBe(false);
        expect(parse({ sort: ["title_ASC"] }).success).toBe(false);
    });
});
