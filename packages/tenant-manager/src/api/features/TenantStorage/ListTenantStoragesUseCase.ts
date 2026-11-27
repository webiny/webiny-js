import { Result } from "@webiny/feature/api";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import {
    ListTenantsUseCase,
    RootTenantId,
    TenantContext,
    TenantStorageId,
    TenantStorages
} from "@webiny/api-core/exports/api/tenancy.js";
import { TenantAccess } from "~/api/features/TenantAccess/abstractions.js";
import { TenantStoragesDisabledError } from "~/api/domain/errors.js";
import { TenantStorageLabel } from "~/api/domain/TenantStorageLabel.js";
import { PER_TENANT_STORAGE_FLAG } from "~/shared/constants.js";
import {
    ListTenantStoragesUseCase as UseCaseAbstraction,
    type TenantStoragesDto
} from "./abstractions.js";

class ListTenantStoragesUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private featureFlags: FeatureFlags.Interface,
        private tenantAccess: TenantAccess.Interface,
        private tenantContext: TenantContext.Interface,
        private tenantStorages: TenantStorages.Interface,
        private listTenants: ListTenantsUseCase.Interface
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

        const storages = this.tenantStorages
            .list()
            .filter(storage => !storage.retired)
            .map(storage => ({
                id: storage.id,
                label: TenantStorageLabel.of(storage),
                type: storage.type,
                isDefault: storage.isDefault
            }));

        // Root's scope: every tenant, at every level.
        const tenants = await this.listTenants.execute();
        if (tenants.isFail()) {
            throw tenants.error;
        }

        return Result.ok({
            storages,
            tenants: tenants.value.map(tenant => {
                const storageId = TenantStorageId.forTenant(tenant).toString();
                const storage = this.tenantStorages.get(storageId);
                return {
                    tenantId: tenant.id,
                    storageId,
                    storageLabel: storage
                        ? TenantStorageLabel.of(storage)
                        : TenantStorageLabel.notConfigured(storageId)
                };
            })
        });
    }
}

export default UseCaseAbstraction.createImplementation({
    implementation: ListTenantStoragesUseCase,
    dependencies: [FeatureFlags, TenantAccess, TenantContext, TenantStorages, ListTenantsUseCase]
});
