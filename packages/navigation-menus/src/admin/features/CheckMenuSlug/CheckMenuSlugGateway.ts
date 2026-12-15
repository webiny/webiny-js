import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CheckMenuSlugGateway as GatewayAbstraction } from "./abstractions/index.js";

const CHECK_MENU_SLUG = /* GraphQL */ `
    query CheckMenuSlug($slug: String!, $groupId: ID) {
        navigationMenus {
            checkMenuSlug(slug: $slug, groupId: $groupId) {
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
    error: GraphQLResponseEnvelopeError | null;
}

interface CheckMenuSlugNavigationMenus {
    checkMenuSlug: CheckMenuSlugEnvelope;
}

interface CheckMenuSlugResponse {
    navigationMenus: CheckMenuSlugNavigationMenus;
}

class CheckMenuSlugGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(slug: string, groupId?: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<CheckMenuSlugResponse>({
                query: CHECK_MENU_SLUG,
                variables: groupId ? { slug, groupId } : { slug }
            });
            return response.navigationMenus.checkMenuSlug;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not check the identifier." });
        }

        return {
            available: data.available,
            takenByTitle: data.takenBy?.title ?? null
        };
    }
}

export const CheckMenuSlugGateway = GatewayAbstraction.createImplementation({
    implementation: CheckMenuSlugGatewayImpl,
    dependencies: [MainGraphQLClient]
});
