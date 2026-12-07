import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { WB_PAGE_SELECTION, toWbPageOptions } from "~/admin/features/wbPageSelection.js";
import type { WbPagesListResponse } from "~/admin/features/wbPageSelection.js";
import { SearchPagesGateway as GatewayAbstraction } from "./abstractions.js";

const SEARCH_PAGES = /* GraphQL */ `
    query NavigationMenusWbSearchPages($search: String, $limit: Int) {
        websiteBuilder {
            listPages(search: $search, limit: $limit) {
                data {
                    ${WB_PAGE_SELECTION}
                }
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

/** The picker shows the first matches only (Decision 11). */
const LIMIT = 10;

interface SearchPagesVariables {
    search: string | null;
    limit: number;
}

class SearchPagesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(search: string): GatewayAbstraction.Return {
        const text = search.trim();
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<WbPagesListResponse, SearchPagesVariables>({
                query: SEARCH_PAGES,
                variables: { search: text === "" ? null : text, limit: LIMIT }
            });
            return response.websiteBuilder.listPages;
        });

        if (data === null) {
            throw new GatewayError({ message: "Could not search the pages." });
        }

        return toWbPageOptions(data);
    }
}

export const SearchPagesGateway = GatewayAbstraction.createImplementation({
    implementation: SearchPagesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
