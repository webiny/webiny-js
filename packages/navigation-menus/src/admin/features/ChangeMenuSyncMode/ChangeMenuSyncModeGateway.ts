import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuRecordData } from "~/admin/domain/MenuDetails.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { ChangeMenuSyncModeGateway as GatewayAbstraction } from "./abstractions/index.js";

const CHANGE_MENU_SYNC_MODE = /* GraphQL */ `
    mutation ChangeMenuSyncMode($menuId: ID!, $syncMode: String!) {
        navigationMenus {
            changeMenuSyncMode(menuId: $menuId, syncMode: $syncMode) {
                data {
                    menuId
                    groupId
                    source
                    syncMode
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

interface ChangeMenuSyncModeEnvelope {
    data: MenuRecordData | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface ChangeMenuSyncModeNavigationMenus {
    changeMenuSyncMode: ChangeMenuSyncModeEnvelope;
}

interface ChangeMenuSyncModeResponse {
    navigationMenus: ChangeMenuSyncModeNavigationMenus;
}

class ChangeMenuSyncModeGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string, syncMode: SyncMode): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ChangeMenuSyncModeResponse>({
                query: CHANGE_MENU_SYNC_MODE,
                variables: { menuId, syncMode }
            });
            return response.navigationMenus.changeMenuSyncMode;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not change the sync mode." });
        }

        return data;
    }
}

export const ChangeMenuSyncModeGateway = GatewayAbstraction.createImplementation({
    implementation: ChangeMenuSyncModeGatewayImpl,
    dependencies: [MainGraphQLClient]
});
