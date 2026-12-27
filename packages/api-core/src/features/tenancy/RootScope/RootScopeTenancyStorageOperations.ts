import { createImplementation } from "@webiny/feature/api";
import { TenancyStorageOperations } from "~/features/tenancy/shared/storageOperations.js";
import { TenantScopes } from "~/features/tenancy/TenantScopes/abstractions.js";
import type { ListTenantsStorageParams, Tenant } from "~/types/tenancy.js";

/**
 * The tenant registry's storage of a scope that isn't on the default storage. Every tenant's record
 * is root's data, on root's storage, so each call runs in root's scope.
 */
class RootScopeTenancyStorageOperationsImpl implements TenancyStorageOperations.Interface {
    constructor(private readonly tenantScopes: TenantScopes.Interface) {}

    getTenantsByIds(ids: readonly string[]): Promise<Tenant[]> {
        return this.inRoot(storage => storage.getTenantsByIds(ids));
    }

    listTenants(params?: ListTenantsStorageParams): Promise<Tenant[]> {
        return this.inRoot(storage => storage.listTenants(params));
    }

    createTenant(data: Tenant): Promise<Tenant> {
        return this.inRoot(storage => storage.createTenant(data));
    }

    updateTenant(data: Tenant): Promise<Tenant> {
        return this.inRoot(storage => storage.updateTenant(data));
    }

    recordTenantStorage(tenant: Tenant, storageId: string): Promise<Tenant | null> {
        return this.inRoot(storage => storage.recordTenantStorage(tenant, storageId));
    }

    deleteTenant(id: string): Promise<void> {
        return this.inRoot(storage => storage.deleteTenant(id));
    }

    private inRoot<T>(cb: (storage: TenancyStorageOperations.Interface) => Promise<T>): Promise<T> {
        return this.tenantScopes.withRootTenant(scope => {
            return cb(scope.resolve(TenancyStorageOperations));
        });
    }
}

export const RootScopeTenancyStorageOperations = createImplementation({
    abstraction: TenancyStorageOperations,
    implementation: RootScopeTenancyStorageOperationsImpl,
    dependencies: [TenantScopes]
});
