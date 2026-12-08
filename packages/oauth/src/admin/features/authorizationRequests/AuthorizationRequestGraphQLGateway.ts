import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { AuthorizationDecisionDto } from "~/admin/domain/types.js";
import type { AuthorizationRequestDto } from "~/admin/domain/types.js";
import type { ConsentClientDto } from "~/admin/domain/types.js";
import { AuthorizationRequestGateway as GatewayAbstraction } from "./abstractions.js";

const ERROR_FIELDS = /* GraphQL */ `
    error {
        code
        message
        data
    }
`;

const GET_AUTHORIZATION_REQUEST = /* GraphQL */ `
    query OAuthGetAuthorizationRequest($id: ID!) {
        oauth {
            getAuthorizationRequest(id: $id) {
                data {
                    id
                    clientId
                    clientName
                    clientRegistration
                    clientLogoUri
                    clientUri
                    redirectHost
                    tenant {
                        id
                        name
                    }
                    tenants {
                        id
                        name
                    }
                    expiresAt
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

// Answers without a sign-in, for the sign-in screen.
const GET_AUTHORIZATION_REQUEST_CLIENT = /* GraphQL */ `
    query OAuthGetAuthorizationRequestClient($id: ID!) {
        oauth {
            getAuthorizationRequestClient(id: $id) {
                data {
                    clientId
                    clientName
                    clientRegistration
                    clientLogoUri
                    clientUri
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const APPROVE_AUTHORIZATION_REQUEST = /* GraphQL */ `
    mutation OAuthApproveAuthorizationRequest($id: ID!, $tenants: [ID!]!) {
        oauth {
            approveAuthorizationRequest(id: $id, tenants: $tenants) {
                data {
                    redirectUrl
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const DENY_AUTHORIZATION_REQUEST = /* GraphQL */ `
    mutation OAuthDenyAuthorizationRequest($id: ID!) {
        oauth {
            denyAuthorizationRequest(id: $id) {
                data {
                    redirectUrl
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

interface GetResponse {
    oauth: {
        getAuthorizationRequest: GraphQLResponseEnvelope<AuthorizationRequestDto | null>;
    };
}

interface GetClientResponse {
    oauth: {
        getAuthorizationRequestClient: GraphQLResponseEnvelope<ConsentClientDto | null>;
    };
}

interface ApproveResponse {
    oauth: {
        approveAuthorizationRequest: GraphQLResponseEnvelope<AuthorizationDecisionDto>;
    };
}

interface DenyResponse {
    oauth: {
        denyAuthorizationRequest: GraphQLResponseEnvelope<AuthorizationDecisionDto>;
    };
}

class AuthorizationRequestGraphQLGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async get(id: string): Promise<AuthorizationRequestDto | null> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetResponse>({
                query: GET_AUTHORIZATION_REQUEST,
                variables: { id }
            });
            return response.oauth.getAuthorizationRequest;
        });
        return data;
    }

    async getClient(id: string): Promise<ConsentClientDto | null> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetClientResponse>({
                query: GET_AUTHORIZATION_REQUEST_CLIENT,
                variables: { id }
            });
            return response.oauth.getAuthorizationRequestClient;
        });
        return data;
    }

    async approve(id: string, tenants: string[]): Promise<AuthorizationDecisionDto> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ApproveResponse>({
                query: APPROVE_AUTHORIZATION_REQUEST,
                variables: { id, tenants }
            });
            return response.oauth.approveAuthorizationRequest;
        });
        return data;
    }

    async deny(id: string): Promise<AuthorizationDecisionDto> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DenyResponse>({
                query: DENY_AUTHORIZATION_REQUEST,
                variables: { id }
            });
            return response.oauth.denyAuthorizationRequest;
        });
        return data;
    }
}

export const AuthorizationRequestGraphQLGateway = GatewayAbstraction.createImplementation({
    implementation: AuthorizationRequestGraphQLGatewayImpl,
    dependencies: [MainGraphQLClient]
});
