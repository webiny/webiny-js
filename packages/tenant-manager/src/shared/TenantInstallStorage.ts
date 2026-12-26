import { RootTenantId } from "@webiny/api-core/features/tenancy/TenantStorages/RootTenantId.js";
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorageId.js";
import type { TenantValues } from "./Tenant.js";

type TenantInstallSource = Pick<TenantValues, "parent" | "extensions">;

interface TenantInstallStorages<TDefault extends TenantStorageId | null> {
    /** The storage the tenant's creator runs on, when root didn't create it. */
    creatorStorage?: string | null;
    /** The deploy's default storage; `null` when it isn't known (the admin couldn't load it). */
    defaultStorage: TDefault;
}

/**
 * The storage a new tenant is installed on. Root picks it for the tenants it creates: the one
 * their entry names (`extensions.storage`). A tenant created by any other tenant goes on its
 * creator's storage, whatever its entry says: only root's admin has the picker. When none is named,
 * it goes on the default storage.
 */
export class TenantInstallStorage {
    private constructor(private readonly storage: TenantStorageId) {}

    /**
     * Whether a tenant with this parent has its storage picked on its own entry: only the tenants
     * root creates. When it hasn't, `from()` needs its creator's storage.
     */
    static isPickedOnEntry(parent: string | null | undefined): boolean {
        return RootTenantId.isRoot(RootTenantId.orRoot(parent));
    }

    /**
     * @param tenant the new tenant's entry values (an entry with no parent is root's).
     * @returns `null` only when none is named and the default storage isn't known.
     */
    static from(
        tenant: TenantInstallSource,
        storages: TenantInstallStorages<TenantStorageId>
    ): TenantInstallStorage;
    static from(
        tenant: TenantInstallSource,
        storages: TenantInstallStorages<TenantStorageId | null>
    ): TenantInstallStorage | null;
    static from(
        tenant: TenantInstallSource,
        { creatorStorage, defaultStorage }: TenantInstallStorages<TenantStorageId | null>
    ): TenantInstallStorage | null {
        const named = TenantStorageId.parse(
            TenantInstallStorage.isPickedOnEntry(tenant.parent)
                ? tenant.extensions?.storage
                : creatorStorage
        );
        const storage = named ?? defaultStorage;
        return storage ? new TenantInstallStorage(storage) : null;
    }

    toStorageId(): TenantStorageId {
        return this.storage;
    }

    toString(): string {
        return this.storage.toString();
    }
}
