import type { Container } from "@webiny/feature/api";
// Deep imports: the package root pulls in all of api-core.
import { RequestStorage } from "@webiny/api-core/features/requestStorage/abstractions.js";
import { TenantStorageBackend } from "@webiny/api-core/features/tenancy/TenantStorages/abstractions.js";
import {
    SqlConnectionFeature,
    type SqlConnectionConfig
} from "~/connection/SqlConnectionFeature.js";

/** A storage's own parts of a tenant scope: core, audit logs, and so on. */
export type RegisterSqlStorageParts = (container: Container) => void | Promise<void>;

/**
 * The default SQL storage's part of a tenant scope (`RequestStorage`): its own parts. Its connection
 * is in the root.
 */
export const createSqlRequestStorage = (
    registerParts: RegisterSqlStorageParts
): RequestStorage.Interface => {
    return {
        async register(container) {
            await registerParts(container);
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
 * parts, on that connection. Its tenant registry and global key-value store are root's, reached
 * through root's scope (`TenantScopeRegistryFeature`), and so are the open websocket connections
 * (`WebsocketsFeature`): its parts leave those out.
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
        isDefault: false,
        async registerScope(container) {
            SqlConnectionFeature.register(container, connection);
            await registerParts(container);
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
