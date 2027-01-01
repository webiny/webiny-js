import type { Container } from "@webiny/di";
import { TenantStorages } from "~/features/tenancy/TenantStorages/abstractions.js";
import { TenantScope } from "./abstractions.js";

/**
 * The storage of the tenant scope a feature registers in. Root's data (every tenant's record, the
 * global key-value store, the open websocket connections) is on the default storage only, so a
 * feature that keeps some asks this, and in any other scope registers an implementation that goes
 * through root's scope.
 */
export class ScopeStorage {
    private constructor(private readonly onDefaultStorage: boolean) {}

    public static of(container: Container): ScopeStorage {
        const [scope] = container.resolveAll(TenantScope);
        const [storages] = container.resolveAll(TenantStorages);
        // A container without tenant scopes (a test's) is on the default storage.
        return new ScopeStorage(!scope || !storages || storages.isDefault(scope.storage));
    }

    public isDefault(): boolean {
        return this.onDefaultStorage;
    }
}
