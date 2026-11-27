import { Result } from "@webiny/feature/api";
import { Tenant } from "~/shared/Tenant.js";
import {
    UpdateTenantUseCase as UseCaseAbstraction,
    UpdateTenantRepository,
    UpdateTenantInput
} from "./abstractions.js";
import { GetTenantByIdUseCase } from "../GetTenantById/abstractions.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";

class UpdateTenantUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private tenantAccess: TenantAccess.Interface,
        private getTenantById: GetTenantByIdUseCase.Interface,
        private repository: UpdateTenantRepository.Interface
    ) {}

    async execute(
        id: string,
        input: UpdateTenantInput
    ): Promise<Result<Tenant, UseCaseAbstraction.Error>> {
        const tenantResult = await this.getTenantById.execute(id);
        if (tenantResult.isFail()) {
            return Result.fail(tenantResult.error);
        }

        // Authorization checks: only a tenant below the current one.
        const access = await this.tenantAccess.canManageEntry(tenantResult.value);
        if (access.isFail()) {
            return Result.fail(access.error);
        }

        // Delegate to repository
        const result = await this.repository.execute(id, input);
        if (result.isFail()) {
            return Result.fail(result.error);
        }

        return Result.ok(result.value);
    }
}

export default UseCaseAbstraction.createImplementation({
    implementation: UpdateTenantUseCase,
    dependencies: [TenantAccess, GetTenantByIdUseCase, UpdateTenantRepository]
});
