import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CreateMenuGateway as GatewayAbstraction } from "./abstractions/index.js";
import type { CreateMenuInput } from "./abstractions/index.js";

const CREATE_MENU = /* GraphQL */ `
    mutation CreateMenu($input: NavigationMenuCreateInput!) {
        navigationMenus {
            createMenu(input: $input) {
                data {
                    menu {
                        menuId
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

interface CreatedMenu {
    menuId: string;
}

interface CreateMenuData {
    menu: CreatedMenu;
}

interface CreateMenuEnvelope {
    data: CreateMenuData | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface CreateMenuNavigationMenus {
    createMenu: CreateMenuEnvelope;
}

interface CreateMenuResponse {
    navigationMenus: CreateMenuNavigationMenus;
}

class CreateMenuGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(input: CreateMenuInput): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<CreateMenuResponse>({
                query: CREATE_MENU,
                variables: {
                    input: { title: input.title, slug: input.slug, language: input.language }
                }
            });
            return response.navigationMenus.createMenu;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not create the menu." });
        }

        return data.menu.menuId;
    }
}

export const CreateMenuGateway = GatewayAbstraction.createImplementation({
    implementation: CreateMenuGatewayImpl,
    dependencies: [MainGraphQLClient]
});
