import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";
import { ListMenuRevisionsGateway as GatewayAbstraction } from "./abstractions.js";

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

interface ListMenuRevisionsErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface ListMenuRevisionsEnvelope {
    data: MenuRevisionItem[] | null;
    error: ListMenuRevisionsErrorEnvelope | null;
}

interface ListMenuRevisionsNavigationMenus {
    listMenuRevisions: ListMenuRevisionsEnvelope;
}

interface ListMenuRevisionsResponse {
    navigationMenus: ListMenuRevisionsNavigationMenus;
}

class ListMenuRevisionsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string): Promise<MenuRevisionItem[]> {
        let envelope: ListMenuRevisionsEnvelope;
        try {
            const response = await this.client.execute<ListMenuRevisionsResponse>({
                query: LIST_MENU_REVISIONS,
                variables: { menuId }
            });
            envelope = response.navigationMenus.listMenuRevisions;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not load the revisions.",
                data: null
            });
        }

        if (envelope.error || envelope.data === null) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not load the revisions.",
                data: envelope.error?.data ?? null
            });
        }

        return envelope.data;
    }
}

export const ListMenuRevisionsGateway = GatewayAbstraction.createImplementation({
    implementation: ListMenuRevisionsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
