import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import { GetMenuBuildStatusGateway as GatewayAbstraction } from "./abstractions.js";

const GET_MENU_BUILD_STATUS = /* GraphQL */ `
    query GetMenuBuildStatus($menuId: ID!) {
        navigationMenus {
            getMenuBuildStatus(menuId: $menuId) {
                data {
                    building
                    outdated
                    slugConflict
                    languages {
                        menuId
                        language
                        builtAt
                        error {
                            message
                            at
                        }
                    }
                    nodeIssues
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

interface GetMenuBuildStatusErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface GetMenuBuildStatusEnvelope {
    data: MenuBuildStatus | null;
    error: GetMenuBuildStatusErrorEnvelope | null;
}

interface GetMenuBuildStatusNavigationMenus {
    getMenuBuildStatus: GetMenuBuildStatusEnvelope;
}

interface GetMenuBuildStatusResponse {
    navigationMenus: GetMenuBuildStatusNavigationMenus;
}

class GetMenuBuildStatusGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string): Promise<MenuBuildStatus> {
        let envelope: GetMenuBuildStatusEnvelope;
        try {
            const response = await this.client.execute<GetMenuBuildStatusResponse>({
                query: GET_MENU_BUILD_STATUS,
                variables: { menuId }
            });
            envelope = response.navigationMenus.getMenuBuildStatus;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not load the build status.",
                data: null
            });
        }

        if (envelope.error || envelope.data === null) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not load the build status.",
                data: envelope.error?.data ?? null
            });
        }

        return envelope.data;
    }
}

export const GetMenuBuildStatusGateway = GatewayAbstraction.createImplementation({
    implementation: GetMenuBuildStatusGatewayImpl,
    dependencies: [MainGraphQLClient]
});
