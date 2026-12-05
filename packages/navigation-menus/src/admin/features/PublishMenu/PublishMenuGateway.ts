import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import type { MenuEditToken, MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import { PublishMenuGateway as GatewayAbstraction } from "./abstractions.js";

const PUBLISH_MENU = /* GraphQL */ `
    mutation PublishMenu($revisionId: ID!, $token: NavigationMenuEditTokenInput!) {
        navigationMenus {
            publishMenu(revisionId: $revisionId, token: $token) {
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

interface PublishMenuErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface PublishMenuEnvelope {
    data: MenuWriteResult | null;
    error: PublishMenuErrorEnvelope | null;
}

interface PublishMenuNavigationMenus {
    publishMenu: PublishMenuEnvelope;
}

interface PublishMenuResponse {
    navigationMenus: PublishMenuNavigationMenus;
}

class PublishMenuGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(revisionId: string, token: MenuEditToken): Promise<MenuWriteResult> {
        let envelope: PublishMenuEnvelope;
        try {
            const response = await this.client.execute<PublishMenuResponse>({
                query: PUBLISH_MENU,
                variables: { revisionId, token }
            });
            envelope = response.navigationMenus.publishMenu;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not publish the menu.",
                data: null
            });
        }

        if (envelope.error || !envelope.data) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not publish the menu.",
                data: envelope.error?.data ?? null
            });
        }

        return envelope.data;
    }
}

export const PublishMenuGateway = GatewayAbstraction.createImplementation({
    implementation: PublishMenuGatewayImpl,
    dependencies: [MainGraphQLClient]
});
