import { MENU_REVISION_SELECTION } from "~/admin/features/GetMenu/menuRevisionSelection.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import { CreateMenuCopyGateway as GatewayAbstraction } from "./abstractions/index.js";
import type { CreateMenuCopyInput } from "./abstractions/index.js";

const CREATE_MENU_COPY = /* GraphQL */ `
    mutation CreateMenuCopy($input: NavigationMenuCopyInput!) {
        navigationMenus {
            createMenuCopy(input: $input) {
                data {
                    menu {
                        ${MENU_REVISION_SELECTION}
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

interface CreateMenuCopyEnvelope {
    data: Omit<MenuWriteResult, "warnings"> | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface CreateMenuCopyNavigationMenus {
    createMenuCopy: CreateMenuCopyEnvelope;
}

interface CreateMenuCopyResponse {
    navigationMenus: CreateMenuCopyNavigationMenus;
}

class CreateMenuCopyGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(input: CreateMenuCopyInput): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<CreateMenuCopyResponse>({
                query: CREATE_MENU_COPY,
                variables: { input }
            });
            return response.navigationMenus.createMenuCopy;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not create the language copy." });
        }

        return { ...data, warnings: [] };
    }
}

export const CreateMenuCopyGateway = GatewayAbstraction.createImplementation({
    implementation: CreateMenuCopyGatewayImpl,
    dependencies: [MainGraphQLClient]
});
