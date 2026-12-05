import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import { DeleteMenuGateway as GatewayAbstraction } from "./abstractions.js";

const DELETE_MENU = /* GraphQL */ `
    mutation DeleteMenu($menuId: ID!) {
        navigationMenus {
            deleteMenu(menuId: $menuId) {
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

interface DeleteMenuErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface DeleteMenuEnvelope {
    data: boolean | null;
    error: DeleteMenuErrorEnvelope | null;
}

interface DeleteMenuNavigationMenus {
    deleteMenu: DeleteMenuEnvelope;
}

interface DeleteMenuResponse {
    navigationMenus: DeleteMenuNavigationMenus;
}

class DeleteMenuGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string): Promise<void> {
        let envelope: DeleteMenuEnvelope;
        try {
            const response = await this.client.execute<DeleteMenuResponse>({
                query: DELETE_MENU,
                variables: { menuId }
            });
            envelope = response.navigationMenus.deleteMenu;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not delete the menu.",
                data: null
            });
        }

        if (envelope.error || !envelope.data) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not delete the menu.",
                data: envelope.error?.data ?? null
            });
        }
    }
}

export const DeleteMenuGateway = GatewayAbstraction.createImplementation({
    implementation: DeleteMenuGatewayImpl,
    dependencies: [MainGraphQLClient]
});
