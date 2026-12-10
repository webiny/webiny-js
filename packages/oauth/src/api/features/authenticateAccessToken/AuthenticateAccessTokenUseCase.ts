import { Result } from "@webiny/feature/api";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { InvalidAccessTokenError } from "~/api/domain/errors.js";
import { VerifiedGrant } from "~/api/features/identity/abstractions.js";
import { ResolveAccessTokenGrantUseCase } from "~/api/features/resolveAccessTokenGrant/abstractions.js";
import { AuthenticateAccessTokenUseCase as UseCaseAbstraction } from "./abstractions.js";

class AuthenticateAccessTokenUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private resolveGrant: ResolveAccessTokenGrantUseCase.Interface,
        private tenantContext: TenantContext.Interface,
        private verifiedGrant: VerifiedGrant.Interface
    ) {}

    async execute(params: UseCaseAbstraction.Params) {
        const resolved = await this.resolveGrant.execute(params);
        if (resolved.isFail()) {
            return Result.fail(resolved.error);
        }

        const grant = resolved.value;
        const tenant = this.tenantContext.getTenant();
        if (!grant.covers(tenant.id)) {
            const covered = grant.tenants.toArray().join(", ");
            return Result.fail(
                new InvalidAccessTokenError(
                    `This token's login doesn't cover tenant "${tenant.id}". Send one of its tenants in the "x-tenant" header: ${covered}.`
                )
            );
        }

        this.verifiedGrant.set(grant);
        const identity = grant.toIdentityData(tenant.id);
        return Result.ok({ grant, identity });
    }
}

export const AuthenticateAccessTokenUseCase = UseCaseAbstraction.createImplementation({
    implementation: AuthenticateAccessTokenUseCaseImpl,
    dependencies: [ResolveAccessTokenGrantUseCase, TenantContext, VerifiedGrant]
});
