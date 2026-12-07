import { createFeature } from "@webiny/feature/api";
import { AuthorizationRequestModel } from "~/api/models/AuthorizationRequestModel.js";
import { AuthorizationCodeModel } from "~/api/models/AuthorizationCodeModel.js";
import { GrantModel } from "~/api/models/GrantModel.js";
import { RefreshTokenModel } from "~/api/models/RefreshTokenModel.js";
import { DeviceAuthorizationModel } from "~/api/models/DeviceAuthorizationModel.js";
import { SigningKeyModel } from "~/api/models/SigningKeyModel.js";
import { BuildParamsOAuthConfig } from "~/api/features/config/BuildParamsOAuthConfig.js";
import { BuiltInOAuthClients } from "~/api/features/clients/BuiltInOAuthClients.js";
import { AuthorizationRequestRepository } from "~/api/features/authorizationRequests/AuthorizationRequestRepository.js";
import { AuthorizationCodeRepository } from "~/api/features/authorizationCodes/AuthorizationCodeRepository.js";
import { GrantRepository } from "~/api/features/grants/GrantRepository.js";
import { RefreshTokenRepository } from "~/api/features/refreshTokens/RefreshTokenRepository.js";
import { DeviceAuthorizationRepository } from "~/api/features/deviceAuthorizations/DeviceAuthorizationRepository.js";
import { SigningKeyRepository } from "~/api/features/signingKeys/SigningKeyRepository.js";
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
import { ApproveAuthorizationRequestUseCase } from "~/api/features/consent/ApproveAuthorizationRequestUseCase.js";
import { DenyAuthorizationRequestUseCase } from "~/api/features/consent/DenyAuthorizationRequestUseCase.js";
import { GetDeviceAuthorizationUseCase } from "~/api/features/consent/GetDeviceAuthorizationUseCase.js";
import { ApproveDeviceAuthorizationUseCase } from "~/api/features/consent/ApproveDeviceAuthorizationUseCase.js";
import { DenyDeviceAuthorizationUseCase } from "~/api/features/consent/DenyDeviceAuthorizationUseCase.js";
import { GetCurrentSessionUseCase } from "~/api/features/session/GetCurrentSessionUseCase.js";
import { WebinyOAuthIdentityProvider } from "~/api/features/identity/WebinyOAuthIdentityProvider.js";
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

/**
 * Webiny as an OAuth 2.1 authorization server. Registered in every tenant scope; its records are
 * read and written in the root tenant's scope whichever tenant a request is for. The repositories
 * know nothing about scopes: whoever uses them resolves them from root's (`TenantScopes`).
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

        // The configuration: lifetimes from the `OAuth` build param, the signing key from the env.
        container.register(BuildParamsOAuthConfig).inSingletonScope();
        container.register(BuiltInOAuthClients).inSingletonScope();

        // Storage.
        container.register(AuthorizationRequestRepository).inSingletonScope();
        container.register(AuthorizationCodeRepository).inSingletonScope();
        container.register(GrantRepository).inSingletonScope();
        container.register(RefreshTokenRepository).inSingletonScope();
        container.register(DeviceAuthorizationRepository).inSingletonScope();
        container.register(SigningKeyRepository).inSingletonScope();
        // The record work the consent use cases share, resolved from root's scope like the above.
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

        /*
         * The endpoints a client talks to. Their routes resolve the use cases from root's scope,
         * where the records are, so the use cases' dependencies are root's.
         */
        container.register(StartAuthorizationUseCase);
        container.register(StartDeviceAuthorizationUseCase);
        container.register(AuthorizationCodeGrantHandler);
        container.register(RefreshTokenGrantHandler);
        container.register(DeviceCodeGrantHandler);
        container.register(ExchangeTokenUseCase);
        container.register(RevokeTokenUseCase);
        container.register(AuthorizeRouteDefinition);
        container.register(DeviceAuthorizationRouteDefinition);
        container.register(TokenRouteDefinition);
        container.register(RevokeRouteDefinition);

        // Admin's consent screens and `whoami`, in the tenant the user is signed in to.
        container.register(ConsentingUser);
        container.register(GetAuthorizationRequestUseCase);
        container.register(ApproveAuthorizationRequestUseCase);
        container.register(DenyAuthorizationRequestUseCase);
        container.register(GetDeviceAuthorizationUseCase);
        container.register(ApproveDeviceAuthorizationUseCase);
        container.register(DenyDeviceAuthorizationUseCase);
        container.register(GetCurrentSessionUseCase);
        container.register(OAuthSchema);

        // Requests that carry a Webiny access token.
        container.register(WebinyOAuthIdentityProvider);
        // The grant its token was checked against, for the rest of the request.
        container.register(RequestVerifiedGrant).inContainerScope();
    }
});
