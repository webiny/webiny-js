import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { ErrorResponse, Response } from "@webiny/api-graphql";
import { ApproveAuthorizationRequestUseCase } from "~/api/features/consent/abstractions.js";
import { ApproveDeviceAuthorizationUseCase } from "~/api/features/consent/abstractions.js";
import { DenyAuthorizationRequestUseCase } from "~/api/features/consent/abstractions.js";
import { DenyDeviceAuthorizationUseCase } from "~/api/features/consent/abstractions.js";
import { GetAuthorizationRequestUseCase } from "~/api/features/consent/abstractions.js";
import { GetAuthorizationRequestClientUseCase } from "~/api/features/consent/abstractions.js";
import { GetDeviceAuthorizationUseCase } from "~/api/features/consent/abstractions.js";
import { GetCurrentSessionUseCase } from "~/api/features/session/abstractions.js";
import { ListConnectionEndpointsUseCase } from "~/api/features/connections/abstractions.js";
import { ListMyConnectionsUseCase } from "~/api/features/connections/abstractions.js";
import { ListTenantConnectionsUseCase } from "~/api/features/connections/abstractions.js";
import { RevokeMyConnectionUseCase } from "~/api/features/connections/abstractions.js";
import { RevokeTenantConnectionUseCase } from "~/api/features/connections/abstractions.js";

interface IdArgs {
    id: string;
}

interface UserCodeArgs {
    userCode: string;
}

interface ApproveArgs {
    id: string;
    tenants: string[];
}

interface ApproveDeviceArgs {
    userCode: string;
    tenants: string[];
}

/**
 * What Admin's consent screens and a client's "who am I" use, on `/graphql`. Approving and denying
 * need a person signed in to Admin with the project's IdP; approving names the tenants the grant
 * covers, each one the user can use. Only
 * `getAuthorizationRequestClient` answers without a sign-in, and only with who is asking.
 *
 * Connected apps: a user lists and revokes their own connections; whoever holds `oauth.connection`
 * in a tenant lists the connections covering it and takes that tenant off them.
 */
class OAuthSchemaImpl implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("oauth/OAuthSchema");

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            type OAuthError {
                code: String
                message: String
                data: JSON
            }

            type OAuthTenant {
                id: ID!
                name: String!
            }

            type OAuthAuthorizationRequest {
                id: ID!
                clientId: String!
                clientName: String!
                clientRegistration: String!
                clientLogoUri: String
                clientUri: String
                redirectHost: String!
                tenant: OAuthTenant!
                tenants: [OAuthTenant!]!
                expiresAt: String!
            }

            type OAuthAuthorizationRequestResponse {
                data: OAuthAuthorizationRequest
                error: OAuthError
            }

            type OAuthAuthorizationRequestClient {
                clientId: String!
                clientName: String!
                clientRegistration: String!
                clientLogoUri: String
                clientUri: String
            }

            type OAuthAuthorizationRequestClientResponse {
                data: OAuthAuthorizationRequestClient
                error: OAuthError
            }

            type OAuthAuthorizationDecision {
                redirectUrl: String!
            }

            type OAuthAuthorizationDecisionResponse {
                data: OAuthAuthorizationDecision
                error: OAuthError
            }

            type OAuthDeviceAuthorization {
                userCode: String!
                clientId: String!
                clientName: String!
                clientRegistration: String!
                clientLogoUri: String
                clientUri: String
                tenant: OAuthTenant!
                tenants: [OAuthTenant!]!
                expiresAt: String!
            }

            type OAuthDeviceAuthorizationResponse {
                data: OAuthDeviceAuthorization
                error: OAuthError
            }

            type OAuthDeviceAuthorizationDecision {
                userCode: String!
                status: String!
            }

            type OAuthDeviceAuthorizationDecisionResponse {
                data: OAuthDeviceAuthorizationDecision
                error: OAuthError
            }

            type OAuthSessionIdentity {
                id: ID!
                displayName: String!
                email: String
            }

            type OAuthSessionClient {
                id: ID!
                name: String!
            }

            type OAuthSessionGrant {
                id: ID!
                createdAt: String!
                expiresAt: String!
            }

            type OAuthSession {
                identity: OAuthSessionIdentity!
                tenant: OAuthTenant!
                tenants: [OAuthTenant!]!
                client: OAuthSessionClient
                grant: OAuthSessionGrant
            }

            type OAuthSessionResponse {
                data: OAuthSession
                error: OAuthError
            }

            type OAuthConnectionUser {
                id: ID!
                displayName: String!
                email: String
            }

            type OAuthConnection {
                id: ID!
                clientId: String!
                clientName: String!
                redirectHost: String
                user: OAuthConnectionUser!
                tenants: [OAuthTenant!]!
                createdAt: String!
                lastUsedAt: String
                expiresAt: String!
            }

            type OAuthConnectionListResponse {
                data: [OAuthConnection!]
                error: OAuthError
            }

            type OAuthConnectionRevocation {
                id: ID!
                # "revoked": the connection ended; "removed": it still covers other tenants.
                result: String!
            }

            type OAuthConnectionRevocationResponse {
                data: OAuthConnectionRevocation
                error: OAuthError
            }

            type OAuthConnectionEndpoint {
                name: String!
                url: String!
            }

            type OAuthConnectionEndpointListResponse {
                data: [OAuthConnectionEndpoint!]
                error: OAuthError
            }

            type OAuthQuery {
                listMyConnections: OAuthConnectionListResponse!
                listTenantConnections: OAuthConnectionListResponse!
                listConnectionEndpoints: OAuthConnectionEndpointListResponse!
                getAuthorizationRequest(id: ID!): OAuthAuthorizationRequestResponse!
                # Needs no sign-in: only who is asking, for Admin's sign-in screen.
                getAuthorizationRequestClient(id: ID!): OAuthAuthorizationRequestClientResponse!
                getDeviceAuthorization(userCode: String!): OAuthDeviceAuthorizationResponse!
                getCurrentSession: OAuthSessionResponse!
            }

            type OAuthMutation {
                revokeMyConnection(id: ID!): OAuthConnectionRevocationResponse!
                revokeTenantConnection(id: ID!): OAuthConnectionRevocationResponse!
                approveAuthorizationRequest(
                    id: ID!
                    tenants: [ID!]!
                ): OAuthAuthorizationDecisionResponse!
                denyAuthorizationRequest(id: ID!): OAuthAuthorizationDecisionResponse!
                approveDeviceAuthorization(
                    userCode: String!
                    tenants: [ID!]!
                ): OAuthDeviceAuthorizationDecisionResponse!
                denyDeviceAuthorization(
                    userCode: String!
                ): OAuthDeviceAuthorizationDecisionResponse!
            }

            extend type Query {
                oauth: OAuthQuery!
            }

            extend type Mutation {
                oauth: OAuthMutation!
            }
        `);

        builder.addResolver({
            path: "Query.oauth",
            dependencies: [],
            resolver: () => () => ({})
        });

        builder.addResolver({
            path: "Mutation.oauth",
            dependencies: [],
            resolver: () => () => ({})
        });

        builder.addResolver<IdArgs>({
            path: "OAuthQuery.getAuthorizationRequest",
            dependencies: [GetAuthorizationRequestUseCase],
            resolver: (useCase: GetAuthorizationRequestUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await useCase.execute(args.id);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<IdArgs>({
            path: "OAuthQuery.getAuthorizationRequestClient",
            dependencies: [GetAuthorizationRequestClientUseCase],
            resolver: (useCase: GetAuthorizationRequestClientUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await useCase.execute(args.id);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<UserCodeArgs>({
            path: "OAuthQuery.getDeviceAuthorization",
            dependencies: [GetDeviceAuthorizationUseCase],
            resolver: (useCase: GetDeviceAuthorizationUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await useCase.execute(args.userCode);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver({
            path: "OAuthQuery.getCurrentSession",
            dependencies: [GetCurrentSessionUseCase],
            resolver: (useCase: GetCurrentSessionUseCase.Interface) => {
                return async () => {
                    const result = await useCase.execute();
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<ApproveArgs>({
            path: "OAuthMutation.approveAuthorizationRequest",
            dependencies: [ApproveAuthorizationRequestUseCase],
            resolver: (useCase: ApproveAuthorizationRequestUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await useCase.execute(args.id, args.tenants);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<IdArgs>({
            path: "OAuthMutation.denyAuthorizationRequest",
            dependencies: [DenyAuthorizationRequestUseCase],
            resolver: (useCase: DenyAuthorizationRequestUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await useCase.execute(args.id);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<ApproveDeviceArgs>({
            path: "OAuthMutation.approveDeviceAuthorization",
            dependencies: [ApproveDeviceAuthorizationUseCase],
            resolver: (useCase: ApproveDeviceAuthorizationUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await useCase.execute(args.userCode, args.tenants);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<UserCodeArgs>({
            path: "OAuthMutation.denyDeviceAuthorization",
            dependencies: [DenyDeviceAuthorizationUseCase],
            resolver: (useCase: DenyDeviceAuthorizationUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await useCase.execute(args.userCode);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver({
            path: "OAuthQuery.listMyConnections",
            dependencies: [ListMyConnectionsUseCase],
            resolver: (useCase: ListMyConnectionsUseCase.Interface) => {
                return async () => {
                    const result = await useCase.execute();
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver({
            path: "OAuthQuery.listTenantConnections",
            dependencies: [ListTenantConnectionsUseCase],
            resolver: (useCase: ListTenantConnectionsUseCase.Interface) => {
                return async () => {
                    const result = await useCase.execute();
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver({
            path: "OAuthQuery.listConnectionEndpoints",
            dependencies: [ListConnectionEndpointsUseCase],
            resolver: (useCase: ListConnectionEndpointsUseCase.Interface) => {
                return async ({ context }) => {
                    // The issuer falls back to the URL the request came in on.
                    const headers = context?.request?.headers ?? {};
                    const result = await useCase.execute({ headers });
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<IdArgs>({
            path: "OAuthMutation.revokeMyConnection",
            dependencies: [RevokeMyConnectionUseCase],
            resolver: (useCase: RevokeMyConnectionUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await useCase.execute(args.id);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<IdArgs>({
            path: "OAuthMutation.revokeTenantConnection",
            dependencies: [RevokeTenantConnectionUseCase],
            resolver: (useCase: RevokeTenantConnectionUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await useCase.execute(args.id);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        return builder;
    }
}

export const OAuthSchema = GraphQLSchemaFactory.createImplementation({
    implementation: OAuthSchemaImpl,
    dependencies: []
});
