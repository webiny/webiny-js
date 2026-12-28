import { BaseError } from "@webiny/feature/api";
import { TenantStorageId } from "@webiny/api-core/exports/api/tenancy.js";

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
            message: `Tenant "${id}" is installed: its storage can't be changed by editing it!`,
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

export class TenantNotMovableError extends BaseError<{ id: string }> {
    override readonly code = "TenantManager/Tenant/NotMovable" as const;

    private constructor(id: string, message: string) {
        super({ message, data: { id } });
    }

    static root(id: string): TenantNotMovableError {
        return new TenantNotMovableError(id, "The root tenant can't be moved to another storage!");
    }

    static notInstalled(id: string): TenantNotMovableError {
        return new TenantNotMovableError(
            id,
            `Tenant "${id}" isn't installed, so it has nothing to move: select its storage in its form!`
        );
    }

    static storageNotConfigured(id: string, storage: string): TenantNotMovableError {
        return new TenantNotMovableError(
            id,
            `Tenant "${id}" can't be moved, because its storage "${storage}" is not configured!`
        );
    }

    static storageNotSupported(id: string, storage: string): TenantNotMovableError {
        return new TenantNotMovableError(
            id,
            `Tenant "${id}" can't be moved, because it is on ${TenantStorageId.from(storage).describe()}, and tenants can't be moved from SQLite!`
        );
    }
}

/* The storage can't take a tenant from another one. */
export class TenantMoveTargetError extends BaseError<{ storage: string }> {
    override readonly code = "TenantManager/Storage/NotMoveTarget" as const;

    private constructor(storage: string, message: string) {
        super({ message, data: { storage } });
    }

    static notConfigured(storage: string): TenantMoveTargetError {
        return new TenantMoveTargetError(storage, `Storage "${storage}" is not configured!`);
    }

    static retired(storage: string): TenantMoveTargetError {
        return new TenantMoveTargetError(
            storage,
            `Tenants can't be moved to ${TenantStorageId.from(storage).describe()}, because it is retired!`
        );
    }

    static notSupported(storage: string): TenantMoveTargetError {
        return new TenantMoveTargetError(
            storage,
            `Tenants can only be moved to a Postgres storage, and ${TenantStorageId.from(storage).describe()} isn't one!`
        );
    }

    static current(storage: string, tenantId: string): TenantMoveTargetError {
        return new TenantMoveTargetError(
            storage,
            `Tenant "${tenantId}" is already on ${TenantStorageId.from(storage).describe()}!`
        );
    }

    static notReady(storage: string, reason: string): TenantMoveTargetError {
        return new TenantMoveTargetError(
            storage,
            `The tenant can't be moved to ${TenantStorageId.from(storage).describe()}: ${reason}`
        );
    }
}

export class StorageCopyRunningError extends BaseError<{ tenantId: string }> {
    override readonly code = "TenantManager/StorageCopy/Running" as const;

    constructor(tenantId: string) {
        super({
            message: `Tenant "${tenantId}" is being copied already!`,
            data: { tenantId }
        });
    }
}

export class StorageCopyBeingSwitchedError extends BaseError<{ tenantId: string }> {
    override readonly code = "TenantManager/StorageCopy/BeingSwitched" as const;

    constructor(tenantId: string) {
        super({
            message: `Tenant "${tenantId}" is being switched to its new storage. If that failed, switch it again!`,
            data: { tenantId }
        });
    }
}

/* The tenant can't be switched to this copy. */
export class StorageCopyNotUsableError extends BaseError<{ tenantId: string }> {
    override readonly code = "TenantManager/StorageCopy/NotUsable" as const;

    private constructor(tenantId: string, message: string) {
        super({ message, data: { tenantId } });
    }

    static notLatest(tenantId: string): StorageCopyNotUsableError {
        return new StorageCopyNotUsableError(
            tenantId,
            `This isn't the latest copy of tenant "${tenantId}": only the latest one can be switched to!`
        );
    }

    static notVerified(tenantId: string): StorageCopyNotUsableError {
        return new StorageCopyNotUsableError(
            tenantId,
            `The latest copy of tenant "${tenantId}" didn't finish, so it can't be switched to!`
        );
    }

    static alreadyUsed(tenantId: string): StorageCopyNotUsableError {
        return new StorageCopyNotUsableError(
            tenantId,
            `Tenant "${tenantId}" was already switched to this copy: copy it again to move it!`
        );
    }

    static movedMeanwhile(tenantId: string): StorageCopyNotUsableError {
        return new StorageCopyNotUsableError(
            tenantId,
            `Tenant "${tenantId}" no longer runs on the storage it was copied from: copy it again!`
        );
    }
}

export class StorageCopyNotStartedError extends BaseError {
    override readonly code = "TenantManager/StorageCopy/NotStarted" as const;

    constructor(error: Error) {
        super({ message: `The copy could not be started: ${error.message}` });
    }
}

/* What went wrong is logged, and its code is saved with the copy: this only carries the message. */
export class StorageCopyFailedError extends BaseError {
    override readonly code = "TenantManager/StorageCopy/Failed" as const;

    constructor(error: Error) {
        super({ message: error.message }, { stack: error.stack });
    }
}

/* Its task ended without saying so, for example because its process crashed. */
export class StorageCopyStoppedError extends BaseError {
    override readonly code = "TenantManager/StorageCopy/Stopped" as const;

    constructor() {
        super({ message: "The copy stopped before it was finished. Start a new one." });
    }
}

/* Another copy of the tenant was started, or the tenant was deleted: this one must change nothing more. */
export class StorageCopySupersededError extends BaseError<{ copyId: string }> {
    override readonly code = "TenantManager/StorageCopy/Superseded" as const;

    constructor(copyId: string) {
        super({ message: "The copy is no longer the tenant's latest one.", data: { copyId } });
    }
}

export class StorageCopyPersistenceError extends BaseError {
    override readonly code = "TenantManager/StorageCopy/Persist" as const;

    constructor(error: Error) {
        super({ message: `Could not read or save a copy's state: ${error.message}` });
    }
}

export class TooManyStorageCopiesRequestedError extends BaseError<{ max: number }> {
    override readonly code = "TenantManager/StorageCopy/TooManyRequested" as const;

    constructor(max: number) {
        super({
            message: `The copies of at most ${max} tenants can be listed at once!`,
            data: { max }
        });
    }
}

export class TenantNotSwitchedError extends BaseError<{ tenantId: string }> {
    override readonly code = "TenantManager/Tenant/NotSwitched" as const;

    constructor(tenantId: string, error: Error) {
        super({
            message: `Tenant "${tenantId}" was not switched completely. Switch it again to finish: ${error.message}`,
            data: { tenantId }
        });
    }
}
