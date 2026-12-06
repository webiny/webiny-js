import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { ApiKey } from "../../types.js";
import { ListApiKeysGateway as GatewayAbstraction } from "./abstractions.js";

const API_KEY_FIELDS = `
    id
    name
    slug
    description
    token
    permissions
    createdOn
`;

const LIST_API_KEYS = /* GraphQL */ `
    query ListApiKeys {
        security {
            apiKeys: listApiKeys {
                data {
                    ${API_KEY_FIELDS}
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

interface ListApiKeysResponse {
    security: {
        apiKeys: GraphQLResponseEnvelope<ApiKey[] | null>;
    };
}

class ListApiKeysGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListApiKeysResponse>({
                query: LIST_API_KEYS
            });
            return response.security.apiKeys;
        });

        return { data: data ?? [] };
    }
}

export const ListApiKeysGateway = GatewayAbstraction.createImplementation({
    implementation: ListApiKeysGatewayImpl,
    dependencies: [MainGraphQLClient]
});
