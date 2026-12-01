import type { Container } from "@webiny/feature/api";
// Deep imports: the package root pulls in all of api-core.
import { RequestStorage } from "@webiny/api-core/features/requestStorage/abstractions.js";
import { TenantStorageBackend } from "@webiny/api-core/features/tenancy/TenantStorages/abstractions.js";
import {
    SqlConnectionFeature,
    type SqlConnectionConfig
} from "~/connection/SqlConnectionFeature.js";
import { SqlScopeStorage } from "~/scopeStorage/abstractions.js";

/** Which storage a SQL storage is: the deploy's default, or an extra one tenants can be placed on. */
export interface SqlStorageIdentityParams {
    /**
     * The storage's id. Left out (or `default`): the deploy's default storage, root's. Any other id
     * makes it an extra storage, used only by the tenants whose `settings.storage` names it.
     */
    id?: string;
    /** How the storage is shown (the Tenant Manager's storage picker). Default: its family's name. */
    label?: string;
    /** No longer offered for new tenants; tenants already on it keep running there. */
    retired?: boolean;
}

/** A storage's own parts of a tenant scope: core, audit logs, websockets, and so on. */
export type RegisterSqlStorageParts = (container: Container) => void | Promise<void>;

/** Registers the parts the transport adds to every SQL storage (`SqlScopeStorage`). */
export const registerSqlScopeStorages = async (container: Container): Promise<void> => {
    for (const storage of container.resolveAll(SqlScopeStorage)) {
        await storage.register(container);
    }
};

/**
 * The default SQL storage's part of a tenant scope (`RequestStorage`): its own parts, then the
 * transport's. Its connection is in the root.
 */
export const createSqlRequestStorage = (
    registerParts: RegisterSqlStorageParts
): RequestStorage.Interface => {
    return {
        async register(container) {
            await registerParts(container);
            await registerSqlScopeStorages(container);
        }
    };
};

export interface CreateSqlTenantStorageBackendParams {
    id: string;
    label: string;
    /** The storage's family: `postgres`, `sqlite`. */
    type: string;
    retired?: boolean;
    /** The connection and its settings, registered in each scope on the storage. */
    connection: SqlConnectionConfig;
    registerParts: RegisterSqlStorageParts;
}

/**
 * The backend of an extra SQL storage. A scope on it gets the storage's connection and settings
 * first (`KnexClient`, `SqlSchemaConfig`), over the default storage's in the root, then the storage's
 * parts and the transport's, all on that connection. Its tenant registry and global key-value store
 * are root's, reached through root's scope (`TenantScopeRegistryFeature`).
 */
export const createSqlTenantStorageBackend = (
    params: CreateSqlTenantStorageBackendParams
): TenantStorageBackend.Interface => {
    const { id, label, type, retired, connection, registerParts } = params;
    return {
        id,
        label,
        type,
        retired: retired === true,
        async registerScope(container) {
            SqlConnectionFeature.register(container, connection);
            await registerParts(container);
            await registerSqlScopeStorages(container);
        }
    };
};

/** Registers a storage's backend in the root, as a declared storage. */
export const registerTenantStorageBackend = (
    root: Container,
    backend: TenantStorageBackend.Interface
): void => {
    root.registerInstance(TenantStorageBackend, backend);
};
