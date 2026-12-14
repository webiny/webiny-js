import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { DeleteApiKeyGateway as GatewayAbstraction } from "./abstractions.js";

const DELETE_API_KEY = /* GraphQL */ `
    mutation DeleteApiKey($id: ID!) {
        security {
            deleteApiKey(id: $id) {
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

interface DeleteApiKeyResponse {
    security: {
        deleteApiKey: GraphQLResponseEnvelope<boolean | null>;
    };
}

class DeleteApiKeyGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DeleteApiKeyResponse>({
                query: DELETE_API_KEY,
                variables: { id }
            });
            return response.security.deleteApiKey;
        });
    }
}

export const DeleteApiKeyGateway = GatewayAbstraction.createImplementation({
    implementation: DeleteApiKeyGatewayImpl,
    dependencies: [MainGraphQLClient]
});
