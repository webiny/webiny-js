import { beforeEach, describe, expect, it } from "vitest";
import type { CmsEntryListWhere } from "@webiny/api-headless-cms/types";
import { createQuery, Query } from "./mocks";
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

    const innerAndOuter = [
        ["contains", { info: { nickname_contains: "x" } }, { info_contains: { nickname: "x" } }],
        [
            "startsWith",
            { info: { nickname_startsWith: "x" } },
            { info_startsWith: { nickname: "x" } }
        ],
        ["in", { info: { age_in: [1, 2] } }, { info_in: { age: [1, 2] } }],
        ["not", { info: { nickname_not: "x" } }, { info_not: { nickname: "x" } }],
        [
            "not_contains",
            { info: { nickname_not_contains: "x" } },
            { info_not_contains: { nickname: "x" } }
        ],
        [
            "nested path",
            { info: { address: { street_contains: "x" } } },
            { info_contains: { "address.street": "x" } }
        ],
        ["gte", { info: { age_gte: 5 } }, { info_gte: { age: 5 } }]
    ] as const;

    it.each(innerAndOuter)(
        "should build the same query for the inner-key and outer-key form - %s",
        (_, inner, outer) => {
            const innerQuery = build({ values: inner } as CmsEntryListWhere);
            const outerQuery = build({ values: outer } as CmsEntryListWhere);

            expect(innerQuery).toEqual(outerQuery);
            const populated = Object.values(innerQuery).some(list => list.length > 0);
            expect(populated).toBe(true);
        }
    );

    it("should split nickname_not_contains into path nickname and operator not_contains", () => {
        const query = build({ values: { info: { nickname_not_contains: "x" } } });

        expect(JSON.stringify(query)).toContain("values.info.nickname");
        expect(query.must_not).toHaveLength(1);
        expect(query.must).toHaveLength(0);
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

    it("should split x_not_gte into operator gte on path x_not", () => {
        const inner = build({ values: { info: { x_not_gte: 5 } } });
        const outer = build({ values: { info_gte: { x_not: 5 } } } as CmsEntryListWhere);

        expect(JSON.stringify(inner)).toContain("values.info.x_not");
        expect(inner).toEqual(outer);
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

    it("should pass a single-key outer form through unchanged", () => {
        const outer = build({ values: { info_contains: { a: "x" } } } as CmsEntryListWhere);

        expect(outer).toEqual(build({ values: { info: { a_contains: "x" } } }));
    });

    it("should still reject several keys in a non-eq outer form", () => {
        expect(() =>
            build({ values: { info_contains: { a: "x", b: "y" } } } as CmsEntryListWhere)
        ).toThrow('Searchable JSON field "info" can only have one key.');
    });
});
