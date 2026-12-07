import { createFeature } from "@webiny/feature/api";
import { AuthorizationRequestModel } from "~/models/AuthorizationRequestModel.js";
import { AuthorizationCodeModel } from "~/models/AuthorizationCodeModel.js";
import { GrantModel } from "~/models/GrantModel.js";
import { RefreshTokenModel } from "~/models/RefreshTokenModel.js";
import { DeviceAuthorizationModel } from "~/models/DeviceAuthorizationModel.js";
import { SigningKeyModel } from "~/models/SigningKeyModel.js";
import { BuildParams } from "@webiny/api-core/features/buildParams/index.js";
import { OAUTH_BUILD_PARAM } from "~/domain/constants.js";
import { SIGNING_KEY_ENV_VAR } from "~/domain/constants.js";
import { OAuthConfig } from "~/domain/OAuthConfig.js";
import type { OAuthConfigInput } from "~/domain/OAuthConfig.js";
import { OAuthConfig as OAuthConfigAbstraction } from "~/features/config/abstractions.js";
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

/*
 * One for the process: `register()` runs for every request container, and a cache registered there
 * would start empty on each request.
 */
const signingKeysCache = new MemorySigningKeysCache();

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

        /*
         * The configuration is read here, in the composition root, and nowhere else. The signing
         * key comes from the environment on purpose: it is a private key. Build params are baked
         * into the API bundle (the standalone image refuses baked secrets, see
         * `assertNoBakedSecrets`), and the env var lets an operator provide or rotate the key
         * without a rebuild. Unset, the key is generated and stored on first use.
         */
        const buildParam = container
            .resolve(BuildParams)
            .get<Omit<OAuthConfigInput, "signingKey">>(OAUTH_BUILD_PARAM);
        container.registerInstance(
            OAuthConfigAbstraction,
            OAuthConfig.create({
                grantLifetime: buildParam?.grantLifetime,
                accessTokenLifetime: buildParam?.accessTokenLifetime,
                signingKey: process.env[SIGNING_KEY_ENV_VAR]
            })
        );
        container.register(BuiltInOAuthClients).inSingletonScope();

        // Storage.
        container.register(AuthorizationRequestRepository).inSingletonScope();
        container.register(AuthorizationCodeRepository).inSingletonScope();
        container.register(GrantRepository).inSingletonScope();
        container.register(RefreshTokenRepository).inSingletonScope();
        container.register(DeviceAuthorizationRepository).inSingletonScope();
        container.register(SigningKeyRepository).inSingletonScope();

        container.registerInstance(SigningKeysCache, signingKeysCache);
        container.register(SigningKeysService).inSingletonScope();
        container.register(PublicUrlsOAuthIssuer).inSingletonScope();

        // Server metadata and the signing keys.
        container.register(GetAuthorizationServerMetadataUseCase);
        container.register(GetJwksUseCase);
        container.register(AuthorizationServerMetadataRouteDefinition);
        container.register(JwksRouteDefinition);
    }
});
