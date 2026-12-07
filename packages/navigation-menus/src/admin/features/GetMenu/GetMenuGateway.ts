import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import { GetMenuGateway as GatewayAbstraction } from "./abstractions.js";

const GET_MENU = /* GraphQL */ `
    query GetMenu($menuId: ID!, $revision: String) {
        navigationMenus {
            getMenu(menuId: $menuId, revision: $revision) {
                data {
                    menu {
                        id
                        menuId
                        version
                        status
                        locked
                        title
                        language
                        tree
                        savedOn
                        savedBy {
                            id
                            displayName
                            type
                        }
                    }
                    group {
                        groupId
                        rootMenuId
                        slug
                        duplicating
                    }
                    record {
                        menuId
                        groupId
                        source
                        syncMode
                    }
                    publishedRevisionId
                    token {
                        systemStamp
                        savedOn
                        latestRevisionId
                        publishedRevisionId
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

interface GetMenuEnvelope {
    data: MenuDetails | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface GetMenuNavigationMenus {
    getMenu: GetMenuEnvelope;
}

interface GetMenuResponse {
    navigationMenus: GetMenuNavigationMenus;
}

class GetMenuGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string, revision: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetMenuResponse>({
                query: GET_MENU,
                variables: { menuId, revision }
            });
            return response.navigationMenus.getMenu;
        });

        return data;
    }
}

export const GetMenuGateway = GatewayAbstraction.createImplementation({
    implementation: GetMenuGatewayImpl,
    dependencies: [MainGraphQLClient]
});
