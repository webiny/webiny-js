import { createFeature } from "@webiny/feature/api";
import { AuthorizationRequestModel } from "~/api/models/AuthorizationRequestModel.js";
import { AuthorizationCodeModel } from "~/api/models/AuthorizationCodeModel.js";
import { GrantModel } from "~/api/models/GrantModel.js";
import { RefreshTokenModel } from "~/api/models/RefreshTokenModel.js";
import { DeviceAuthorizationModel } from "~/api/models/DeviceAuthorizationModel.js";
import { SigningKeyModel } from "~/api/models/SigningKeyModel.js";
import { ClientModel } from "~/api/models/ClientModel.js";
import { BuildParamsOAuthConfig } from "~/api/features/config/BuildParamsOAuthConfig.js";
import { RegisteredOAuthClients } from "~/api/features/clients/RegisteredOAuthClients.js";
import { OAuthClientAuthenticator } from "~/api/features/clients/OAuthClientAuthenticator.js";
import { FetchedClientMetadataDocuments } from "~/api/features/clients/FetchedClientMetadataDocuments.js";
import { HttpsMetadataDocumentFetcher } from "~/api/features/clients/HttpsMetadataDocumentFetcher.js";
import { MemoryClientMetadataDocumentCache } from "~/api/features/clients/MemoryClientMetadataDocumentCache.js";
import { ClientMetadataDocumentCache } from "~/api/features/clients/abstractions.js";
import { ApiOAuthResource } from "~/api/features/resources/ApiOAuthResource.js";
import { RegisteredOAuthResources } from "~/api/features/resources/RegisteredOAuthResources.js";
import { RegisterClientUseCase } from "~/api/features/registration/RegisterClientUseCase.js";
import { RegisterRouteDefinition } from "~/api/routes/RegisterRoute.js";
import { ClientsFeature } from "~/api/features/clients/feature.js";
import { AuthorizationRequestsFeature } from "~/api/features/authorizationRequests/feature.js";
import { AuthorizationCodesFeature } from "~/api/features/authorizationCodes/feature.js";
import { GrantsFeature } from "~/api/features/grants/feature.js";
import { RefreshTokensFeature } from "~/api/features/refreshTokens/feature.js";
import { DeviceAuthorizationsFeature } from "~/api/features/deviceAuthorizations/feature.js";
import { SigningKeysFeature } from "~/api/features/signingKeys/feature.js";
import { SigningKeysService } from "~/api/features/signingKeys/SigningKeysService.js";
import { SigningKeysCache } from "~/api/features/signingKeys/abstractions.js";
import { MemorySigningKeysCache } from "~/api/features/signingKeys/MemorySigningKeysCache.js";
import { PublicUrlsOAuthIssuer } from "~/api/features/issuer/PublicUrlsOAuthIssuer.js";
import { GetAuthorizationServerMetadataUseCase } from "~/api/features/metadata/GetAuthorizationServerMetadataUseCase.js";
import { GetJwksUseCase } from "~/api/features/jwks/GetJwksUseCase.js";
import { AuthorizationServerMetadataRouteDefinition } from "~/api/routes/AuthorizationServerMetadataRoute.js";
import { JwksRouteDefinition } from "~/api/routes/JwksRoute.js";
import { JwtAccessTokens } from "~/api/features/accessTokens/JwtAccessTokens.js";
import { GrantRevoker } from "~/api/features/revocation/GrantRevoker.js";
import { GrantTenantRemover } from "~/api/features/revocation/GrantTenantRemover.js";
import { TenantAccessGrantRevalidator } from "~/api/features/revalidation/TenantAccessGrantRevalidator.js";
import { OAuthPermissionsFeature } from "~/api/features/permissions/feature.js";
import { ConnectionsFeature } from "~/api/features/connections/feature.js";
import { AutomaticRevocationFeature } from "~/api/features/automaticRevocation/feature.js";
import { RevokeTokenUseCase } from "~/api/features/revocation/RevokeTokenUseCase.js";
import { GrantTokens } from "~/api/features/tokens/GrantTokens.js";
import { AuthorizationCodeGrantHandler } from "~/api/features/tokens/AuthorizationCodeGrantHandler.js";
import { RefreshTokenGrantHandler } from "~/api/features/tokens/RefreshTokenGrantHandler.js";
import { DeviceCodeGrantHandler } from "~/api/features/tokens/DeviceCodeGrantHandler.js";
import { ExchangeTokenUseCase } from "~/api/features/tokens/ExchangeTokenUseCase.js";
import { StartAuthorizationUseCase } from "~/api/features/authorize/StartAuthorizationUseCase.js";
import { StartDeviceAuthorizationUseCase } from "~/api/features/deviceAuthorize/StartDeviceAuthorizationUseCase.js";
import { ConsentingUser } from "~/api/features/consent/ConsentingUser.js";
import { LoadAuthorizationRequestRepository } from "~/api/features/consent/LoadAuthorizationRequestRepository.js";
import { LoadPendingDeviceAuthorizationRepository } from "~/api/features/consent/LoadPendingDeviceAuthorizationRepository.js";
import { SaveGrantRepository } from "~/api/features/consent/SaveGrantRepository.js";
import { GetAuthorizationRequestUseCase } from "~/api/features/consent/GetAuthorizationRequestUseCase.js";
import { GetAuthorizationRequestClientUseCase } from "~/api/features/consent/GetAuthorizationRequestClientUseCase.js";
import { ApproveAuthorizationRequestUseCase } from "~/api/features/consent/ApproveAuthorizationRequestUseCase.js";
import { DenyAuthorizationRequestUseCase } from "~/api/features/consent/DenyAuthorizationRequestUseCase.js";
import { GetDeviceAuthorizationUseCase } from "~/api/features/consent/GetDeviceAuthorizationUseCase.js";
import { ApproveDeviceAuthorizationUseCase } from "~/api/features/consent/ApproveDeviceAuthorizationUseCase.js";
import { DenyDeviceAuthorizationUseCase } from "~/api/features/consent/DenyDeviceAuthorizationUseCase.js";
import { GetCurrentSessionUseCase } from "~/api/features/session/GetCurrentSessionUseCase.js";
import { WebinyOAuthIdentityProvider } from "~/api/features/identity/WebinyOAuthIdentityProvider.js";
import { AuthenticateAccessTokenUseCase } from "~/api/features/authenticateAccessToken/AuthenticateAccessTokenUseCase.js";
import { ResolveAccessTokenGrantUseCase } from "~/api/features/resolveAccessTokenGrant/ResolveAccessTokenGrantUseCase.js";
import { AuthenticateGrantUseCase } from "~/api/features/authenticateGrant/AuthenticateGrantUseCase.js";
import { CoveredTenantsRepository } from "~/api/features/coveredTenants/CoveredTenantsRepository.js";
import { RequestVerifiedGrant } from "~/api/features/identity/RequestVerifiedGrant.js";
import { MemoryPublicKeyCache } from "~/api/features/accessTokens/MemoryPublicKeyCache.js";
import { PublicKeyCache } from "~/api/features/accessTokens/abstractions.js";
import { AuthorizeRouteDefinition } from "~/api/routes/AuthorizeRoute.js";
import { TokenRouteDefinition } from "~/api/routes/TokenRoute.js";
import { DeviceAuthorizationRouteDefinition } from "~/api/routes/DeviceAuthorizationRoute.js";
import { RevokeRouteDefinition } from "~/api/routes/RevokeRoute.js";
import { OAuthSchema } from "~/api/graphql/OAuthSchema.js";

/*
 * One for the process: `register()` runs for every request container, and a cache registered there
 * would start empty on each request.
 */
const signingKeysCache = new MemorySigningKeysCache();
const publicKeyCache = new MemoryPublicKeyCache();
const clientMetadataDocumentCache = new MemoryClientMetadataDocumentCache();

/**
 * Webiny as an OAuth 2.1 authorization server. Registered in every tenant scope; its records are
 * read and written in the root tenant's scope whichever tenant a request is for: each record use
 * case enters root's scope and runs its repository there, so nothing else deals with scopes.
 */
export const OAuthFeature = createFeature({
    name: "OAuth",
    register(container) {
        // The private models the records live in.
        container.register(AuthorizationRequestModel);
        container.register(AuthorizationCodeModel);
        container.register(GrantModel);
        container.register(RefreshTokenModel);
        container.register(DeviceAuthorizationModel);
        container.register(SigningKeyModel);
        container.register(ClientModel);

        // The configuration: lifetimes and the client policy from the `OAuth` build param, the
        // signing key from the env.
        container.register(BuildParamsOAuthConfig).inSingletonScope();

        // Clients: registered ones (RFC 7591), and ones named by their metadata document's URL.
        container.registerInstance(ClientMetadataDocumentCache, clientMetadataDocumentCache);
        container.register(HttpsMetadataDocumentFetcher).inSingletonScope();
        container.register(FetchedClientMetadataDocuments).inSingletonScope();
        container.register(RegisteredOAuthClients).inSingletonScope();
        container.register(OAuthClientAuthenticator).inSingletonScope();

        /*
         * The resources tokens may be for (RFC 8707): the API itself here, and whatever other
         * features register. Not a singleton, so it sees every registration of the scope.
         */
        container.register(ApiOAuthResource);
        container.register(RegisteredOAuthResources);

        // The records: one use case per operation, each with its repository.
        ClientsFeature.register(container);
        AuthorizationRequestsFeature.register(container);
        AuthorizationCodesFeature.register(container);
        GrantsFeature.register(container);
        RefreshTokensFeature.register(container);
        DeviceAuthorizationsFeature.register(container);
        SigningKeysFeature.register(container);
        // The record work the consent use cases share.
        container.register(LoadAuthorizationRequestRepository).inSingletonScope();
        container.register(LoadPendingDeviceAuthorizationRepository).inSingletonScope();
        container.register(SaveGrantRepository).inSingletonScope();

        container.registerInstance(SigningKeysCache, signingKeysCache);
        container.register(SigningKeysService).inSingletonScope();
        container.register(PublicUrlsOAuthIssuer).inSingletonScope();

        // Server metadata and the signing keys.
        container.register(GetAuthorizationServerMetadataUseCase);
        container.register(GetJwksUseCase);
        container.register(AuthorizationServerMetadataRouteDefinition);
        container.register(JwksRouteDefinition);

        // Tokens: signing and checking access tokens, handing out tokens for a grant, ending one.
        container.registerInstance(PublicKeyCache, publicKeyCache);
        container.register(JwtAccessTokens).inSingletonScope();
        container.register(GrantTokens);
        container.register(GrantRevoker);
        container.register(GrantTenantRemover);
        // Asked on every refresh whether the grant's user may still have tokens.
        container.register(TenantAccessGrantRevalidator);

        // The endpoints a client talks to.
        container.register(RegisterClientUseCase);
        container.register(StartAuthorizationUseCase);
        container.register(StartDeviceAuthorizationUseCase);
        container.register(AuthorizationCodeGrantHandler);
        container.register(RefreshTokenGrantHandler);
        container.register(DeviceCodeGrantHandler);
        container.register(ExchangeTokenUseCase);
        container.register(RevokeTokenUseCase);
        container.register(RegisterRouteDefinition);
        container.register(AuthorizeRouteDefinition);
        container.register(DeviceAuthorizationRouteDefinition);
        container.register(TokenRouteDefinition);
        container.register(RevokeRouteDefinition);

        // Admin's consent screens and `whoami`, in the tenant the user is signed in to.
        container.register(ConsentingUser);
        container.register(GetAuthorizationRequestUseCase);
        // Admin's sign-in screen, before anyone has signed in: only who is asking.
        container.register(GetAuthorizationRequestClientUseCase);
        container.register(ApproveAuthorizationRequestUseCase);
        container.register(DenyAuthorizationRequestUseCase);
        container.register(GetDeviceAuthorizationUseCase);
        container.register(ApproveDeviceAuthorizationUseCase);
        container.register(DenyDeviceAuthorizationUseCase);
        container.register(GetCurrentSessionUseCase);
        // Connected apps: a user's own connections, and a tenant's for its admins.
        OAuthPermissionsFeature.register(container);
        ConnectionsFeature.register(container);
        container.register(OAuthSchema);

        // Deleting a user, or disabling or deleting a tenant, takes that tenant off connections.
        AutomaticRevocationFeature.register(container);

        /*
         * Requests that carry a Webiny access token: checked here for the API, in the tenant of
         * its `x-tenant`, and by any other resource's endpoint (such as `/mcp`) for that resource,
         * in the tenants it names itself.
         */
        container.register(ResolveAccessTokenGrantUseCase);
        container.register(AuthenticateAccessTokenUseCase);
        container.register(AuthenticateGrantUseCase);
        // The tenant records of a grant's tenants, for `/mcp` and the current session.
        container.register(CoveredTenantsRepository);
        container.register(WebinyOAuthIdentityProvider);
        // The grant its token was checked against, for the rest of the request.
        container.register(RequestVerifiedGrant).inContainerScope();
    }
});
