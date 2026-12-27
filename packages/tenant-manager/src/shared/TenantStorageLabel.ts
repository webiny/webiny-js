const DEFAULT_LABEL = "Default";

/** What the label of a declared storage is made from. */
export interface TenantStorageLabelSource {
    label: string;
    isDefault: boolean;
    retired?: boolean;
}

/**
 * How the Tenant Manager names a storage. The default storage, which holds root, by "Default" and
 * its label: a main storage's is its family ("Default (DynamoDB + OpenSearch)"), a tenant storage's
 * the one it was declared with ("Default (Postgres)"). Any other storage by its label, marked when
 * it's retired. A storage the deploy no longer declares by its id.
 */
export class TenantStorageLabel {
    private constructor(private readonly value: string) {}

    /** The label of a storage the deploy declares. */
    static from(storage: TenantStorageLabelSource): TenantStorageLabel {
        if (storage.isDefault) {
            return new TenantStorageLabel(
                storage.label && storage.label !== DEFAULT_LABEL
                    ? `${DEFAULT_LABEL} (${storage.label})`
                    : DEFAULT_LABEL
            );
        }
        return new TenantStorageLabel(
            storage.retired ? `${storage.label} (retired)` : storage.label
        );
    }

    /** The label of a storage the deploy no longer declares, by its id. */
    static notConfigured(id: string): TenantStorageLabel {
        return new TenantStorageLabel(`${id} (not configured)`);
    }

    toString(): string {
        return this.value;
    }
}
