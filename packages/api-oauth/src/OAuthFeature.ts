import { createFeature } from "@webiny/feature/api";
import { AuthorizationRequestModel } from "~/models/AuthorizationRequestModel.js";
import { AuthorizationCodeModel } from "~/models/AuthorizationCodeModel.js";
import { GrantModel } from "~/models/GrantModel.js";
import { RefreshTokenModel } from "~/models/RefreshTokenModel.js";
import { DeviceAuthorizationModel } from "~/models/DeviceAuthorizationModel.js";
import { SigningKeyModel } from "~/models/SigningKeyModel.js";
import { BuildParamsOAuthConfig } from "~/features/config/BuildParamsOAuthConfig.js";
import { BuiltInOAuthClients } from "~/features/clients/BuiltInOAuthClients.js";
import { AuthorizationRequestRepository } from "~/features/authorizationRequests/AuthorizationRequestRepository.js";
import { AuthorizationCodeRepository } from "~/features/authorizationCodes/AuthorizationCodeRepository.js";
import { GrantRepository } from "~/features/grants/GrantRepository.js";
import { RefreshTokenRepository } from "~/features/refreshTokens/RefreshTokenRepository.js";
import { DeviceAuthorizationRepository } from "~/features/deviceAuthorizations/DeviceAuthorizationRepository.js";
import { SigningKeyRepository } from "~/features/signingKeys/SigningKeyRepository.js";
import { SigningKeysService } from "~/features/signingKeys/SigningKeysService.js";
import { SigningKeysCache } from "~/features/signingKeys/abstractions.js";
import { MemorySigningKeysCache } from "~/features/signingKeys/MemorySigningKeysCache.js";
import { PublicUrlsOAuthIssuer } from "~/features/issuer/PublicUrlsOAuthIssuer.js";
import { GetAuthorizationServerMetadataUseCase } from "~/features/metadata/GetAuthorizationServerMetadataUseCase.js";
import { GetJwksUseCase } from "~/features/jwks/GetJwksUseCase.js";
import { AuthorizationServerMetadataRouteDefinition } from "~/routes/AuthorizationServerMetadataRoute.js";
import { JwksRouteDefinition } from "~/routes/JwksRoute.js";
import { JwtAccessTokens } from "~/features/accessTokens/JwtAccessTokens.js";
import { GrantRevoker } from "~/features/revocation/GrantRevoker.js";
import { RevokeTokenUseCase } from "~/features/revocation/RevokeTokenUseCase.js";
import { GrantTokens } from "~/features/tokens/GrantTokens.js";
import { AuthorizationCodeGrantHandler } from "~/features/tokens/AuthorizationCodeGrantHandler.js";
import { RefreshTokenGrantHandler } from "~/features/tokens/RefreshTokenGrantHandler.js";
import { DeviceCodeGrantHandler } from "~/features/tokens/DeviceCodeGrantHandler.js";
import { ExchangeTokenUseCase } from "~/features/tokens/ExchangeTokenUseCase.js";
import { StartAuthorizationUseCase } from "~/features/authorize/StartAuthorizationUseCase.js";
import { StartDeviceAuthorizationUseCase } from "~/features/deviceAuthorize/StartDeviceAuthorizationUseCase.js";
import { ConsentingUser } from "~/features/consent/ConsentingUser.js";
import { LoadAuthorizationRequestRepository } from "~/features/consent/LoadAuthorizationRequestRepository.js";
import { LoadPendingDeviceAuthorizationRepository } from "~/features/consent/LoadPendingDeviceAuthorizationRepository.js";
import { SaveGrantRepository } from "~/features/consent/SaveGrantRepository.js";
import { GetAuthorizationRequestUseCase } from "~/features/consent/GetAuthorizationRequestUseCase.js";
import { ApproveAuthorizationRequestUseCase } from "~/features/consent/ApproveAuthorizationRequestUseCase.js";
import { DenyAuthorizationRequestUseCase } from "~/features/consent/DenyAuthorizationRequestUseCase.js";
import { GetDeviceAuthorizationUseCase } from "~/features/consent/GetDeviceAuthorizationUseCase.js";
import { ApproveDeviceAuthorizationUseCase } from "~/features/consent/ApproveDeviceAuthorizationUseCase.js";
import { DenyDeviceAuthorizationUseCase } from "~/features/consent/DenyDeviceAuthorizationUseCase.js";
import { GetCurrentSessionUseCase } from "~/features/session/GetCurrentSessionUseCase.js";
import { WebinyOAuthIdentityProvider } from "~/features/identity/WebinyOAuthIdentityProvider.js";
import { RequestVerifiedGrant } from "~/features/identity/RequestVerifiedGrant.js";
import { MemoryPublicKeyCache } from "~/features/accessTokens/MemoryPublicKeyCache.js";
import { PublicKeyCache } from "~/features/accessTokens/abstractions.js";
import { AuthorizeRouteDefinition } from "~/routes/AuthorizeRoute.js";
import { TokenRouteDefinition } from "~/routes/TokenRoute.js";
import { DeviceAuthorizationRouteDefinition } from "~/routes/DeviceAuthorizationRoute.js";
import { RevokeRouteDefinition } from "~/routes/RevokeRoute.js";
import { OAuthSchema } from "~/graphql/OAuthSchema.js";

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
