import { Result } from "@webiny/feature/api";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { AccessToken } from "~/api/domain/AccessToken.js";
import { InvalidAccessTokenError } from "~/api/domain/errors.js";
import { AccessTokens } from "~/api/features/accessTokens/abstractions.js";
import { GrantRepository } from "~/api/features/grants/abstractions.js";
import { VerifiedGrant } from "~/api/features/identity/abstractions.js";
import { inRootTenant } from "~/api/features/shared/inRootTenant.js";
import { AuthenticateAccessTokenUseCase as UseCaseAbstraction } from "./abstractions.js";

class AuthenticateAccessTokenUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private accessTokens: AccessTokens.Interface,
        private tenantContext: TenantContext.Interface,
        private tenantScopes: TenantScopes.Interface,
        private verifiedGrant: VerifiedGrant.Interface
    ) {}

    async execute(params: UseCaseAbstraction.Params) {
        const verified = await this.accessTokens.verify(params.token);
        if (verified.isFail()) {
            return Result.fail(verified.error);
        }

        const claims = verified.value;
        if (!AccessToken.isFor(claims, params.resource)) {
            return Result.fail(
                new InvalidAccessTokenError(
                    `This token is for "${claims.aud}", not for this endpoint. Request a token for the resource you call.`
                )
            );
        }

        const tenant = this.tenantContext.getTenant();
        if (claims.tenant !== tenant.id) {
            return Result.fail(
                new InvalidAccessTokenError(
                    `This token was granted for tenant "${claims.tenant}", not "${tenant.id}". Send it with the "x-tenant: ${claims.tenant}" header.`
                )
            );
        }

        const stored = await inRootTenant(this.tenantScopes, root => {
            return root.resolve(GrantRepository).get(claims.grant_id);
        });
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }

        const grant = stored.value;
        if (!grant || !grant.backs(claims, Date.now())) {
            return Result.fail(
                new InvalidAccessTokenError(
                    "The login this token belongs to was revoked or has expired. Sign in again."
                )
            );
        }

        this.verifiedGrant.set(grant);
        return Result.ok({ grant, identity: grant.toIdentityData() });
    }
}

export const AuthenticateAccessTokenUseCase = UseCaseAbstraction.createImplementation({
    implementation: AuthenticateAccessTokenUseCaseImpl,
    dependencies: [AccessTokens, TenantContext, TenantScopes, VerifiedGrant]
});
