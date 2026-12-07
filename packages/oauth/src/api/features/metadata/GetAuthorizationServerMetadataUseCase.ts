import { Result } from "@webiny/feature/api";
import { AUTHORIZATION_CODE_GRANT } from "~/api/domain/constants.js";
import { DEVICE_CODE_GRANT } from "~/api/domain/constants.js";
import { OAuthScope } from "~/api/domain/OAuthScope.js";
import { REFRESH_TOKEN_GRANT } from "~/api/domain/constants.js";
import { OAuthIssuer } from "~/api/features/issuer/abstractions.js";
import { GetAuthorizationServerMetadataUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetAuthorizationServerMetadataUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private issuer: OAuthIssuer.Interface) {}

    async execute(request: OAuthIssuer.Request) {
        const issuerResult = await this.issuer.get(request);
        if (issuerResult.isFail()) {
            return Result.fail(issuerResult.error);
        }

        const issuer = issuerResult.value;
        const metadata: UseCaseAbstraction.Metadata = {
            issuer,
            authorization_endpoint: `${issuer}/oauth/authorize`,
            token_endpoint: `${issuer}/oauth/token`,
            device_authorization_endpoint: `${issuer}/oauth/device_authorization`,
            revocation_endpoint: `${issuer}/oauth/revoke`,
            jwks_uri: `${issuer}/oauth/jwks`,
            response_types_supported: ["code"],
            response_modes_supported: ["query"],
            grant_types_supported: [
                AUTHORIZATION_CODE_GRANT,
                REFRESH_TOKEN_GRANT,
                DEVICE_CODE_GRANT
            ],
            code_challenge_methods_supported: ["S256"],
            // Public clients only: they authenticate with PKCE, not a secret.
            token_endpoint_auth_methods_supported: ["none"],
            revocation_endpoint_auth_methods_supported: ["none"],
            scopes_supported: [OAuthScope.WEBINY],
            // RFC 9207: the redirect back to the client carries `iss`.
            authorization_response_iss_parameter_supported: true
        };
        return Result.ok(metadata);
    }
}

export const GetAuthorizationServerMetadataUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetAuthorizationServerMetadataUseCaseImpl,
    dependencies: [OAuthIssuer]
});
