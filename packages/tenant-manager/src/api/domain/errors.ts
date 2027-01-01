import { BaseError } from "@webiny/feature/api";
import { TenantStorageId } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantCopyFailedError } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";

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

    private constructor(
        storage: string,
        message: string,
        /* Whether a later try can end well without anybody changing the storage. */
        public readonly canPass = false
    ) {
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

    /* It doesn't answer, which can be over in a moment. */
    static unreachable(storage: string, reason: string): TenantMoveTargetError {
        return new TenantMoveTargetError(storage, this.describeProblem(storage, reason), true);
    }

    static notSetUp(storage: string, reason: string): TenantMoveTargetError {
        return new TenantMoveTargetError(storage, this.describeProblem(storage, reason));
    }

    private static describeProblem(storage: string, reason: string): string {
        return `The tenant can't be moved to ${TenantStorageId.from(storage).describe()}: ${reason}`;
    }
}

export class TenantMoveRunningError extends BaseError<{ tenantId: string }> {
    override readonly code = "TenantManager/TenantMove/Running" as const;

    constructor(tenantId: string) {
        super({
            message: `Tenant "${tenantId}" is being moved already!`,
            data: { tenantId }
        });
    }
}

/* It runs on its new storage, but its last move didn't carry everything over. */
export class TenantMoveNotFinishedError extends BaseError<{ tenantId: string }> {
    override readonly code = "TenantManager/TenantMove/NotFinished" as const;

    constructor(tenantId: string) {
        super({
            message: `The last move of tenant "${tenantId}" isn't finished: some changes can be missing on its new storage. Try that move again before you move the tenant!`,
            data: { tenantId }
        });
    }
}

export class TenantMoveNotLatestError extends BaseError<{ tenantId: string }> {
    override readonly code = "TenantManager/TenantMove/NotLatest" as const;

    constructor(tenantId: string) {
        super({
            message: `This isn't the latest move of tenant "${tenantId}"!`,
            data: { tenantId }
        });
    }
}

export class TenantMoveNotCancelableError extends BaseError<{ tenantId: string }> {
    override readonly code = "TenantManager/TenantMove/NotCancelable" as const;

    private constructor(tenantId: string, message: string) {
        super({ message, data: { tenantId } });
    }

    static switched(tenantId: string): TenantMoveNotCancelableError {
        return new TenantMoveNotCancelableError(
            tenantId,
            `The move of tenant "${tenantId}" can't be canceled any more, because the tenant is being switched, or was switched already!`
        );
    }

    static ended(tenantId: string): TenantMoveNotCancelableError {
        return new TenantMoveNotCancelableError(
            tenantId,
            `The move of tenant "${tenantId}" has ended, so there is nothing to cancel!`
        );
    }
}

export class TenantMoveNotRetryableError extends BaseError<{ tenantId: string }> {
    override readonly code = "TenantManager/TenantMove/NotRetryable" as const;

    constructor(tenantId: string) {
        super({
            message: `The latest move of tenant "${tenantId}" didn't fail, so it can't be tried again!`,
            data: { tenantId }
        });
    }
}

export class TenantMoveNotFoundError extends BaseError<{ tenantId: string }> {
    override readonly code = "TenantManager/TenantMove/NotFound" as const;

    constructor(tenantId: string) {
        super({ message: `Tenant "${tenantId}" was never moved!`, data: { tenantId } });
    }
}

export class TenantMoveNotStartedError extends BaseError {
    override readonly code = "TenantManager/TenantMove/NotStarted" as const;

    constructor(error: Error) {
        super({ message: `The move could not be started: ${error.message}` });
    }
}

/* What went wrong is logged, and its code is saved with the move: this only carries the message. */
export class TenantMoveFailedError extends BaseError {
    override readonly code = "TenantManager/TenantMove/Failed" as const;

    constructor(error: Error) {
        super({ message: error.message }, { stack: error.stack });
    }
}

/* Its task ended without saying so, for example because its process crashed. */
export class TenantMoveStoppedError extends BaseError {
    override readonly code = "TenantManager/TenantMove/Stopped" as const;

    constructor(isSwitched: boolean) {
        super({
            message: isSwitched
                ? "The move stopped before all changes were carried over. Try again to go on."
                : "The move stopped before the tenant was switched. Try again to start over."
        });
    }
}

/*
 * It was canceled, another move or another try was started, or the tenant was deleted: this run must
 * change nothing more.
 */
export class TenantMoveSupersededError extends BaseError<{ moveId: string }> {
    override readonly code = "TenantManager/TenantMove/Superseded" as const;

    constructor(moveId: string) {
        super({ message: "This run of the move may no longer go on.", data: { moveId } });
    }
}

export class TenantMovePersistenceError extends BaseError {
    override readonly code = "TenantManager/TenantMove/Persist" as const;

    constructor(error: Error) {
        super({ message: `Could not read or save a move's state: ${error.message}` });
    }
}

/* A part of a move ended with an error that isn't one of its own: that one is in `data`. */
export class TenantMovePartFailedError extends BaseError<{ error: Error }> {
    override readonly code = "TenantManager/TenantMove/PartFailed" as const;

    private constructor(error: Error) {
        super({ message: error.message, data: { error } }, { stack: error.stack });
    }

    /* From whatever a part threw. What an ongoing move throws stays as it is. */
    static from(
        error: Error
    ): TenantMovePartFailedError | TenantMovePersistenceError | TenantMoveSupersededError {
        const isOwn =
            error instanceof TenantMovePersistenceError ||
            error instanceof TenantMoveSupersededError;
        return isOwn ? error : new TenantMovePartFailedError(error);
    }

    /*
     * From what a copy or a round answered with. When something else went wrong in it, that is what
     * counts. Every other error already says what keeps the move from going on.
     */
    static fromResult<TError extends Error>(
        error: TError | TenantCopyFailedError
    ): TError | ReturnType<typeof TenantMovePartFailedError.from> {
        return error instanceof TenantCopyFailedError
            ? TenantMovePartFailedError.from(error.data.error)
            : error;
    }
}

export class TooManyTenantMovesRequestedError extends BaseError<{ max: number }> {
    override readonly code = "TenantManager/TenantMove/TooManyRequested" as const;

    constructor(max: number) {
        super({
            message: `The moves of at most ${max} tenants can be listed at once!`,
            data: { max }
        });
    }
}

/* It no longer runs on the storage that it was copied from, or was never switched. */
export class TenantNotSwitchedError extends BaseError<{ tenantId: string }> {
    override readonly code = "TenantManager/Tenant/NotSwitched" as const;

    private constructor(tenantId: string, message: string) {
        super({ message, data: { tenantId } });
    }

    static failed(tenantId: string, error: Error): TenantNotSwitchedError {
        return new TenantNotSwitchedError(
            tenantId,
            `Tenant "${tenantId}" could not be switched to its new storage: ${error.message}`
        );
    }

    static movedMeanwhile(tenantId: string): TenantNotSwitchedError {
        return new TenantNotSwitchedError(
            tenantId,
            `Tenant "${tenantId}" no longer runs on the storage it was copied from!`
        );
    }

    /* Everything works, but the Tenant Manager would still show the old storage. */
    static entryNotUpdated(tenantId: string, error: Error): TenantNotSwitchedError {
        return new TenantNotSwitchedError(
            tenantId,
            `Tenant "${tenantId}" runs on its new storage, but its entry in the Tenant Manager could not be updated: ${error.message}`
        );
    }
}
