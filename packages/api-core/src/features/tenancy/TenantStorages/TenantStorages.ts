import { createImplementation } from "@webiny/feature/api";
import type { Tenant } from "~/types/tenancy.js";
import { TenantStorageId } from "./TenantStorageId.js";
import { RootTenantId } from "./RootTenantId.js";
import { TenantStorageBackend } from "./abstractions.js";
import { TenantStorages as Abstraction_ } from "./abstractions.js";
import { createDefaultTenantStorageBackend } from "./createDefaultTenantStorageBackend.js";
import {
    MainTenantStorageNotDefaultError,
    MultipleDefaultTenantStoragesError,
    TenantStorageNotRecordedError
} from "./errors.js";

/**
 * The storages of the deploy, from the `TenantStorageBackend`s registered in the root. The default
 * storage is always there: when no backend says it is the default, one that registers every
 * `RequestStorage` is added, which is what the compositions register for their own storage.
 */
export class TenantStoragesImpl implements Abstraction_.Interface {
    private readonly backends = new Map<string, TenantStorageBackend.Interface>();
    private readonly defaultBackend: TenantStorageBackend.Interface;

    constructor(backends: TenantStorageBackend.Interface[]) {
        // The last registration of an id wins, as with any DI registration.
        for (const backend of backends) {
            this.backends.set(backend.id, backend);
        }
        const defaults = [...this.backends.values()].filter(backend => backend.isDefault);
        if (defaults.length > 1) {
            throw new MultipleDefaultTenantStoragesError(defaults.map(backend => backend.id));
        }
        this.defaultBackend = defaults[0] ?? this.addFallbackDefault();
    }

    list(): Abstraction_.Descriptor[] {
        const all = [...this.backends.values()].map(backend => this.describe(backend));
        const defaults = all.filter(storage => storage.isDefault);
        const others = all.filter(storage => !storage.isDefault);
        return [...defaults, ...others];
    }

    getDefault(): Abstraction_.Descriptor {
        return this.describe(this.defaultBackend);
    }

    isDefault(id: string): boolean {
        return id === this.defaultBackend.id;
    }

    get(id: string): Abstraction_.Descriptor | undefined {
        const backend = this.backends.get(id);
        if (!backend) {
            return undefined;
        }
        return this.describe(backend);
    }

    canMoveTenants(): boolean {
        return this.backends.size > 1;
    }

    getBackend(id: string): TenantStorageBackend.Interface | undefined {
        return this.backends.get(id);
    }

    forTenant(tenant: Pick<Tenant, "id" | "settings">, requested?: string): TenantStorageId {
        if (requested) {
            return TenantStorageId.from(requested);
        }
        if (RootTenantId.isRoot(tenant.id)) {
            return TenantStorageId.from(this.defaultBackend.id);
        }
        const storage =
            TenantStorageId.parse(tenant.settings?.storage) ?? this.forUnrecordedTenants();
        if (!storage) {
            throw new TenantStorageNotRecordedError(tenant.id);
        }
        return storage;
    }

    forUnrecordedTenants(): TenantStorageId | null {
        if (!this.defaultBackend.holdsUnrecordedTenants) {
            return null;
        }
        return TenantStorageId.from(this.defaultBackend.id);
    }

    private addFallbackDefault(): TenantStorageBackend.Interface {
        const backend = createDefaultTenantStorageBackend();
        if (this.backends.has(backend.id)) {
            throw new MainTenantStorageNotDefaultError(backend.id);
        }
        this.backends.set(backend.id, backend);
        return backend;
    }

    private describe(backend: TenantStorageBackend.Interface): Abstraction_.Descriptor {
        return {
            id: backend.id,
            label: backend.label,
            type: backend.type,
            retired: backend.retired === true,
            isDefault: this.isDefault(backend.id)
        };
    }
}

export const TenantStorages = createImplementation({
    abstraction: Abstraction_,
    implementation: TenantStoragesImpl,
    dependencies: [[TenantStorageBackend, { multiple: true }]]
});
