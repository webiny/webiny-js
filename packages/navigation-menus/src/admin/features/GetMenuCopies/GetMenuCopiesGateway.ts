import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import { GetMenuCopiesGateway as GatewayAbstraction } from "./abstractions.js";

const GET_MENU_COPIES = /* GraphQL */ `
    query GetMenuCopies($menuId: ID!) {
        navigationMenus {
            getMenuCopies(menuId: $menuId) {
                data {
                    rootMenuId
                    copies {
                        menuId
                        title
                        language
                        status
                        syncMode
                    }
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

interface GetMenuCopiesEnvelope {
    data: MenuCopiesData | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface GetMenuCopiesNavigationMenus {
    getMenuCopies: GetMenuCopiesEnvelope;
}

interface GetMenuCopiesResponse {
    navigationMenus: GetMenuCopiesNavigationMenus;
}

class GetMenuCopiesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetMenuCopiesResponse>({
                query: GET_MENU_COPIES,
                variables: { menuId }
            });
            return response.navigationMenus.getMenuCopies;
        });

        return data;
    }
}

export const GetMenuCopiesGateway = GatewayAbstraction.createImplementation({
    implementation: GetMenuCopiesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
