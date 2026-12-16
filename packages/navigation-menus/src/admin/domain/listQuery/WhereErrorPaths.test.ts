import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createQueryFields } from "~/admin/testing/createQueryFields.js";
import type { ConditionValue } from "./QueryRow.js";
import type { QueryRow } from "./QueryRow.js";
import type { WhereLayout } from "./WhereLayout.js";
import type { WhereReadOptions } from "./ListQueryWhere.js";
import { WhereErrorPaths } from "./WhereErrorPaths.js";
import { ListQueryWhere } from "./ListQueryWhere.js";

const CMS: WhereReadOptions = { extractFolder: false, matchFixed: null };
const PAGES: WhereReadOptions = { extractFolder: true, matchFixed: "all" };

const row = (key: string, fieldId: string, operator: string, value: ConditionValue): QueryRow => ({
    key,
    fieldId,
    operator,
    value,
    filled: true,
    unavailable: null
});

const unfilled = (key: string): QueryRow => ({ ...row(key, "title", "eq", null), filled: false });

interface StoredLayout {
    layout: WhereLayout;
    /** Row keys in read order. */
    keys: string[];
}

const stored = (where: unknown, options: WhereReadOptions = CMS): StoredLayout => {
    const result = ListQueryWhere.read(where, createQueryFields(), options);
    if (!result.representable) {
        throw new Error("Not representable.");
    }
    return { layout: result.layout, keys: result.rows.map(item => item.key) };
};

describe("WhereErrorPaths.map", () => {
    it("maps written AND entries by the written row, not the row index", () => {
        // Row "a" is unfilled, so "b" was written first.
        const { layout } = ListQueryWhere.write(
            [unfilled("a"), row("b", "price", "gte", 1), row("c", "title", "eq", "x")],
            "all"
        );
        const result = WhereErrorPaths.map(
            { "where.AND.0.price_gte": "Too big.", "where.AND.1": "Bad entry." },
            layout
        );
        expect(result).toEqual({
            rows: { b: "Too big.", c: "Bad entry." },
            extra: null,
            block: null
        });
    });

    it("maps written OR entries", () => {
        const { layout } = ListQueryWhere.write([row("a", "title", "eq", "x")], "any");
        expect(WhereErrorPaths.map({ "where.OR.0.title": "Wrong." }, layout).rows).toEqual({
            a: "Wrong."
        });
    });

    it("maps the written extra entry and a flat extra key to extra", () => {
        const withRow = ListQueryWhere.write([row("a", "path", "eq", "/a")], "all", {
            folderId: "f"
        });
        expect(
            WhereErrorPaths.map({ "where.AND.1.folderId": "No folder." }, withRow.layout).extra
        ).toBe("No folder.");
        expect(WhereErrorPaths.map({ "where.AND.1": "No folder." }, withRow.layout).extra).toBe(
            "No folder."
        );

        const flat = ListQueryWhere.write([], "all", { folderId: "f" });
        expect(WhereErrorPaths.map({ "where.folderId": "No folder." }, flat.layout).extra).toBe(
            "No folder."
        );
    });

    it("maps where and where.<key> to one flat written row", () => {
        const { layout } = ListQueryWhere.write([row("a", "path", "eq", "/a")], "all");
        expect(WhereErrorPaths.map({ "where.path": "Too long." }, layout).rows).toEqual({
            a: "Too long."
        });
        expect(WhereErrorPaths.map({ where: "Invalid." }, layout).rows).toEqual({ a: "Invalid." });
    });

    it("maps a key of a stored flat multi-key object to its row", () => {
        const { layout, keys } = stored({ category: "energy", price_gte: 10 });
        const result = WhereErrorPaths.map(
            { "where.price_gte": "Too big.", "where.category": "Gone." },
            layout
        );
        expect(result).toEqual({
            rows: { [keys[1]]: "Too big.", [keys[0]]: "Gone." },
            extra: null,
            block: null
        });
        expect(WhereErrorPaths.map({ where: "Invalid." }, layout).block).toBe("Invalid.");
    });

    it("maps keys of a stored multi-key AND entry to their rows", () => {
        const { layout, keys } = stored({ AND: [{ title: "A", price_gte: 1 }, { active: true }] });
        const result = WhereErrorPaths.map(
            {
                "where.AND.0.price_gte": "Too big.",
                "where.AND.1.active": "No.",
                "where.AND.0.title": "Gone."
            },
            layout
        );
        expect(result.rows).toEqual({
            [keys[1]]: "Too big.",
            [keys[2]]: "No.",
            [keys[0]]: "Gone."
        });
    });

    it("sends an object-level error on a stored multi-key entry to the block, on a one-row entry to the row", () => {
        const { layout, keys } = stored({ AND: [{ title: "A", price_gte: 1 }, { active: true }] });
        expect(WhereErrorPaths.map({ "where.AND.0": "Bad." }, layout)).toEqual({
            rows: {},
            extra: null,
            block: "Bad."
        });
        expect(WhereErrorPaths.map({ "where.AND.1": "Bad." }, layout).rows).toEqual({
            [keys[2]]: "Bad."
        });
    });

    it("maps a stored folder key in a flat object or an AND entry to extra", () => {
        const flat = stored({ folderId: "f", path: "/a" }, PAGES);
        expect(WhereErrorPaths.map({ "where.folderId": "No folder." }, flat.layout).extra).toBe(
            "No folder."
        );
        expect(WhereErrorPaths.map({ "where.path": "Bad." }, flat.layout).rows).toEqual({
            [flat.keys[0]]: "Bad."
        });

        const entry = stored({ AND: [{ path: "/a" }, { folderId: "f" }] }, PAGES);
        expect(
            WhereErrorPaths.map({ "where.AND.1.folderId": "No folder." }, entry.layout).extra
        ).toBe("No folder.");
    });

    it("puts everything else in the block and ignores other paths", () => {
        const { layout } = ListQueryWhere.write(
            [row("a", "title", "eq", "x"), row("b", "price", "eq", 1)],
            "all"
        );
        const result = WhereErrorPaths.map(
            {
                where: "Invalid.",
                "where.AND.5": "Gone.",
                "where.OR.0": "Wrong list.",
                limit: "Too big."
            },
            layout
        );
        expect(result).toEqual({ rows: {}, extra: null, block: "Invalid." });
        expect(WhereErrorPaths.map({ "where.AND.0.region": "Unknown." }, layout).block).toBe(
            "Unknown."
        );
    });
});
