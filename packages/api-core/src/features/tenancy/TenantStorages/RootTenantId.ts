/**
 * The root tenant's id. Root is the catalog of every tenant, always runs on the default storage
 * (see `TenantStorageId.forTenant`), and is the tenant a request with no tenant id runs as.
 */
export class RootTenantId {
    static readonly VALUE = "root";

    private constructor() {}

    static isRoot(id: string | null | undefined): boolean {
        return id === RootTenantId.VALUE;
    }

    /** The tenant id a request runs as: the one it names, else root. */
    static orRoot(id: string | null | undefined): string {
        return id || RootTenantId.VALUE;
    }
}
