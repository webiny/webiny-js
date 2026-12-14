import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ConditionValue } from "./QueryRow.js";
import type { QueryRow } from "./QueryRow.js";
import { conditionsToWhere } from "./conditionsToWhere.js";

const row = (key: string, fieldId: string, operator: string, value: ConditionValue): QueryRow => ({
    key,
    fieldId,
    operator,
    value,
    filled: true,
    unavailable: null
});

const unfilled = (key: string): QueryRow => ({ ...row(key, "title", "eq", null), filled: false });

describe("conditionsToWhere", () => {
    it("writes nothing for no rows", () => {
        expect(conditionsToWhere([], "all")).toEqual({
            where: undefined,
            layout: {
                written: [],
                match: "all",
                shape: null,
                entries: [],
                extraIndex: null,
                extraKeys: []
            }
        });
    });

    it("writes the extra entry alone when there are no rows", () => {
        expect(conditionsToWhere([unfilled("u")], "all", { folderId: "f1" })).toEqual({
            where: { folderId: "f1" },
            layout: {
                written: [],
                match: "all",
                shape: "flat",
                entries: [{ rows: {}, extraKeys: ["folderId"] }],
                extraIndex: null,
                extraKeys: ["folderId"]
            }
        });
    });

    it("writes one all row flat", () => {
        expect(conditionsToWhere([row("a", "price", "gte", 10)], "all").where).toEqual({
            price_gte: 10
        });
    });

    it("writes all rows as AND with extra last", () => {
        const result = conditionsToWhere(
            [row("a", "path", "startsWith", "/blog"), unfilled("u"), row("b", "title", "eq", "Hi")],
            "all",
            { folderId: "f1" }
        );
        expect(result).toEqual({
            where: { AND: [{ path_startsWith: "/blog" }, { title: "Hi" }, { folderId: "f1" }] },
            layout: {
                written: ["a", "b"],
                match: "all",
                shape: "AND",
                entries: [
                    { rows: { path_startsWith: "a" }, extraKeys: [] },
                    { rows: { title: "b" }, extraKeys: [] },
                    { rows: {}, extraKeys: ["folderId"] }
                ],
                extraIndex: 2,
                extraKeys: []
            }
        });
    });

    it("writes one row and extra as AND", () => {
        expect(
            conditionsToWhere([row("a", "title", "eq", "Hi")], "all", { folderId: "f1" }).where
        ).toEqual({
            AND: [{ title: "Hi" }, { folderId: "f1" }]
        });
    });

    it("writes any as OR, one row included", () => {
        expect(conditionsToWhere([row("a", "title", "eq", "Hi")], "any").where).toEqual({
            OR: [{ title: "Hi" }]
        });
    });

    it("refuses extra with any", () => {
        expect(() =>
            conditionsToWhere([row("a", "title", "eq", "Hi")], "any", { folderId: "f" })
        ).toThrow();
    });

    it("writes is empty and is not empty as null", () => {
        const result = conditionsToWhere(
            [row("a", "title", "empty", null), row("b", "price", "not_empty", null)],
            "all"
        );
        expect(result.where).toEqual({ AND: [{ title: null }, { price_not: null }] });
    });

    it("leaves unfilled rows out", () => {
        expect(conditionsToWhere([unfilled("u")], "any").where).toBeUndefined();
    });
});
