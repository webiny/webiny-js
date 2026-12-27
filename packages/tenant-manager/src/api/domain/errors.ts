import { BaseError } from "@webiny/feature/api";

export class TenantNotFoundError extends BaseError {
    override readonly code = "TenantManager/Tenant/NotFound" as const;

    constructor(id: string) {
        super({ message: `Tenant with id "${id}" was not found!` });
    }
}

export class TenantModelNotFoundError extends BaseError {
    override readonly code = "TenantManager/TenantModel/NotFound" as const;

    constructor() {
        super({ message: `Tenant model was not found!` });
    }
}

export class TenantPersistenceError extends BaseError<{ error: Error }> {
    override readonly code = "TenantManager/Tenant/Persist" as const;

    constructor(error: Error) {
        super({ message: error.message, data: { error } });
    }
}

export class TenantCreationError extends BaseError<{ error: Error }> {
    override readonly code = "TenantManager/Tenant/Create" as const;

    constructor(error: Error) {
        super({ message: error.message, data: { error } });
    }
}

export class TenantInstallationError extends BaseError<{ error: Error }> {
    override readonly code = "TenantManager/Tenant/Install" as const;

    constructor(error: Error) {
        // Core's installation error says why in its data (a failed installer, a storage that
        // can't take the tenant): the admin shows only the message.
        const reason = (error as { data?: { reason?: unknown } }).data?.reason;
        super({
            message: typeof reason === "string" ? `${error.message}: ${reason}` : error.message,
            data: { error }
        });
    }
}

export class TenantUpdateError extends BaseError<{ error: Error }> {
    override readonly code = "TenantManager/Tenant/Update" as const;

    constructor(error: Error) {
        super({ message: error.message, data: { error } });
    }
}

export class TenantNotChildError extends BaseError {
    override readonly code = "TenantManager/Tenant/NotChild" as const;

    constructor(id: string) {
        super({ message: `Tenant "${id}" is not below the current tenant!` });
    }
}

export class TenantHasChildrenError extends BaseError {
    override readonly code = "TenantManager/Tenant/HasChildren" as const;

    constructor(id: string) {
        super({ message: `Tenant "${id}" has sub-tenants. Delete them first!` });
    }
}

export class TenantAlreadyExistsError extends BaseError {
    override readonly code = "TenantManager/Tenant/AlreadyExists" as const;

    constructor(id: string) {
        super({ message: `Tenant "${id}" already exists!` });
    }
}

export class TenantInvalidIdError extends BaseError {
    override readonly code = "TenantManager/Tenant/InvalidId" as const;

    constructor(id: string, character: string) {
        super({ message: `Tenant id "${id}" may not contain "${character}"!` });
    }
}

export class TenantStorageNotAvailableError extends BaseError<{ storage: string }> {
    override readonly code = "TenantManager/Storage/NotAvailable" as const;

    constructor(storage: string, reason: "notConfigured" | "retired") {
        super({
            message:
                reason === "retired"
                    ? `Storage "${storage}" is retired: new tenants can't be placed on it!`
                    : `Storage "${storage}" is not configured!`,
            data: { storage }
        });
    }
}

export class TenantStorageLockedError extends BaseError<{ id: string }> {
    override readonly code = "TenantManager/Storage/Locked" as const;

    constructor(id: string) {
        super({
            message: `Tenant "${id}" is installed: its storage can't be changed!`,
            data: { id }
        });
    }
}

export class TenantStorageNotSelectedError extends BaseError<{ id: string }> {
    override readonly code = "TenantManager/Storage/NotSelected" as const;

    constructor(id: string) {
        super({
            message: `Select a storage for tenant "${id}" before installing it!`,
            data: { id }
        });
    }
}
