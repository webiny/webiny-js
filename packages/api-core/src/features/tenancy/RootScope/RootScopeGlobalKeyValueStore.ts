import { createImplementation } from "@webiny/feature/api";
import { GlobalKeyValueStore } from "~/features/keyValueStore/abstractions.js";
import type { IGlobalKeyValueDeleteOptions } from "~/features/keyValueStore/abstractions.js";
import type { IGlobalKeyValueListParams } from "~/features/keyValueStore/abstractions.js";
import type { IGlobalKeyValueSetOptions } from "~/features/keyValueStore/abstractions.js";
import type { IGlobalKeyValueStoreOptions } from "~/features/keyValueStore/abstractions.js";
import { TenantScopes } from "~/features/tenancy/TenantScopes/abstractions.js";

type Store = GlobalKeyValueStore.Interface;

/**
 * The global key-value store of a scope that isn't on the default storage. The store is root's data,
 * on root's storage, shared by every tenant and process (claims, file metadata), so each call runs in
 * root's scope. A tenant's own key-value store (`KeyValueStore`) stays on the tenant's storage.
 */
class RootScopeGlobalKeyValueStoreImpl implements Store {
    constructor(private readonly tenantScopes: TenantScopes.Interface) {}

    get<T = unknown>(key: string, options?: IGlobalKeyValueStoreOptions) {
        return this.inRoot(store => store.get<T>(key, options));
    }

    set(key: string, value: any, options?: IGlobalKeyValueSetOptions) {
        return this.inRoot(store => store.set(key, value, options));
    }

    delete(key: string, options?: IGlobalKeyValueDeleteOptions) {
        return this.inRoot(store => store.delete(key, options));
    }

    list<T = unknown>(params: IGlobalKeyValueListParams) {
        return this.inRoot(store => store.list<T>(params));
    }

    private inRoot<T>(cb: (store: Store) => Promise<T>): Promise<T> {
        return this.tenantScopes.withRootTenant(scope => cb(scope.resolve(GlobalKeyValueStore)));
    }
}

export const RootScopeGlobalKeyValueStore = createImplementation({
    abstraction: GlobalKeyValueStore,
    implementation: RootScopeGlobalKeyValueStoreImpl,
    dependencies: [TenantScopes]
});
