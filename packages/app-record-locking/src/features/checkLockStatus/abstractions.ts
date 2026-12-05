import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IRecordLockingLockRecord } from "~/types.js";
import type { LockRecordPersistenceError } from "~/domain/errors.js";

export interface ICheckLockStatusParams {
    id: string;
    type: string;
}

/**
 * Whether another user holds the entry's lock. An entry nobody else has locked (no lock, an
 * expired one, or the current user's own) is a normal answer, not an error.
 */
export type LockStatus = { locked: false } | { locked: true; lockRecord: IRecordLockingLockRecord };

// Use Case

export interface ICheckLockStatusErrors {
    persistence: LockRecordPersistenceError;
    domain: DomainError;
}

type UseCaseError = ICheckLockStatusErrors[keyof ICheckLockStatusErrors];

export interface ICheckLockStatusUseCase {
    execute(params: ICheckLockStatusParams): Promise<Result<LockStatus, UseCaseError>>;
}

export const CheckLockStatusUseCase =
    createAbstraction<ICheckLockStatusUseCase>("CheckLockStatusUseCase");

export namespace CheckLockStatusUseCase {
    export type Interface = ICheckLockStatusUseCase;
    export type Params = ICheckLockStatusParams;
    export type Error = UseCaseError;
    export type Status = LockStatus;
    export type Return = Promise<Result<LockStatus, UseCaseError>>;
}

// Gateway

export interface ICheckLockStatusGateway {
    /**
     * The lock record another user holds on the entry, or `null` when nobody else holds one (the
     * API's answer).
     */
    execute(params: ICheckLockStatusParams): Promise<IRecordLockingLockRecord | null>;
}

export const CheckLockStatusGateway =
    createAbstraction<ICheckLockStatusGateway>("CheckLockStatusGateway");

export namespace CheckLockStatusGateway {
    export type Interface = ICheckLockStatusGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IRecordLockingLockRecord | null>;
}
