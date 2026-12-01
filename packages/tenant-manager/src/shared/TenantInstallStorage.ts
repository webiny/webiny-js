import { RootTenantId } from "@webiny/api-core/features/tenancy/TenantStorages/RootTenantId.js";
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorageId.js";
import type { TenantValues } from "./Tenant.js";

type TenantInstallSource = Pick<TenantValues, "parent" | "extensions">;

/**
 * The storage a new tenant is installed on. Root picks it for the tenants it creates: the one
 * their entry names (`extensions.storage`). A tenant created by any other tenant goes on its
 * creator's storage, whatever its entry says: only root's admin has the picker. Either way, the
 * default storage when none is named.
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
     * @param creatorStorage the storage its creator runs on, when root didn't create it.
     */
    static from(tenant: TenantInstallSource, creatorStorage?: string | null): TenantInstallStorage {
        const storage = TenantInstallStorage.isPickedOnEntry(tenant.parent)
            ? tenant.extensions?.storage
            : creatorStorage;
        return new TenantInstallStorage(TenantStorageId.from(storage));
    }

    isDefault(): boolean {
        return this.storage.isDefault();
    }

    toStorageId(): TenantStorageId {
        return this.storage;
    }

    toString(): string {
        return this.storage.toString();
    }
}
