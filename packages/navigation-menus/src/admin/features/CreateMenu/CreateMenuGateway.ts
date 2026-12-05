import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import { CreateMenuGateway as GatewayAbstraction } from "./abstractions.js";
import type { CreateMenuInput } from "./abstractions.js";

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

interface CreateMenuErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface CreatedMenu {
    menuId: string;
}

interface CreateMenuData {
    menu: CreatedMenu;
}

interface CreateMenuEnvelope {
    data: CreateMenuData | null;
    error: CreateMenuErrorEnvelope | null;
}

interface CreateMenuNavigationMenus {
    createMenu: CreateMenuEnvelope;
}

interface CreateMenuResponse {
    navigationMenus: CreateMenuNavigationMenus;
}

class CreateMenuGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(input: CreateMenuInput): Promise<string> {
        let envelope: CreateMenuEnvelope;
        try {
            const response = await this.client.execute<CreateMenuResponse>({
                query: CREATE_MENU,
                variables: {
                    input: { title: input.title, slug: input.slug, language: input.language }
                }
            });
            envelope = response.navigationMenus.createMenu;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not create the menu.",
                data: null
            });
        }

        if (envelope.error || !envelope.data) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not create the menu.",
                data: envelope.error?.data ?? null
            });
        }

        return envelope.data.menu.menuId;
    }
}

export const CreateMenuGateway = GatewayAbstraction.createImplementation({
    implementation: CreateMenuGatewayImpl,
    dependencies: [MainGraphQLClient]
});
