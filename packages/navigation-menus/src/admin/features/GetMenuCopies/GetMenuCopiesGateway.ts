import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopiesData.js";
import { GetMenuCopiesGateway as GatewayAbstraction } from "./abstractions.js";

const GET_MENU_COPIES = /* GraphQL */ `
    query GetMenuCopies($menuId: ID!) {
        navigationMenus {
            getMenuCopies(menuId: $menuId) {
                data {
                    rootMenuId
                    copies {
                        menuId
                        title
                        language
                        status
                        syncMode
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

interface GetMenuCopiesErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface GetMenuCopiesEnvelope {
    data: MenuCopiesData | null;
    error: GetMenuCopiesErrorEnvelope | null;
}

interface GetMenuCopiesNavigationMenus {
    getMenuCopies: GetMenuCopiesEnvelope;
}

interface GetMenuCopiesResponse {
    navigationMenus: GetMenuCopiesNavigationMenus;
}

class GetMenuCopiesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string): Promise<MenuCopiesData> {
        let envelope: GetMenuCopiesEnvelope;
        try {
            const response = await this.client.execute<GetMenuCopiesResponse>({
                query: GET_MENU_COPIES,
                variables: { menuId }
            });
            envelope = response.navigationMenus.getMenuCopies;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not load the copies.",
                data: null
            });
        }

        if (envelope.error || envelope.data === null) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not load the copies.",
                data: envelope.error?.data ?? null
            });
        }

        return envelope.data;
    }
}

export const GetMenuCopiesGateway = GatewayAbstraction.createImplementation({
    implementation: GetMenuCopiesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
