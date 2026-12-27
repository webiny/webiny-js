import { BaseError } from "@webiny/feature/admin";

/*
 * Tenant errors, with the same codes as the tenant manager API's errors (`src/api/domain/errors.ts`).
 * An error the API returns arrives as a `DomainError` with one of these codes: the classes describe
 * its type, and `error.is(code)` recognizes it. The admin raises an error itself as an instance of
 * its class.
 */

export class TenantNotFoundError extends BaseError {
    override readonly code = "TenantManager/Tenant/NotFound" as const;

    public constructor(id?: string) {
        super({
            message: id ? `Tenant with id "${id}" was not found!` : "Tenant was not found!"
        });
    }
}

export class TenantModelNotFoundError extends BaseError {
    override readonly code = "TenantManager/TenantModel/NotFound" as const;

    public constructor() {
        super({ message: "Tenant model was not found!" });
    }
}

export class TenantPersistenceError extends BaseError {
    override readonly code = "TenantManager/Tenant/Persist" as const;

    public constructor(message: string) {
        super({ message });
    }
}

export class TenantInstallationError extends BaseError {
    override readonly code = "TenantManager/Tenant/Install" as const;

    public constructor(message: string) {
        super({ message });
    }
}

export class TenantNotChildError extends BaseError {
    override readonly code = "TenantManager/Tenant/NotChild" as const;

    public constructor(id: string) {
        super({ message: `Tenant "${id}" is not below the current tenant!` });
    }
}

export class TenantStorageNotAvailableError extends BaseError<{ storage: string }> {
    override readonly code = "TenantManager/Storage/NotAvailable" as const;

    public constructor(storage: string) {
        super({ message: `Storage "${storage}" is not available!`, data: { storage } });
    }
}

export class TenantStorageNotSelectedError extends BaseError<{ id: string }> {
    override readonly code = "TenantManager/Storage/NotSelected" as const;

    public constructor(id: string) {
        super({
            message: `Select a storage for tenant "${id}" before installing it!`,
            data: { id }
        });
    }
}

export class TenantNotAuthorizedError extends BaseError<{ message?: string } | undefined> {
    override readonly code = "Security/Identity/NotAuthorized" as const;

    public constructor(data: { message?: string } = {}) {
        super({ message: data.message || "Not authorized!", data });
    }
}

/** Raised by the admin when the API answers `listStorages` with neither storages nor an error. */
export class TenantStoragesNotFoundError extends BaseError {
    override readonly code = "TenantManager/Storage/NotFound" as const;

    public constructor() {
        super({ message: "Unable to load the tenant storages." });
    }
}
