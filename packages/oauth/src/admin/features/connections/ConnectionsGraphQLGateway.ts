import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { ConnectionDto } from "~/admin/domain/types.js";
import type { ConnectionEndpointDto } from "~/admin/domain/types.js";
import type { ConnectionRevocationDto } from "~/admin/domain/types.js";
import { ConnectionsGateway as GatewayAbstraction } from "./abstractions.js";

const ERROR_FIELDS = /* GraphQL */ `
    error {
        code
        message
        data
    }
`;

const CONNECTION_FIELDS = /* GraphQL */ `
    id
    clientId
    clientName
    redirectHost
    user {
        id
        displayName
        email
    }
    tenants {
        id
        name
    }
    createdAt
    lastUsedAt
    expiresAt
`;

const LIST_MY_CONNECTIONS = /* GraphQL */ `
    query OAuthListMyConnections {
        oauth {
            listMyConnections {
                data {
                    ${CONNECTION_FIELDS}
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const LIST_TENANT_CONNECTIONS = /* GraphQL */ `
    query OAuthListTenantConnections {
        oauth {
            listTenantConnections {
                data {
                    ${CONNECTION_FIELDS}
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const LIST_CONNECTION_ENDPOINTS = /* GraphQL */ `
    query OAuthListConnectionEndpoints {
        oauth {
            listConnectionEndpoints {
                data {
                    name
                    url
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const REVOKE_MY_CONNECTION = /* GraphQL */ `
    mutation OAuthRevokeMyConnection($id: ID!) {
        oauth {
            revokeMyConnection(id: $id) {
                data {
                    id
                    result
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const REVOKE_TENANT_CONNECTION = /* GraphQL */ `
    mutation OAuthRevokeTenantConnection($id: ID!) {
        oauth {
            revokeTenantConnection(id: $id) {
                data {
                    id
                    result
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

type Envelope<T> = GraphQLResponseEnvelope<T>;

interface ListMineResponse {
    oauth: { listMyConnections: Envelope<ConnectionDto[]> };
}

interface ListTenantResponse {
    oauth: { listTenantConnections: Envelope<ConnectionDto[]> };
}

interface ListEndpointsResponse {
    oauth: { listConnectionEndpoints: Envelope<ConnectionEndpointDto[]> };
}

interface RevokeMineResponse {
    oauth: { revokeMyConnection: Envelope<ConnectionRevocationDto> };
}

interface RevokeTenantResponse {
    oauth: { revokeTenantConnection: Envelope<ConnectionRevocationDto> };
}

class ConnectionsGraphQLGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async listMine(): Promise<ConnectionDto[]> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListMineResponse>({
                query: LIST_MY_CONNECTIONS
            });
            return response.oauth.listMyConnections;
        });
        return data ?? [];
    }

    async revokeMine(id: string): Promise<ConnectionRevocationDto> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<RevokeMineResponse>({
                query: REVOKE_MY_CONNECTION,
                variables: { id }
            });
            return response.oauth.revokeMyConnection;
        });
        return data;
    }

    async listTenant(): Promise<ConnectionDto[]> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListTenantResponse>({
                query: LIST_TENANT_CONNECTIONS
            });
            return response.oauth.listTenantConnections;
        });
        return data ?? [];
    }

    async revokeTenant(id: string): Promise<ConnectionRevocationDto> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<RevokeTenantResponse>({
                query: REVOKE_TENANT_CONNECTION,
                variables: { id }
            });
            return response.oauth.revokeTenantConnection;
        });
        return data;
    }

    async listEndpoints(): Promise<ConnectionEndpointDto[]> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListEndpointsResponse>({
                query: LIST_CONNECTION_ENDPOINTS
            });
            return response.oauth.listConnectionEndpoints;
        });
        return data ?? [];
    }
}

export const ConnectionsGraphQLGateway = GatewayAbstraction.createImplementation({
    implementation: ConnectionsGraphQLGatewayImpl,
    dependencies: [MainGraphQLClient]
});
