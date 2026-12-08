import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IRecordLockingLockRecord } from "~/types.js";
import type { IdentityMismatchError } from "~/domain/errors.js";
import type { LockRecordNotFoundError } from "~/domain/errors.js";
import type { LockRecordPersistenceError } from "~/domain/errors.js";
import type { UnlockEntryError } from "~/domain/errors.js";

export interface IReleaseLockParams {
    id: string;
    type: string;
    keepalive?: boolean;
}

// Use Case

export interface IReleaseLockErrors {
    notFound: LockRecordNotFoundError;
    identityMismatch: IdentityMismatchError;
    unlock: UnlockEntryError;
    persistence: LockRecordPersistenceError;
    domain: DomainError;
}

type UseCaseError = IReleaseLockErrors[keyof IReleaseLockErrors];

export interface IReleaseLockUseCase {
    execute(params: IReleaseLockParams): Promise<Result<IRecordLockingLockRecord, UseCaseError>>;
}

export const ReleaseLockUseCase = createAbstraction<IReleaseLockUseCase>("ReleaseLockUseCase");

export namespace ReleaseLockUseCase {
    export type Interface = IReleaseLockUseCase;
    export type Params = IReleaseLockParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IRecordLockingLockRecord, UseCaseError>>;
}

// Gateway

export interface IReleaseLockGateway {
    execute(params: IReleaseLockParams): Promise<IRecordLockingLockRecord>;
}

export const ReleaseLockGateway = createAbstraction<IReleaseLockGateway>("ReleaseLockGateway");

export namespace ReleaseLockGateway {
    export type Interface = IReleaseLockGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IRecordLockingLockRecord>;
}
