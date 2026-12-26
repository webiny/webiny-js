import { createImplementation } from "@webiny/feature/api";
import { TenantStorageId } from "./TenantStorageId.js";
import { TenantStorageBackend } from "./abstractions.js";
import { TenantStorages as Abstraction_ } from "./abstractions.js";
import { createDefaultTenantStorageBackend } from "./createDefaultTenantStorageBackend.js";

const describeBackend = (backend: TenantStorageBackend.Interface): Abstraction_.Descriptor => {
    return {
        id: backend.id,
        label: backend.label,
        type: backend.type,
        retired: backend.retired === true,
        isDefault: TenantStorageId.from(backend.id).isDefault()
    };
};

/**
 * The storages of the deploy, from the `TenantStorageBackend`s registered in the root. The default
 * storage is always there: when no storage names it, its backend registers every `RequestStorage`,
 * which is what the compositions register for their own storage.
 */
export class TenantStoragesImpl implements Abstraction_.Interface {
    private readonly backends = new Map<string, TenantStorageBackend.Interface>();
    private readonly defaultBackend: TenantStorageBackend.Interface;

    constructor(backends: TenantStorageBackend.Interface[]) {
        // The last registration of an id wins, as with any DI registration.
        for (const backend of backends) {
            this.backends.set(backend.id, backend);
        }
        const defaultId = TenantStorageId.DEFAULT.toString();
        this.defaultBackend = this.backends.get(defaultId) ?? createDefaultTenantStorageBackend();
        this.backends.set(defaultId, this.defaultBackend);
    }

    list(): Abstraction_.Descriptor[] {
        const all = [...this.backends.values()].map(describeBackend);
        const defaults = all.filter(storage => storage.isDefault);
        const others = all.filter(storage => !storage.isDefault);
        return [...defaults, ...others];
    }

    getDefault(): Abstraction_.Descriptor {
        return describeBackend(this.defaultBackend);
    }

    get(id: string): Abstraction_.Descriptor | undefined {
        const backend = this.backends.get(id);
        if (!backend) {
            return undefined;
        }
        return describeBackend(backend);
    }

    getBackend(id: string): TenantStorageBackend.Interface | undefined {
        return this.backends.get(id);
    }
}

export const TenantStorages = createImplementation({
    abstraction: Abstraction_,
    implementation: TenantStoragesImpl,
    dependencies: [[TenantStorageBackend, { multiple: true }]]
});
