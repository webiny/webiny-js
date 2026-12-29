import { createFeature } from "@webiny/feature/api";
import type {
    Tenant,
    TenancyStorageOperations as ITenancyStorageOperations
} from "~/types/tenancy.js";
import { TenantCache } from "./shared/abstractions.js";
import { TenantCache as TenantCacheImpl } from "./shared/TenantCache.js";
import { TenancyStorageOperations } from "./shared/storageOperations.js";
import { GetRootTenantFeature } from "./GetRootTenant/feature.js";
import { ListTenantsFeature } from "./ListTenants/feature.js";
import { CreateTenantFeature } from "./CreateTenant/feature.js";
import { ChangeTenantStorageFeature } from "./ChangeTenantStorage/feature.js";
import { UpdateTenantFeature } from "./UpdateTenant/feature.js";
import { DeleteTenantFeature } from "./DeleteTenant/feature.js";
import { GetTenantByIdFeature } from "./GetTenantById/feature.js";
import { TenantContextFeature } from "./TenantContext/feature.js";
import { InstallTenantFeature } from "./InstallTenant/index.js";
import { TenantCatchUpRoundsFeature } from "./TenantCatchUpRounds/feature.js";
import { TenantCopyFeature } from "./TenantCopy/feature.js";
import { TenantStorageVisitorFeature } from "./TenantStorageVisitor/feature.js";
import { TenantScope } from "./TenantScopes/abstractions.js";
import { TenantStorages } from "./TenantStorages/abstractions.js";
import { RootScopeTenancyStorageOperations } from "./RootScope/RootScopeTenancyStorageOperations.js";
import { RootScopeGlobalKeyValueStore } from "./RootScope/RootScopeGlobalKeyValueStore.js";
import { DefaultScopeTenancyStorageOperations } from "./RootScope/DefaultScopeTenancyStorageOperations.js";
import { DefaultTenancyStorageOperationsProvider } from "~/features/storageOperations/TenancyStorageOperationsProvider.js";

/**
 * The tenant registry of a container that holds the whole API for one tenant (a test harness that
 * builds no tenant scopes): the tenant records' storage, its tenant cache, and reading a tenant by id
 * (`GetTenantById`, `GetRootTenant`). With tenant scopes, each scope has `TenantScopeRegistryFeature`
 * instead, and the request holds only the cache.
 */
export const TenantRegistryFeature = createFeature<ITenancyStorageOperations>({
    name: "TenantRegistryFeature",
    register: (container, storageOperations) => {
        container.registerInstance(TenancyStorageOperations, storageOperations);

        container.registerInstance(
            TenantCache,
            new TenantCacheImpl(async (ids: readonly string[]) => {
                if (ids.length === 0) {
                    return [];
                }
                const tenants = await storageOperations.getTenantsByIds(ids);
                /* Storage may skip missing tenants (or leave an empty slot for them) and doesn't
                   keep the order, so match by ID. */
                return ids.map(id => tenants.find(tenant => tenant?.id === id) as Tenant);
            })
        );

        GetRootTenantFeature.register(container);
        GetTenantByIdFeature.register(container);
    }
});

/**
 * The tenant registry of a tenant scope: the tenant records' storage and reading a tenant by id
 * (`GetTenantById`, `GetRootTenant`). The records are root's data, on the default storage, so a scope
 * on the default storage reads them with its own storage, and a scope on any other reaches them
 * through root's scope. The global key-value store is root's data too, and goes the same way. Every
 * scope reads through the request's `TenantCache`, which loads in root's scope.
 *
 * Register it after `KeyValueStoreFeature`: it replaces the global key-value store of a scope that
 * isn't on the default storage.
 */
export const TenantScopeRegistryFeature = createFeature({
    name: "TenantScopeRegistryFeature",
    register: container => {
        const [scope] = container.resolveAll(TenantScope);
        // A bare request (a test's) has no `TenantStorages`: only the default storage.
        const [storages] = container.resolveAll(TenantStorages);
        const onDefaultStorage = !scope || !storages || storages.isDefault(scope.storage);
        if (onDefaultStorage) {
            container.register(DefaultTenancyStorageOperationsProvider);
            container.register(DefaultScopeTenancyStorageOperations).inSingletonScope();
        } else {
            container.register(RootScopeTenancyStorageOperations).inSingletonScope();
            container.register(RootScopeGlobalKeyValueStore).inSingletonScope();
        }

        GetRootTenantFeature.register(container);
        GetTenantByIdFeature.register(container);
    }
});

/**
 * What a tenant scope adds to the registry: its `TenantContext`, and creating, changing, listing,
 * installing and copying tenants. They run on the registry of the request (its storage and cache).
 */
export const TenantScopeTenancyFeature = createFeature({
    name: "TenantScopeTenancyFeature",
    register: container => {
        CreateTenantFeature.register(container);
        DeleteTenantFeature.register(container);
        ListTenantsFeature.register(container);
        UpdateTenantFeature.register(container);
        ChangeTenantStorageFeature.register(container);
        TenantContextFeature.register(container);
        InstallTenantFeature.register(container);
        TenantCopyFeature.register(container);
        TenantCatchUpRoundsFeature.register(container);
        TenantStorageVisitorFeature.register(container);
    }
});

/** The registry and the tenant scope's part, in one container. */
export const TenancyFeature = createFeature<ITenancyStorageOperations>({
    name: "TenancyFeature",
    register: (container, storageOperations) => {
        TenantRegistryFeature.register(container, storageOperations);
        TenantScopeTenancyFeature.register(container);
    }
});
