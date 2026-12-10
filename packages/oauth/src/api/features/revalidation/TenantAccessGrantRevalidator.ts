import { Result } from "@webiny/feature/api";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { GrantRevalidationError } from "~/api/domain/errors.js";
import type { Grant } from "~/api/domain/Grant.js";
import { AuthenticateGrantUseCase } from "~/api/features/authenticateGrant/abstractions.js";
import { CoveredTenantsRepository } from "~/api/features/coveredTenants/abstractions.js";
import { OAuthGrantRevalidator as Abstraction } from "./abstractions.js";

/*
 * The grant's user is let in, one covered tenant after another, the way a request with its token
 * would be, until one tenant lets them in: their permissions load by identity id, so a deleted user,
 * or one with no roles left anywhere, is let in nowhere.
 */
class TenantAccessGrantRevalidatorImpl implements Abstraction.Interface {
    constructor(
        private coveredTenants: CoveredTenantsRepository.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async revalidate(grant: Grant) {
        const tenants = await this.coveredTenants.list(grant);
        if (tenants.isFail()) {
            return Result.fail(tenants.error);
        }

        for (const tenant of tenants.value) {
            if (await this.letsIn(tenant, grant)) {
                return Result.ok();
            }
        }

        return Result.fail(
            new GrantRevalidationError(
                grant.id,
                "The user this login acts for no longer has access in any of its tenants, so the login has been revoked."
            )
        );
    }

    private letsIn(tenant: Tenant, grant: Grant): Promise<boolean> {
        return this.tenantScopes.withTenant(tenant, async scope => {
            const access = await scope.resolve(AuthenticateGrantUseCase).execute(grant);
            return access.isOk();
        });
    }
}

export const TenantAccessGrantRevalidator = Abstraction.createImplementation({
    implementation: TenantAccessGrantRevalidatorImpl,
    dependencies: [CoveredTenantsRepository, TenantScopes]
});
