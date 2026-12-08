import { Result } from "@webiny/feature/api";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import { RootTenantId } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantContext } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantAccess } from "~/api/features/TenantAccess/abstractions.js";
import { TenantStoragesDisabledError } from "~/api/domain/errors.js";
import { TenantStorageLabel } from "~/shared/TenantStorageLabel.js";
import { PER_TENANT_STORAGE_FLAG } from "~/shared/constants.js";
import { ListTenantStoragesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { type TenantStoragesDto } from "./abstractions.js";

class ListTenantStoragesUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private featureFlags: FeatureFlags.Interface,
        private tenantAccess: TenantAccess.Interface,
        private tenantContext: TenantContext.Interface,
        private tenantStorages: TenantStorages.Interface
    ) {}

    async execute(): Promise<Result<TenantStoragesDto, UseCaseAbstraction.Error>> {
        if (!this.featureFlags.get().isEnabled(PER_TENANT_STORAGE_FLAG)) {
            return Result.fail(new TenantStoragesDisabledError());
        }

        const access = await this.tenantAccess.canCreate();
        if (access.isFail()) {
            return Result.fail(access.error);
        }
        if (!RootTenantId.isRoot(this.tenantContext.getTenant().id)) {
            return Result.fail(new NotAuthorizedError());
        }

        // Each tenant's storage is on its entry (`extensions.storage`, mirrored on install), so the
        // tenants aren't listed here: the list pages through the entries.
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
    dependencies: [FeatureFlags, TenantAccess, TenantContext, TenantStorages]
});
