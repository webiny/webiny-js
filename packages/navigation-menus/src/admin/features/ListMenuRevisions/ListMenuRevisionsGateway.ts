import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";
import { ListMenuRevisionsGateway as GatewayAbstraction } from "./abstractions/index.js";

const LIST_MENU_REVISIONS = /* GraphQL */ `
    query ListMenuRevisions($menuId: ID!) {
        navigationMenus {
            listMenuRevisions(menuId: $menuId) {
                data {
                    id
                    version
                    status
                    savedOn
                    savedBy {
                        id
                        displayName
                        type
                    }
                    bySync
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

interface ListMenuRevisionsEnvelope {
    data: MenuRevisionItem[] | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface ListMenuRevisionsNavigationMenus {
    listMenuRevisions: ListMenuRevisionsEnvelope;
}

interface ListMenuRevisionsResponse {
    navigationMenus: ListMenuRevisionsNavigationMenus;
}

class ListMenuRevisionsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListMenuRevisionsResponse>({
                query: LIST_MENU_REVISIONS,
                variables: { menuId }
            });
            return response.navigationMenus.listMenuRevisions;
        });

        return data;
    }
}

export const ListMenuRevisionsGateway = GatewayAbstraction.createImplementation({
    implementation: ListMenuRevisionsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
