import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { DeviceAuthorizationDecisionDto } from "~/admin/domain/types.js";
import type { DeviceAuthorizationDto } from "~/admin/domain/types.js";
import { DeviceAuthorizationGateway as GatewayAbstraction } from "./abstractions.js";

const ERROR_FIELDS = /* GraphQL */ `
    error {
        code
        message
        data
    }
`;

const GET_DEVICE_AUTHORIZATION = /* GraphQL */ `
    query OAuthGetDeviceAuthorization($userCode: String!) {
        oauth {
            getDeviceAuthorization(userCode: $userCode) {
                data {
                    userCode
                    clientId
                    clientName
                    clientRegistration
                    clientLogoUri
                    clientUri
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

const APPROVE_DEVICE_AUTHORIZATION = /* GraphQL */ `
    mutation OAuthApproveDeviceAuthorization($userCode: String!, $tenants: [ID!]!) {
        oauth {
            approveDeviceAuthorization(userCode: $userCode, tenants: $tenants) {
                data {
                    userCode
                    status
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const DENY_DEVICE_AUTHORIZATION = /* GraphQL */ `
    mutation OAuthDenyDeviceAuthorization($userCode: String!) {
        oauth {
            denyDeviceAuthorization(userCode: $userCode) {
                data {
                    userCode
                    status
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

interface GetResponse {
    oauth: {
        getDeviceAuthorization: GraphQLResponseEnvelope<DeviceAuthorizationDto | null>;
    };
}

interface ApproveResponse {
    oauth: {
        approveDeviceAuthorization: GraphQLResponseEnvelope<DeviceAuthorizationDecisionDto>;
    };
}

interface DenyResponse {
    oauth: {
        denyDeviceAuthorization: GraphQLResponseEnvelope<DeviceAuthorizationDecisionDto>;
    };
}

class DeviceAuthorizationGraphQLGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async get(userCode: string): Promise<DeviceAuthorizationDto | null> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetResponse>({
                query: GET_DEVICE_AUTHORIZATION,
                variables: { userCode }
            });
            return response.oauth.getDeviceAuthorization;
        });
        return data;
    }

    async approve(userCode: string, tenants: string[]): Promise<DeviceAuthorizationDecisionDto> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ApproveResponse>({
                query: APPROVE_DEVICE_AUTHORIZATION,
                variables: { userCode, tenants }
            });
            return response.oauth.approveDeviceAuthorization;
        });
        return data;
    }

    async deny(userCode: string): Promise<DeviceAuthorizationDecisionDto> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DenyResponse>({
                query: DENY_DEVICE_AUTHORIZATION,
                variables: { userCode }
            });
            return response.oauth.denyDeviceAuthorization;
        });
        return data;
    }
}

export const DeviceAuthorizationGraphQLGateway = GatewayAbstraction.createImplementation({
    implementation: DeviceAuthorizationGraphQLGatewayImpl,
    dependencies: [MainGraphQLClient]
});
