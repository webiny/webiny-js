import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import { MENU_GROUP_SELECTION } from "~/admin/features/GetMenu/menuGroupSelection.js";
import { ChangeMenuSlugGateway as GatewayAbstraction } from "./abstractions/index.js";

const CHANGE_MENU_SLUG = /* GraphQL */ `
    mutation ChangeMenuSlug($groupId: ID!, $slug: String!) {
        navigationMenus {
            changeMenuSlug(groupId: $groupId, slug: $slug) {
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

interface ChangeMenuSlugEnvelope {
    data: MenuGroupData | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface ChangeMenuSlugNavigationMenus {
    changeMenuSlug: ChangeMenuSlugEnvelope;
}

interface ChangeMenuSlugResponse {
    navigationMenus: ChangeMenuSlugNavigationMenus;
}

class ChangeMenuSlugGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(groupId: string, slug: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ChangeMenuSlugResponse>({
                query: CHANGE_MENU_SLUG,
                variables: { groupId, slug }
            });
            return response.navigationMenus.changeMenuSlug;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not change the identifier." });
        }

        return data;
    }
}

export const ChangeMenuSlugGateway = GatewayAbstraction.createImplementation({
    implementation: ChangeMenuSlugGatewayImpl,
    dependencies: [MainGraphQLClient]
});
