import { Result } from "@webiny/feature/api";
import type { Tenant } from "~/shared/Tenant.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { ListSwitcherTenantsRepository } from "./abstractions.js";
import { ListSwitcherTenantsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListSwitcherTenantsUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private tenantAccess: TenantAccess.Interface,
        private repository: ListSwitcherTenantsRepository.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<Tenant[], UseCaseAbstraction.Error>> {
        const access = await this.tenantAccess.canList();
        if (access.isFail()) {
            return Result.fail(access.error);
        }

        return this.repository.execute(input);
    }
}

export default UseCaseAbstraction.createImplementation({
    implementation: ListSwitcherTenantsUseCase,
    dependencies: [TenantAccess, ListSwitcherTenantsRepository]
});
