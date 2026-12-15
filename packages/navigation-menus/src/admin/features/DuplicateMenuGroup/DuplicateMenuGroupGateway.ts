import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import { MENU_GROUP_SELECTION } from "~/admin/features/GetMenu/menuGroupSelection.js";
import type { DuplicateMenuGroupInput } from "./abstractions/index.js";
import { DuplicateMenuGroupGateway as GatewayAbstraction } from "./abstractions/index.js";

const DUPLICATE_MENU_GROUP = /* GraphQL */ `
    mutation DuplicateMenuGroup($menuId: ID!, $slug: String!, $title: String!) {
        navigationMenus {
            duplicateMenuGroup(menuId: $menuId, slug: $slug, title: $title) {
                data {
                    ${MENU_GROUP_SELECTION}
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

interface DuplicateMenuGroupEnvelope {
    data: MenuGroupData | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface DuplicateMenuGroupNavigationMenus {
    duplicateMenuGroup: DuplicateMenuGroupEnvelope;
}

interface DuplicateMenuGroupResponse {
    navigationMenus: DuplicateMenuGroupNavigationMenus;
}

class DuplicateMenuGroupGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(input: DuplicateMenuGroupInput): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DuplicateMenuGroupResponse>({
                query: DUPLICATE_MENU_GROUP,
                variables: { menuId: input.menuId, slug: input.slug, title: input.title }
            });
            return response.navigationMenus.duplicateMenuGroup;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not duplicate the menu." });
        }

        return data;
    }
}

export const DuplicateMenuGroupGateway = GatewayAbstraction.createImplementation({
    implementation: DuplicateMenuGroupGatewayImpl,
    dependencies: [MainGraphQLClient]
});
