import { createAbstraction } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { Tenant } from "~/types/tenancy.js";
import type { TenantStorageId } from "./TenantStorageId.js";

/** A storage tenants can run on, as the deploy declares it. */
export interface ITenantStorageDescriptor {
    /** The declared id, or `default` for a main storage. Whether it is the default: `isDefault`. */
    readonly id: string;
    readonly label: string;
    /** The storage's family, e.g. `postgres`. `default` when the deploy doesn't name its own. */
    readonly type: string;
    /**
     * A retired storage is no longer offered for new tenants. Tenants already on it keep running
     * there.
     */
    readonly retired: boolean;
    /** Whether it holds root and every tenant's record. Exactly one storage does. */
    readonly isDefault: boolean;
}

/**
 * One storage's backend: what a tenant scope on that storage registers before any feature, so the
 * features find their storage there (core, CMS, ACO, audit logs, websockets). It runs on what the
 * root container holds for the storage once per process: its connection or client, its tables and
 * entities.
 *
 * The default storage's backend registers every `RequestStorage` of the root, so a composition that
 * declares no backend keeps working as it did. Registered in the root, one per storage id.
 */
export interface ITenantStorageBackend {
    readonly id: string;
    readonly label: string;
    readonly type: string;
    readonly retired?: boolean;
    /**
     * Whether this is the deploy's default storage, which holds root and every tenant's record: a
     * main storage, or the tenant storage marked as the default. At most one backend is.
     */
    readonly isDefault: boolean;
    /**
     * Whether the tenants whose records name no storage are on it. True for a main storage only:
     * before a tenant's storage was recorded, a project had no other. Default: `false`.
     */
    readonly holdsUnrecordedTenants?: boolean;
    registerScope(container: Container): void | Promise<void>;
}

export const TenantStorageBackend = createAbstraction<ITenantStorageBackend>(
    "Tenancy/TenantStorageBackend"
);

export namespace TenantStorageBackend {
    export type Interface = ITenantStorageBackend;
}

/**
 * The storages the deploy declares: the default storage, and every extra one. Root-level, the same
 * for every request.
 */
export interface ITenantStorages {
    /** Every storage, the default first. Retired ones included. */
    list(): ITenantStorageDescriptor[];
    /** The storage that holds root and every tenant's record. */
    getDefault(): ITenantStorageDescriptor;
    /** Whether this is the id of the default storage. */
    isDefault(id: string): boolean;
    get(id: string): ITenantStorageDescriptor | undefined;
    /** Whether a tenant can be moved to another storage: only when there is more than one. */
    canMoveTenants(): boolean;
    /** The backend of a storage, or `undefined` when the deploy doesn't declare it. */
    getBackend(id: string): ITenantStorageBackend | undefined;
    /**
     * The storage a tenant's scope runs on: the one asked for, else the one its record names. Root's
     * is the default storage unless one is asked for: every tenant's record is read in root's scope,
     * so root's own record can't name it. Throws `TenantStorageNotRecordedError` for a tenant whose
     * record names none, unless the deploy knows where such tenants are (`forUnrecordedTenants`).
     */
    forTenant(tenant: Pick<Tenant, "id" | "settings">, requested?: string): TenantStorageId;
    /**
     * The storage of the tenants whose records name none: the main storage, where every tenant was
     * before its storage was recorded. `null` when the deploy has no main storage.
     */
    forUnrecordedTenants(): TenantStorageId | null;
}

export const TenantStorages = createAbstraction<ITenantStorages>("Tenancy/TenantStorages");

export namespace TenantStorages {
    export type Interface = ITenantStorages;
    export type Descriptor = ITenantStorageDescriptor;
}
