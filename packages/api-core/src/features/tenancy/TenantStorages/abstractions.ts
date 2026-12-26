import { createAbstraction } from "@webiny/feature/api";
import type { Container } from "@webiny/di";

export { DEFAULT_TENANT_STORAGE } from "./DefaultTenantStorage.js";

/** A storage tenants can run on, as the deploy declares it. */
export interface ITenantStorageDescriptor {
    /** `DEFAULT_TENANT_STORAGE` for the deploy's own storage, the declared id for any other. */
    readonly id: string;
    readonly label: string;
    /** The storage's family, e.g. `postgres`. `default` when the deploy doesn't name its own. */
    readonly type: string;
    /**
     * A retired storage is no longer offered for new tenants. Tenants already on it keep running
     * there.
     */
    readonly retired: boolean;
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
    /* The storage that holds root and every tenant's record. */
    getDefault(): ITenantStorageDescriptor;
    get(id: string): ITenantStorageDescriptor | undefined;
    /** The backend of a storage, or `undefined` when the deploy doesn't declare it. */
    getBackend(id: string): ITenantStorageBackend | undefined;
}

export const TenantStorages = createAbstraction<ITenantStorages>("Tenancy/TenantStorages");

export namespace TenantStorages {
    export type Interface = ITenantStorages;
    export type Descriptor = ITenantStorageDescriptor;
}
