import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { ApiKey } from "../../types.js";
import { UpdateApiKeyGateway as GatewayAbstraction } from "./abstractions.js";
import { type IUpdateApiKeyData } from "./abstractions.js";

const UPDATE_API_KEY = /* GraphQL */ `
    mutation UpdateApiKey($id: ID!, $data: SecurityApiKeyInput!) {
        security {
            apiKey: updateApiKey(id: $id, data: $data) {
                data {
                    id
                    name
                    slug
                    description
                    token
                    permissions
                    createdOn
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

interface UpdateApiKeyResponse {
    security: {
        apiKey: GraphQLResponseEnvelope<ApiKey | null>;
    };
}

class UpdateApiKeyGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string, data: IUpdateApiKeyData): GatewayAbstraction.Return {
        const { data: apiKey } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateApiKeyResponse>({
                query: UPDATE_API_KEY,
                variables: { id, data }
            });
            return response.security.apiKey;
        });

        if (!apiKey) {
            throw new GatewayError({ message: "Failed to update API key." });
        }

        return apiKey;
    }
}

export const UpdateApiKeyGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateApiKeyGatewayImpl,
    dependencies: [MainGraphQLClient]
});
