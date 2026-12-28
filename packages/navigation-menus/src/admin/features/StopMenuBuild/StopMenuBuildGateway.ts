import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { StopMenuBuildGateway as GatewayAbstraction } from "./abstractions/index.js";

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

interface StopMenuBuildEnvelope {
    data: boolean | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface StopMenuBuildNavigationMenus {
    stopMenuBuild: StopMenuBuildEnvelope;
}

interface StopMenuBuildResponse {
    navigationMenus: StopMenuBuildNavigationMenus;
}

class StopMenuBuildGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<StopMenuBuildResponse>({
                query: STOP_MENU_BUILD,
                variables: { menuId }
            });
            return response.navigationMenus.stopMenuBuild;
        });

        if (data === null) {
            throw new GatewayError({ message: "Could not stop the build." });
        }

        return data;
    }
}

export const StopMenuBuildGateway = GatewayAbstraction.createImplementation({
    implementation: StopMenuBuildGatewayImpl,
    dependencies: [MainGraphQLClient]
});
