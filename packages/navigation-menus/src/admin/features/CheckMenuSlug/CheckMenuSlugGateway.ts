import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import { CheckMenuSlugGateway as GatewayAbstraction } from "./abstractions.js";
import type { MenuSlugCheck } from "./abstractions.js";

const CHECK_MENU_SLUG = /* GraphQL */ `
    query CheckMenuSlug($slug: String!) {
        navigationMenus {
            checkMenuSlug(slug: $slug) {
                data {
                    available
                    takenBy {
                        groupId
                        rootMenuId
                        title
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

interface CheckMenuSlugErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface MenuSlugOwner {
    groupId: string;
    rootMenuId: string;
    title: string;
}

interface CheckMenuSlugData {
    available: boolean;
    takenBy: MenuSlugOwner | null;
}

interface CheckMenuSlugEnvelope {
    data: CheckMenuSlugData | null;
    error: CheckMenuSlugErrorEnvelope | null;
}

interface CheckMenuSlugNavigationMenus {
    checkMenuSlug: CheckMenuSlugEnvelope;
}

interface CheckMenuSlugResponse {
    navigationMenus: CheckMenuSlugNavigationMenus;
}

class CheckMenuSlugGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(slug: string): Promise<MenuSlugCheck> {
        let envelope: CheckMenuSlugEnvelope;
        try {
            const response = await this.client.execute<CheckMenuSlugResponse>({
                query: CHECK_MENU_SLUG,
                variables: { slug }
            });
            envelope = response.navigationMenus.checkMenuSlug;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not check the identifier.",
                data: null
            });
        }

        if (envelope.error || !envelope.data) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not check the identifier.",
                data: envelope.error?.data ?? null
            });
        }

        return {
            available: envelope.data.available,
            takenByTitle: envelope.data.takenBy?.title ?? null
        };
    }
}

export const CheckMenuSlugGateway = GatewayAbstraction.createImplementation({
    implementation: CheckMenuSlugGatewayImpl,
    dependencies: [MainGraphQLClient]
});
