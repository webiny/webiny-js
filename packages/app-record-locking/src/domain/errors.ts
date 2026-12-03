import { BaseError } from "@webiny/feature/admin";

/*
 * Record locking errors, with the same codes and data as api-record-locking's errors. An error
 * the API returns arrives as a `GatewayError` with one of these codes: the classes describe its
 * type, and `error.is(code)` recognizes it.
 */

export interface IEntryLockErrorData {
    id: string;
    type: string;
}

export class EntryAlreadyLockedError extends BaseError<IEntryLockErrorData> {
    override readonly code = "RecordLocking/Entry/AlreadyLockedError" as const;

    public constructor(data: IEntryLockErrorData) {
        super({
            message: "Entry is already locked for editing.",
            data
        });
    }
}

export class LockRecordNotFoundError extends BaseError {
    override readonly code = "RecordLocking/LockRecord/NotFoundError" as const;

    public constructor() {
        super({
            message: "Lock record not found."
        });
    }
}

export class LockRecordPersistenceError extends BaseError {
    override readonly code = "RecordLocking/LockRecord/PersistenceError" as const;

    public constructor(message: string) {
        super({
            message
        });
    }
}

export interface IIdentityMismatchErrorData {
    currentId: string;
    targetId: string;
}

export class IdentityMismatchError extends BaseError<IIdentityMismatchErrorData> {
    override readonly code = "RecordLocking/Identity/MismatchError" as const;

    public constructor(data: IIdentityMismatchErrorData) {
        super({
            message: "Identity mismatch - cannot perform action.",
            data
        });
    }
}

export class LockEntryError extends BaseError {
    override readonly code = "RecordLocking/Entry/LockError" as const;

    public constructor(message: string) {
        super({
            message
        });
    }
}

export class UpdateEntryLockError extends BaseError {
    override readonly code = "RecordLocking/Entry/UpdateLockError" as const;

    public constructor(message: string) {
        super({
            message
        });
    }
}

export class UnlockEntryError extends BaseError {
    override readonly code = "RecordLocking/Entry/UnlockError" as const;

    public constructor(message: string) {
        super({
            message
        });
    }
}
