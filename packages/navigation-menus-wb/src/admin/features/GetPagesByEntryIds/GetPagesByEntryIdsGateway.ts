import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { WB_PAGE_SELECTION } from "~/admin/features/wbPageSelection.js";
import { toWbPageOption } from "~/admin/features/wbPageSelection.js";
import type { WbGetPagesByEntryIdsResponse } from "~/admin/features/wbPageSelection.js";
import { GetPagesByEntryIdsGateway as GatewayAbstraction } from "./abstractions.js";

const GET_PAGES = /* GraphQL */ `
    query NavigationMenusWbGetPagesByEntryIds($entryIds: [String!]!, $language: String) {
        navigationMenusWb {
            getPagesByEntryIds(entryIds: $entryIds, language: $language) {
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

interface GetPagesVariables {
    entryIds: string[];
    language: string | null;
}

/**
 * The pages in one read, with their published titles; a page of another language than the menu's
 * is marked. A page the API does not return (deleted, or one the user cannot open) is simply absent.
 */
class GetPagesByEntryIdsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(entryIds: string[], language: string | null): GatewayAbstraction.Return {
        if (entryIds.length === 0) {
            return [];
        }
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<
                WbGetPagesByEntryIdsResponse,
                GetPagesVariables
            >({
                query: GET_PAGES,
                variables: { entryIds, language }
            });
            return response.navigationMenusWb.getPagesByEntryIds;
        });

        if (data === null) {
            throw new GatewayError({ message: "Could not load the pages." });
        }

        return data.map(toWbPageOption);
    }
}

export const GetPagesByEntryIdsGateway = GatewayAbstraction.createImplementation({
    implementation: GetPagesByEntryIdsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
