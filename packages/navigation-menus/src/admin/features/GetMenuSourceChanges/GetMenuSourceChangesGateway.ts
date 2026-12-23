import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuSourceChange } from "~/admin/domain/MenuSourceChange.js";
import { GetMenuSourceChangesGateway as GatewayAbstraction } from "./abstractions/index.js";

const GET_MENU_SOURCE_CHANGES = /* GraphQL */ `
    query GetMenuSourceChanges($menuId: ID!) {
        navigationMenus {
            getMenuSourceChanges(menuId: $menuId) {
                data {
                    kind
                    sourceNodeId
                    nodeId
                    title
                    settings
                    fieldLabels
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

interface GetMenuSourceChangesEnvelope {
    data: MenuSourceChange[] | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface GetMenuSourceChangesNavigationMenus {
    getMenuSourceChanges: GetMenuSourceChangesEnvelope;
}

interface GetMenuSourceChangesResponse {
    navigationMenus: GetMenuSourceChangesNavigationMenus;
}

class GetMenuSourceChangesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetMenuSourceChangesResponse>({
                query: GET_MENU_SOURCE_CHANGES,
                variables: { menuId }
            });
            return response.navigationMenus.getMenuSourceChanges;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not read the source changes." });
        }

        return data;
    }
}

export const GetMenuSourceChangesGateway = GatewayAbstraction.createImplementation({
    implementation: GetMenuSourceChangesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
