import { describe, expect, it } from "vitest";
import type { WhereLayout } from "./conditionsToWhere.js";
import { conditionErrors } from "./conditionErrors.js";

const layout = (overrides: Partial<WhereLayout>): WhereLayout => ({
    written: [],
    match: "all",
    extraIndex: null,
    extraKeys: [],
    ...overrides
});

describe("conditionErrors", () => {
    it("maps AND entries to the row written at that index, not the row index", () => {
        // Row "a" is unfilled, so "b" was written first.
        const result = conditionErrors(
            { "where.AND.0.price_gte": "Too big.", "where.AND.1": "Bad entry." },
            layout({ written: ["b", "c"] })
        );
        expect(result).toEqual({
            rows: { b: "Too big.", c: "Bad entry." },
            extra: null,
            block: null
        });
    });

    it("maps OR entries", () => {
        const result = conditionErrors(
            { "where.OR.0.title": "Wrong." },
            layout({ written: ["a"], match: "any" })
        );
        expect(result.rows).toEqual({ a: "Wrong." });
    });

    it("maps the entry at extraIndex to extra", () => {
        const result = conditionErrors(
            { "where.AND.1.folderId": "No such folder." },
            layout({ written: ["a"], extraIndex: 1 })
        );
        expect(result).toEqual({ rows: {}, extra: "No such folder.", block: null });
    });

    it("maps a flat extra key to extra", () => {
        const result = conditionErrors(
            { "where.folderId": "No such folder." },
            layout({ extraKeys: ["folderId"] })
        );
        expect(result.extra).toBe("No such folder.");
    });

    it("maps where and where.<key> to the one written row", () => {
        expect(
            conditionErrors({ "where.path": "Too long." }, layout({ written: ["a"] })).rows
        ).toEqual({
            a: "Too long."
        });
        expect(conditionErrors({ where: "Invalid." }, layout({ written: ["a"] })).rows).toEqual({
            a: "Invalid."
        });
    });

    it("puts everything else in the block and ignores other paths", () => {
        const result = conditionErrors(
            { where: "Invalid.", "where.AND.5": "Gone.", limit: "Too big.", "sort.0": "No." },
            layout({ written: ["a", "b"] })
        );
        expect(result).toEqual({ rows: {}, extra: null, block: "Invalid." });
    });
});
