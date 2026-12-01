import { createImplementation } from "@webiny/feature/api";
import { TenantCache } from "~/features/tenancy/shared/abstractions.js";
import { TenantCache as TenantCacheImpl } from "~/features/tenancy/shared/TenantCache.js";
import { TenancyStorageOperations } from "~/features/tenancy/shared/storageOperations.js";
import { TenantScopes } from "~/features/tenancy/TenantScopes/abstractions.js";
import type { Tenant } from "~/types/tenancy.js";

/**
 * The request's tenant cache, shared by every scope of the request: a tenant changed in one scope is
 * read fresh in every other. It holds no storage: what it doesn't have, it reads in root's scope,
 * where every tenant's record is.
 */
class RootScopeTenantCacheImpl extends TenantCacheImpl {
    constructor(tenantScopes: TenantScopes.Interface) {
        super(async (ids: readonly string[]) => {
            if (ids.length === 0) {
                return [];
            }
            const tenants = await tenantScopes.withRootTenant(scope => {
                return scope.resolve(TenancyStorageOperations).getTenantsByIds(ids);
            });
            /* Storage may skip missing tenants (or leave an empty slot for them) and doesn't
               keep the order, so match by ID. */
            return ids.map(id => tenants.find(tenant => tenant?.id === id) as Tenant);
        });
    }
}

export const RootScopeTenantCache = createImplementation({
    abstraction: TenantCache,
    implementation: RootScopeTenantCacheImpl,
    dependencies: [TenantScopes]
});
