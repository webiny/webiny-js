import { Result } from "@webiny/feature/api";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { DeleteTenantEntryRepository } from "./abstractions.js";
import { DeleteTenantEntryUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetTenantByIdUseCase } from "../GetTenantById/abstractions.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { TenantPersistenceError } from "~/api/domain/errors.js";

class DeleteTenantEntryUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private tenantAccess: TenantAccess.Interface,
        private getTenantById: GetTenantByIdUseCase.Interface,
        private tenantScopes: TenantScopes.Interface,
        private identityContext: IdentityContext.Interface
    ) {}

    async execute(tenantId: string): Promise<Result<void, UseCaseAbstraction.Error>> {
        const access = await this.tenantAccess.canCreate();
        if (access.isFail()) {
            return Result.fail(access.error);
        }

        const tenantResult = await this.getTenantById.execute(tenantId);
        if (tenantResult.isFail()) {
            return Result.fail(tenantResult.error);
        }

        const canManage = await this.tenantAccess.canManageEntry(tenantResult.value);
        if (canManage.isFail()) {
            return Result.fail(canManage.error);
        }

        /*
         * Every tenant's entry lives in root's CMS. The caller was authorized above, in its own
         * scope; it holds no permissions in root, so the entry is deleted there without them.
         * Switching to root's scope can itself throw: that is a persistence failure too.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(scope => {
                    return scope.resolve(DeleteTenantEntryRepository).execute(tenantId);
                });
            });
        } catch (error) {
            return Result.fail(new TenantPersistenceError(error as Error));
        }
    }
}

export default UseCaseAbstraction.createImplementation({
    implementation: DeleteTenantEntryUseCase,
    dependencies: [TenantAccess, GetTenantByIdUseCase, TenantScopes, IdentityContext]
});
