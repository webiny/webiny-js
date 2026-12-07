import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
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

interface GetMenuBuildStatusEnvelope {
    data: MenuBuildStatus | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface GetMenuBuildStatusNavigationMenus {
    getMenuBuildStatus: GetMenuBuildStatusEnvelope;
}

interface GetMenuBuildStatusResponse {
    navigationMenus: GetMenuBuildStatusNavigationMenus;
}

class GetMenuBuildStatusGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetMenuBuildStatusResponse>({
                query: GET_MENU_BUILD_STATUS,
                variables: { menuId }
            });
            return response.navigationMenus.getMenuBuildStatus;
        });

        return data;
    }
}

export const GetMenuBuildStatusGateway = GatewayAbstraction.createImplementation({
    implementation: GetMenuBuildStatusGatewayImpl,
    dependencies: [MainGraphQLClient]
});
