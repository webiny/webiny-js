import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { RebuildAllMenusGateway as GatewayAbstraction } from "./abstractions/index.js";

const REBUILD_ALL_MENUS = /* GraphQL */ `
    mutation RebuildAllMenus {
        navigationMenus {
            rebuildAllMenus {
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

interface RebuildAllMenusEnvelope {
    data: boolean | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface RebuildAllMenusNavigationMenus {
    rebuildAllMenus: RebuildAllMenusEnvelope;
}

interface RebuildAllMenusResponse {
    navigationMenus: RebuildAllMenusNavigationMenus;
}

class RebuildAllMenusGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<RebuildAllMenusResponse>({
                query: REBUILD_ALL_MENUS
            });
            return response.navigationMenus.rebuildAllMenus;
        });
    }
}

export const RebuildAllMenusGateway = GatewayAbstraction.createImplementation({
    implementation: RebuildAllMenusGatewayImpl,
    dependencies: [MainGraphQLClient]
});
