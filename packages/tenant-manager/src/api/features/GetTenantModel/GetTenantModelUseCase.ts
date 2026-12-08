import { Result } from "@webiny/feature/api";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantPersistenceError } from "../../domain/errors.js";
import { GetTenantModelUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetTenantModelRepository } from "./abstractions.js";

class GetTenantModelUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private tenantScopes: TenantScopes.Interface,
        private identityContext: IdentityContext.Interface
    ) {}

    async execute(): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        /*
         * The model exists only in root's scope, where a sub-tenant's caller holds no permissions.
         * Switching to root's scope can itself throw, so a failure there is reported like any
         * other persistence failure.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(scope => {
                    return scope.resolve(GetTenantModelRepository).execute();
                });
            });
        } catch (error) {
            return Result.fail(new TenantPersistenceError(error as Error));
        }
    }
}

export default UseCaseAbstraction.createImplementation({
    implementation: GetTenantModelUseCase,
    dependencies: [TenantScopes, IdentityContext]
});
