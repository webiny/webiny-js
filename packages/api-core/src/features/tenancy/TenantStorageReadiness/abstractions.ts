import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { TenantStorageNotReadyError } from "./errors.js";

/**
 * Whether a tenant scope's storage can take a new tenant's data: it is reachable, and its schema is
 * set up. Registered in a tenant scope by the storage that scope runs on (a storage with nothing to
 * check registers none).
 *
 * Installing a tenant checks it in the new tenant's scope before any `AppInstaller` runs, so an
 * unreachable storage fails the installation before anything is written, instead of in the middle
 * of an installer.
 */
export interface ITenantStorageReadiness {
    /** Fails with a `TenantStorageNotReadyError` that names what is wrong when the storage can't be used. */
    check(): Promise<Result<void, TenantStorageNotReadyError>>;
}

export const TenantStorageReadiness = createAbstraction<ITenantStorageReadiness>(
    "Tenancy/TenantStorageReadiness"
);

export namespace TenantStorageReadiness {
    export type Interface = ITenantStorageReadiness;
    export type Error = TenantStorageNotReadyError;
}
