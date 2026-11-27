import { createImplementation } from "@webiny/feature/api";
import { TenancyStorageOperations } from "~/features/tenancy/shared/storageOperations.js";
import { TenancyStorageOperationsProvider } from "~/features/storageOperations/abstractions.js";
import type { TenancyStorageOperations as ITenancyStorageOperations } from "~/types/tenancy.js";

/*
 * The tenant registry storage of a scope on the default storage: the storage's own, built once per
 * scope from what the scope's backend registered. The constructor hands back the built storage.
 */
class DefaultScopeTenancyStorageOperationsImpl {
    public constructor(provider: TenancyStorageOperationsProvider.Interface) {
        return provider.create();
    }
}

type Constructor = new (
    provider: TenancyStorageOperationsProvider.Interface
) => ITenancyStorageOperations;

const implementation: Constructor =
    DefaultScopeTenancyStorageOperationsImpl as unknown as Constructor;

export const DefaultScopeTenancyStorageOperations = createImplementation({
    abstraction: TenancyStorageOperations,
    implementation,
    dependencies: [TenancyStorageOperationsProvider]
});
