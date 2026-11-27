import type { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";

const DEFAULT_LABEL = "Default";

/**
 * How the Tenant Manager names a storage. The default storage has no label of its own: it is named
 * after its family ("Default (DynamoDB + OpenSearch)"). A declared storage by its label, marked when
 * it's retired. A storage the deploy no longer declares by its id.
 */
export class TenantStorageLabel {
    static of(storage: TenantStorages.Descriptor): string {
        if (storage.isDefault) {
            return storage.label && storage.label !== DEFAULT_LABEL
                ? `${DEFAULT_LABEL} (${storage.label})`
                : DEFAULT_LABEL;
        }
        return storage.retired ? `${storage.label} (retired)` : storage.label;
    }

    static notConfigured(id: string): string {
        return `${id} (not configured)`;
    }
}
