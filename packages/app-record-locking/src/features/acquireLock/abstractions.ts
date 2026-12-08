import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IRecordLockingLockRecord } from "~/types.js";
import type { EntryAlreadyLockedError } from "~/domain/errors.js";
import type { IdentityMismatchError } from "~/domain/errors.js";
import type { LockEntryError } from "~/domain/errors.js";
import type { LockRecordPersistenceError } from "~/domain/errors.js";
import type { UpdateEntryLockError } from "~/domain/errors.js";

export interface IAcquireLockParams {
    id: string;
    type: string;
}

// Use Case

export interface IAcquireLockErrors {
    alreadyLocked: EntryAlreadyLockedError;
    identityMismatch: IdentityMismatchError;
    lockEntry: LockEntryError;
    updateLock: UpdateEntryLockError;
    persistence: LockRecordPersistenceError;
    domain: DomainError;
}

type UseCaseError = IAcquireLockErrors[keyof IAcquireLockErrors];

export interface IAcquireLockUseCase {
    execute(params: IAcquireLockParams): Promise<Result<IRecordLockingLockRecord, UseCaseError>>;
}

export const AcquireLockUseCase = createAbstraction<IAcquireLockUseCase>("AcquireLockUseCase");

export namespace AcquireLockUseCase {
    export type Interface = IAcquireLockUseCase;
    export type Params = IAcquireLockParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IRecordLockingLockRecord, UseCaseError>>;
}

// Gateway

export interface IAcquireLockGateway {
    execute(params: IAcquireLockParams): Promise<IRecordLockingLockRecord>;
}

export const AcquireLockGateway = createAbstraction<IAcquireLockGateway>("AcquireLockGateway");

export namespace AcquireLockGateway {
    export type Interface = IAcquireLockGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IRecordLockingLockRecord>;
}
