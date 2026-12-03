import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import type { Tenant } from "~/shared/Tenant.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { ListAccessibleTenantsRepository } from "./abstractions.js";
import { ListAccessibleTenantsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListAccessibleTenantsUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private tenantAccess: TenantAccess.Interface,
        private repository: ListAccessibleTenantsRepository.Interface,
        private identityContext: IdentityContext.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<Tenant[], UseCaseAbstraction.Error>> {
        const scope = await this.tenantAccess.getListScope();
        if (scope.isFail()) {
            return Result.fail(scope.error);
        }

        const tenantIds = scope.value.all ? undefined : scope.value.tenantIds;

        /* Every tenant's entry lives in root's CMS. The scope above is the authorization; a user of
           another tenant holds no permissions in root, so the entries are read there without them. */
        return this.identityContext.withoutAuthorization(() => {
            return this.repository.execute({ ...input, tenantIds });
        });
    }
}

export default UseCaseAbstraction.createImplementation({
    implementation: ListAccessibleTenantsUseCase,
    dependencies: [TenantAccess, ListAccessibleTenantsRepository, IdentityContext]
});
