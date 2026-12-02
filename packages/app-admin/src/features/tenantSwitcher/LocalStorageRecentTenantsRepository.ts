import { LocalStorage } from "@webiny/app/features/localStorage";
import { IdentityContext } from "~/features/security/IdentityContext/abstractions.js";
import { ROOT_TENANT_ID } from "~/features/tenancy/rootTenant.js";
import { RecentTenantsRepository as Abstraction } from "./abstractions.js";
import type { TenantSwitcherSource } from "./abstractions.js";

const LOCAL_STORAGE_KEY = "tenantSwitcher.recentTenants";
const MAX_RECENT = 5;

/**
 * Keeps the name and logo with the id, so a recent tenant shows even when it isn't in the first page
 * of the tenant list. Stored per identity: users who share a browser don't see each other's tenants.
 */
class LocalStorageRecentTenantsRepositoryImpl implements Abstraction.Interface {
    constructor(
        private localStorage: LocalStorage.Interface,
        private identityContext: IdentityContext.Interface
    ) {}

    list(): TenantSwitcherSource.Tenant[] {
        const key = this.storageKey();
        if (!key) {
            return [];
        }

        const stored = this.localStorage.get<TenantSwitcherSource.Tenant[]>(key);
        if (!Array.isArray(stored)) {
            return [];
        }

        return stored;
    }

    remember(tenant: TenantSwitcherSource.Tenant): void {
        const key = this.storageKey();
        if (!key || tenant.id === ROOT_TENANT_ID) {
            return;
        }

        const others = this.list().filter(recent => recent.id !== tenant.id);
        const recent = [tenant, ...others].slice(0, MAX_RECENT);
        this.localStorage.set(key, recent);
    }

    // Nothing is stored before sign-in.
    private storageKey(): string | null {
        const identity = this.identityContext.getIdentity();
        if (!identity.isAuthenticated) {
            return null;
        }

        return `${LOCAL_STORAGE_KEY}.${identity.id}`;
    }
}

export const LocalStorageRecentTenantsRepository = Abstraction.createImplementation({
    implementation: LocalStorageRecentTenantsRepositoryImpl,
    dependencies: [LocalStorage, IdentityContext]
});
