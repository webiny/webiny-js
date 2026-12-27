/** What the choice needs to know about a storage of the deploy. */
interface StorageOption {
    id: string;
}

/**
 * Whether a tenant's storage has to be picked. It does when the deploy declares more than one
 * storage, retired ones included: the tenants on a retired storage need theirs named too. With one
 * storage there is nothing to pick, so the Tenant Manager shows no storage anywhere.
 */
export class TenantStorageChoice {
    private constructor(private readonly storages: readonly StorageOption[]) {}

    static among(storages: readonly StorageOption[]): TenantStorageChoice {
        return new TenantStorageChoice(storages);
    }

    isNeeded(): boolean {
        return this.storages.length > 1;
    }

    /** The id of the only storage there is, or `null` when one has to be picked. */
    getOnlyStorage(): string | null {
        if (this.isNeeded()) {
            return null;
        }
        return this.storages[0]?.id ?? null;
    }
}
