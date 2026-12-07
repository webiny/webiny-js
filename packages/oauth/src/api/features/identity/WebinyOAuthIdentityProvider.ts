import { JwtIdentityProvider } from "@webiny/api-core/idp/index.js";
import { InvalidTokenError } from "@webiny/api-core/features/security/authentication/AuthenticationContext/index.js";
import { TokenExpiredError } from "@webiny/api-core/features/security/authentication/AuthenticationContext/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { AccessToken } from "~/api/domain/AccessToken.js";
import { InvalidAccessTokenError } from "~/api/domain/errors.js";
import { OAuthActor } from "~/api/domain/OAuthActor.js";
import { AccessTokens } from "~/api/features/accessTokens/abstractions.js";
import { GrantRepository } from "~/api/features/grants/abstractions.js";
import { inRootTenant } from "~/api/features/shared/inRootTenant.js";
import { VerifiedGrant } from "./abstractions.js";

/**
 * Authenticates a request that carries one of Webiny's own access tokens, as one more of the
 * `JwtIdentityProvider`s the `JwtAuthenticator` asks. The token is only a reference:
 *
 * - its signature must be one of the keys in `SigningKeys` (the issuer is checked by that: only
 *   Webiny holds them), and it must not have expired;
 * - it must be for the API itself (`aud` is its issuer), not for another resource such as an MCP
 *   endpoint (RFC 8707);
 * - the request must be for the tenant the token was granted in (its `x-tenant`);
 * - its grant is loaded and must still be active: revoking it, or its absolute expiry, ends every
 *   token issued for it on their next request.
 *
 * The identity is the grant's snapshot as `admin`, so its permissions load by identity id like an
 * Admin request's, from the user's current roles. `context.oauth` says which client is acting.
 * Any failure is a rejected token: a 401, never an anonymous request.
 */
class WebinyOAuthIdentityProviderImpl implements JwtIdentityProvider.Interface {
    constructor(
        private accessTokens: AccessTokens.Interface,
        private tenantContext: TenantContext.Interface,
        private tenantScopes: TenantScopes.Interface,
        private verifiedGrant: VerifiedGrant.Interface
    ) {}

    isApplicable(payload: JwtIdentityProvider.JwtPayload): boolean {
        return AccessToken.isWebinyPayload(payload);
    }

    async getIdentity(token: string): Promise<JwtIdentityProvider.IdentityData | null> {
        const verified = await this.accessTokens.verify(token);
        if (verified.isFail()) {
            const error = verified.error;
            if (error instanceof InvalidAccessTokenError) {
                throw error.data.expired
                    ? new TokenExpiredError(error.message)
                    : new InvalidTokenError(error.message);
            }
            // The keys couldn't be read: a server error, not the token's fault.
            throw error;
        }

        const claims = verified.value;
        if (!AccessToken.isForApi(claims)) {
            throw new InvalidTokenError(
                `This token is for "${claims.aud}", not for this API. Request a token without a resource, or for this API.`
            );
        }

        const tenant = this.tenantContext.getTenant();
        if (claims.tenant !== tenant.id) {
            throw new InvalidTokenError(
                `This token was granted for tenant "${claims.tenant}", not "${tenant.id}". Send it with the "x-tenant: ${claims.tenant}" header.`
            );
        }

        const stored = await inRootTenant(this.tenantScopes, root => {
            return root.resolve(GrantRepository).get(claims.grant_id);
        });
        if (stored.isFail()) {
            throw stored.error;
        }

        const grant = stored.value;
        const matches =
            !!grant &&
            grant.isUsable(Date.now()) &&
            grant.tenant === claims.tenant &&
            grant.clientId === claims.client_id &&
            grant.identity.id === claims.sub;
        if (!matches) {
            throw new InvalidTokenError(
                "The login this token belongs to was revoked or has expired. Sign in again."
            );
        }

        this.verifiedGrant.set(grant);

        return {
            id: grant.identity.id,
            displayName: grant.identity.displayName,
            type: "admin",
            profile: {
                email: grant.identity.email ?? undefined,
                // The user's Webiny record is the source of truth, not an IdP's claims.
                external: false
            },
            context: {
                canAccessTenant: true,
                defaultTenantId: grant.tenant,
                oauth: OAuthActor.forGrant(grant).toData()
            }
        };
    }
}

export const WebinyOAuthIdentityProvider = JwtIdentityProvider.createImplementation({
    implementation: WebinyOAuthIdentityProviderImpl,
    dependencies: [AccessTokens, TenantContext, TenantScopes, VerifiedGrant]
});
