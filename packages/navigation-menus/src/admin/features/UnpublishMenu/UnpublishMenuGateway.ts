import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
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

interface UnpublishMenuErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface UnpublishMenuEnvelope {
    data: MenuWriteResult | null;
    error: UnpublishMenuErrorEnvelope | null;
}

interface UnpublishMenuNavigationMenus {
    unpublishMenu: UnpublishMenuEnvelope;
}

interface UnpublishMenuResponse {
    navigationMenus: UnpublishMenuNavigationMenus;
}

class UnpublishMenuGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string, token: MenuEditToken): Promise<MenuWriteResult> {
        let envelope: UnpublishMenuEnvelope;
        try {
            const response = await this.client.execute<UnpublishMenuResponse>({
                query: UNPUBLISH_MENU,
                variables: { menuId, token }
            });
            envelope = response.navigationMenus.unpublishMenu;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not unpublish the menu.",
                data: null
            });
        }

        if (envelope.error || !envelope.data) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not unpublish the menu.",
                data: envelope.error?.data ?? null
            });
        }

        return envelope.data;
    }
}

export const UnpublishMenuGateway = GatewayAbstraction.createImplementation({
    implementation: UnpublishMenuGatewayImpl,
    dependencies: [MainGraphQLClient]
});
