import type { TenantPath } from "~/features/tenancy/shared/TenantPath.js";

export type TenantSettings = Record<string, any>;

export type TenantStatus = "enabled" | "disabled";

export interface Tenant {
    id: string;
    name: string;
    description: string;
    status: TenantStatus;
    isInstalled: boolean;
    settings: TenantSettings;
    tags: string[];
    /** The tenant that created this one; `null` for root. Set once, at creation. */
    parent: string | null;
    /**
     * The tenant's ancestors and itself, root first, joined with `/` (`root`, `root/A`,
     * `root/A/A1`). Set once, at creation, from the parent's path. See `TenantPath`.
     */
    path: string;
    createdOn: string;
    savedOn: string;
}

export interface CreateTenantInput {
    id?: string;
    name: string;
    description: string;
    tags: string[];
    settings?: TenantSettings;
    parent: string;
}

export interface ListTenantsParams {
    /** List the tenants below this one: its direct children, or all its descendants. */
    parent?: string;
    /** With `parent`: every tenant below it, at any depth, not only its direct children. */
    descendants?: boolean;
}

/**
 * What storage lists. No `parent`: every tenant, at every level. The use case loads the parent, so
 * storage gets its `path` and never looks a tenant up itself.
 */
export interface ListTenantsStorageParams {
    parent?: { id: string; path: TenantPath };
    /** With `parent`: every tenant whose `path` starts with the parent's `path` + `/`. */
    descendants?: boolean;
}

export interface TenancyStorageOperations {
    getTenantsByIds(ids: readonly string[]): Promise<Tenant[]>;
    listTenants(params?: ListTenantsStorageParams): Promise<Tenant[]>;
    createTenant(data: Tenant): Promise<Tenant>;
    updateTenant(data: Tenant): Promise<Tenant>;
    /*
     * Records the storage a tenant runs on, only while its stored record names none: a storage
     * that is already there is never overwritten. Returns the stored record, `null` when the tenant
     * is gone.
     */
    recordTenantStorage(tenant: Tenant, storage: string): Promise<Tenant | null>;
    deleteTenant(id: string): Promise<void>;
}
