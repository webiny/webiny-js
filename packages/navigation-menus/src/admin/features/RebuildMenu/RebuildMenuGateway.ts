import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { RebuildMenuGateway as GatewayAbstraction } from "./abstractions/index.js";

const REBUILD_MENU = /* GraphQL */ `
    mutation RebuildMenu($menuId: ID!) {
        navigationMenus {
            rebuildMenu(menuId: $menuId) {
                data
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

interface RebuildMenuEnvelope {
    data: boolean | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface RebuildMenuNavigationMenus {
    rebuildMenu: RebuildMenuEnvelope;
}

interface RebuildMenuResponse {
    navigationMenus: RebuildMenuNavigationMenus;
}

class RebuildMenuGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<RebuildMenuResponse>({
                query: REBUILD_MENU,
                variables: { menuId }
            });
            return response.navigationMenus.rebuildMenu;
        });

        if (data === null) {
            throw new GatewayError({ message: "Could not rebuild the menu." });
        }

        return data;
    }
}

export const RebuildMenuGateway = GatewayAbstraction.createImplementation({
    implementation: RebuildMenuGatewayImpl,
    dependencies: [MainGraphQLClient]
});
