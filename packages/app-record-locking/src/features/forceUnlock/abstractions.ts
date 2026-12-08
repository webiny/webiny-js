import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IRecordLockingLockRecord } from "~/types.js";
import type { LockRecordNotFoundError } from "~/domain/errors.js";
import type { LockRecordPersistenceError } from "~/domain/errors.js";
import type { UnlockEntryError } from "~/domain/errors.js";

export interface IForceUnlockParams {
    id: string;
    type: string;
}

// Use Case

export interface IForceUnlockErrors {
    notFound: LockRecordNotFoundError;
    unlock: UnlockEntryError;
    persistence: LockRecordPersistenceError;
    domain: DomainError;
}

type UseCaseError = IForceUnlockErrors[keyof IForceUnlockErrors];

export interface IForceUnlockUseCase {
    execute(params: IForceUnlockParams): Promise<Result<IRecordLockingLockRecord, UseCaseError>>;
}

export const ForceUnlockUseCase = createAbstraction<IForceUnlockUseCase>("ForceUnlockUseCase");

export namespace ForceUnlockUseCase {
    export type Interface = IForceUnlockUseCase;
    export type Params = IForceUnlockParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IRecordLockingLockRecord, UseCaseError>>;
}

// Gateway

export interface IForceUnlockGateway {
    execute(params: IForceUnlockParams): Promise<IRecordLockingLockRecord>;
}

export const ForceUnlockGateway = createAbstraction<IForceUnlockGateway>("ForceUnlockGateway");

export namespace ForceUnlockGateway {
    export type Interface = IForceUnlockGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IRecordLockingLockRecord>;
}
