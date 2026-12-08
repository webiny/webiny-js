import { Result } from "@webiny/feature/api";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { Tenant } from "~/shared/Tenant.js";
import { UpdateTenantUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UpdateTenantRepository } from "./abstractions.js";
import { UpdateTenantInput } from "./abstractions.js";
import { GetTenantByIdUseCase } from "../GetTenantById/abstractions.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { TenantPersistenceError } from "~/api/domain/errors.js";

class UpdateTenantUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private tenantAccess: TenantAccess.Interface,
        private getTenantById: GetTenantByIdUseCase.Interface,
        private tenantScopes: TenantScopes.Interface,
        private identityContext: IdentityContext.Interface
    ) {}

    async execute(
        id: string,
        input: UpdateTenantInput
    ): Promise<Result<Tenant, UseCaseAbstraction.Error>> {
        // Authorization checks: the Tenant Manager permission before the entry is read...
        const access = await this.tenantAccess.canCreate();
        if (access.isFail()) {
            return Result.fail(access.error);
        }

        const tenantResult = await this.getTenantById.execute(id);
        if (tenantResult.isFail()) {
            return Result.fail(tenantResult.error);
        }

        // ...then only a tenant below the current one.
        const canManage = await this.tenantAccess.canManageEntry(tenantResult.value);
        if (canManage.isFail()) {
            return Result.fail(canManage.error);
        }

        /*
         * Every tenant's entry lives in root's CMS. The caller was authorized above, in its own
         * scope; it holds no permissions in root, so the entry is updated there without them.
         * Switching to root's scope can itself throw: that is a persistence failure too.
         */
        try {
            const result = await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(scope => {
                    return scope.resolve(UpdateTenantRepository).execute(id, input);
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
    implementation: UpdateTenantUseCase,
    dependencies: [TenantAccess, GetTenantByIdUseCase, TenantScopes, IdentityContext]
});
