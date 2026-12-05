import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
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

interface GetMenuErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface GetMenuEnvelope {
    data: MenuDetails | null;
    error: GetMenuErrorEnvelope | null;
}

interface GetMenuNavigationMenus {
    getMenu: GetMenuEnvelope;
}

interface GetMenuResponse {
    navigationMenus: GetMenuNavigationMenus;
}

class GetMenuGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string, revision: string): Promise<MenuDetails> {
        let envelope: GetMenuEnvelope;
        try {
            const response = await this.client.execute<GetMenuResponse>({
                query: GET_MENU,
                variables: { menuId, revision }
            });
            envelope = response.navigationMenus.getMenu;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not load the menu.",
                data: null
            });
        }

        if (envelope.error || !envelope.data) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not load the menu.",
                data: envelope.error?.data ?? null
            });
        }

        return envelope.data;
    }
}

export const GetMenuGateway = GatewayAbstraction.createImplementation({
    implementation: GetMenuGatewayImpl,
    dependencies: [MainGraphQLClient]
});
