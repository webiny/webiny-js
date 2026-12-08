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

const eq = (path: string, value: string): Filter =>
    ({
        path,
        compareValue: value,
        negate: false,
        filter: { operation: "eq", canUse: () => true }
    }) as unknown as Filter;

const estimate = async (filter: Filter) => {
    const { db, statements } = createFakeDb();
    const result = await estimateMatches({
        db,
        search: "search",
        base: [
            new SqlFragment("scope_id = ?", [scope.scopeId]),
            new SqlFragment("view = ?", ["latest"]),
            new SqlFragment("ix")
        ],
        conditions: [compileFilter(scope, filter)],
        limit: 10_000,
        // Not cached: every statement estimateMatches needs is sent.
        ttlMs: 0
    });
    return { result, explains: statements.filter(sql => sql.includes("tok @>")) };
};

describe("estimateMatches: eq on a field unique per view", () => {
    it.each(["entryId", "id"])("does not plan an EXPLAIN for `%s`", async path => {
        const { result, explains } = await estimate(eq(path, "abc#0001"));

        expect(explains).toEqual([]);
        expect(result).toEqual({ rows: 1, selectiveScoped: true });
    });

    it("still asks the planner for an eq on another field", async () => {
        const { explains } = await estimate(eq("values.category", "news"));

        expect(explains).toHaveLength(1);
    });
});
