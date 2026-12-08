import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { ApiKey } from "../../types.js";
import { CreateApiKeyGateway as GatewayAbstraction } from "./abstractions.js";
import { type ICreateApiKeyData } from "./abstractions.js";

const CREATE_API_KEY = /* GraphQL */ `
    mutation CreateApiKey($data: SecurityApiKeyInput!) {
        security {
            apiKey: createApiKey(data: $data) {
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

interface CreateApiKeyResponse {
    security: {
        apiKey: GraphQLResponseEnvelope<ApiKey | null>;
    };
}

class CreateApiKeyGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(data: ICreateApiKeyData): GatewayAbstraction.Return {
        const { data: apiKey } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<CreateApiKeyResponse>({
                query: CREATE_API_KEY,
                variables: { data }
            });
            return response.security.apiKey;
        });

        if (!apiKey) {
            throw new GatewayError({ message: "Failed to create API key." });
        }

        return apiKey;
    }
}

export const CreateApiKeyGateway = GatewayAbstraction.createImplementation({
    implementation: CreateApiKeyGatewayImpl,
    dependencies: [MainGraphQLClient]
});
