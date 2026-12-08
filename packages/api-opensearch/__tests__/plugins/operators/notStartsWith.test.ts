import { startsWithQuery } from "~/features/OpenSearchQueryBuilderOperator/operators/startsWithQuery.js";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createBlankQuery } from "~/testing/index.js";
import { OpenSearchBoolQueryConfig } from "~/types.js";
import { Container } from "@webiny/di";
import { OpenSearchQueryBuilderOperatorFeature } from "~/features/OpenSearchQueryBuilderOperator/feature.js";
import { OpenSearchQueryBuilderOperatorRegistry } from "~/features/OpenSearchQueryBuilderOperator/abstractions/OpenSearchQueryBuilderOperatorRegistry.js";

describe("not_startsWith operator", () => {
    const container = new Container();
    OpenSearchQueryBuilderOperatorFeature.register(container);
    const registry = container.resolve(OpenSearchQueryBuilderOperatorRegistry);
    const operator = registry.get("not_startsWith")!;

    it("should apply startsWith correctly", () => {
        const query = createBlankQuery();

        operator.apply(query, {
            name: "name",
            path: "name.keyword",
            basePath: "name",
            value: "John",
            keyword: true
        });

        operator.apply(query, {
            name: "name",
            path: "name.keyword",
            basePath: "name",
            value: "Doe",
            keyword: true
        });

        const expected: OpenSearchBoolQueryConfig = {
            must: [],
            must_not: [startsWithQuery("name", "John"), startsWithQuery("name", "Doe")],
            filter: [],
            should: []
        };
        expect(query).toEqual(expected);
    });
});
