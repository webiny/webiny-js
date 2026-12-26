import { JwtIdentityProvider } from "@webiny/api-core/idp/index.js";
import { InvalidTokenError } from "@webiny/api-core/features/security/authentication/AuthenticationContext/index.js";
import { TokenExpiredError } from "@webiny/api-core/features/security/authentication/AuthenticationContext/index.js";
import { AccessToken } from "~/api/domain/AccessToken.js";
import { InvalidAccessTokenError } from "~/api/domain/errors.js";
import { AuthenticateAccessTokenUseCase } from "~/api/features/authenticateAccessToken/abstractions.js";

// The API itself, as the resource its tokens are for.
const API_RESOURCE = "";

/**
 * Authenticates a request to the API that carries one of Webiny's own access tokens, as one more of
 * the `JwtIdentityProvider`s the `JwtAuthenticator` asks. `AuthenticateAccessTokenUseCase` checks
 * the token, in the request's tenant (its `x-tenant`).
 *
 * Only tokens for the API itself are this provider's. A token for another resource, such as
 * `<api>/mcp`, authenticates nobody here: the request runs as anonymous and gets no access, and the
 * endpoint it is for checks it itself (RFC 8707). That is also what lets such a token reach its own
 * endpoint at all, since every route's request passes through here first.
 *
 * The identity is the grant's user as `admin`, so their permissions load by identity id like an
 * Admin request's, from the user's current roles. `context.oauth` says which client is acting. Any
 * other failure is a rejected token: a 401, never an anonymous request.
 */
class WebinyOAuthIdentityProviderImpl implements JwtIdentityProvider.Interface {
    constructor(private authenticateAccessToken: AuthenticateAccessTokenUseCase.Interface) {}

    isApplicable(payload: JwtIdentityProvider.JwtPayload): boolean {
        return AccessToken.isWebinyPayload(payload) && AccessToken.isFor(payload, API_RESOURCE);
    }

    async getIdentity(token: string): Promise<JwtIdentityProvider.IdentityData | null> {
        const access = await this.authenticateAccessToken.execute({
            token,
            resource: API_RESOURCE
        });
        if (access.isOk()) {
            return access.value.identity;
        }

        const error = access.error;
        if (error instanceof InvalidAccessTokenError) {
            throw error.data.expired
                ? new TokenExpiredError(error.message)
                : new InvalidTokenError(error.message);
        }
        // The keys or the grant couldn't be read: a server error, not the token's fault.
        throw error;
    }
}

export const WebinyOAuthIdentityProvider = JwtIdentityProvider.createImplementation({
    implementation: WebinyOAuthIdentityProviderImpl,
    dependencies: [AuthenticateAccessTokenUseCase]
});
