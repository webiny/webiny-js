import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

export interface IDeleteDeviceAuthorizationRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    IDeleteDeviceAuthorizationRepositoryErrors[keyof IDeleteDeviceAuthorizationRepositoryErrors];

/**
 * Reads and writes the device logins of the tenant scope it is resolved from.
 * `DeleteDeviceAuthorizationUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface IDeleteDeviceAuthorizationRepository {
    execute(deviceCodeHash: string): Promise<Result<void, RepositoryError>>;
}

export const DeleteDeviceAuthorizationRepository =
    createAbstraction<IDeleteDeviceAuthorizationRepository>(
        "OAuth/DeleteDeviceAuthorizationRepository"
    );

export namespace DeleteDeviceAuthorizationRepository {
    export type Interface = IDeleteDeviceAuthorizationRepository;
    export type Error = RepositoryError;
}

export interface IDeleteDeviceAuthorizationUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError =
    IDeleteDeviceAuthorizationUseCaseErrors[keyof IDeleteDeviceAuthorizationUseCaseErrors];

/**
 * Deletes a device login that has done its job. One that is already gone is not an error. OAuth
 * records live in the root tenant, whichever tenant's scope this is used from.
 */
export interface IDeleteDeviceAuthorizationUseCase {
    execute(deviceCodeHash: string): Promise<Result<void, UseCaseError>>;
}

export const DeleteDeviceAuthorizationUseCase =
    createAbstraction<IDeleteDeviceAuthorizationUseCase>("OAuth/DeleteDeviceAuthorizationUseCase");

export namespace DeleteDeviceAuthorizationUseCase {
    export type Interface = IDeleteDeviceAuthorizationUseCase;
    export type Error = UseCaseError;
}
