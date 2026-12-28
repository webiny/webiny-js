import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { createBlankQuery } from "~/testing/index.js";
import { OpenSearchQueryBuilderOperatorFeature } from "~/features/OpenSearchQueryBuilderOperator/feature.js";
import { OpenSearchQueryBuilderOperatorRegistry } from "~/features/OpenSearchQueryBuilderOperator/abstractions/OpenSearchQueryBuilderOperatorRegistry.js";

/**
 * Range operators on a text field compare its keyword copy, the whole string, as equality and
 * sorting do. On the analysed field OpenSearch would compare the string's tokens instead.
 */
describe("range operators on a field with a keyword", () => {
    const container = new Container();
    OpenSearchQueryBuilderOperatorFeature.register(container);
    const registry = container.resolve(OpenSearchQueryBuilderOperatorRegistry);

    const keywordField = {
        name: "sequence",
        path: "values.sequence.keyword",
        basePath: "values.sequence",
        keyword: true
    };

    const plainField = {
        name: "sequence",
        path: "values.sequence",
        basePath: "values.sequence",
        keyword: false
    };

    const singleValueCases = [
        { operator: "lt", key: "lt" },
        { operator: "lte", key: "lte" },
        { operator: "gt", key: "gt" },
        { operator: "gte", key: "gte" }
    ];

    it.each(singleValueCases)("$operator filters on the keyword path", ({ operator, key }) => {
        const query = createBlankQuery();
        const value = "0001765432100000-0001-ab12cd";

        registry.get(operator)!.apply(query, { ...keywordField, value });

        expect(query.filter).toEqual([
            {
                range: {
                    "values.sequence.keyword": {
                        [key]: value
                    }
                }
            }
        ]);
    });

    it.each(singleValueCases)(
        "$operator filters on the base path without a keyword",
        ({ operator, key }) => {
            const query = createBlankQuery();

            registry.get(operator)!.apply(query, { ...plainField, value: 5 });

            expect(query.filter).toEqual([
                {
                    range: {
                        "values.sequence": {
                            [key]: 5
                        }
                    }
                }
            ]);
        }
    );

    it("filters numbers on the base path, they have no keyword", () => {
        const query = createBlankQuery();

        registry.get("gt")!.apply(query, { ...keywordField, value: 5 });
        registry.get("between")!.apply(query, { ...keywordField, value: [1, 9] });

        expect(query.filter).toEqual([
            { range: { "values.sequence": { gt: 5 } } },
            { range: { "values.sequence": { gte: 1, lte: 9 } } }
        ]);
    });

    it("between filters on the keyword path", () => {
        const query = createBlankQuery();

        registry.get("between")!.apply(query, { ...keywordField, value: ["a", "m"] });

        expect(query.filter).toEqual([
            {
                range: {
                    "values.sequence.keyword": {
                        gte: "a",
                        lte: "m"
                    }
                }
            }
        ]);
    });

    it("not_between excludes on the keyword path", () => {
        const query = createBlankQuery();

        registry.get("not_between")!.apply(query, { ...keywordField, value: ["a", "m"] });

        expect(query.must_not).toEqual([
            {
                range: {
                    "values.sequence.keyword": {
                        gte: "a",
                        lte: "m"
                    }
                }
            }
        ]);
    });
});
