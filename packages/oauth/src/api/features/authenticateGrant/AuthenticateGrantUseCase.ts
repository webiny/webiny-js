import { Result } from "@webiny/feature/api";
import { AuthenticatedIdentity } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import type { Grant } from "~/api/domain/Grant.js";
import { GrantTenantAccessLostError } from "~/api/domain/errors.js";
import { InvalidAccessTokenError } from "~/api/domain/errors.js";
import { TenantPermissions } from "~/api/domain/TenantPermissions.js";
import { VerifiedGrant } from "~/api/features/identity/abstractions.js";
import { AuthenticateGrantUseCase as UseCaseAbstraction } from "./abstractions.js";

class AuthenticateGrantUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private tenantContext: TenantContext.Interface,
        private identityContext: IdentityContext.Interface,
        private verifiedGrant: VerifiedGrant.Interface
    ) {}

    async execute(grant: Grant) {
        const tenant = this.tenantContext.getTenant();
        if (!grant.covers(tenant.id)) {
            return Result.fail(
                new InvalidAccessTokenError(`This connection doesn't cover tenant "${tenant.id}".`)
            );
        }

        const identity = grant.toIdentityData(tenant.id);
        const authenticatedIdentity = new AuthenticatedIdentity(identity);
        const permissions = await this.identityContext.withIdentity(authenticatedIdentity, () => {
            return this.identityContext.listPermissions();
        });
        if (!TenantPermissions.of(permissions).allowAnything()) {
            return Result.fail(new GrantTenantAccessLostError(tenant.id));
        }

        this.verifiedGrant.set(grant);
        return Result.ok({ grant, identity, authenticatedIdentity });
    }
}

export const AuthenticateGrantUseCase = UseCaseAbstraction.createImplementation({
    implementation: AuthenticateGrantUseCaseImpl,
    dependencies: [TenantContext, IdentityContext, VerifiedGrant]
});
