import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { UpdateMenuInput } from "./abstractions.js";
import { UpdateMenuGateway as GatewayAbstraction } from "./abstractions.js";

const UPDATE_MENU = /* GraphQL */ `
    mutation UpdateMenu($input: NavigationMenuUpdateInput!) {
        navigationMenus {
            updateMenu(input: $input) {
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

interface UpdateMenuErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface UpdateMenuEnvelope {
    data: MenuWriteResult | null;
    error: UpdateMenuErrorEnvelope | null;
}

interface UpdateMenuNavigationMenus {
    updateMenu: UpdateMenuEnvelope;
}

interface UpdateMenuResponse {
    navigationMenus: UpdateMenuNavigationMenus;
}

class UpdateMenuGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(input: UpdateMenuInput): Promise<MenuWriteResult> {
        let envelope: UpdateMenuEnvelope;
        try {
            const response = await this.client.execute<UpdateMenuResponse>({
                query: UPDATE_MENU,
                variables: { input }
            });
            envelope = response.navigationMenus.updateMenu;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not save the menu.",
                data: null
            });
        }

        if (envelope.error || !envelope.data) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not save the menu.",
                data: envelope.error?.data ?? null
            });
        }

        return envelope.data;
    }
}

export const UpdateMenuGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateMenuGatewayImpl,
    dependencies: [MainGraphQLClient]
});
