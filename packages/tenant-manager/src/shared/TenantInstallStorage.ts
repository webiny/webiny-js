import { RootTenantId } from "@webiny/api-core/features/tenancy/TenantStorages/RootTenantId.js";
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorageId.js";
import type { TenantValues } from "./Tenant.js";

type TenantInstallSource = Pick<TenantValues, "parent" | "extensions">;

type TenantInstallState = Partial<Pick<TenantValues, "parent" | "isInstalled">>;

interface TenantInstallStorages {
    /** The storage the tenant's creator runs on, when root didn't create it. */
    creatorStorage?: string | null;
    /** The deploy's storage, when it declares just one (see `TenantStorageChoice`). */
    onlyStorage?: string | null;
}

/**
 * The storage a new tenant is installed on. Root picks it for the tenants it creates: the one
 * their entry names (`extensions.storage`), or the deploy's only one. A tenant created by any other
 * tenant goes on its creator's storage, whatever its entry says: only root's admin has the picker.
 * A storage nobody picked is never assumed.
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
     * Whether the tenant's storage can still be picked on its entry: root created it, and it isn't
     * installed yet.
     */
    static isStillToBePicked({ parent, isInstalled }: TenantInstallState): boolean {
        return isInstalled !== true && TenantInstallStorage.isPickedOnEntry(parent);
    }

    /**
     * @param tenant the new tenant's entry values (an entry with no parent is root's).
     * @returns `null` when no storage is picked, or the creator's isn't known.
     */
    static from(
        tenant: TenantInstallSource,
        { creatorStorage, onlyStorage }: TenantInstallStorages
    ): TenantInstallStorage | null {
        const named = TenantInstallStorage.isPickedOnEntry(tenant.parent)
            ? tenant.extensions?.storage || onlyStorage
            : creatorStorage;
        const storage = TenantStorageId.parse(named);
        return storage ? new TenantInstallStorage(storage) : null;
    }

    toStorageId(): TenantStorageId {
        return this.storage;
    }

    toString(): string {
        return this.storage.toString();
    }
}
