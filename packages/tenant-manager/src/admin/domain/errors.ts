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

export class TenantNotMovableError extends BaseError<{ id: string }> {
    override readonly code = "TenantManager/Tenant/NotMovable" as const;

    public constructor(message: string, id: string) {
        super({ message, data: { id } });
    }
}

export class TenantMoveTargetError extends BaseError<{ storage: string }> {
    override readonly code = "TenantManager/Storage/NotMoveTarget" as const;

    public constructor(message: string, storage: string) {
        super({ message, data: { storage } });
    }
}

export class TenantMoveRunningError extends BaseError<{ tenantId: string }> {
    override readonly code = "TenantManager/TenantMove/Running" as const;

    public constructor(message: string, tenantId: string) {
        super({ message, data: { tenantId } });
    }
}

export class TenantMoveNotFinishedError extends BaseError<{ tenantId: string }> {
    override readonly code = "TenantManager/TenantMove/NotFinished" as const;

    public constructor(message: string, tenantId: string) {
        super({ message, data: { tenantId } });
    }
}

export class TenantMoveNotLatestError extends BaseError<{ tenantId: string }> {
    override readonly code = "TenantManager/TenantMove/NotLatest" as const;

    public constructor(message: string, tenantId: string) {
        super({ message, data: { tenantId } });
    }
}

export class TenantMoveNotCancelableError extends BaseError<{ tenantId: string }> {
    override readonly code = "TenantManager/TenantMove/NotCancelable" as const;

    public constructor(message: string, tenantId: string) {
        super({ message, data: { tenantId } });
    }
}

export class TenantMoveNotRetryableError extends BaseError<{ tenantId: string }> {
    override readonly code = "TenantManager/TenantMove/NotRetryable" as const;

    public constructor(message: string, tenantId: string) {
        super({ message, data: { tenantId } });
    }
}

export class TenantMoveNotStartedError extends BaseError {
    override readonly code = "TenantManager/TenantMove/NotStarted" as const;

    public constructor(message: string) {
        super({ message });
    }
}

export class TenantMovePersistenceError extends BaseError {
    override readonly code = "TenantManager/TenantMove/Persist" as const;

    public constructor(message: string) {
        super({ message });
    }
}

/* Raised by the admin when the API answers with neither a move nor an error. */
export class TenantMoveNotFoundError extends BaseError {
    override readonly code = "TenantManager/TenantMove/NotFound" as const;

    public constructor() {
        super({ message: "Unable to load the tenant's move." });
    }
}
