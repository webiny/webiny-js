import { startsWithQuery } from "@webiny/api-opensearch/features/OpenSearchQueryBuilderOperator/operators/startsWithQuery.js";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CmsEntryListWhere } from "@webiny/api-headless-cms/types";
import { OpenSearchBoolQueryConfig } from "@webiny/api-opensearch/types";
import { createQuery } from "./mocks";
import { Query } from "./mocks";
import { createExecFiltering } from "./mocks/filtering";
import { CreateExecFilteringResponse } from "./mocks/filtering";

describe("startsWith filter", () => {
    let query: Query;
    let execFiltering: CreateExecFilteringResponse;

    beforeEach(() => {
        query = createQuery();
        execFiltering = createExecFiltering();
    });

    it("should add startsWith filter", async () => {
        const title = "webiny";
        const where: CmsEntryListWhere = {
            values: {
                title_startsWith: title
            }
        };

        execFiltering({
            query,
            where
        });

        const expected: OpenSearchBoolQueryConfig = {
            should: [],
            must: [],
            filter: [startsWithQuery("values.title", title)],
            must_not: []
        };

        expect(query).toEqual(expected);
    });
});
