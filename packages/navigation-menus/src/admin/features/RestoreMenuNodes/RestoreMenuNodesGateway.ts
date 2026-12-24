import { MENU_REVISION_SELECTION } from "~/admin/features/GetMenu/menuRevisionSelection.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { RestoreMenuNodesInput } from "./abstractions/index.js";
import { RestoreMenuNodesGateway as GatewayAbstraction } from "./abstractions/index.js";
import { MENU_EDIT_TOKEN_SELECTION } from "~/admin/features/GetMenu/menuEditTokenSelection.js";
import { MenuSaveWarning } from "~/admin/features/UpdateMenu/MenuSaveWarning.js";
import type { MenuSaveWarningDto } from "~/admin/features/UpdateMenu/MenuSaveWarning.js";
import { SAVE_WARNINGS_SELECTION } from "~/admin/features/UpdateMenu/saveWarningsSelection.js";

const RESTORE_MENU_NODES = /* GraphQL */ `
    mutation RestoreMenuNodes(
        $menuId: ID!
        $nodeIds: [ID!]!
        $token: NavigationMenuEditTokenInput!
    ) {
        navigationMenus {
            restoreMenuNodes(menuId: $menuId, nodeIds: $nodeIds, token: $token) {
                data {
                    menu {
                        ${MENU_REVISION_SELECTION}
                    }
                    token {
                        ${MENU_EDIT_TOKEN_SELECTION}
                    }
                    warnings {
                        ${SAVE_WARNINGS_SELECTION}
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

interface RestoreMenuNodesData extends Omit<MenuWriteResult, "warnings"> {
    warnings: MenuSaveWarningDto[] | null;
}

interface RestoreMenuNodesEnvelope {
    data: RestoreMenuNodesData | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface RestoreMenuNodesNavigationMenus {
    restoreMenuNodes: RestoreMenuNodesEnvelope;
}

interface RestoreMenuNodesResponse {
    navigationMenus: RestoreMenuNodesNavigationMenus;
}

class RestoreMenuNodesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(input: RestoreMenuNodesInput): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<RestoreMenuNodesResponse>({
                query: RESTORE_MENU_NODES,
                variables: { menuId: input.menuId, nodeIds: input.nodeIds, token: input.token }
            });
            return response.navigationMenus.restoreMenuNodes;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not restore the nodes." });
        }

        const warnings = MenuSaveWarning.fromDtos(data.warnings);

        return { ...data, warnings };
    }
}

export const RestoreMenuNodesGateway = GatewayAbstraction.createImplementation({
    implementation: RestoreMenuNodesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
