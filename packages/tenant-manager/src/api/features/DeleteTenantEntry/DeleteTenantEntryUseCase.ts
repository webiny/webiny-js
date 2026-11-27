import { Result } from "@webiny/feature/api";
import {
    DeleteTenantEntryRepository,
    DeleteTenantEntryUseCase as UseCaseAbstraction
} from "./abstractions.js";
import { GetTenantByIdUseCase } from "../GetTenantById/abstractions.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";

class DeleteTenantEntryUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private tenantAccess: TenantAccess.Interface,
        private getTenantById: GetTenantByIdUseCase.Interface,
        private repository: DeleteTenantEntryRepository.Interface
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

        return this.repository.execute(tenantId);
    }
}

export default UseCaseAbstraction.createImplementation({
    implementation: DeleteTenantEntryUseCase,
    dependencies: [TenantAccess, GetTenantByIdUseCase, DeleteTenantEntryRepository]
});
