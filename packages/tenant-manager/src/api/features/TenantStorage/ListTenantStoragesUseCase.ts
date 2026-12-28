import { Result } from "@webiny/feature/api";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import {
    RootTenantId,
    TenantContext,
    TenantStorages
} from "@webiny/api-core/exports/api/tenancy.js";
import { TenantAccess } from "~/api/features/TenantAccess/abstractions.js";
import { TenantStorageLabel } from "~/shared/TenantStorageLabel.js";
import {
    ListTenantStoragesUseCase as UseCaseAbstraction,
    type TenantStoragesDto
} from "./abstractions.js";

class ListTenantStoragesUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private tenantAccess: TenantAccess.Interface,
        private tenantContext: TenantContext.Interface,
        private tenantStorages: TenantStorages.Interface
    ) {}

    async execute(): Promise<Result<TenantStoragesDto, UseCaseAbstraction.Error>> {
        const access = await this.tenantAccess.canCreate();
        if (access.isFail()) {
            return Result.fail(access.error);
        }
        if (!RootTenantId.isRoot(this.tenantContext.getTenant().id)) {
            return Result.fail(new NotAuthorizedError());
        }

        // Each tenant's storage is on its entry (`extensions.storage`), so the tenants aren't
        // listed here: the list pages through the entries.
        const storages = this.tenantStorages.list().map(storage => ({
            id: storage.id,
            label: TenantStorageLabel.from(storage).toString(),
            type: storage.type,
            isDefault: storage.isDefault,
            retired: storage.retired
        }));

        return Result.ok({ storages });
    }
}

export default UseCaseAbstraction.createImplementation({
    implementation: ListTenantStoragesUseCase,
    dependencies: [TenantAccess, TenantContext, TenantStorages]
});
