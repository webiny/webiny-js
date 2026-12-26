import type { Tenant } from "~/types/tenancy.js";
import type { TenantSettings } from "~/types/tenancy.js";
import { DEFAULT_TENANT_STORAGE } from "./DefaultTenantStorage.js";
import { RootTenantId } from "./RootTenantId.js";

/** The id of a storage a tenant's scope runs on. */
export class TenantStorageId {
    /** The deploy's own storage: root's, and every tenant's that names none. */
    static readonly DEFAULT = new TenantStorageId(DEFAULT_TENANT_STORAGE);

    private constructor(private readonly value: string) {}

    /** An empty id is the default storage. */
    static from(value: string | null | undefined): TenantStorageId {
        if (typeof value !== "string" || value.length === 0) {
            return TenantStorageId.DEFAULT;
        }
        return value === DEFAULT_TENANT_STORAGE
            ? TenantStorageId.DEFAULT
            : new TenantStorageId(value);
    }

    /** The storage a value names, or `null` when it names none (not a string, or empty). */
    static parse(value: unknown): TenantStorageId | null {
        return typeof value === "string" && value.length > 0 ? TenantStorageId.from(value) : null;
    }

    /**
     * The storage a tenant's scope runs on: the one asked for, else the tenant's own
     * `settings.storage`, else the default. Root always runs on the default storage unless one is
     * asked for: the deploy fixes it, and every tenant's record is read in root's scope, so root's
     * own record can't name it.
     */
    static forTenant(tenant: Pick<Tenant, "id" | "settings">, requested?: string): TenantStorageId {
        if (requested) {
            return TenantStorageId.from(requested);
        }
        if (RootTenantId.isRoot(tenant.id)) {
            return TenantStorageId.DEFAULT;
        }
        const storage = tenant.settings?.storage;
        return TenantStorageId.from(typeof storage === "string" ? storage : undefined);
    }

    /* The settings of a tenant's record, naming a storage: the one they already name, else this one. */
    recordIn(settings: TenantSettings | null | undefined): TenantSettings {
        if (settings && TenantStorageId.parse(settings.storage)) {
            return settings;
        }
        return { ...settings, storage: this.value };
    }

    /*
     * The settings a new tenant's record gets when this is the default storage. Root is always on
     * it, any other tenant is on the storage its settings name, else on this one.
     */
    recordForNew(tenant: { id: string; settings?: TenantSettings }): TenantSettings {
        if (RootTenantId.isRoot(tenant.id)) {
            return { ...tenant.settings, storage: this.value };
        }
        return { ...this.recordIn(tenant.settings) };
    }

    isDefault(): boolean {
        return this.value === DEFAULT_TENANT_STORAGE;
    }

    equals(other: TenantStorageId): boolean {
        return this.value === other.value;
    }

    toString(): string {
        return this.value;
    }
}
