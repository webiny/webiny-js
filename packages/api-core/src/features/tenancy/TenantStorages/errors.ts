import { BaseError } from "@webiny/feature/api";

/** More than one storage says it is the default one, so there is no telling where root's data is. */
export class MultipleDefaultTenantStoragesError extends BaseError<{ storages: string[] }> {
    override readonly code = "Tenancy/TenantStorages/MultipleDefaults" as const;

    constructor(storages: string[]) {
        const names = storages.map(id => `"${id}"`).join(", ");
        super({
            message: `Only one storage can be the default storage, but ${storages.length} are: ${names}.`,
            data: { storages }
        });
    }
}

/** The deploy has tenant storages only, and none of them says it is the default one. */
export class NoDefaultTenantStorageError extends BaseError {
    override readonly code = "Tenancy/TenantStorages/NoDefault" as const;

    constructor() {
        super({
            message:
                "The API has no main storage, and none of its tenant storages is marked with `default`, so there is no storage for the root tenant. Mark one of the tenant storages in webiny.config with `default`, then build and deploy again."
        });
    }
}

/** Two storages have the same id, so a tenant's record can't tell which one it is on. */
export class DuplicateTenantStorageIdError extends BaseError<{ storage: string }> {
    override readonly code = "Tenancy/TenantStorages/DuplicateId" as const;

    constructor(storage: string) {
        super({
            message: `Two storages have the id "${storage}". Each storage needs an id of its own.`,
            data: { storage }
        });
    }
}

/** The default storage is marked as retired, but the root tenant always runs on it. */
export class DefaultTenantStorageRetiredError extends BaseError<{ storage: string }> {
    override readonly code = "Tenancy/TenantStorages/DefaultRetired" as const;

    constructor(storage: string) {
        super({
            message: `Storage "${storage}" is the default storage, so it can't be retired: the root tenant runs on it.`,
            data: { storage }
        });
    }
}

/** A storage has the id of a project's main storage, which is always the default, but isn't it. */
export class MainTenantStorageNotDefaultError extends BaseError<{ storage: string }> {
    override readonly code = "Tenancy/TenantStorages/MainNotDefault" as const;

    constructor(storage: string) {
        super({
            message: `Storage "${storage}" has a main storage's id, but isn't marked as the default storage.`,
            data: { storage }
        });
    }
}

/**
 * A tenant's record names no storage, and the deploy has none that such tenants are known to be on.
 * Thrown before anything connects to a storage: running it on a guessed one could read and write
 * another database than the one its data is in.
 */
export class TenantStorageNotRecordedError extends BaseError<{ tenantId: string }> {
    override readonly code = "Tenancy/TenantStorage/NotRecorded" as const;

    constructor(tenantId: string) {
        super({
            message: `The record of tenant "${tenantId}" names no storage, so the tenant can't be opened. Set "settings.storage" in its record to the id of the storage its data is on.`,
            data: { tenantId }
        });
    }
}
