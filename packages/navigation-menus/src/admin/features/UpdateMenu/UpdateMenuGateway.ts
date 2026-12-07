import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { UpdateMenuInput } from "./abstractions.js";
import { UpdateMenuGateway as GatewayAbstraction } from "./abstractions.js";

const UPDATE_MENU = /* GraphQL */ `
    mutation UpdateMenu($input: NavigationMenuUpdateInput!) {
        navigationMenus {
            updateMenu(input: $input) {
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
                    token {
                        systemStamp
                        savedOn
                        latestRevisionId
                        publishedRevisionId
                    }
                    syncModeChanged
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

interface UpdateMenuEnvelope {
    data: MenuWriteResult | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface UpdateMenuNavigationMenus {
    updateMenu: UpdateMenuEnvelope;
}

interface UpdateMenuResponse {
    navigationMenus: UpdateMenuNavigationMenus;
}

class UpdateMenuGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(input: UpdateMenuInput): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateMenuResponse>({
                query: UPDATE_MENU,
                variables: { input }
            });
            return response.navigationMenus.updateMenu;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not save the menu." });
        }

        return data;
    }
}

export const UpdateMenuGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateMenuGatewayImpl,
    dependencies: [MainGraphQLClient]
});
