import { describe, expect, it } from "vitest";
import type { Knex } from "knex";
import type { Filter } from "@webiny/api-headless-cms-storage/filtering/expressions/createExpressions.js";
import type { ScopeRegistry } from "~/features/scopes/abstractions.js";
import { compileFilter } from "~/features/search/compileFilter.js";
import { estimateMatches } from "~/features/search/estimateMatches.js";
import { SqlFragment } from "~/features/search/SqlFragment.js";

/*
 * A get by id is a list with an `entryId` (or `id`) filter. The estimate cache is keyed by the id,
 * so a planner estimate for it would run an EXPLAIN for almost every id read.
 */

const MODEL_ROWS = 3_000;

// Answers every EXPLAIN with MODEL_ROWS, and records the statements.
const createFakeDb = () => {
    const statements: string[] = [];
    const db = {
        raw: async (sql: string) => {
            statements.push(sql);
            return { rows: [{ "QUERY PLAN": [{ Plan: { "Plan Rows": MODEL_ROWS } }] }] };
        }
    } as unknown as Knex;
    return { db, statements };
};

const scope = {
    scopeId: 7,
    plan: {
        paths: {
            entryId: { path: "entryId", key: "entryId", family: "t", system: true },
            id: { path: "id", key: "id", family: "t", system: true },
            "values.category": {
                path: "values.category",
                key: "values.category",
                family: "t",
                system: false
            }
        }
    },
    slotMap: {
        slots: { entryId: "t1", id: "t2", "values.category": "t3" },
        ft: {},
        json: {},
        overflow: {},
        unindexed: {}
    },
    indexMode: "indexed"
} as unknown as ScopeRegistry.Scope;

// Statements that estimate a condition (the model's own row count is planned once, on scope and view).
const CONDITION_SQL = /tok|= ANY/;

const createFilter = (operation: string, path: string, compareValue: unknown): Filter => {
    const filter = {
        path,
        compareValue,
        negate: false,
        filter: { operation, canUse: () => true }
    };
    return filter as unknown as Filter;
};

const createIds = (count: number): string[] => {
    return Array.from({ length: count }, (_, index) => `id-${index}#0001`);
};

const estimate = async (filter: Filter) => {
    const { db, statements } = createFakeDb();
    const base = [
        new SqlFragment("scope_id = ?", [scope.scopeId]),
        new SqlFragment("view = ?", ["latest"]),
        new SqlFragment("ix")
    ];
    const condition = compileFilter(scope, filter);
    const result = await estimateMatches({
        db,
        search: "search",
        base,
        conditions: [condition],
        limit: 10_000,
        // Not cached: every statement estimateMatches needs is sent.
        ttlMs: 0
    });
    return { result, explains: statements.filter(sql => CONDITION_SQL.test(sql)) };
};

describe("estimateMatches: a filter on a field unique per view", () => {
    it.each(["entryId", "id"])("does not plan an EXPLAIN for an eq on `%s`", async path => {
        const filter = createFilter("eq", path, "abc#0001");
        const { result, explains } = await estimate(filter);

        expect(explains).toEqual([]);
        expect(result).toEqual({ rows: 1, selectiveScoped: true });
    });

    it("does not plan an EXPLAIN for an in on a few ids", async () => {
        const ids = createIds(3);
        const filter = createFilter("in", "entryId", ids);
        const { result, explains } = await estimate(filter);

        expect(explains).toEqual([]);
        expect(result).toEqual({ rows: 3, selectiveScoped: true });
    });

    // From 64 ids on, the list is tested against the id slot's btree, not the GIN.
    it("does not plan an EXPLAIN for an in on a long list of ids", async () => {
        const ids = createIds(100);
        const filter = createFilter("in", "entryId", ids);
        const { result, explains } = await estimate(filter);

        expect(explains).toEqual([]);
        expect(result).toEqual({ rows: 100, selectiveScoped: false });
    });

    it("still asks the planner for an eq on another field", async () => {
        const filter = createFilter("eq", "values.category", "news");
        const { explains } = await estimate(filter);

        expect(explains).toHaveLength(1);
    });
});
