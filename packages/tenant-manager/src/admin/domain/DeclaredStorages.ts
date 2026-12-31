import type { Tenant } from "~/shared/Tenant.js";
import { TenantStorageLabel } from "~/shared/TenantStorageLabel.js";

/* What the list needs to know about a storage of the deploy. */
interface StorageOption {
    id: string;
    label: string;
    isDefault: boolean;
    canMoveTenantsFrom: boolean;
    canMoveTenantsTo: boolean;
}

/* The storages of the deploy, as the API lists them. */
export class DeclaredStorages {
    private constructor(private readonly storages: readonly StorageOption[]) {}

    static from(storages: readonly StorageOption[]): DeclaredStorages {
        return new DeclaredStorages(storages);
    }

    /* A storage the deploy no longer declares is named by its id. */
    labelOf(id: string): string {
        const known = this.storages.find(storage => storage.id === id);
        return known?.label ?? TenantStorageLabel.notConfigured(id).toString();
    }

    /* The storages this tenant can be moved to. */
    listTargetsFor(tenant: Tenant): StorageOption[] {
        const current = this.currentOf(tenant);
        if (!tenant.isMovable() || !current?.canMoveTenantsFrom) {
            return [];
        }
        return this.storages.filter(
            storage => storage.canMoveTenantsTo && storage.id !== current.id
        );
    }

    hasTargetsFor(tenant: Tenant): boolean {
        return this.listTargetsFor(tenant).length > 0;
    }

    /* An installed tenant whose entry names no storage is on the default one. */
    private currentOf(tenant: Tenant): StorageOption | undefined {
        if (!tenant.storage) {
            return this.storages.find(storage => storage.isDefault);
        }
        return this.storages.find(storage => storage.id === tenant.storage);
    }
}
