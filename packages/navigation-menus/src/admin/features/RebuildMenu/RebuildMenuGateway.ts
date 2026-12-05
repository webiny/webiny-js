import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import { RebuildMenuGateway as GatewayAbstraction } from "./abstractions.js";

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

interface RebuildMenuErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface RebuildMenuEnvelope {
    data: boolean | null;
    error: RebuildMenuErrorEnvelope | null;
}

interface RebuildMenuNavigationMenus {
    rebuildMenu: RebuildMenuEnvelope;
}

interface RebuildMenuResponse {
    navigationMenus: RebuildMenuNavigationMenus;
}

class RebuildMenuGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string): Promise<boolean> {
        let envelope: RebuildMenuEnvelope;
        try {
            const response = await this.client.execute<RebuildMenuResponse>({
                query: REBUILD_MENU,
                variables: { menuId }
            });
            envelope = response.navigationMenus.rebuildMenu;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not rebuild the menu.",
                data: null
            });
        }

        if (envelope.error || envelope.data === null) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not rebuild the menu.",
                data: envelope.error?.data ?? null
            });
        }

        return envelope.data;
    }
}

export const RebuildMenuGateway = GatewayAbstraction.createImplementation({
    implementation: RebuildMenuGatewayImpl,
    dependencies: [MainGraphQLClient]
});
