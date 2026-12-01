import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import type { Tenant } from "~/shared/Tenant.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { ListSwitcherTenantsRepository } from "./abstractions.js";
import { ListSwitcherTenantsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListSwitcherTenantsUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private tenantAccess: TenantAccess.Interface,
        private repository: ListSwitcherTenantsRepository.Interface,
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
    implementation: ListSwitcherTenantsUseCase,
    dependencies: [TenantAccess, ListSwitcherTenantsRepository, IdentityContext]
});
