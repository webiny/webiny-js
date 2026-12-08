import { Result } from "@webiny/feature/api";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { AccessToken } from "~/api/domain/AccessToken.js";
import { InvalidAccessTokenError } from "~/api/domain/errors.js";
import { AccessTokens } from "~/api/features/accessTokens/abstractions.js";
import { GrantRepository } from "~/api/features/grants/abstractions.js";
import { inRootTenant } from "~/api/features/shared/inRootTenant.js";
import { ResolveAccessTokenGrantUseCase as UseCaseAbstraction } from "./abstractions.js";

class ResolveAccessTokenGrantUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private accessTokens: AccessTokens.Interface,
        private tenantScopes: TenantScopes.Interface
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
        return Result.ok(grant);
    }
}

export const ResolveAccessTokenGrantUseCase = UseCaseAbstraction.createImplementation({
    implementation: ResolveAccessTokenGrantUseCaseImpl,
    dependencies: [AccessTokens, TenantScopes]
});
