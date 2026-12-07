import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { WB_PAGE_SELECTION, toWbPageOptions } from "~/admin/features/wbPageSelection.js";
import type { WbPagesListResponse } from "~/admin/features/wbPageSelection.js";
import { GetPagesByEntryIdsGateway as GatewayAbstraction } from "./abstractions.js";

const GET_PAGES = /* GraphQL */ `
    query NavigationMenusWbGetPagesByEntryIds($entryIds: [String!], $limit: Int) {
        websiteBuilder {
            listPages(where: { entryId_in: $entryIds }, limit: $limit) {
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
    limit: number;
}

/**
 * The pages' latest revisions in one read. A page the API does not return (deleted, or one the
 * user cannot open) is simply absent.
 */
class GetPagesByEntryIdsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(entryIds: string[]): GatewayAbstraction.Return {
        if (entryIds.length === 0) {
            return [];
        }
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<WbPagesListResponse, GetPagesVariables>({
                query: GET_PAGES,
                variables: { entryIds, limit: entryIds.length }
            });
            return response.websiteBuilder.listPages;
        });

        if (data === null) {
            throw new GatewayError({ message: "Could not load the pages." });
        }

        return toWbPageOptions(data);
    }
}

export const GetPagesByEntryIdsGateway = GatewayAbstraction.createImplementation({
    implementation: GetPagesByEntryIdsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
