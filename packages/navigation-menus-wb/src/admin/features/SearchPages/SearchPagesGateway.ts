import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { WbPageSelection } from "~/admin/features/WbPageSelection.js";
import type { WbSearchPagesResponse } from "~/admin/features/WbPageSelection.js";
import { SearchPagesGateway as GatewayAbstraction } from "./abstractions/index.js";

const SEARCH_PAGES = /* GraphQL */ `
    query NavigationMenusWbSearchPages($search: String, $language: String, $limit: Int) {
        navigationMenusWb {
            searchPages(search: $search, language: $language, limit: $limit) {
                data {
                    ${WbPageSelection.FIELDS}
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

const LIMIT = 10;

interface SearchPagesVariables {
    search: string | null;
    language: string | null;
    limit: number;
}

class SearchPagesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(search: string, language: string | null): GatewayAbstraction.Return {
        const text = search.trim();
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<WbSearchPagesResponse, SearchPagesVariables>(
                {
                    query: SEARCH_PAGES,
                    variables: { search: text === "" ? null : text, language, limit: LIMIT }
                }
            );
            return response.navigationMenusWb.searchPages;
        });

        if (data === null) {
            throw new GatewayError({ message: "Could not search the pages." });
        }

        return data.map(page => WbPageSelection.toOption(page));
    }
}

export const SearchPagesGateway = GatewayAbstraction.createImplementation({
    implementation: SearchPagesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
