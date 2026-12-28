import { TenancyStorageOperations } from "@webiny/api-core/features/tenancy/shared/storageOperations.js";
import { TenantScope } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { StorageTenants as Abstraction } from "./abstractions.js";

class StorageTenantsImpl implements Abstraction.Interface {
    public constructor(
        private readonly tenants: TenancyStorageOperations.Interface,
        private readonly storages: TenantStorages.Interface,
        private readonly scope: TenantScope.Interface
    ) {}

    public async pickRunningHere(tenantIds: string[]): Promise<Set<string>> {
        if (tenantIds.length === 0) {
            return new Set();
        }
        // Not through `TenantCache`: a tenant can have moved here since the request read its record.
        const stored = await this.tenants.getTenantsByIds(tenantIds);
        const running = stored.filter(tenant => tenant && this.canRunHere(tenant));
        return new Set(running.map(tenant => tenant.id));
    }

    private canRunHere(tenant: Tenant): boolean {
        if (!tenant.isInstalled) {
            return false;
        }
        try {
            return this.storages.forTenant(tenant).toString() === this.scope.storage;
        } catch {
            // Its record names no storage, so its data can be here.
            return true;
        }
    }
}

export const StorageTenants = Abstraction.createImplementation({
    implementation: StorageTenantsImpl,
    dependencies: [TenancyStorageOperations, TenantStorages, TenantScope]
});
