import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuEditToken, MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import { PublishMenuGateway as GatewayAbstraction } from "./abstractions.js";

const PUBLISH_MENU = /* GraphQL */ `
    mutation PublishMenu($revisionId: ID!, $token: NavigationMenuEditTokenInput!) {
        navigationMenus {
            publishMenu(revisionId: $revisionId, token: $token) {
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

interface PublishMenuEnvelope {
    data: MenuWriteResult | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface PublishMenuNavigationMenus {
    publishMenu: PublishMenuEnvelope;
}

interface PublishMenuResponse {
    navigationMenus: PublishMenuNavigationMenus;
}

class PublishMenuGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(revisionId: string, token: MenuEditToken): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<PublishMenuResponse>({
                query: PUBLISH_MENU,
                variables: { revisionId, token }
            });
            return response.navigationMenus.publishMenu;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not publish the menu." });
        }

        return data;
    }
}

export const PublishMenuGateway = GatewayAbstraction.createImplementation({
    implementation: PublishMenuGatewayImpl,
    dependencies: [MainGraphQLClient]
});
