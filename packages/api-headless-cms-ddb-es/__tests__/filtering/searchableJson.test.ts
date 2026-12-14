import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsEntryListWhere } from "@webiny/api-headless-cms/types";
import { createQuery } from "./mocks";
import { Query } from "./mocks";
import { createModel } from "./mocks/fields";
import { createFields } from "./mocks/fields";
import { createTestContainer } from "~tests/helpers/createTestContainer";
import { CmsEntryOpenSearchExecFiltering } from "@webiny/api-headless-cms-utils-os/features/CmsEntryOpenSearchExecFiltering";
import { OpenSearchQueryBuilderOperator } from "@webiny/api-opensearch/features/OpenSearchQueryBuilderOperator/abstractions/OpenSearchQueryBuilderOperator.js";
import { createExecFiltering } from "./mocks/filtering";
import { CreateExecFilteringResponse } from "./mocks/filtering";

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
        expect(query.must_not).toEqual([
            { bool: { filter: [wildcard("values.info.nickname.keyword", "x*")] } }
        ]);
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

    const hasValue = (path: string) => ({
        bool: {
            should: [{ exists: { field: path } }, { exists: { field: `${path}.keyword` } }],
            minimum_should_match: 1
        }
    });

    it("should read null as a missing value and not null as an existing value", () => {
        const missing = build({ values: { info: { nickname: null } } });
        const existing = build({ values: { info: { nickname_not: null } } });

        expect(missing.must_not).toEqual([hasValue("values.info.nickname")]);
        expect(missing.filter).toHaveLength(0);
        expect(existing.filter).toEqual([hasValue("values.info.nickname")]);
        expect(existing.must_not).toHaveLength(0);
    });

    it("should keep a zero value", () => {
        const query = build({ values: { info: { age_gte: 0 } } });

        expect(query.filter).toEqual([{ range: { "values.info.age": { gte: 0 } } }]);
    });

    const wildcard = (path: string, value: string) => ({
        wildcard: { [path]: { value, case_insensitive: true } }
    });

    it("should match contains literally with a wildcard on the keyword field", () => {
        const query = build({ values: { info: { nickname_contains: "50%_off*" } } });

        expect(query.filter).toEqual([wildcard("values.info.nickname.keyword", "*50%_off\\**")]);
        expect(query.must).toHaveLength(0);
    });

    it("should split contains on whitespace into one wildcard per word in the same leaf", () => {
        const query = build({ values: { info: { street_contains: "Main  123" } } });

        expect(query.filter).toEqual([
            wildcard("values.info.street.keyword", "*Main*"),
            wildcard("values.info.street.keyword", "*123*")
        ]);
    });

    it("should wrap every word of a negated contains in one must_not", () => {
        const query = build({ values: { info: { street_not_contains: "Main 123" } } });

        expect(query.filter).toHaveLength(0);
        expect(query.must_not).toEqual([
            {
                bool: {
                    filter: [
                        wildcard("values.info.street.keyword", "*Main*"),
                        wildcard("values.info.street.keyword", "*123*")
                    ]
                }
            }
        ]);
    });

    it("should keep startsWith as one wildcard with the whitespace", () => {
        const query = build({ values: { info: { street_startsWith: "Main 123" } } });

        expect(query.filter).toEqual([wildcard("values.info.street.keyword", "Main 123*")]);
    });

    it("should escape backslash and question mark in contains", () => {
        const query = build({ values: { info: { nickname_contains: "a\\b?c" } } });

        expect(query.filter).toEqual([wildcard("values.info.nickname.keyword", "*a\\\\b\\?c*")]);
    });

    it("should match startsWith literally", () => {
        const query = build({ values: { info: { nickname_startsWith: "1*" } } });

        expect(query.filter).toEqual([wildcard("values.info.nickname.keyword", "1\\**")]);
    });

    it("should wrap a negated contains in must_not", () => {
        const query = build({ values: { info: { nickname_not_contains: "x*" } } });

        expect(query.filter).toHaveLength(0);
        expect(query.must_not).toEqual([
            { bool: { filter: [wildcard("values.info.nickname.keyword", "*x\\**")] } }
        ]);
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
            must: [],
            filter: [
                { term: { "values.info.a.keyword": "x" } },
                wildcard("values.info.b.keyword", "*y*")
            ],
            must_not: []
        });
    });
});
