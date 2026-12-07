import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { AuthorizationDecisionDto } from "~/admin/domain/types.js";
import type { AuthorizationRequestDto } from "~/admin/domain/types.js";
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

const APPROVE_AUTHORIZATION_REQUEST = /* GraphQL */ `
    mutation OAuthApproveAuthorizationRequest($id: ID!) {
        oauth {
            approveAuthorizationRequest(id: $id) {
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

    async approve(id: string): Promise<AuthorizationDecisionDto> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ApproveResponse>({
                query: APPROVE_AUTHORIZATION_REQUEST,
                variables: { id }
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
