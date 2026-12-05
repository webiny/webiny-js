import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import { StopMenuBuildGateway as GatewayAbstraction } from "./abstractions.js";

const STOP_MENU_BUILD = /* GraphQL */ `
    mutation StopMenuBuild($menuId: ID!) {
        navigationMenus {
            stopMenuBuild(menuId: $menuId) {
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

interface StopMenuBuildErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface StopMenuBuildEnvelope {
    data: boolean | null;
    error: StopMenuBuildErrorEnvelope | null;
}

interface StopMenuBuildNavigationMenus {
    stopMenuBuild: StopMenuBuildEnvelope;
}

interface StopMenuBuildResponse {
    navigationMenus: StopMenuBuildNavigationMenus;
}

class StopMenuBuildGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string): Promise<boolean> {
        let envelope: StopMenuBuildEnvelope;
        try {
            const response = await this.client.execute<StopMenuBuildResponse>({
                query: STOP_MENU_BUILD,
                variables: { menuId }
            });
            envelope = response.navigationMenus.stopMenuBuild;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not stop the build.",
                data: null
            });
        }

        if (envelope.error || envelope.data === null) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not stop the build.",
                data: envelope.error?.data ?? null
            });
        }

        return envelope.data;
    }
}

export const StopMenuBuildGateway = GatewayAbstraction.createImplementation({
    implementation: StopMenuBuildGatewayImpl,
    dependencies: [MainGraphQLClient]
});
