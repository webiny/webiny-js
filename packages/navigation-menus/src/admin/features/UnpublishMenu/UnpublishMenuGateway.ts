import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuEditToken, MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import { UnpublishMenuGateway as GatewayAbstraction } from "./abstractions.js";

const UNPUBLISH_MENU = /* GraphQL */ `
    mutation UnpublishMenu($menuId: ID!, $token: NavigationMenuEditTokenInput!) {
        navigationMenus {
            unpublishMenu(menuId: $menuId, token: $token) {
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
                    token {
                        systemStamp
                        savedOn
                        latestRevisionId
                        publishedRevisionId
                    }
                    syncModeChanged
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

interface UnpublishMenuEnvelope {
    data: MenuWriteResult | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface UnpublishMenuNavigationMenus {
    unpublishMenu: UnpublishMenuEnvelope;
}

interface UnpublishMenuResponse {
    navigationMenus: UnpublishMenuNavigationMenus;
}

class UnpublishMenuGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string, token: MenuEditToken): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UnpublishMenuResponse>({
                query: UNPUBLISH_MENU,
                variables: { menuId, token }
            });
            return response.navigationMenus.unpublishMenu;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not unpublish the menu." });
        }

        return data;
    }
}

export const UnpublishMenuGateway = GatewayAbstraction.createImplementation({
    implementation: UnpublishMenuGatewayImpl,
    dependencies: [MainGraphQLClient]
});
