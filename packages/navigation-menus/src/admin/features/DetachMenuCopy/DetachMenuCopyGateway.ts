import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import { MENU_GROUP_SELECTION } from "~/admin/features/GetMenu/menuGroupSelection.js";
import { DetachMenuCopyGateway as GatewayAbstraction } from "./abstractions/index.js";

const DETACH_MENU_COPY = /* GraphQL */ `
    mutation DetachMenuCopy($menuId: ID!, $slug: String!) {
        navigationMenus {
            detachMenuCopy(menuId: $menuId, slug: $slug) {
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

interface DetachMenuCopyEnvelope {
    data: MenuGroupData | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface DetachMenuCopyNavigationMenus {
    detachMenuCopy: DetachMenuCopyEnvelope;
}

interface DetachMenuCopyResponse {
    navigationMenus: DetachMenuCopyNavigationMenus;
}

class DetachMenuCopyGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string, slug: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DetachMenuCopyResponse>({
                query: DETACH_MENU_COPY,
                variables: { menuId, slug }
            });
            return response.navigationMenus.detachMenuCopy;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not detach the language copy." });
        }

        return data;
    }
}

export const DetachMenuCopyGateway = GatewayAbstraction.createImplementation({
    implementation: DetachMenuCopyGatewayImpl,
    dependencies: [MainGraphQLClient]
});
