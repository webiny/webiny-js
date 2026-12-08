import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { Tenant } from "~/shared/Tenant.js";
import { rootTenantDto } from "~/shared/Tenant.js";
import { GetTenantByIdUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetTenantByIdRepository } from "./abstractions.js";
import { Result } from "@webiny/feature/api";
import { TenantPersistenceError } from "~/api/domain/errors.js";

class GetTenantByIdUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private tenantScopes: TenantScopes.Interface,
        private identityContext: IdentityContext.Interface
    ) {}

    async execute(id: string): Promise<Result<Tenant, UseCaseAbstraction.Error>> {
        // Handle special root tenant case
        if (id === "root") {
            return Result.ok(Tenant.from(rootTenantDto));
        }

        /*
         * Every tenant's entry lives in root's CMS. This read checks no permission of its own: the
         * use cases that call it authorize the caller first, in the caller's scope, and a
         * sub-tenant's caller holds no permissions in root. Switching to root's scope can itself
         * throw, so a failure there is reported like any other persistence failure.
         */
        try {
            const result = await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(scope => {
                    return scope.resolve(GetTenantByIdRepository).execute(id);
                });
            });
            if (result.isFail()) {
                return Result.fail(result.error);
            }

            return Result.ok(result.value);
        } catch (error) {
            return Result.fail(new TenantPersistenceError(error as Error));
        }
    }
}

export default UseCaseAbstraction.createImplementation({
    implementation: GetTenantByIdUseCase,
    dependencies: [TenantScopes, IdentityContext]
});
