import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { SyncMenuCopyGateway as GatewayAbstraction } from "./abstractions/index.js";

const SYNC_MENU_COPY = /* GraphQL */ `
    mutation SyncMenuCopy($menuId: ID!) {
        navigationMenus {
            syncMenuCopy(menuId: $menuId) {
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

interface SyncMenuCopyEnvelope {
    data: boolean | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface SyncMenuCopyNavigationMenus {
    syncMenuCopy: SyncMenuCopyEnvelope;
}

interface SyncMenuCopyResponse {
    navigationMenus: SyncMenuCopyNavigationMenus;
}

class SyncMenuCopyGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<SyncMenuCopyResponse>({
                query: SYNC_MENU_COPY,
                variables: { menuId }
            });
            return response.navigationMenus.syncMenuCopy;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not sync the language copy." });
        }
    }
}

export const SyncMenuCopyGateway = GatewayAbstraction.createImplementation({
    implementation: SyncMenuCopyGatewayImpl,
    dependencies: [MainGraphQLClient]
});
