import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IRecordLockingLockRecord } from "~/types.js";
import type { LockRecordPersistenceError } from "~/domain/errors.js";

export interface IListLockRecordsParams {
    where?: {
        id_in?: string[];
        type?: string;
    };
    limit?: number;
}

// Use Case

export interface IListLockRecordsErrors {
    persistence: LockRecordPersistenceError;
    domain: DomainError;
}

type UseCaseError = IListLockRecordsErrors[keyof IListLockRecordsErrors];

export interface IListLockRecordsUseCase {
    execute(
        params: IListLockRecordsParams
    ): Promise<Result<IRecordLockingLockRecord[], UseCaseError>>;
}

export const ListLockRecordsUseCase =
    createAbstraction<IListLockRecordsUseCase>("ListLockRecordsUseCase");

export namespace ListLockRecordsUseCase {
    export type Interface = IListLockRecordsUseCase;
    export type Params = IListLockRecordsParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IRecordLockingLockRecord[], UseCaseError>>;
}

// Gateway

export interface IListLockRecordsGateway {
    execute(params: IListLockRecordsParams): Promise<IRecordLockingLockRecord[]>;
}

export const ListLockRecordsGateway =
    createAbstraction<IListLockRecordsGateway>("ListLockRecordsGateway");

export namespace ListLockRecordsGateway {
    export type Interface = IListLockRecordsGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IRecordLockingLockRecord[]>;
}
