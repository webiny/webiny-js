import { beforeEach, describe, expect, it } from "vitest";
import type { CmsEntryListWhere } from "@webiny/api-headless-cms/types";
import { createQuery, Query } from "./mocks";
import { createModel, createFields } from "./mocks/fields";
import { createTestContainer } from "~tests/helpers/createTestContainer";
import { CmsEntryOpenSearchExecFiltering } from "@webiny/api-headless-cms-utils-os/features/CmsEntryOpenSearchExecFiltering";
import { OpenSearchQueryBuilderOperator } from "@webiny/api-opensearch/features/OpenSearchQueryBuilderOperator/abstractions/OpenSearchQueryBuilderOperator.js";
import { createExecFiltering, CreateExecFilteringResponse } from "./mocks/filtering";

describe("searchable-json filter", () => {
    let execFiltering: CreateExecFilteringResponse;

    beforeEach(() => {
        execFiltering = createExecFiltering();
    });

    const build = (where: CmsEntryListWhere): Query => {
        const query = createQuery();
        execFiltering({ query, where });
        return query;
    };

    it("should split nickname_not_contains into path nickname and a negated contains", () => {
        const query = build({ values: { info: { nickname_not_contains: "x" } } });

        expect(JSON.stringify(query)).toContain("values.info.nickname");
        expect(query.must_not).toHaveLength(1);
        expect(query.must).toHaveLength(0);
    });

    it("should negate every operator, age_not_gte", () => {
        const query = build({ values: { info: { age_not_gte: 5 } } });

        expect(query).toEqual({
            should: [],
            must: [],
            filter: [],
            must_not: [{ bool: { filter: [{ range: { "values.info.age": { gte: 5 } } }] } }]
        });
    });

    it("should negate startsWith, nickname_not_startsWith", () => {
        const query = build({ values: { info: { nickname_not_startsWith: "x" } } });

        expect(query.filter).toHaveLength(0);
        expect(query.must_not).toHaveLength(1);
    });

    it("should read key_not as a negated equality", () => {
        const query = build({ values: { info: { nickname_not: "x" } } });

        expect(query.filter).toHaveLength(0);
        expect(query.must_not).toEqual([
            { bool: { filter: [{ term: { "values.info.nickname.keyword": "x" } }] } }
        ]);
    });

    it("should read a key ending with a custom registered operator as an equality on the key", () => {
        const container = createTestContainer();
        class IsImpl implements OpenSearchQueryBuilderOperator.Interface {
            public getOperator(): string {
                return "is";
            }
            public apply(query: OpenSearchQueryBuilderOperator.Query): void {
                query.must.push({ match_all: {} });
            }
        }
        container.register(
            OpenSearchQueryBuilderOperator.createImplementation({
                implementation: IsImpl,
                dependencies: []
            })
        );
        const exec = container.resolve(CmsEntryOpenSearchExecFiltering);
        const query = createQuery();
        exec.execute({
            model: createModel(),
            fields: createFields(),
            where: { values: { info: { title_is: "x" } } } as CmsEntryListWhere,
            query
        });

        expect(query.must).toHaveLength(0);
        expect(query.filter).toEqual([{ term: { "values.info.title_is.keyword": "x" } }]);
    });

    it("should throw for an operator on the field", () => {
        for (const where of [
            { values: { info_contains: { a: "x" } } },
            { values: { info_not: { a: "x" } } }
        ]) {
            expect(() => build(where as CmsEntryListWhere)).toThrow(
                "Put the operator on the key, for example `info: { title_contains: ... }`."
            );
        }
    });

    it("should add no condition for an empty object", () => {
        const query = build({ values: { info: {} } });

        expect(query).toEqual(createQuery());
    });

    it("should read null as a missing value and not null as an existing value", () => {
        const missing = build({ values: { info: { nickname: null } } });
        const existing = build({ values: { info: { nickname_not: null } } });

        expect(missing.must_not).toEqual([{ exists: { field: "values.info.nickname.keyword" } }]);
        expect(missing.filter).toHaveLength(0);
        expect(existing.filter).toEqual([{ exists: { field: "values.info.nickname.keyword" } }]);
        expect(existing.must_not).toHaveLength(0);
    });

    it("should keep a zero value", () => {
        const query = build({ values: { info: { age_gte: 0 } } });

        expect(query.filter).toEqual([{ range: { "values.info.age": { gte: 0 } } }]);
    });

    it("should not leave query string special characters in contains", () => {
        const query = build({ values: { info: { nickname_contains: 'a*b?c\\d"e(f)' } } });

        expect(query.must).toHaveLength(1);
        const queryString = (query.must[0] as any).query_string.query as string;
        expect(queryString).not.toMatch(/[?\\"()]/);
        expect(queryString.slice(1, -1)).not.toContain("*");
    });

    it("should keep first_name as an equality on info.first_name", () => {
        const query = build({ values: { info: { first_name: "x" } } });

        expect(query).toEqual({
            should: [],
            must: [],
            filter: [{ term: { "values.info.first_name.keyword": "x" } }],
            must_not: []
        });
    });

    it("should AND every leaf of a multi-key condition", () => {
        const query = build({ values: { info: { a: "x", b_contains: "y" } } });

        expect(query).toEqual({
            should: [],
            must: [
                {
                    query_string: {
                        allow_leading_wildcard: true,
                        fields: ["values.info.b"],
                        query: "*y*",
                        default_operator: "and"
                    }
                }
            ],
            filter: [{ term: { "values.info.a.keyword": "x" } }],
            must_not: []
        });
    });
});
