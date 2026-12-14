import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createQueryFields } from "~/admin/testing/createQueryFields.js";
import type { ConditionMatch } from "./QueryRow.js";
import type { QueryRow } from "./QueryRow.js";
import type { WhereReadOptions } from "./whereToConditions.js";
import { whereToConditions } from "./whereToConditions.js";
import { conditionsToWhere } from "./conditionsToWhere.js";

const FIELDS = createQueryFields();
const CMS: WhereReadOptions = { extractFolder: false, matchFixed: null };
const PAGES: WhereReadOptions = { extractFolder: true, matchFixed: "all" };

interface RowShape {
    fieldId: string;
    operator: string;
    value: QueryRow["value"];
    unavailable: QueryRow["unavailable"];
}

interface ReadShape {
    match: ConditionMatch;
    rows: RowShape[];
    extra: Record<string, unknown> | null;
}

const read = (where: unknown, options: WhereReadOptions = CMS): ReadShape | null => {
    const result = whereToConditions(where, FIELDS, options);
    if (!result.representable) {
        return null;
    }
    for (const item of result.rows) {
        expect(item.filled).toBe(true);
    }
    return {
        match: result.match,
        rows: result.rows.map(item => ({
            fieldId: item.fieldId,
            operator: item.operator,
            value: item.value,
            unavailable: item.unavailable
        })),
        extra: result.extra
    };
};

const shape = (fieldId: string, operator: string, value: QueryRow["value"]): RowShape => ({
    fieldId,
    operator,
    value,
    unavailable: null
});

interface RoundTripCase {
    name: string;
    where: Record<string, unknown> | undefined;
    options: WhereReadOptions;
}

const ROUND_TRIPS: RoundTripCase[] = [
    { name: "nothing", where: undefined, options: CMS },
    { name: "one all row", where: { price_gte: 10 }, options: CMS },
    { name: "many all rows", where: { AND: [{ title: "A" }, { price_lt: 5 }] }, options: CMS },
    { name: "one any row", where: { OR: [{ title: "A" }] }, options: CMS },
    {
        name: "many any rows",
        where: { OR: [{ title: "A" }, { category_in: ["energy"] }] },
        options: CMS
    },
    { name: "folder alone", where: { folderId: "f1" }, options: PAGES },
    {
        name: "folder with a row",
        where: { AND: [{ path: "/a" }, { folderId: "f1" }] },
        options: PAGES
    },
    {
        name: "folder with rows",
        where: { AND: [{ path: "/a" }, { title: "B" }, { folderId: "f1" }] },
        options: PAGES
    },
    {
        name: "in arrays",
        where: { AND: [{ price_in: [1, 2] }, { title_not_in: ["a"] }] },
        options: CMS
    },
    {
        name: "between pairs",
        where: { AND: [{ price_between: [1, 9] }, { price_not_between: [3, 4] }] },
        options: CMS
    },
    { name: "date", where: { publishedOn_lte: "2026-12-07" }, options: CMS },
    { name: "datetime", where: { publishedOn: "2026-12-07T10:00:00.000Z" }, options: CMS },
    {
        name: "is empty / is not empty",
        where: { AND: [{ title: null }, { price_not: null }] },
        options: CMS
    },
    {
        name: "kept values",
        where: { AND: [{ active: false }, { price: 0 }, { title: "" }, { folderId: "root" }] },
        options: CMS
    },
    {
        name: "removed field and operator",
        where: { AND: [{ region_in: ["eu"] }, { title_not_contains: "x" }] },
        options: CMS
    }
];

describe("whereToConditions", () => {
    it.each(ROUND_TRIPS)("round-trips $name", ({ where, options }) => {
        const result = whereToConditions(where, FIELDS, options);
        if (!result.representable) {
            throw new Error("Not representable.");
        }
        expect(conditionsToWhere(result.rows, result.match, result.extra).where).toEqual(where);
    });

    it("reads a flat multi-key object as all", () => {
        expect(read({ category: "energy", price_gte: 10 })).toEqual({
            match: "all",
            rows: [shape("category", "eq", "energy"), shape("price", "gte", 10)],
            extra: null
        });
    });

    it("reads multi-key AND entries as all", () => {
        expect(read({ AND: [{ title: "A", price_gte: 1 }, { active: true }] })).toEqual({
            match: "all",
            rows: [
                shape("title", "eq", "A"),
                shape("price", "gte", 1),
                shape("active", "eq", true)
            ],
            extra: null
        });
    });

    it("extracts the folder key only with extractFolder", () => {
        expect(read({ folderId: "f1", path: "/a" }, PAGES)).toEqual({
            match: "all",
            rows: [shape("path", "eq", "/a")],
            extra: { folderId: "f1" }
        });
        expect(read({ folderId: "f1" })?.rows).toEqual([shape("folderId", "eq", "f1")]);
    });

    it("reads null as is empty / is not empty", () => {
        expect(read({ AND: [{ title: null }, { title_not: null }] })?.rows).toEqual([
            shape("title", "empty", null),
            shape("title", "not_empty", null)
        ]);
    });

    it("marks a null row on a field without emptyOperators", () => {
        expect(read({ path: null })?.rows).toEqual([
            { fieldId: "path", operator: "empty", value: null, unavailable: "operator" }
        ]);
    });

    it("marks a null row on an emptyOperators field without eq or not", () => {
        expect(read({ summary: null })?.rows).toEqual([
            { fieldId: "summary", operator: "empty", value: null, unavailable: "operator" }
        ]);
    });

    it("reads removed fields and operators as unavailable rows", () => {
        expect(read({ AND: [{ region_in: ["eu"] }, { title_not_contains: "x" }] })?.rows).toEqual([
            { fieldId: "region", operator: "in", value: ["eu"], unavailable: "field" },
            { fieldId: "title", operator: "not_contains", value: "x", unavailable: "operator" }
        ]);
    });

    it("refuses shapes the builder cannot show", () => {
        const shapes: unknown[] = [
            [],
            "x",
            { AND: [{ OR: [{ title: "a" }] }] },
            { AND: [{ title: "a" }], OR: [{ title: "b" }] },
            { AND: [{ title: "a" }], price: 1 },
            { OR: [{ title: "a", price: 1 }] },
            { AND: "x" },
            { AND: [1] },
            { title: { eq: "a" } },
            { title_in: [true] }
        ];
        for (const where of shapes) {
            expect(read(where), JSON.stringify(where)).toBeNull();
        }
    });

    it("describes the stored shape in its layout", () => {
        const result = whereToConditions(
            { AND: [{ title: "A", price_gte: 1 }, { folderId: "f1" }] },
            FIELDS,
            PAGES
        );
        if (!result.representable) {
            throw new Error("Not representable.");
        }
        const [title, price] = result.rows.map(item => item.key);
        expect(result.layout).toEqual({
            written: [title, price],
            match: "all",
            shape: "AND",
            entries: [
                { rows: { title, price_gte: price }, extraKeys: [] },
                { rows: {}, extraKeys: ["folderId"] }
            ],
            extraIndex: 1,
            extraKeys: []
        });

        const flat = whereToConditions({ category: "energy", price_gte: 10 }, FIELDS, CMS);
        if (!flat.representable) {
            throw new Error("Not representable.");
        }
        expect(flat.layout.shape).toBe("flat");
        expect(Object.keys(flat.layout.entries[0].rows)).toEqual(["category", "price_gte"]);
    });

    it("refuses OR when the match is fixed to all", () => {
        expect(read({ OR: [{ path: "/a" }] }, PAGES)).toBeNull();
    });
});
