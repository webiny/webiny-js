import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { ApiKey } from "../../types.js";
import { GetApiKeyGateway as GatewayAbstraction } from "./abstractions.js";

const GET_API_KEY = /* GraphQL */ `
    query GetApiKey($id: ID!) {
        security {
            apiKey: getApiKey(id: $id) {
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

interface GetApiKeyResponse {
    security: {
        apiKey: GraphQLResponseEnvelope<ApiKey | null>;
    };
}

class GetApiKeyGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetApiKeyResponse>({
                query: GET_API_KEY,
                variables: { id }
            });
            return response.security.apiKey;
        });
        return data;
    }
}

export const GetApiKeyGateway = GatewayAbstraction.createImplementation({
    implementation: GetApiKeyGatewayImpl,
    dependencies: [MainGraphQLClient]
});
