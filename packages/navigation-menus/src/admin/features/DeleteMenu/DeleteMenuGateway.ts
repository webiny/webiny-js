import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { DeleteMenuGateway as GatewayAbstraction } from "./abstractions/index.js";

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

interface DeleteMenuEnvelope {
    data: boolean | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface DeleteMenuNavigationMenus {
    deleteMenu: DeleteMenuEnvelope;
}

interface DeleteMenuResponse {
    navigationMenus: DeleteMenuNavigationMenus;
}

class DeleteMenuGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DeleteMenuResponse>({
                query: DELETE_MENU,
                variables: { menuId }
            });
            return response.navigationMenus.deleteMenu;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not delete the menu." });
        }
    }
}

export const DeleteMenuGateway = GatewayAbstraction.createImplementation({
    implementation: DeleteMenuGatewayImpl,
    dependencies: [MainGraphQLClient]
});
