import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { RetryMenuGroupDuplicateGateway as GatewayAbstraction } from "./abstractions/index.js";

const RETRY_MENU_GROUP_DUPLICATE = /* GraphQL */ `
    mutation RetryMenuGroupDuplicate($groupId: ID!) {
        navigationMenus {
            retryMenuGroupDuplicate(groupId: $groupId) {
                data
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

interface RetryMenuGroupDuplicateEnvelope {
    data: boolean | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface RetryMenuGroupDuplicateNavigationMenus {
    retryMenuGroupDuplicate: RetryMenuGroupDuplicateEnvelope;
}

interface RetryMenuGroupDuplicateResponse {
    navigationMenus: RetryMenuGroupDuplicateNavigationMenus;
}

class RetryMenuGroupDuplicateGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(groupId: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<RetryMenuGroupDuplicateResponse>({
                query: RETRY_MENU_GROUP_DUPLICATE,
                variables: { groupId }
            });
            return response.navigationMenus.retryMenuGroupDuplicate;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not retry the duplicate." });
        }
    }
}

export const RetryMenuGroupDuplicateGateway = GatewayAbstraction.createImplementation({
    implementation: RetryMenuGroupDuplicateGatewayImpl,
    dependencies: [MainGraphQLClient]
});
